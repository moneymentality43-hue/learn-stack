import type {
  CardStage,
  LocalConceptNode,
  LocalEpisode,
  LocalLikedItem,
  LocalNodeStatus,
  LocalPath,
  LocalQuestionResponse,
} from "@/lib/db";

const STATUS_RANK: Record<LocalNodeStatus, number> = {
  locked: 0,
  unlocked: 1,
  in_progress: 2,
  skipped: 3,
  completed: 4,
};

const STAGE_RANK: Record<CardStage, number> = {
  hook: 0,
  content: 1,
  questions: 2,
};

function isNewerOrEqual(incomingIso: string, existingIso: string): boolean {
  const inc = Date.parse(incomingIso);
  const ex = Date.parse(existingIso);
  if (Number.isNaN(inc) || Number.isNaN(ex)) {
    return incomingIso >= existingIso;
  }
  return inc >= ex;
}

export function mergePathRecord(
  existing: LocalPath | null | undefined,
  incoming: LocalPath
): LocalPath {
  if (!existing) return incoming;
  return isNewerOrEqual(incoming.updatedAt, existing.updatedAt)
    ? incoming
    : existing;
}

/**
 * EC-2 & EC-3: Timestamp comparison + monotonic status AND stage progression:
 * - `completed` / `skipped` never downgrade back to `in_progress` or `unlocked`
 * - `currentStage: "questions"` (e.g., Stage 1 & 2 read in Feed) never regresses
 *   back to `"hook"` or `"content"` unless `resetStatus: true` (`Clear & Re-Paste`).
 */
export function mergeConceptNodeRecord(
  existing: LocalConceptNode | null | undefined,
  incoming: LocalConceptNode,
  options?: { resetStatus?: boolean }
): LocalConceptNode {
  if (!existing) {
    return {
      ...incoming,
      currentStage: incoming.currentStage ?? "hook",
      currentQuestionIndex: incoming.currentQuestionIndex ?? 0,
    };
  }

  const incomingWinsTimestamp = isNewerOrEqual(
    incoming.updatedAt,
    existing.updatedAt
  );
  const base = incomingWinsTimestamp ? { ...incoming } : { ...existing };

  if (options?.resetStatus && incomingWinsTimestamp) {
    base.status = incoming.status;
    base.hasContent = incoming.hasContent;
    base.currentStage = incoming.currentStage ?? "hook";
    base.currentQuestionIndex = incoming.currentQuestionIndex ?? 0;
    base.lastParagraphIndex = incoming.lastParagraphIndex;
    return base;
  }

  const existingRank = STATUS_RANK[existing.status] ?? 0;
  const incomingRank = STATUS_RANK[incoming.status] ?? 0;
  base.status =
    incomingRank >= existingRank ? incoming.status : existing.status;

  const exStage: CardStage = existing.currentStage ?? "hook";
  const inStage: CardStage = incoming.currentStage ?? "hook";
  const exStageRank = STAGE_RANK[exStage];
  const inStageRank = STAGE_RANK[inStage];

  if (inStageRank > exStageRank) {
    base.currentStage = inStage;
    base.currentQuestionIndex = incoming.currentQuestionIndex ?? 0;
  } else if (exStageRank > inStageRank) {
    base.currentStage = exStage;
    base.currentQuestionIndex = existing.currentQuestionIndex ?? 0;
  } else {
    base.currentStage = inStage;
    base.currentQuestionIndex = Math.max(
      existing.currentQuestionIndex ?? 0,
      incoming.currentQuestionIndex ?? 0
    );
  }

  if (existing.hasContent && !incomingWinsTimestamp) {
    base.hasContent = true;
  }

  return base;
}

export function mergeEpisodeRecord(
  existing: LocalEpisode | null | undefined,
  incoming: LocalEpisode
): LocalEpisode {
  if (!existing) return incoming;
  return isNewerOrEqual(incoming.updatedAt, existing.updatedAt)
    ? incoming
    : existing;
}

export function mergeQuestionResponseRecord(
  existing: LocalQuestionResponse | null | undefined,
  incoming: LocalQuestionResponse
): LocalQuestionResponse {
  if (!existing) return incoming;
  const winner = isNewerOrEqual(incoming.updatedAt, existing.updatedAt)
    ? { ...incoming }
    : { ...existing };
  if (existing.isCompleted || incoming.isCompleted) {
    winner.isCompleted = true;
  }
  return winner;
}

export function mergeLikedItemRecord(
  existing: LocalLikedItem | null | undefined,
  incoming: LocalLikedItem
): LocalLikedItem {
  if (!existing) return incoming;
  return isNewerOrEqual(incoming.updatedAt, existing.updatedAt)
    ? incoming
    : existing;
}