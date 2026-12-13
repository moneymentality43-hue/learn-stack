import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { parseVisualStoryBlocks } from "@/lib/reader-engine";
import {
  buildLikedTastePrompt,
  buildStage2RenderItems,
  toggleLikedBlock,
} from "@/lib/likes-engine";

describe("Milestone 12 — Stage 2 Interleaved Visual Grouping & Amber Visual Likes (Plan 12 TEST-1)", () => {
  beforeEach(async () => {
    await db.likedItems.clear();
    await db.outbox.clear();
  });

  it("UC-2 & UC-4: preserves exact interleaved order of prose sections and inline visuals, and exports visual_diagram likes in Taste Prompt", async () => {
    const markdown = [
      "Opening intuition paragraph.",
      "",
      ":::visual",
      JSON.stringify({
        type: "decision_matrix",
        title: "Sync vs Async Replication",
        columns: ["Sync", "Async"],
        rows: [
          {
            criterion: "Durability",
            values: ["Zero data loss", "RPO > 0"],
            winnerIndex: 0,
          },
        ],
        takeaway: "Use semi-sync quorums for financial ledgers.",
      }),
      ":::",
      "",
      "### Replication Lag Mechanics",
      "Follower apply queues fall behind during bulk compactions.",
    ].join("\n");

    const blocks = parseVisualStoryBlocks(markdown);
    const items = buildStage2RenderItems(blocks);
    expect(items.map((i) => i.kind)).toEqual(["section", "visual", "section"]);

    const res = await toggleLikedBlock({
      userId: "u1",
      pathId: "p1",
      nodeId: "n1",
      blockKey: "visual:0",
      targetType: "visual_diagram",
      pathTitle: "Distributed Databases",
      nodeTitle: "Replication",
      sectionHeading: "Sync vs Async Replication",
      contentText: '[Trade-Off Matrix: "Sync vs Async Replication"]',
    });
    expect(res.liked).toBe(true);

    const saved = await db.likedItems.where("userId").equals("u1").toArray();
    const prompt = buildLikedTastePrompt(saved, "last 7 days");
    expect(prompt).toContain("Visual Diagrams & Mental Models I Liked");
    expect(prompt).toContain("Sync vs Async Replication");
  });
});