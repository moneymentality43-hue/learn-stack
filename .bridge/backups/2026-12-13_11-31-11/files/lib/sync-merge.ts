import type {
  LocalConceptNode,
  LocalEpisode,
  LocalNodeStatus,
  LocalPath,
} from "@/lib/db";

const STATUS_RANK: Record<LocalNodeStatus, number> = {
  locked: 0,
  unlocked: 1,
  in_progress: 2,
  skipped: 3,
  completed: 4,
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
 * EC-2: Timestamp comparison + monotonic status progression (`completed` / `skipped`
 * never downgrade to `in_progress` or `unlocked` unless `resetStatus` is explicitly true).
 */
export function mergeConceptNodeRecord(
  existing: LocalConceptNode | null | undefined,
  incoming: LocalConceptNode,
  options?: { resetStatus?: boolean }
): LocalConceptNode {
  if (!existing) return incoming;

  const incomingWinsTimestamp = isNewerOrEqual(
    incoming.updatedAt,
    existing.updatedAt
  );
  const base = incomingWinsTimestamp ? { ...incoming } : { ...existing };

  if (options?.resetStatus && incomingWinsTimestamp) {
    base.status = incoming.status;
    base.hasContent = incoming.hasContent;
    base.lastParagraphIndex = incoming.lastParagraphIndex;
    return base;
  }

  const existingRank = STATUS_RANK[existing.status] ?? 0;
  const incomingRank = STATUS_RANK[incoming.status] ?? 0;
  base.status =
    incomingRank >= existingRank ? incoming.status : existing.status;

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