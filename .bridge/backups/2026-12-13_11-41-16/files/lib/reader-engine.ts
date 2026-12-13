import type { LocalConceptNode, LocalPath } from "@/lib/db";
import { computeDownstreamCounts } from "@/lib/llm-pipeline";

export type StoryBlock =
  | { type: "heading"; text: string }
  | { type: "paragraph"; text: string; paragraphIndex: number };

export interface NextLessonSelection {
  primary: LocalConceptNode | null;
  unlockedReadySiblings: LocalConceptNode[];
  unlockedNeedsContentCount: number;
}

/**
 * UC-2: Picks the exact next lesson to open when clicking a Path on Home.
 * Priority:
 * 1. Explicit `preferredNodeId` if it is currently unlocked/in_progress & hasContent
 * 2. Any `in_progress` node with `hasContent === true` (most recently updated first)
 * 3. `unlocked` node with `hasContent === true` that unlocks the MOST downstream child nodes
 * 4. Deterministic tie-break by `nodeKey`
 */
export function pickNextLessonForPath(
  nodes: LocalConceptNode[],
  preferredNodeId?: string | null
): NextLessonSelection {
  const downstream = computeDownstreamCounts(nodes);

  const unlockedAll = nodes.filter(
    (n) => n.status === "unlocked" || n.status === "in_progress"
  );
  const unlockedNeedsContentCount = unlockedAll.filter(
    (n) => !n.hasContent
  ).length;

  const unlockedReadySiblings = unlockedAll
    .filter((n) => n.hasContent)
    .sort((a, b) => {
      const aInProg = a.status === "in_progress" ? 1 : 0;
      const bInProg = b.status === "in_progress" ? 1 : 0;
      if (aInProg !== bInProg) return bInProg - aInProg;

      if (aInProg && bInProg && a.updatedAt !== b.updatedAt) {
        return b.updatedAt.localeCompare(a.updatedAt);
      }

      const downDiff =
        (downstream.get(b.nodeKey) ?? 0) - (downstream.get(a.nodeKey) ?? 0);
      if (downDiff !== 0) return downDiff;

      return a.nodeKey.localeCompare(b.nodeKey);
    });

  const explicit = preferredNodeId
    ? unlockedReadySiblings.find((n) => n.id === preferredNodeId)
    : undefined;

  return {
    primary: explicit ?? unlockedReadySiblings.at(0) ?? null,
    unlockedReadySiblings,
    unlockedNeedsContentCount,
  };
}

/**
 * UC-1: Finds the best "Resume Last Read" candidate across all unpaused Active Paths.
 */
export function findResumeCandidate(
  paths: LocalPath[],
  nodes: LocalConceptNode[]
): { path: LocalPath; node: LocalConceptNode } | null {
  const activePathMap = new Map(
    paths.filter((p) => !p.isPaused).map((p) => [p.id, p])
  );

  const candidates = nodes
    .filter(
      (n) =>
        activePathMap.has(n.pathId) &&
        n.hasContent &&
        (n.status === "in_progress" ||
          (n.status === "unlocked" && n.lastParagraphIndex > 0))
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const topNode = candidates.at(0);
  if (!topNode) return null;
  const parentPath = activePathMap.get(topNode.pathId);
  if (!parentPath) return null;

  return { path: parentPath, node: topNode };
}

/**
 * EC-3: Strips accidental half-word Bionic bolding (e.g. `**ba**sic` -> `basic`)
 * while preserving genuine full-word or multi-word `**semantic phrases**`.
 */
export function sanitizeAntiBionicBold(markdown: string): string {
  return markdown
    .replace(/\*\*([A-Za-z]+)\*\*([A-Za-z]+)/g, "$1$2")
    .replace(/([A-Za-z]+)\*\*([A-Za-z]+)\*\*/g, "$1$2");
}

/**
 * Parses Light-Novel markdown into structured `### Sub-Topic Headings` and
 * sequentially indexed paragraphs (`paragraphIndex: 0, 1, 2...`).
 */
export function parseStoryBlocks(bodyMarkdown: string): StoryBlock[] {
  const sanitized = sanitizeAntiBionicBold(bodyMarkdown).trim();
  if (!sanitized) return [];

  const rawBlocks = sanitized.split(/\n\s*\n/);
  const result: StoryBlock[] = [];
  let paragraphCounter = 0;

  for (const rawBlock of rawBlocks) {
    const lines = rawBlock
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) continue;

    let paragraphBuffer: string[] = [];
    const flushBuffer = () => {
      if (paragraphBuffer.length > 0) {
        result.push({
          type: "paragraph",
          text: paragraphBuffer.join(" "),
          paragraphIndex: paragraphCounter++,
        });
        paragraphBuffer = [];
      }
    };

    for (const line of lines) {
      const headingMatch = line.match(/^#{2,4}\s+(.+)$/);
      if (headingMatch) {
        flushBuffer();
        const [, headingText] = headingMatch;
        if (headingText) {
          result.push({ type: "heading", text: headingText.trim() });
        }
      } else {
        paragraphBuffer.push(line);
      }
    }

    flushBuffer();
  }

  return result;
}

/**
 * UC-4 & EC-1: Evaluates implicit scroll completion when Closing Q&A is OFF.
 * Requires >=90% scroll depth AND >=45s reading dwell to auto-complete;
 * fast-skimming (<45s) shows a manual confirmation button instead of false completion.
 */
export function evaluateImplicitScrollCompletion(params: {
  enableClosingQA: boolean;
  scrollProgressRatio: number;
  dwellSeconds: number;
  alreadyCompleted: boolean;
  minDwellSeconds?: number;
  minScrollRatio?: number;
}): {
  shouldAutoComplete: boolean;
  showManualFastSkimPrompt: boolean;
} {
  const {
    enableClosingQA,
    scrollProgressRatio,
    dwellSeconds,
    alreadyCompleted,
    minDwellSeconds = 45,
    minScrollRatio = 0.9,
  } = params;

  if (alreadyCompleted || enableClosingQA) {
    return { shouldAutoComplete: false, showManualFastSkimPrompt: false };
  }

  if (scrollProgressRatio >= minScrollRatio) {
    if (dwellSeconds >= minDwellSeconds) {
      return { shouldAutoComplete: true, showManualFastSkimPrompt: false };
    }
    return { shouldAutoComplete: false, showManualFastSkimPrompt: true };
  }

  return { shouldAutoComplete: false, showManualFastSkimPrompt: false };
}

/**
 * UC-3: Maps 0..1 scroll progress into 3 spatial milestones ([0..100, 0..100, 0..100]).
 */
export function computeThreeSegmentProgress(
  scrollRatio: number
): [number, number, number] {
  const clamped = Math.max(0, Math.min(1, scrollRatio));
  const seg1 = Math.min(100, Math.round((clamped / (1 / 3)) * 100));
  const seg2 =
    clamped <= 1 / 3
      ? 0
      : Math.min(100, Math.round(((clamped - 1 / 3) / (1 / 3)) * 100));
  const seg3 =
    clamped <= 2 / 3
      ? 0
      : Math.min(100, Math.round(((clamped - 2 / 3) / (1 / 3)) * 100));
  return [seg1, seg2, seg3];
}