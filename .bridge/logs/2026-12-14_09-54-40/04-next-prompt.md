<execution_report run_id="2026-12-14_09-54-40" repo_name="scroll-novel-learn" repo_id="ec7cfdd4" rolled_back="true">
  <rollback_notice>
    One or more file operations failed. ALL file changes from this turn were atomically rolled back and all terminal commands were skipped.
    Reverted items:
    - RESTORED: prompt/stage2-episode.ts
    - RESTORED: components/TranceReader.tsx
    - RESTORED: components/CardDeckReader.tsx
    - RESTORED: components/FeedStream.tsx
    - RESTORED: tests/visual-dsl-and-parser.test.ts
    Please inspect the errors below and send a corrected patch.
  </rollback_notice>

  <applied_files>
    - UPDATED -> ROLLED BACK: prompt/stage2-episode.ts
    - FAILED (Patch block #1 failed: SEARCH snippet not found in file.): lib/reader-engine.ts
    - PATCHED -> ROLLED BACK: components/TranceReader.tsx
    - PATCHED -> ROLLED BACK: components/CardDeckReader.tsx
    - PATCHED -> ROLLED BACK: components/FeedStream.tsx
    - PATCHED -> ROLLED BACK: tests/visual-dsl-and-parser.test.ts
  </applied_files>

  <command_results>
    <command cmd="npm test &amp;&amp; npx tsc --noEmit &amp;&amp; npm run lint" cwd="." status="skipped" exit_code="skipped" duration_ms="0">
      (skipped because file changes failed and were rolled back)
    </command>
  </command_results>

  <requested_files>
    <file path="lib/reader-engine.ts" lines="256">
import type { LocalConceptNode, LocalPath } from "@/lib/db";
import { getNodeStage } from "@/lib/db";
import { computeDownstreamCounts } from "@/lib/llm-pipeline";
import {
  parseAndValidateVisualSpec,
  type VisualSpec,
} from "@/lib/visual-schema";

export type StoryBlock =
  | { type: "heading"; text: string }
  | { type: "paragraph"; text: string; paragraphIndex: number };

export type VisualStoryBlock =
  | StoryBlock
  | { type: "visual"; spec: VisualSpec; visualIndex: number };

export interface NextLessonSelection {
  primary: LocalConceptNode | null;
  unlockedReadySiblings: LocalConceptNode[];
  unlockedNeedsContentCount: number;
}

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

function appendProseChunkBlocks(
  proseChunk: string,
  target: VisualStoryBlock[],
  counters: { paragraphIndex: number }
): void {
  const sanitized = sanitizeAntiBionicBold(proseChunk).trim();
  if (!sanitized) return;

  const rawBlocks = sanitized.split(/\n\s*\n/);

  for (const rawBlock of rawBlocks) {
    const lines = rawBlock
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) continue;

    let paragraphBuffer: string[] = [];
    const flushBuffer = () => {
      if (paragraphBuffer.length > 0) {
        target.push({
          type: "paragraph",
          text: paragraphBuffer.join(" "),
          paragraphIndex: counters.paragraphIndex++,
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
          target.push({ type: "heading", text: headingText.trim() });
        }
      } else {
        paragraphBuffer.push(line);
      }
    }

    flushBuffer();
  }
}

export function parseVisualStoryBlocks(
  bodyMarkdown: string
): VisualStoryBlock[] {
  if (!bodyMarkdown || !bodyMarkdown.trim()) return [];

  const result: VisualStoryBlock[] = [];
  const counters = { paragraphIndex: 0 };
  let visualCounter = 0;

  const visualRegex = /:::visual\b[^\n]*\n([\s\S]*?):::/gi;
  let cursor = 0;
  let match: RegExpExecArray | null;

  while ((match = visualRegex.exec(bodyMarkdown)) !== null) {
    const precedingProse = bodyMarkdown.slice(cursor, match.index);
    appendProseChunkBlocks(precedingProse, result, counters);

    const [, rawVisualJson] = match;
    if (rawVisualJson) {
      const spec = parseAndValidateVisualSpec(rawVisualJson);
      if (spec) {
        result.push({
          type: "visual",
          spec,
          visualIndex: visualCounter++,
        });
      }
    }

    cursor = match.index + match[0].length;
  }

  const trailingProse = bodyMarkdown.slice(cursor);
  appendProseChunkBlocks(trailingProse, result, counters);

  return result;
}

export function parseStoryBlocks(bodyMarkdown: string): StoryBlock[] {
  return parseVisualStoryBlocks(bodyMarkdown).filter(
    (b): b is StoryBlock => b.type !== "visual"
  );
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
    </file>
  </requested_files>
</execution_report>
