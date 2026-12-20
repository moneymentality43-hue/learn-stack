import type { LocalConceptNode, LocalPath } from "@/lib/db";
import { getNodeStage } from "@/lib/db";
import { computeDownstreamCounts } from "@/lib/llm-pipeline";
import { repairBrokenOrderedMarkers } from "@/lib/clipboard-markdown";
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
    .replace(/\*\*([A-Za-z]+)\*\*([A-Za-z]+)/g, "$1\$2")
    .replace(/([A-Za-z]+)\*\*([A-Za-z]+)\*\*/g, "$1\$2")
    .replace(/\\\*([^\s*][^*\n]*?)\\\*/g, "*\$1*");
}

const BULLET_MARKER_RE = /^(?:[-*•◦▪])\s+/;
const ORDERED_MARKER_RE = /^(?:\d+|NaN)[.)]\s+/;

function cleanHeadingText(raw: string): string {
  return raw
    .trim()
    .replace(/^\*\*([^*]+)\*\*$/, "\$1")
    .trim();
}

function getIndentWidth(rawLine: string): number {
  const match = rawLine.match(/^[ \t]*/);
  const ws = match?.at(0) ?? "";
  return ws.replace(/\t/g, "  ").length;
}

function appendProseChunkBlocks(
  proseChunk: string,
  target: VisualStoryBlock[],
  counters: { paragraphIndex: number }
): void {
  const repaired = repairBrokenOrderedMarkers(proseChunk);
  const sanitized = sanitizeAntiBionicBold(repaired);
  if (!sanitized.trim()) return;

  const rawLines = sanitized.replace(/\r\n/g, "\n").split("\n");
  const emitParagraph = (text: string) => {
    const cleaned = text.trimEnd();
    if (!cleaned.trim()) return;
    target.push({
      type: "paragraph",
      text: cleaned,
      paragraphIndex: counters.paragraphIndex++,
    });
  };

  let idx = 0;
  let proseBuffer: string[] = [];

  const flushProse = () => {
    if (proseBuffer.length > 0) {
      emitParagraph(proseBuffer.join(" "));
      proseBuffer = [];
    }
  };

  while (idx < rawLines.length) {
    const rawLine = rawLines.at(idx) ?? "";
    const trimmed = rawLine.trim();

    if (!trimmed || /^Export to Sheets$/i.test(trimmed)) {
      flushProse();
      idx++;
      continue;
    }

    if (trimmed.startsWith("```")) {
      flushProse();
      const codeLines: string[] = [trimmed];
      idx++;
      while (idx < rawLines.length) {
        const nextRaw = rawLines.at(idx) ?? "";
        codeLines.push(nextRaw);
        idx++;
        if (nextRaw.trim().startsWith("```")) {
          break;
        }
      }
      emitParagraph(codeLines.join("\n"));
      continue;
    }

    if (trimmed.startsWith("\$\$")) {
      flushProse();
      if (trimmed.length > 4 && trimmed.endsWith("\$\$")) {
        emitParagraph(trimmed);
        idx++;
        continue;
      }
      const mathLines: string[] = [trimmed];
      idx++;
      while (idx < rawLines.length) {
        const nextTrim = (rawLines.at(idx) ?? "").trim();
        mathLines.push(nextTrim);
        idx++;
        if (nextTrim.endsWith("\$\$")) {
          break;
        }
      }
      emitParagraph(mathLines.join("\n"));
      continue;
    }

    if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      flushProse();
      emitParagraph("---");
      idx++;
      continue;
    }

    const headingMatch = trimmed.match(/^#{1,6}\s+(.+)$/);
    if (headingMatch) {
      flushProse();
      const headingText = cleanHeadingText(headingMatch.at(1) ?? "");
      if (headingText) {
        target.push({ type: "heading", text: headingText });
      }
      idx++;
      continue;
    }

    const standaloneBoldMatch = trimmed.match(/^\*\*([^*\n]{2,90})\*\*$/);
    if (standaloneBoldMatch) {
      const candidate = (standaloneBoldMatch.at(1) ?? "").trim();
      if (candidate && !/[.!?:]$/.test(candidate)) {
        flushProse();
        target.push({ type: "heading", text: candidate });
        idx++;
        continue;
      }
    }

    if (/^\|.*\|$/.test(trimmed)) {
      flushProse();
      const tableLines: string[] = [];
      while (idx < rawLines.length) {
        const tLine = (rawLines.at(idx) ?? "").trim();
        if (/^\|.*\|$/.test(tLine)) {
          tableLines.push(tLine);
          idx++;
        } else {
          break;
        }
      }
      emitParagraph(tableLines.join("\n"));
      continue;
    }

    if (/^>\s?/.test(trimmed)) {
      flushProse();
      const quoteLines: string[] = [];
      while (idx < rawLines.length) {
        const qLine = (rawLines.at(idx) ?? "").trim();
        if (/^>\s?/.test(qLine)) {
          quoteLines.push(qLine);
          idx++;
        } else {
          break;
        }
      }
      emitParagraph(quoteLines.join("\n"));
      continue;
    }

    const isTopBullet = BULLET_MARKER_RE.test(trimmed);
    const isTopOrdered = ORDERED_MARKER_RE.test(trimmed);
    if (isTopBullet || isTopOrdered) {
      flushProse();
      const rootKind: "bullet" | "ordered" = isTopBullet ? "bullet" : "ordered";
      const listLines: string[] = [];
      let inIndentedMath = false;

      while (idx < rawLines.length) {
        const curRaw = rawLines.at(idx) ?? "";
        const curTrim = curRaw.trim();
        const curIndent = getIndentWidth(curRaw);

        if (inIndentedMath) {
          listLines.push(`  ${curTrim}`);
          idx++;
          if (curTrim.endsWith("\$\$")) {
            inIndentedMath = false;
          }
          continue;
        }

        if (!curTrim) {
          let look = idx + 1;
          while (
            look < rawLines.length &&
            !(rawLines.at(look) ?? "").trim()
          ) {
            look++;
          }
          const nextRaw = rawLines.at(look) ?? "";
          const nextTrim = nextRaw.trim();
          const nextIndent = getIndentWidth(nextRaw);
          const nextIsBullet = BULLET_MARKER_RE.test(nextTrim);
          const nextIsOrdered = ORDERED_MARKER_RE.test(nextTrim);

          const continuesSameRootList =
            (rootKind === "bullet" && nextIsBullet && nextIndent < 2) ||
            (rootKind === "ordered" && nextIsOrdered && nextIndent < 2);
          const continuesIndentedChild =
            nextIndent >= 2 &&
            (nextIsBullet ||
              nextIsOrdered ||
              (!/^#{1,6}\s+/.test(nextTrim) && !nextTrim.startsWith(":::")));

          if (continuesSameRootList || continuesIndentedChild) {
            if (continuesIndentedChild && !nextIsBullet && !nextIsOrdered) {
              listLines.push("  ");
            }
            idx = look;
            continue;
          }
          break;
        }

        const curIsBullet = BULLET_MARKER_RE.test(curTrim);
        const curIsOrdered = ORDERED_MARKER_RE.test(curTrim);

        if (curIndent >= 2) {
          const normalizedIndent = "  ".repeat(
            Math.min(3, Math.max(1, Math.floor(curIndent / 2)))
          );
          listLines.push(`${normalizedIndent}${curTrim}`);
          if (
            curTrim.startsWith("\$\$") &&
            !(curTrim.length > 4 && curTrim.endsWith("\$\$"))
          ) {
            inIndentedMath = true;
          }
          idx++;
          continue;
        }

        if (
          (rootKind === "bullet" && curIsBullet) ||
          (rootKind === "ordered" && curIsOrdered)
        ) {
          listLines.push(curTrim);
          idx++;
          continue;
        }

        break;
      }

      emitParagraph(listLines.join("\n"));
      continue;
    }

    proseBuffer.push(trimmed);
    idx++;
  }

  flushProse();
}

export function parseVisualStoryBlocks(
  bodyMarkdown: string
): VisualStoryBlock[] {
  if (!bodyMarkdown || !bodyMarkdown.trim()) return [];

  const repairedWhole = repairBrokenOrderedMarkers(bodyMarkdown);
  const result: VisualStoryBlock[] = [];
  const counters = { paragraphIndex: 0 };
  let visualCounter = 0;

  const visualRegex = /:::visual\b[^\n]*\n([\s\S]*?):::/gi;
  let cursor = 0;
  let match: RegExpExecArray | null;

  while ((match = visualRegex.exec(repairedWhole)) !== null) {
    const precedingProse = repairedWhole.slice(cursor, match.index);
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

  const trailingProse = repairedWhole.slice(cursor);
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