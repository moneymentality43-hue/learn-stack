import {
  db,
  type LikedTargetType,
  type LocalLikedItem,
} from "@/lib/db";
import type { StoryBlock, VisualStoryBlock } from "@/lib/reader-engine";
import type { VisualSpec } from "@/lib/visual-schema";
import { enqueueSyncMutations } from "@/lib/sync-client";

export type LikeTimePreset = "24h" | "7d" | "30d" | "all" | "custom";

export interface StorySectionGroup {
  sectionIndex: number;
  heading: string | null;
  paragraphs: Array<{ text: string; paragraphIndex: number }>;
}

export type Stage2RenderItem =
  | ({ kind: "section" } & StorySectionGroup)
  | { kind: "visual"; visualIndex: number; spec: VisualSpec };

export function groupStoryBlocksIntoSections(
  blocks: StoryBlock[]
): StorySectionGroup[] {
  const sections: StorySectionGroup[] = [];
  let current: StorySectionGroup | null = null;

  for (const block of blocks) {
    if (block.type === "heading") {
      if (current) {
        sections.push(current);
      }
      current = {
        sectionIndex: sections.length,
        heading: block.text,
        paragraphs: [],
      };
    } else {
      if (!current) {
        current = {
          sectionIndex: sections.length,
          heading: null,
          paragraphs: [],
        };
      }
      current.paragraphs.push({
        text: block.text,
        paragraphIndex: block.paragraphIndex,
      });
    }
  }

  if (current) {
    sections.push(current);
  }

  return sections;
}

/**
 * Preserves the exact interleaved position of inline `:::visual` blocks alongside
 * grouped `###` prose sub-sections for Stage 2 rendering and granular Amber Likes.
 */
export function buildStage2RenderItems(
  blocks: VisualStoryBlock[]
): Stage2RenderItem[] {
  const items: Stage2RenderItem[] = [];
  let sectionCounter = 0;
  let currentSection: StorySectionGroup | null = null;

  const flushSection = () => {
    if (currentSection) {
      items.push({ kind: "section", ...currentSection });
      currentSection = null;
    }
  };

  for (const block of blocks) {
    if (block.type === "visual") {
      flushSection();
      items.push({
        kind: "visual",
        visualIndex: block.visualIndex,
        spec: block.spec,
      });
    } else if (block.type === "heading") {
      flushSection();
      currentSection = {
        sectionIndex: sectionCounter++,
        heading: block.text,
        paragraphs: [],
      };
    } else {
      if (!currentSection) {
        currentSection = {
          sectionIndex: sectionCounter++,
          heading: null,
          paragraphs: [],
        };
      }
      currentSection.paragraphs.push({
        text: block.text,
        paragraphIndex: block.paragraphIndex,
      });
    }
  }

  flushSection();
  return items;
}

export async function toggleLikedBlock(params: {
  userId: string;
  pathId: string;
  nodeId: string;
  blockKey: string;
  targetType: LikedTargetType;
  pathTitle: string;
  nodeTitle: string;
  sectionHeading?: string | null;
  contentText: string;
}): Promise<{ liked: boolean; item?: LocalLikedItem }> {
  const now = new Date().toISOString();
  const existing = await db.likedItems
    .where("[userId+nodeId+blockKey]")
    .equals([params.userId, params.nodeId, params.blockKey])
    .first();

  if (existing) {
    await db.likedItems.delete(existing.id);
    await enqueueSyncMutations([
      {
        entityType: "like",
        entityId: existing.id,
        action: "delete",
        updatedAt: now,
      },
    ]);
    return { liked: false };
  }

  const created: LocalLikedItem = {
    id: crypto.randomUUID(),
    userId: params.userId,
    pathId: params.pathId,
    nodeId: params.nodeId,
    blockKey: params.blockKey,
    targetType: params.targetType,
    pathTitle: params.pathTitle,
    nodeTitle: params.nodeTitle,
    sectionHeading: params.sectionHeading ?? null,
    contentText: params.contentText.trim(),
    likedAt: now,
    updatedAt: now,
  };

  await db.likedItems.put(created);
  await enqueueSyncMutations([
    {
      entityType: "like",
      entityId: created.id,
      action: "upsert",
      payload: created,
      updatedAt: now,
    },
  ]);

  return { liked: true, item: created };
}

export async function removeLikedItemById(id: string): Promise<void> {
  const now = new Date().toISOString();
  await db.likedItems.delete(id);
  await enqueueSyncMutations([
    {
      entityType: "like",
      entityId: id,
      action: "delete",
      updatedAt: now,
    },
  ]);
}

