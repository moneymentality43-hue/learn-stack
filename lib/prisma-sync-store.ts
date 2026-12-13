import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type {
  CardStage,
  ClosingCheck,
  LikedTargetType,
  LocalConceptNode,
  LocalEpisode,
  LocalLikedItem,
  LocalNodeStatus,
  LocalPath,
  LocalQuestionResponse,
  Stage3Question,
  SyncOutboxItem,
} from "@/lib/db";
import {
  mergeConceptNodeRecord,
  mergeEpisodeRecord,
  mergeLikedItemRecord,
  mergePathRecord,
  mergeQuestionResponseRecord,
} from "@/lib/sync-merge";

export interface SyncSnapshotIds {
  pathIds: string[];
  episodeNodeIds: string[];
  responseIds: string[];
  likeIds: string[];
}

export interface SyncDeltaResult {
  serverTime: string;
  paths: LocalPath[];
  nodes: LocalConceptNode[];
  episodes: LocalEpisode[];
  responses: LocalQuestionResponse[];
  likes: LocalLikedItem[];
  snapshotIds?: SyncSnapshotIds;
}

export interface SyncStore {
  pullDelta(userId: string, sinceIso?: string | null): Promise<SyncDeltaResult>;
  applyMutations(userId: string, mutations: SyncOutboxItem[]): Promise<void>;
}

function toStringArray(jsonVal: unknown): string[] {
  if (!Array.isArray(jsonVal)) return [];
  return jsonVal.filter((item): item is string => typeof item === "string");
}

function toClosingCheck(jsonVal: unknown): ClosingCheck | null {
  if (!jsonVal || typeof jsonVal !== "object") return null;
  const obj = jsonVal as Record<string, unknown>;
  if (
    typeof obj.question === "string" &&
    Array.isArray(obj.options) &&
    typeof obj.correctIndex === "number"
  ) {
    return {
      question: obj.question,
      options: obj.options.filter((o): o is string => typeof o === "string"),
      correctIndex: obj.correctIndex,
    };
  }
  return null;
}

function toStage3Questions(jsonVal: unknown): Stage3Question[] {
  if (!Array.isArray(jsonVal)) return [];
  const list: Stage3Question[] = [];

  for (const item of jsonVal) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    if (
      obj.type === "ab_misconception" &&
      typeof obj.id === "string" &&
      typeof obj.prompt === "string" &&
      typeof obj.optionA === "string" &&
      typeof obj.rationaleA === "string" &&
      typeof obj.optionB === "string" &&
      typeof obj.rationaleB === "string" &&
      (obj.correctOption === "A" || obj.correctOption === "B")
    ) {
      list.push({
        id: obj.id,
        type: "ab_misconception",
        prompt: obj.prompt,
        optionA: obj.optionA,
        rationaleA: obj.rationaleA,
        optionB: obj.optionB,
        rationaleB: obj.rationaleB,
        correctOption: obj.correctOption,
      });
    } else if (
      obj.type === "complex_application" &&
      typeof obj.id === "string" &&
      typeof obj.prompt === "string"
    ) {
      list.push({
        id: obj.id,
        type: "complex_application",
        prompt: obj.prompt,
        keyConsiderations:
          typeof obj.keyConsiderations === "string"
            ? obj.keyConsiderations
            : null,
      });
    }
  }

  return list.slice(0, 4);
}

function toPrismaClosingCheckJson(
  check: ClosingCheck | null | undefined
): Prisma.InputJsonValue | typeof Prisma.JsonNull {
  if (!check) {
    return Prisma.JsonNull;
  }
  return {
    question: check.question,
    options: check.options,
    correctIndex: check.correctIndex,
  };
}

function toPrismaQuestionsJson(
  questions: Stage3Question[] | undefined
): Prisma.InputJsonValue {
  if (!Array.isArray(questions)) return [];
  return questions.slice(0, 4).map((q) => {
    if (q.type === "ab_misconception") {
      return {
        id: q.id,
        type: q.type,
        prompt: q.prompt,
        optionA: q.optionA,
        rationaleA: q.rationaleA,
        optionB: q.optionB,
        rationaleB: q.rationaleB,
        correctOption: q.correctOption,
      };
    }
    return {
      id: q.id,
      type: q.type,
      prompt: q.prompt,
      keyConsiderations: q.keyConsiderations ?? null,
    };
  });
}

