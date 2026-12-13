import type { LocalConceptNode, LocalPath } from "@/lib/db";
import { pickNextLessonForPath } from "@/lib/reader-engine";

export interface FeedQueueItem {
  path: LocalPath;
  node: LocalConceptNode;
}

/**
 * UC-1 & EC-1: Builds a round-robin interleaved stream of unlocked `Ready` chapters
 * strictly across UNPAUSED Active Paths (`isPaused === false`), obeying each Path's
 * topological DAG locks so locked child nodes never leak into the Feed.
 */
export function buildInterleavedFeedQueue(
  paths: LocalPath[],
  nodes: LocalConceptNode[]
): FeedQueueItem[] {
  const activePaths = paths
    .filter((p) => !p.isPaused)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  if (activePaths.length === 0) return [];

  const buckets: FeedQueueItem[][] = [];

  for (const path of activePaths) {
    const pathNodes = nodes.filter((n) => n.pathId === path.id);
    const { unlockedReadySiblings } = pickNextLessonForPath(pathNodes);
    if (unlockedReadySiblings.length > 0) {
      buckets.push(
        unlockedReadySiblings.map((node) => ({
          path,
          node,
        }))
      );
    }
  }

  const interleaved: FeedQueueItem[] = [];
  let depth = 0;
  let addedAtDepth = true;

  while (addedAtDepth) {
    addedAtDepth = false;
    for (const bucket of buckets) {
      const candidate = bucket.at(depth);
      if (candidate) {
        interleaved.push(candidate);
        addedAtDepth = true;
      }
    }
    depth++;
  }

  return interleaved;
}

/**
 * UC-2 & EC-2: Swaps to a different unlocked lesson hook when the user taps
 * `Skip Hook` or swipes horizontally on the Intrigue Header—preferring a different
 * Active Path first for maximum novelty, or cycling parallel siblings within 1 Path.
 */
export function pickNextHookAfterSkip(params: {
  queue: FeedQueueItem[];
  currentNodeId: string | null;
}): {
  next: FeedQueueItem | null;
  onlyOneAvailable: boolean;
} {
  const { queue, currentNodeId } = params;
  if (queue.length === 0) {
    return { next: null, onlyOneAvailable: false };
  }

  if (queue.length === 1) {
    return { next: queue.at(0) ?? null, onlyOneAvailable: true };
  }

  const currentIdx = queue.findIndex((item) => item.node.id === currentNodeId);
  if (currentIdx === -1) {
    return { next: queue.at(0) ?? null, onlyOneAvailable: false };
  }

  const currentItem = queue.at(currentIdx)!;

  // First pass: look cyclically for an unlocked chapter from a DIFFERENT Active Path
  for (let offset = 1; offset < queue.length; offset++) {
    const candidate = queue.at((currentIdx + offset) % queue.length)!;
    if (candidate.path.id !== currentItem.path.id) {
      return { next: candidate, onlyOneAvailable: false };
    }
  }

  // Second pass (EC-2): only 1 Active Path has ready items -> cycle parallel sibling nodes
  const sibling = queue.at((currentIdx + 1) % queue.length) ?? null;
  return { next: sibling, onlyOneAvailable: false };
}