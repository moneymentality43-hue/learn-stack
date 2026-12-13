import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type {
  ClosingCheck,
  LocalConceptNode,
  LocalEpisode,
  LocalNodeStatus,
  LocalPath,
  SyncOutboxItem,
} from "@/lib/db";
import {
  mergeConceptNodeRecord,
  mergeEpisodeRecord,
  mergePathRecord,
} from "@/lib/sync-merge";

export interface SyncDeltaResult {
  serverTime: string;
  paths: LocalPath[];
  nodes: LocalConceptNode[];
  episodes: LocalEpisode[];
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

export const prismaSyncStore: SyncStore = {
  async pullDelta(userId, sinceIso) {
    const serverTime = new Date().toISOString();
    const sinceDate =
      sinceIso && !Number.isNaN(Date.parse(sinceIso))
        ? new Date(sinceIso)
        : undefined;

    const dateFilter = sinceDate ? { gt: sinceDate } : undefined;

    const [dbPaths, dbNodes, dbEpisodes] = await Promise.all([
      prisma.path.findMany({
        where: { userId, ...(dateFilter ? { updatedAt: dateFilter } : {}) },
      }),
      prisma.conceptNode.findMany({
        where: { userId, ...(dateFilter ? { updatedAt: dateFilter } : {}) },
      }),
      prisma.episode.findMany({
        where: { userId, ...(dateFilter ? { updatedAt: dateFilter } : {}) },
      }),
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
        wordCount: ep.wordCount,
        updatedAt: ep.updatedAt.toISOString(),
      })),
    };
  },

  async applyMutations(userId, mutations) {
    const orderRank = { path: 0, node: 1, episode: 2 };
    const sorted = [...mutations].sort(
      (a, b) => orderRank[a.entityType] - orderRank[b.entityType]
    );

    for (const item of sorted) {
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
        if (!incoming) continue;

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
            lastParagraphIndex: merged.lastParagraphIndex,
          },
          update: {
            microTitle: merged.microTitle,
            coreConcept: merged.coreConcept,
            intrigueQuestion: merged.intrigueQuestion,
            prerequisites: merged.prerequisites,
            status: merged.status,
            hasContent: merged.hasContent,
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
        if (!incoming) continue;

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
                wordCount: existingRow.wordCount,
                updatedAt: existingRow.updatedAt.toISOString(),
              }
            : null,
          { ...incoming, userId }
        );

        const prismaCheckJson = toPrismaClosingCheckJson(merged.closingCheck);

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
            wordCount: merged.wordCount,
          },
          update: {
            gkNotes: merged.gkNotes,
            bodyMarkdown: merged.bodyMarkdown,
            twistType: merged.twistType ?? null,
            twistCallout: merged.twistCallout ?? null,
            closingCheck: prismaCheckJson,
            wordCount: merged.wordCount,
          },
        });
      }
    }
  },
};