function isIgnorableOrphanPrismaError(err: unknown): boolean {
  if (!err || typeof err !== "object" || !("code" in err)) return false;
  const code = (err as { code?: string }).code;
  // P2003 = FK constraint failed (parent deleted); P2025 = Record not found
  return code === "P2003" || code === "P2025";
}

export const prismaSyncStore: SyncStore = {
  async pullDelta(userId, sinceIso) {
    const serverTime = new Date().toISOString();
    const sinceDate =
      sinceIso && !Number.isNaN(Date.parse(sinceIso))
        ? new Date(sinceIso)
        : undefined;

    const dateFilter = sinceDate ? { gt: sinceDate } : undefined;

    const [
      dbPaths,
      dbNodes,
      dbEpisodes,
      dbResponses,
      dbLikes,
      allPaths,
      allEpisodes,
      allResponses,
      allLikes,
    ] = await Promise.all([
      prisma.path.findMany({
        where: { userId, ...(dateFilter ? { updatedAt: dateFilter } : {}) },
      }),
      prisma.conceptNode.findMany({
        where: { userId, ...(dateFilter ? { updatedAt: dateFilter } : {}) },
      }),
      prisma.episode.findMany({
        where: { userId, ...(dateFilter ? { updatedAt: dateFilter } : {}) },
      }),
      prisma.questionResponse.findMany({
        where: { userId, ...(dateFilter ? { updatedAt: dateFilter } : {}) },
      }),
      prisma.likedItem.findMany({
        where: { userId, ...(dateFilter ? { updatedAt: dateFilter } : {}) },
      }),
      prisma.path.findMany({ where: { userId }, select: { id: true } }),
      prisma.episode.findMany({ where: { userId }, select: { nodeId: true } }),
      prisma.questionResponse.findMany({
        where: { userId },
        select: { id: true },
      }),
      prisma.likedItem.findMany({ where: { userId }, select: { id: true } }),
    ]);

    return {
      serverTime,
      paths: dbPaths.map((p) => ({
        id: p.id,
        userId: p.userId,
        title: p.title,
        targetOutcome: p.targetOutcome,
        baselineGk: toStringArray(p.baselineGk),
        isPaused: p.isPaused,
        lastActiveNodeId: p.lastActiveNodeId,
        updatedAt: p.updatedAt.toISOString(),
      })),
      nodes: dbNodes.map((n) => ({
        id: n.id,
        nodeKey: n.nodeKey,
        userId: n.userId,
        pathId: n.pathId,
        microTitle: n.microTitle,
        coreConcept: n.coreConcept,
        intrigueQuestion: n.intrigueQuestion,
        prerequisites: toStringArray(n.prerequisites),
        status: n.status as LocalNodeStatus,
        hasContent: n.hasContent,
        currentStage: n.currentStage as CardStage,
        currentQuestionIndex: n.currentQuestionIndex,
        lastParagraphIndex: n.lastParagraphIndex,
        updatedAt: n.updatedAt.toISOString(),
      })),
      episodes: dbEpisodes.map((ep) => ({
        nodeId: ep.nodeId,
        userId: ep.userId,
        pathId: ep.pathId,
        gkNotes: toStringArray(ep.gkNotes),
        bodyMarkdown: ep.bodyMarkdown,
        twistType: ep.twistType,
        twistCallout: ep.twistCallout,
        closingCheck: toClosingCheck(ep.closingCheck),
        questions: toStage3Questions(ep.questions),
        wordCount: ep.wordCount,
        updatedAt: ep.updatedAt.toISOString(),
      })),
      responses: dbResponses.map((r) => ({
        id: r.id,
        userId: r.userId,
        pathId: r.pathId,
        nodeId: r.nodeId,
        questionId: r.questionId,
        questionType:
          r.questionType === "complex_application"
            ? "complex_application"
            : "ab_misconception",
        selectedOption:
          r.selectedOption === "A" || r.selectedOption === "B"
            ? r.selectedOption
            : null,
        answerText: r.answerText,
        isCompleted: r.isCompleted,
        updatedAt: r.updatedAt.toISOString(),
      })),
      likes: dbLikes.map((l) => ({
        id: l.id,
        userId: l.userId,
        pathId: l.pathId,
        nodeId: l.nodeId,
        blockKey: l.blockKey,
        targetType: l.targetType as LikedTargetType,
        pathTitle: l.pathTitle,
        nodeTitle: l.nodeTitle,
        sectionHeading: l.sectionHeading,
        contentText: l.contentText,
        likedAt: l.likedAt.toISOString(),
        updatedAt: l.updatedAt.toISOString(),
      })),
      snapshotIds: {
        pathIds: allPaths.map((p) => p.id),
        episodeNodeIds: allEpisodes.map((e) => e.nodeId),
        responseIds: allResponses.map((r) => r.id),
        likeIds: allLikes.map((l) => l.id),
      },
    };
  },

  async applyMutations(userId, mutations) {
    const orderRank = { path: 0, node: 1, episode: 2, response: 3, like: 4 };
    const sorted = [...mutations].sort(
      (a, b) => orderRank[a.entityType] - orderRank[b.entityType]
    );

    const deletedPathIds = new Set(
      sorted
        .filter((m) => m.entityType === "path" && m.action === "delete")
        .map((m) => m.entityId)
    );

    for (const item of sorted) {
      try {
        if (item.entityType === "path") {
          if (item.action === "delete") {
            await prisma.path.deleteMany({
              where: { id: item.entityId, userId },
            });
            continue;
          }
          const incoming = item.payload as LocalPath | undefined;
          if (!incoming) continue;

          const existingRow = await prisma.path.findUnique({
            where: { id: incoming.id },
          });
          if (existingRow && existingRow.userId !== userId) {
            continue;
          }

          const merged = mergePathRecord(
            existingRow
              ? {
                  id: existingRow.id,
                  userId: existingRow.userId,
                  title: existingRow.title,
                  targetOutcome: existingRow.targetOutcome,
                  baselineGk: toStringArray(existingRow.baselineGk),
                  isPaused: existingRow.isPaused,
                  lastActiveNodeId: existingRow.lastActiveNodeId,
                  updatedAt: existingRow.updatedAt.toISOString(),
                }
              : null,
            { ...incoming, userId }
          );

          await prisma.path.upsert({
            where: { id: merged.id },
            create: {
              id: merged.id,
              userId,
              title: merged.title,
              targetOutcome: merged.targetOutcome,
              baselineGk: merged.baselineGk,
              isPaused: merged.isPaused,
              lastActiveNodeId: merged.lastActiveNodeId ?? null,
            },
            update: {
              title: merged.title,
              targetOutcome: merged.targetOutcome,
              baselineGk: merged.baselineGk,
              isPaused: merged.isPaused,
              lastActiveNodeId: merged.lastActiveNodeId ?? null,
            },
          });
        } else if (item.entityType === "node") {
          if (item.action === "delete") {
            await prisma.conceptNode.deleteMany({
              where: { id: item.entityId, userId },
            });
            continue;
          }
          const incoming = item.payload as LocalConceptNode | undefined;
          if (!incoming || deletedPathIds.has(incoming.pathId)) continue;

          const existingRow = await prisma.conceptNode.findUnique({
            where: { id: incoming.id },
          });
          if (existingRow && existingRow.userId !== userId) {
            continue;
          }

          const merged = mergeConceptNodeRecord(
            existingRow
              ? {
                  id: existingRow.id,
                  nodeKey: existingRow.nodeKey,
                  userId: existingRow.userId,
                  pathId: existingRow.pathId,
                  microTitle: existingRow.microTitle,
                  coreConcept: existingRow.coreConcept,
                  intrigueQuestion: existingRow.intrigueQuestion,
                  prerequisites: toStringArray(existingRow.prerequisites),
                  status: existingRow.status as LocalNodeStatus,
                  hasContent: existingRow.hasContent,
                  currentStage: existingRow.currentStage as CardStage,
                  currentQuestionIndex: existingRow.currentQuestionIndex,
                  lastParagraphIndex: existingRow.lastParagraphIndex,
                  updatedAt: existingRow.updatedAt.toISOString(),
                }
              : null,
            { ...incoming, userId },
            { resetStatus: item.resetStatus }
          );

          await prisma.conceptNode.upsert({
            where: { id: merged.id },
            create: {
              id: merged.id,
              nodeKey: merged.nodeKey,
              userId,
              pathId: merged.pathId,
              microTitle: merged.microTitle,
              coreConcept: merged.coreConcept,
              intrigueQuestion: merged.intrigueQuestion,
              prerequisites: merged.prerequisites,
              status: merged.status,
              hasContent: merged.hasContent,
              currentStage: merged.currentStage ?? "hook",
              currentQuestionIndex: merged.currentQuestionIndex ?? 0,
              lastParagraphIndex: merged.lastParagraphIndex,
            },
            update: {
              microTitle: merged.microTitle,
              coreConcept: merged.coreConcept,
              intrigueQuestion: merged.intrigueQuestion,
              prerequisites: merged.prerequisites,
              status: merged.status,
              hasContent: merged.hasContent,
              currentStage: merged.currentStage ?? "hook",
              currentQuestionIndex: merged.currentQuestionIndex ?? 0,
              lastParagraphIndex: merged.lastParagraphIndex,
            },
          });
        } else if (item.entityType === "episode") {
          if (item.action === "delete") {
            await prisma.episode.deleteMany({
              where: { nodeId: item.entityId, userId },
            });
            continue;
          }
          const incoming = item.payload as LocalEpisode | undefined;
          if (!incoming || deletedPathIds.has(incoming.pathId)) continue;

          const existingRow = await prisma.episode.findUnique({
            where: { nodeId: incoming.nodeId },
          });
          if (existingRow && existingRow.userId !== userId) {
            continue;
          }

          const merged = mergeEpisodeRecord(
            existingRow
              ? {
                  nodeId: existingRow.nodeId,
                  userId: existingRow.userId,
                  pathId: existingRow.pathId,
                  gkNotes: toStringArray(existingRow.gkNotes),
                  bodyMarkdown: existingRow.bodyMarkdown,
                  twistType: existingRow.twistType,
                  twistCallout: existingRow.twistCallout,
                  closingCheck: toClosingCheck(existingRow.closingCheck),
                  questions: toStage3Questions(existingRow.questions),
                  wordCount: existingRow.wordCount,
                  updatedAt: existingRow.updatedAt.toISOString(),
                }
              : null,
            { ...incoming, userId }
          );

          const prismaCheckJson = toPrismaClosingCheckJson(merged.closingCheck);
          const prismaQuestionsJson = toPrismaQuestionsJson(merged.questions);

          await prisma.episode.upsert({
            where: { nodeId: merged.nodeId },
            create: {
              nodeId: merged.nodeId,
              userId,
              pathId: merged.pathId,
              gkNotes: merged.gkNotes,
              bodyMarkdown: merged.bodyMarkdown,
              twistType: merged.twistType ?? null,
              twistCallout: merged.twistCallout ?? null,
              closingCheck: prismaCheckJson,
              questions: prismaQuestionsJson,
              wordCount: merged.wordCount,
            },
            update: {
              gkNotes: merged.gkNotes,
              bodyMarkdown: merged.bodyMarkdown,
              twistType: merged.twistType ?? null,
              twistCallout: merged.twistCallout ?? null,
              closingCheck: prismaCheckJson,
              questions: prismaQuestionsJson,
              wordCount: merged.wordCount,
            },
          });
        } else if (item.entityType === "response") {
          if (item.action === "delete") {
            await prisma.questionResponse.deleteMany({
              where: { id: item.entityId, userId },
            });
            continue;
          }
          const incoming = item.payload as LocalQuestionResponse | undefined;
          if (!incoming || deletedPathIds.has(incoming.pathId)) continue;

          const existingRow = await prisma.questionResponse.findUnique({
            where: {
              userId_nodeId_questionId: {
                userId,
                nodeId: incoming.nodeId,
                questionId: incoming.questionId,
              },
            },
          });

          const merged = mergeQuestionResponseRecord(
            existingRow
              ? {
                  id: existingRow.id,
                  userId: existingRow.userId,
                  pathId: existingRow.pathId,
                  nodeId: existingRow.nodeId,
                  questionId: existingRow.questionId,
                  questionType:
                    existingRow.questionType === "complex_application"
                      ? "complex_application"
                      : "ab_misconception",
                  selectedOption:
                    existingRow.selectedOption === "A" ||
                    existingRow.selectedOption === "B"
                      ? existingRow.selectedOption
                      : null,
                  answerText: existingRow.answerText,
                  isCompleted: existingRow.isCompleted,
                  updatedAt: existingRow.updatedAt.toISOString(),
                }
              : null,
            { ...incoming, userId }
          );

          await prisma.questionResponse.upsert({
            where: {
              userId_nodeId_questionId: {
                userId,
                nodeId: merged.nodeId,
                questionId: merged.questionId,
              },
            },
            create: {
              id: merged.id,
              userId,
              pathId: merged.pathId,
              nodeId: merged.nodeId,
              questionId: merged.questionId,
              questionType: merged.questionType,
              selectedOption: merged.selectedOption ?? null,
              answerText: merged.answerText ?? null,
              isCompleted: merged.isCompleted,
            },
            update: {
              questionType: merged.questionType,
              selectedOption: merged.selectedOption ?? null,
              answerText: merged.answerText ?? null,
              isCompleted: merged.isCompleted,
            },
          });
        } else if (item.entityType === "like") {
          if (item.action === "delete") {
            await prisma.likedItem.deleteMany({
              where: { id: item.entityId, userId },
            });
            continue;
          }
          const incoming = item.payload as LocalLikedItem | undefined;
          if (!incoming || deletedPathIds.has(incoming.pathId)) continue;

          const existingRow = await prisma.likedItem.findUnique({
            where: {
              userId_nodeId_blockKey: {
                userId,
                nodeId: incoming.nodeId,
                blockKey: incoming.blockKey,
              },
            },
          });

          const merged = mergeLikedItemRecord(
            existingRow
              ? {
                  id: existingRow.id,
                  userId: existingRow.userId,
                  pathId: existingRow.pathId,
                  nodeId: existingRow.nodeId,
                  blockKey: existingRow.blockKey,
                  targetType: existingRow.targetType as LikedTargetType,
                  pathTitle: existingRow.pathTitle,
                  nodeTitle: existingRow.nodeTitle,
                  sectionHeading: existingRow.sectionHeading,
                  contentText: existingRow.contentText,
                  likedAt: existingRow.likedAt.toISOString(),
                  updatedAt: existingRow.updatedAt.toISOString(),
                }
              : null,
            { ...incoming, userId }
          );

          const likedAtDate = !Number.isNaN(Date.parse(merged.likedAt))
            ? new Date(merged.likedAt)
            : new Date();

          await prisma.likedItem.upsert({
            where: {
              userId_nodeId_blockKey: {
                userId,
                nodeId: merged.nodeId,
                blockKey: merged.blockKey,
              },
            },
            create: {
              id: merged.id,
              userId,
              pathId: merged.pathId,
              nodeId: merged.nodeId,
              blockKey: merged.blockKey,
              targetType: merged.targetType,
              pathTitle: merged.pathTitle,
              nodeTitle: merged.nodeTitle,
              sectionHeading: merged.sectionHeading ?? null,
              contentText: merged.contentText,
              likedAt: likedAtDate,
            },
            update: {
              targetType: merged.targetType,
              pathTitle: merged.pathTitle,
              nodeTitle: merged.nodeTitle,
              sectionHeading: merged.sectionHeading ?? null,
              contentText: merged.contentText,
              likedAt: likedAtDate,
            },
          });
        }
      } catch (err: unknown) {
        // Safely skip orphaned FK mutations (e.g. child upsert after parent Path was deleted)
        if (isIgnorableOrphanPrismaError(err)) {
          continue;
        }
        throw err;
      }
    }
  },
};