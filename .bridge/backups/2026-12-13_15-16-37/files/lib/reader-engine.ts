import type { LocalConceptNode, LocalPath } from "@/lib/db";
import { getNodeStage } from "@/lib/db";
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
 * UC-1: Picks the exact next module to open when clicking a Path on Home.
 * Priority:
 * 1. Explicit `preferredNodeId` if currently unlocked/in_progress & hasContent
 * 2. Nodes sitting at `currentStage === "questions"` (e.g., Stage 1 & 2 already read in Feed!)
 * 3. Other `in_progress` nodes (most recently updated first)
 * 4. `unlocked` node with `hasContent === true` that unlocks the MOST downstream child nodes
 * 5. Deterministic tie-break by `nodeKey`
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
      const aPendingQ = getNodeStage(a) === "questions" ? 1 : 0;
      const bPendingQ = getNodeStage(b) === "questions" ? 1 : 0;
      if (aPendingQ !== bPendingQ) return bPendingQ - aPendingQ;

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
 * Finds the best "Resume Last Read / Practice" candidate across all unpaused Active Paths.
 */
export function findResumeCandidate(
  paths: LocalPath[],
  nodes: LocalConceptNode[]
): { path: LocalPath; node: LocalConceptNode; stageLabel: string } | null {
  const activePathMap = new Map(
    paths.filter((p) => !p.isPaused).map((p) => [p.id, p])
  );

  const candidates = nodes
    .filter((n) => {
      if (!activePathMap.has(n.pathId) || !n.hasContent) return false;
      const stage = getNodeStage(n);
      return (
        n.status === "in_progress" ||
        stage === "questions" ||
        stage === "content" ||
        (n.status === "unlocked" && n.lastParagraphIndex > 0)
      );
    })
    .sort((a, b) => {
      const aQ = getNodeStage(a) === "questions" ? 1 : 0;
      const bQ = getNodeStage(b) === "questions" ? 1 : 0;
      if (aQ !== bQ) return bQ - aQ;
      return b.updatedAt.localeCompare(a.updatedAt);
    });

  const topNode = candidates.at(0);
  if (!topNode) return null;
  const parentPath = activePathMap.get(topNode.pathId);
  if (!parentPath) return null;

  const stage = getNodeStage(topNode);
  const stageLabel =
    stage === "questions"
      ? `Pending Practice · Q${(topNode.currentQuestionIndex ?? 0) + 1}`
      : stage === "content"
        ? `Concept · Paragraph ${topNode.lastParagraphIndex + 1}`
        : "Curiosity Question";

  return { path: parentPath, node: topNode, stageLabel };
}

export function sanitizeAntiBionicBold(markdown: string): string {
  return markdown
    .replace(/\*\*([A-Za-z]+)\*\*([A-Za-z]+)/g, "$1$2")
    .replace(/([A-Za-z]+)\*\*([A-Za-z]+)\*\*/g, "$1$2");
}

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