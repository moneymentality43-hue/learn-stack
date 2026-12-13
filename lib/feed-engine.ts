import {
  getNodeStage,
  type LocalConceptNode,
  type LocalPath,
} from "@/lib/db";
import { pickNextLessonForPath } from "@/lib/reader-engine";

export interface FeedQueueItem {
  path: LocalPath;
  node: LocalConceptNode;
}

/**
 * UC-3 & UC-4: Builds a round-robin interleaved stream of unlocked `Ready` chapters
 * strictly across UNPAUSED Active Paths (`isPaused === false`), EXCLUDING nodes
 * whose Stage 1 & Stage 2 have already been read (`currentStage === "questions"`),
 * so Feed never repeats read concepts and defers Stage 3 cleanly to Home.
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
    const pathNodes = nodes.filter(
      (n) => n.pathId === path.id && getNodeStage(n) !== "questions"
    );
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
 * Counts how many nodes across unpaused Active Paths are waiting at Stage 3
 * (`currentStage === "questions"`) for practice in Home.
 */
export function countPendingPracticeNodesForHome(
  paths: LocalPath[],
  nodes: LocalConceptNode[]
): number {
  const activePathIds = new Set(
    paths.filter((p) => !p.isPaused).map((p) => p.id)
  );
  return nodes.filter(
    (n) =>
      activePathIds.has(n.pathId) &&
      n.hasContent &&
      n.status === "in_progress" &&
      getNodeStage(n) === "questions"
  ).length;
}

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

  for (let offset = 1; offset < queue.length; offset++) {
    const candidate = queue.at((currentIdx + offset) % queue.length)!;
    if (candidate.path.id !== currentItem.path.id) {
      return { next: candidate, onlyOneAvailable: false };
    }
  }

  const sibling = queue.at((currentIdx + 1) % queue.length) ?? null;
  return { next: sibling, onlyOneAvailable: false };
}