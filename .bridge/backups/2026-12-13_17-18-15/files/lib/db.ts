import Dexie, { type EntityTable } from "dexie";

export type LocalNodeStatus =
  | "locked"
  | "unlocked"
  | "in_progress"
  | "completed"
  | "skipped";

export type CardStage = "hook" | "content" | "questions";

export interface LocalPath {
  id: string;
  userId: string;
  title: string;
  targetOutcome: string;
  baselineGk: string[];
  isPaused: boolean;
  lastActiveNodeId?: string | null;
  updatedAt: string;
}

export interface LocalConceptNode {
  id: string;
  nodeKey: string;
  userId: string;
  pathId: string;
  microTitle: string;
  coreConcept: string;
  intrigueQuestion: string;
  prerequisites: string[];
  status: LocalNodeStatus;
  hasContent: boolean;
  currentStage?: CardStage;
  currentQuestionIndex?: number;
  lastParagraphIndex: number;
  updatedAt: string;
}

export interface ClosingCheck {
  question: string;
  options: string[];
  correctIndex: number;
}

export interface AbMisconceptionQuestion {
  id: string;
  type: "ab_misconception";
  prompt: string;
  optionA: string;
  rationaleA: string;
  optionB: string;
  rationaleB: string;
  correctOption: "A" | "B";
}

export interface ComplexApplicationQuestion {
  id: string;
  type: "complex_application";
  prompt: string;
  keyConsiderations?: string | null;
}

export type Stage3Question =
  | AbMisconceptionQuestion
  | ComplexApplicationQuestion;

export interface LocalEpisode {
  nodeId: string;
  userId: string;
  pathId: string;
  gkNotes: string[];
  bodyMarkdown: string;
  twistType?: string | null;
  twistCallout?: string | null;
  closingCheck?: ClosingCheck | null;
  questions?: Stage3Question[];
  wordCount: number;
  updatedAt: string;
}

export interface LocalQuestionResponse {
  id: string;
  userId: string;
  pathId: string;
  nodeId: string;
  questionId: string;
  questionType: "ab_misconception" | "complex_application";
  selectedOption?: "A" | "B" | null;
  answerText?: string | null;
  isCompleted: boolean;
  updatedAt: string;
}

export type LikedTargetType =
  | "hook_question"
  | "content_section"
  | "expert_insight"
  | "stage3_question"
  | "visual_diagram";

export interface LocalLikedItem {
  id: string;
  userId: string;
  pathId: string;
  nodeId: string;
  blockKey: string;
  targetType: LikedTargetType;
  pathTitle: string;
  nodeTitle: string;
  sectionHeading?: string | null;
  contentText: string;
  likedAt: string;
  updatedAt: string;
}

export interface ReaderSettings {
  id: string;
  theme: "system" | "parchment" | "midnight";
  fontFamily: "literata" | "merriweather" | "inter" | "atkinson";
  enableClosingQA: boolean;
  lastTab: "plan" | "home" | "feed";
  lastSyncAt?: string | null;
}

export type SyncEntityType = "path" | "node" | "episode" | "response" | "like";

export interface SyncOutboxItem {
  id: string;
  entityType: SyncEntityType;
  entityId: string;
  action: "upsert" | "delete";
  resetStatus?: boolean;
  payload?:
    | LocalPath
    | LocalConceptNode
    | LocalEpisode
    | LocalQuestionResponse
    | LocalLikedItem;
  updatedAt: string;
}

class ScrollLearnDB extends Dexie {
  paths!: EntityTable<LocalPath, "id">;
  conceptNodes!: EntityTable<LocalConceptNode, "id">;
  episodes!: EntityTable<LocalEpisode, "nodeId">;
  questionResponses!: EntityTable<LocalQuestionResponse, "id">;
  likedItems!: EntityTable<LocalLikedItem, "id">;
  settings!: EntityTable<ReaderSettings, "id">;
  outbox!: EntityTable<SyncOutboxItem, "id">;

