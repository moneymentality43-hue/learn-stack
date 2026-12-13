import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach } from "vitest";
import {
  db,
  recomputePathUnlocks,
  type LocalConceptNode,
  type LocalLikedItem,
  type LocalPath,
} from "@/lib/db";
import {
  applyPulledDeltaToLocalDB,
  enqueueSyncMutations,
} from "@/lib/sync-client";
import { tokenizeInlineFormatting } from "@/components/TranceReader";

describe("Repository Audit Hardening Suite", () => {
  beforeEach(async () => {
    await db.paths.clear();
    await db.conceptNodes.clear();
    await db.episodes.clear();
    await db.questionResponses.clear();
    await db.likedItems.clear();
    await db.outbox.clear();
  });

  it("Fix #1: purges queued child outbox upserts when parent Path is deleted before sync flush", async () => {
    const now = "2026-12-13T15:30:00.000Z";
    const path: LocalPath = {
      id: "path-temp",
      userId: "u1",
      title: "Temp Path",
      targetOutcome: "Test",
      baselineGk: [],
      isPaused: false,
      updatedAt: now,
    };
    const node: LocalConceptNode = {
      id: "node-temp",
      nodeKey: "ep_01",
      userId: "u1",
      pathId: "path-temp",
      microTitle: "Node 1",
      coreConcept: "C1",
      intrigueQuestion: "Q1?",
      prerequisites: [],
      status: "unlocked",
      hasContent: false,
      lastParagraphIndex: 0,
      updatedAt: now,
    };

    await enqueueSyncMutations(
      [
        { entityType: "path", entityId: path.id, action: "upsert", payload: path, updatedAt: now },
        { entityType: "node", entityId: node.id, action: "upsert", payload: node, updatedAt: now },
      ],
      false
    );
    expect(await db.outbox.count()).toBe(2);

    // Deleting the Path purges orphaned child node upserts from outbox
    await enqueueSyncMutations(
      [{ entityType: "path", entityId: path.id, action: "delete", updatedAt: now }],
      false
    );
    const remaining = await db.outbox.toArray();
    expect(remaining).toHaveLength(1);
    expect(remaining.at(0)?.id).toBe("path:path-temp");
    expect(remaining.at(0)?.action).toBe("delete");
  });

  it("Fix #2: applies authoritative remote Mark Unread resets and prunes remote unliked items via snapshotIds", async () => {
    const completedLocal: LocalConceptNode = {
      id: "n1",
      nodeKey: "ep_01",
      userId: "u1",
      pathId: "p1",
      microTitle: "WAL",
      coreConcept: "Log",
      intrigueQuestion: "Why?",
      prerequisites: [],
      status: "completed",
      hasContent: true,
      currentStage: "questions",
      currentQuestionIndex: 1,
      lastParagraphIndex: 0,
      updatedAt: "2026-12-13T14:00:00.000Z",
    };
    const staleLocalLike: LocalLikedItem = {
      id: "like-deleted-remotely",
      userId: "u1",
      pathId: "p1",
      nodeId: "n1",
      blockKey: "hook",
      targetType: "hook_question",
      pathTitle: "DB",
      nodeTitle: "WAL",
      contentText: "Why?",
      likedAt: "2026-12-13T14:00:00.000Z",
      updatedAt: "2026-12-13T14:00:00.000Z",
    };

    await db.conceptNodes.put(completedLocal);
    await db.likedItems.put(staleLocalLike);

    // Desktop marked n1 Unread and deleted like-deleted-remotely
    await applyPulledDeltaToLocalDB(
      {
        serverTime: "2026-12-13T15:35:00.000Z",
        paths: [],
        nodes: [
          {
            ...completedLocal,
            status: "unlocked",
            currentStage: "hook",
            currentQuestionIndex: 0,
            updatedAt: "2026-12-13T15:34:00.000Z",
          },
        ],
        episodes: [],
        responses: [],
        likes: [],
      },
      {
        pathIds: ["p1"],
        episodeNodeIds: ["n1"],
        responseIds: [],
        likeIds: [], // like was removed on Desktop!
      }
    );

    const updatedNode = await db.conceptNodes.get("n1");
    expect(updatedNode?.status).toBe("unlocked");
    expect(updatedNode?.currentStage).toBe("hook");
    expect(await db.likedItems.count()).toBe(0);
  });

  it("Fix #3: re-locks untouched dependent child nodes when a parent prerequisite is marked Unread", async () => {
    const now = "2026-12-13T15:30:00.000Z";
    await db.conceptNodes.bulkAdd([
      {
        id: "parent",
        nodeKey: "ep_01",
        userId: "u1",
        pathId: "p1",
        microTitle: "Parent",
        coreConcept: "C1",
        intrigueQuestion: "Q1?",
        prerequisites: [],
        status: "unlocked", // Reset from completed -> unlocked!
        hasContent: true,
        currentStage: "hook",
        lastParagraphIndex: 0,
        updatedAt: now,
      },
      {
        id: "child",
        nodeKey: "ep_02",
        userId: "u1",
        pathId: "p1",
        microTitle: "Child",
        coreConcept: "C2",
        intrigueQuestion: "Q2?",
        prerequisites: ["ep_01"],
        status: "unlocked", // Was unlocked earlier, untouched
        hasContent: true,
        currentStage: "hook",
        lastParagraphIndex: 0,
        updatedAt: now,
      },
    ]);

    await recomputePathUnlocks("p1");
    expect((await db.conceptNodes.get("child"))?.status).toBe("locked");
  });

  it("Fix #6: tokenizes both **bold** phrases and `inline code` chips cleanly", () => {
    const tokens = tokenizeInlineFormatting(
      "Requires **majority quorum** of `(N / 2) + 1` nodes."
    );
    expect(tokens).toEqual([
      { kind: "text", value: "Requires " },
      { kind: "bold", value: "majority quorum" },
      { kind: "text", value: " of " },
      { kind: "code", value: "(N / 2) + 1" },
      { kind: "text", value: " nodes." },
    ]);
  });
});