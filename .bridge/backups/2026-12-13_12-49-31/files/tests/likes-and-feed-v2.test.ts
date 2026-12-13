import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach } from "vitest";
import {
  db,
  type LocalConceptNode,
  type LocalLikedItem,
  type LocalPath,
} from "@/lib/db";
import {
  buildLikedTastePrompt,
  filterLikesByTimeRange,
  groupStoryBlocksIntoSections,
  toggleLikedBlock,
} from "@/lib/likes-engine";
import {
  buildInterleavedFeedQueue,
  countPendingPracticeNodesForHome,
} from "@/lib/feed-engine";
import { parseStoryBlocks, pickNextLessonForPath } from "@/lib/reader-engine";

describe("Milestone 9 — Granular Amber Likes, Time-Range Filter & Taste Exporter (Plan 09 TEST-1)", () => {
  beforeEach(async () => {
    await db.likedItems.clear();
    await db.outbox.clear();
  });

  it("UC-1: toggles block-level likes cleanly in Dexie and groups ### sections accurately", async () => {
    const first = await toggleLikedBlock({
      userId: "u1",
      pathId: "p1",
      nodeId: "n1",
      blockKey: "section:0",
      targetType: "content_section",
      pathTitle: "Storage Engines",
      nodeTitle: "LSM-Trees",
      sectionHeading: "Write Amplification Trade-Offs",
      contentText: "Compaction merges sorted runs to bound read latency.",
    });
    expect(first.liked).toBe(true);
    expect(await db.likedItems.count()).toBe(1);

    // Double-tapping again unlikes cleanly
    const second = await toggleLikedBlock({
      userId: "u1",
      pathId: "p1",
      nodeId: "n1",
      blockKey: "section:0",
      targetType: "content_section",
      pathTitle: "Storage Engines",
      nodeTitle: "LSM-Trees",
      sectionHeading: "Write Amplification Trade-Offs",
      contentText: "Compaction merges sorted runs to bound read latency.",
    });
    expect(second.liked).toBe(false);
    expect(await db.likedItems.count()).toBe(0);

    const blocks = parseStoryBlocks(
      "### First Concept\nPara 1.\n\nPara 2.\n\n### Second Concept\nPara 3."
    );
    const sections = groupStoryBlocksIntoSections(blocks);
    expect(sections).toHaveLength(2);
    expect(sections.at(0)?.heading).toBe("First Concept");
    expect(sections.at(0)?.paragraphs).toHaveLength(2);
    expect(sections.at(1)?.heading).toBe("Second Concept");
  });

  it("UC-2 & EC-2: filters liked items by 24h, 7d, and custom start/end timestamps and formats LLM Taste Prompt", () => {
    const nowMs = Date.parse("2026-12-13T12:00:00.000Z");
    const items: LocalLikedItem[] = [
      {
        id: "l-recent",
        userId: "u1",
        pathId: "p1",
        nodeId: "n1",
        blockKey: "hook",
        targetType: "hook_question",
        pathTitle: "GPU Kernels",
        nodeTitle: "Warp Divergence",
        contentText: "Why does one branching thread stall 31 sibling threads in a warp?",
        likedAt: "2026-12-13T08:00:00.000Z", // 4h ago
        updatedAt: "2026-12-13T08:00:00.000Z",
      },
      {
        id: "l-3days",
        userId: "u1",
        pathId: "p1",
        nodeId: "n2",
        blockKey: "insight",
        targetType: "expert_insight",
        pathTitle: "GPU Kernels",
        nodeTitle: "Coalesced Loads",
        contentText: "Misaligned global memory reads can waste 75% of bus transactions.",
        likedAt: "2026-12-10T10:00:00.000Z", // 3d ago
        updatedAt: "2026-12-10T10:00:00.000Z",
      },
      {
        id: "l-old",
        userId: "u1",
        pathId: "p2",
        nodeId: "n3",
        blockKey: "section:0",
        targetType: "content_section",
        pathTitle: "Databases",
        nodeTitle: "MVCC",
        sectionHeading: "Snapshot Isolation",
        contentText: "Readers never block writers when versions are chained.",
        likedAt: "2026-11-01T10:00:00.000Z", // >30d ago
        updatedAt: "2026-11-01T10:00:00.000Z",
      },
    ];

    expect(
      filterLikesByTimeRange(items, { preset: "24h", nowMs }).map((i) => i.id)
    ).toEqual(["l-recent"]);

    expect(
      filterLikesByTimeRange(items, { preset: "7d", nowMs }).map((i) => i.id)
    ).toEqual(["l-recent", "l-3days"]);

    expect(
      filterLikesByTimeRange(items, {
        preset: "custom",
        customStartIso: "2026-12-09T00:00:00.000Z",
        customEndIso: "2026-12-11T00:00:00.000Z",
        nowMs,
      }).map((i) => i.id)
    ).toEqual(["l-3days"]);

    const prompt = buildLikedTastePrompt(items.slice(0, 2), "last 7 days");
    expect(prompt).toContain("Curiosity Questions I Liked");
    expect(prompt).toContain("Real-World Applications & Production Insights");
    expect(prompt).toContain("Warp Divergence");
  });
});

describe("Milestone 9 — Feed Stage 1+2 Exclusion & Deferred Stage 3 Home Handoff (UC-4, EC-3)", () => {
  it("excludes currentStage='questions' nodes from Feed queue while prioritizing them directly in Home", () => {
    const path: LocalPath = {
      id: "p1",
      userId: "u1",
      title: "Distributed Systems",
      targetOutcome: "Consensus",
      baselineGk: [],
      isPaused: false,
      updatedAt: "2026-12-13T10:00:00.000Z",
    };

    const nodes: LocalConceptNode[] = [
      {
        id: "n-read-in-feed",
        nodeKey: "ep_01",
        userId: "u1",
        pathId: "p1",
        microTitle: "Quorums",
        coreConcept: "Majority overlap",
        intrigueQuestion: "Why N/2 + 1?",
        prerequisites: [],
        status: "in_progress",
        hasContent: true,
        currentStage: "questions", // Already read Stage 1+2 in Feed!
        currentQuestionIndex: 0,
        lastParagraphIndex: 0,
        updatedAt: "2026-12-13T10:05:00.000Z",
      },
      {
        id: "n-unread",
        nodeKey: "ep_02",
        userId: "u1",
        pathId: "p1",
        microTitle: "Heartbeat Timeouts",
        coreConcept: "Failure detection",
        intrigueQuestion: "How fast can you detect a dead leader?",
        prerequisites: [],
        status: "unlocked",
        hasContent: true,
        currentStage: "hook",
        lastParagraphIndex: 0,
        updatedAt: "2026-12-13T10:00:00.000Z",
      },
    ];

    // Feed skips n-read-in-feed and serves ONLY n-unread
    const feedQueue = buildInterleavedFeedQueue([path], nodes);
    expect(feedQueue.map((q) => q.node.id)).toEqual(["n-unread"]);
    expect(countPendingPracticeNodesForHome([path], nodes)).toBe(1);

    // Home prioritizes n-read-in-feed so clicking the Path opens straight to its pending Stage 3 questions!
    const homePick = pickNextLessonForPath(nodes);
    expect(homePick.primary?.id).toBe("n-read-in-feed");
  });
});