  constructor() {
    super("ScrollLearnDB");
    this.version(1).stores({
      paths: "id, userId, isPaused, updatedAt",
      conceptNodes:
        "id, &[pathId+nodeKey], pathId, status, hasContent, [pathId+status]",
      episodes: "nodeId, pathId, updatedAt",
      settings: "id",
    });
    this.version(2).stores({
      paths: "id, userId, isPaused, updatedAt",
      conceptNodes:
        "id, &[pathId+nodeKey], pathId, status, hasContent, [pathId+status]",
      episodes: "nodeId, pathId, updatedAt",
      settings: "id",
      outbox: "id, entityType, entityId, updatedAt",
    });
    this.version(3).stores({
      paths: "id, userId, isPaused, updatedAt",
      conceptNodes:
        "id, &[pathId+nodeKey], userId, pathId, status, hasContent, [pathId+status]",
      episodes: "nodeId, userId, pathId, updatedAt",
      settings: "id",
      outbox: "id, entityType, entityId, updatedAt",
    });
    this.version(4).stores({
      paths: "id, userId, isPaused, updatedAt",
      conceptNodes:
        "id, &[pathId+nodeKey], userId, pathId, status, currentStage, hasContent, [pathId+status]",
      episodes: "nodeId, userId, pathId, updatedAt",
      questionResponses:
        "id, &[userId+nodeId+questionId], userId, nodeId, pathId, updatedAt",
      likedItems:
        "id, &[userId+nodeId+blockKey], userId, pathId, nodeId, likedAt, [userId+likedAt]",
      settings: "id",
      outbox: "id, entityType, entityId, updatedAt",
    });
  }
}

export const db = new ScrollLearnDB();

export function getNodeStage(
  node: Pick<LocalConceptNode, "currentStage">
): CardStage {
  return node.currentStage ?? "hook";
}

export function getNodeQuestionIndex(
  node: Pick<LocalConceptNode, "currentQuestionIndex">
): number {
  return typeof node.currentQuestionIndex === "number" &&
    node.currentQuestionIndex >= 0
    ? node.currentQuestionIndex
    : 0;
}

export function normalizeEpisodeQuestions(
  episode: Pick<LocalEpisode, "questions" | "closingCheck">
): Stage3Question[] {
  if (Array.isArray(episode.questions) && episode.questions.length > 0) {
    return episode.questions.slice(0, 4);
  }

  if (episode.closingCheck && episode.closingCheck.options.length >= 2) {
    const cc = episode.closingCheck;
    const correctIdx =
      cc.correctIndex >= 0 && cc.correctIndex < cc.options.length
        ? cc.correctIndex
        : 0;
    const wrongIdx = correctIdx === 0 ? 1 : 0;
    const isACorrect = correctIdx === 0;
    const optA = isACorrect
      ? (cc.options.at(correctIdx) ?? "")
      : (cc.options.at(wrongIdx) ?? "");
    const optB = isACorrect
      ? (cc.options.at(wrongIdx) ?? "")
      : (cc.options.at(correctIdx) ?? "");

    return [
      {
        id: "q1",
        type: "ab_misconception",
        prompt: cc.question,
        optionA: optA,
        rationaleA: isACorrect
          ? "Correct — this directly reflects the core mechanism explained in the module."
          : "Common misconception — review how the underlying constraint operates in practice.",
        optionB: optB,
        rationaleB: !isACorrect
          ? "Correct — this directly reflects the core mechanism explained in the module."
          : "Common misconception — review how the underlying constraint operates in practice.",
        correctOption: isACorrect ? "A" : "B",
      },
    ];
  }

  return [];
}

/**
 * Recomputes DAG unlock states for a Path:
 * 1. Unlocks any `locked` node whose prerequisites are all `completed` or `skipped`.
 * 2. Re-locks any untouched `unlocked` child node (`hook` stage, `0` scroll) if
 *    a prerequisite was marked Unread (`unlocked`), keeping DAG dependencies consistent.
 */
export async function recomputePathUnlocks(
  pathId: string
): Promise<LocalConceptNode[]> {
  const nodes = await db.conceptNodes.where("pathId").equals(pathId).toArray();
  const doneKeys = new Set(
    nodes
      .filter((n) => n.status === "completed" || n.status === "skipped")
      .map((n) => n.nodeKey)
  );

  const now = new Date().toISOString();
  const mutatedNodes: LocalConceptNode[] = [];

  for (const node of nodes) {
    const allPrereqsMet = node.prerequisites.every((reqKey) =>
      doneKeys.has(reqKey)
    );

    if (node.status === "locked" && allPrereqsMet) {
      mutatedNodes.push({
        ...node,
        status: "unlocked",
        currentStage: node.currentStage ?? "hook",
        currentQuestionIndex: node.currentQuestionIndex ?? 0,
        updatedAt: now,
      });
    } else if (
      node.status === "unlocked" &&
      node.prerequisites.length > 0 &&
      !allPrereqsMet &&
      (node.currentStage ?? "hook") === "hook" &&
      node.lastParagraphIndex === 0
    ) {
      mutatedNodes.push({
        ...node,
        status: "locked",
        updatedAt: now,
      });
    }
  }

  if (mutatedNodes.length > 0) {
    await db.conceptNodes.bulkPut(mutatedNodes);
  }

  return mutatedNodes;
}