export function filterLikesByTimeRange(
  likes: LocalLikedItem[],
  params: {
    preset: LikeTimePreset;
    customStartIso?: string;
    customEndIso?: string;
    nowMs?: number;
  }
): LocalLikedItem[] {
  const nowMs = params.nowMs ?? Date.now();
  const sorted = [...likes].sort((a, b) => b.likedAt.localeCompare(a.likedAt));

  if (params.preset === "all") {
    return sorted;
  }

  if (params.preset === "custom") {
    const startMs =
      params.customStartIso && !Number.isNaN(Date.parse(params.customStartIso))
        ? Date.parse(params.customStartIso)
        : null;
    const endMs =
      params.customEndIso && !Number.isNaN(Date.parse(params.customEndIso))
        ? Date.parse(params.customEndIso)
        : null;

    return sorted.filter((item) => {
      const ts = Date.parse(item.likedAt);
      if (Number.isNaN(ts)) return false;
      if (startMs !== null && ts < startMs) return false;
      if (endMs !== null && ts > endMs) return false;
      return true;
    });
  }

  const windowHours =
    params.preset === "24h" ? 24 : params.preset === "7d" ? 24 * 7 : 24 * 30;
  const cutoffMs = nowMs - windowHours * 60 * 60 * 1000;

  return sorted.filter((item) => {
    const ts = Date.parse(item.likedAt);
    return !Number.isNaN(ts) && ts >= cutoffMs;
  });
}

export function buildLikedTastePrompt(
  likes: LocalLikedItem[],
  rangeLabel: string
): string {
  if (likes.length === 0) return "";

  const hooks = likes.filter((l) => l.targetType === "hook_question");
  const visuals = likes.filter((l) => l.targetType === "visual_diagram");
  const sections = likes.filter((l) => l.targetType === "content_section");
  const insights = likes.filter((l) => l.targetType === "expert_insight");
  const practiceQs = likes.filter((l) => l.targetType === "stage3_question");

  const lines: string[] = [
    `Below are ${likes.length} technical excerpt(s) and visual diagram(s) I explicitly LIKED (${rangeLabel}) while studying.`,
    "Analyze WHY these exact questions, diagrams, explanations, and real-world applications hooked my curiosity and felt crisp to digest.",
    "For my upcoming learning modules, mirror this exact visual style, framing precision, depth, and question design (stay strictly neutral, scientific, and engineering-focused—no fictional stories).",
    "",
  ];

  if (hooks.length > 0) {
    lines.push("### 1. Curiosity Questions I Liked:");
    hooks.forEach((h, i) => {
      lines.push(
        `${i + 1}. [${h.pathTitle} — ${h.nodeTitle}] ${h.contentText}`
      );
    });
    lines.push("");
  }

  if (visuals.length > 0) {
    lines.push("### 2. Visual Diagrams & Mental Models I Liked:");
    visuals.forEach((v, i) => {
      lines.push(
        `${i + 1}. [${v.pathTitle} — ${v.nodeTitle}] ${v.contentText}`
      );
    });
    lines.push("");
  }

  if (sections.length > 0) {
    lines.push("### 3. Technical Explanations & Sub-Sections I Liked:");
    sections.forEach((s, i) => {
      const heading = s.sectionHeading ? ` — "${s.sectionHeading}"` : "";
      lines.push(`${i + 1}. [${s.pathTitle} / ${s.nodeTitle}${heading}]`);
      lines.push(s.contentText);
      lines.push("");
    });
  }

  if (insights.length > 0) {
    lines.push("### 4. Real-World Applications & Production Insights I Liked:");
    insights.forEach((ins, i) => {
      lines.push(
        `${i + 1}. [${ins.pathTitle} — ${ins.nodeTitle}] ${ins.contentText}`
      );
    });
    lines.push("");
  }

  if (practiceQs.length > 0) {
    lines.push("### 5. Diagnostic & Application Questions I Liked:");
    practiceQs.forEach((q, i) => {
      lines.push(
        `${i + 1}. [${q.pathTitle} — ${q.nodeTitle}] ${q.contentText}`
      );
    });
    lines.push("");
  }

  return lines.join("\n").trim();
}

export function buildLikedRawMarkdown(likes: LocalLikedItem[]): string {
  return likes
    .map((item) => {
      const heading = item.sectionHeading ? ` — ${item.sectionHeading}` : "";
      return `## ${item.pathTitle} · ${item.nodeTitle}${heading}\n*Liked: ${new Date(item.likedAt).toLocaleString()}*\n\n${item.contentText}`;
    })
    .join("\n\n---\n\n");
}