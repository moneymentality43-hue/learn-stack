import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach } from "vitest";
import {
  db,
  recomputePathUnlocks,
  type LocalConceptNode,
  type LocalPath,
} from "@/lib/db";
import {
  buildInterleavedFeedQueue,
  pickNextHookAfterSkip,
} from "@/lib/feed-engine";

describe("Milestone 6 — Multi-Path DAG-Safe Feed Shuffler & Skip Hook (Plan 06 TEST-1)", () => {
  beforeEach(async () => {
    await db.paths.clear();
    await db.conceptNodes.clear();
    await db.episodes.clear();
  });

  it("UC-1 & EC-1: interleaves Active Paths round-robin, excludes Paused Paths, and never leaks locked child nodes", () => {
    const paths: LocalPath[] = [
      {
        id: "path-ml",
        userId: "u1",
        title: "Machine Learning",
        targetOutcome: "Transformers",
        baselineGk: [],
        isPaused: false,
        updatedAt: "2026-12-12T22:00:00.000Z",
      },
      {
        id: "path-psych",
        userId: "u1",
        title: "Behavioral Psychology",
        targetOutcome: "Habit Loops",
        baselineGk: [],
        isPaused: false,
        updatedAt: "2026-12-12T21:00:00.000Z",
      },
      {
        id: "path-bio",
        userId: "u1",
        title: "Biotechnology",
        targetOutcome: "CRISPR",
        baselineGk: [],
        isPaused: true, // Paused! Must NEVER appear in Feed
        updatedAt: "2026-12-12T23:00:00.000Z",
      },
    ];

    const now = "2026-12-12T22:00:00.000Z";
    const nodes: LocalConceptNode[] = [
      {
        id: "ml-1",
        nodeKey: "ep_01",
        userId: "u1",
        pathId: "path-ml",
        microTitle: "ML Root 1",
        coreConcept: "C1",
        intrigueQuestion: "ML Hook 1?",
        prerequisites: [],
        status: "unlocked",
        hasContent: true,
        lastParagraphIndex: 0,
        updatedAt: now,
      },
      {
        id: "ml-2",
        nodeKey: "ep_02",
        userId: "u1",
        pathId: "path-ml",
        microTitle: "ML Root 2",
        coreConcept: "C2",
        intrigueQuestion: "ML Hook 2?",
        prerequisites: [],
        status: "unlocked",
        hasContent: true,
        lastParagraphIndex: 0,
        updatedAt: now,
      },
      {
        id: "ml-locked-child",
        nodeKey: "ep_03",
        userId: "u1",
        pathId: "path-ml",
        microTitle: "ML Locked Child",
        coreConcept: "C3",
        intrigueQuestion: "Should NEVER leak?",
        prerequisites: ["ep_01"],
        status: "locked",
        hasContent: true,
        lastParagraphIndex: 0,
        updatedAt: now,
      },
      {
        id: "psych-1",
        nodeKey: "ep_01",
        userId: "u1",
        pathId: "path-psych",
        microTitle: "Psych Root 1",
        coreConcept: "P1",
        intrigueQuestion: "Psych Hook 1?",
        prerequisites: [],
        status: "unlocked",
        hasContent: true,
        lastParagraphIndex: 0,
        updatedAt: now,
      },
      {
        id: "bio-1",
        nodeKey: "ep_01",
        userId: "u1",
        pathId: "path-bio",
        microTitle: "Paused Bio Root",
        coreConcept: "B1",
        intrigueQuestion: "Bio Hook?",
        prerequisites: [],
        status: "unlocked",
        hasContent: true,
        lastParagraphIndex: 0,
        updatedAt: now,
      },
    ];

    const queue = buildInterleavedFeedQueue(paths, nodes);
    // Round-robin interleaving: ML #1 -> Psych #1 -> ML #2 (Bio excluded; ml-locked-child excluded!)
    expect(queue.map((q) => q.node.id)).toEqual(["ml-1", "psych-1", "ml-2"]);

    // UC-2: Skipping ml-1 prefers jumping to a DIFFERENT Active Path (psych-1)
    const skipRes = pickNextHookAfterSkip({
      queue,
      currentNodeId: "ml-1",
    });
    expect(skipRes.onlyOneAvailable).toBe(false);
    expect(skipRes.next?.node.id).toBe("psych-1");
  });

  it("EC-2 & Dynamic DAG Injection: flags onlyOneAvailable when 1 node ready, and injects newly unlocked Ready child after parent completion", async () => {
    const now = "2026-12-12T22:00:00.000Z";
    const path: LocalPath = {
      id: "p-solo",
      userId: "u1",
      title: "Solo Path",
      targetOutcome: "Mastery",
      baselineGk: [],
      isPaused: false,
      updatedAt: now,
    };

    const parentNode: LocalConceptNode = {
      id: "parent-1",
      nodeKey: "ep_01",
      userId: "u1",
      pathId: "p-solo",
      microTitle: "Parent Chapter",
      coreConcept: "Foundation",
      intrigueQuestion: "Parent Hook?",
      prerequisites: [],
      status: "unlocked",
      hasContent: true,
      lastParagraphIndex: 0,
      updatedAt: now,
    };

    const childNode: LocalConceptNode = {
      id: "child-1",
      nodeKey: "ep_02",
      userId: "u1",
      pathId: "p-solo",
      microTitle: "Child Chapter",
      coreConcept: "Advanced",
      intrigueQuestion: "Child Hook?",
      prerequisites: ["ep_01"],
      status: "locked",
      hasContent: true,
      lastParagraphIndex: 0,
      updatedAt: now,
    };

    await db.paths.add(path);
    await db.conceptNodes.bulkAdd([parentNode, childNode]);

    const initialNodes = await db.conceptNodes.toArray();
    const queueBefore = buildInterleavedFeedQueue([path], initialNodes);
    expect(queueBefore.map((q) => q.node.id)).toEqual(["parent-1"]);

    // EC-2: Only 1 ready chapter -> onlyOneAvailable = true
    const skipSolo = pickNextHookAfterSkip({
      queue: queueBefore,
      currentNodeId: "parent-1",
    });
    expect(skipSolo.onlyOneAvailable).toBe(true);

    // Complete parent-1 -> recomputePathUnlocks dynamically unlocks child-1 into Feed!
    await db.conceptNodes.update("parent-1", { status: "completed" });
    await recomputePathUnlocks("p-solo");

    const updatedNodes = await db.conceptNodes.toArray();
    const queueAfter = buildInterleavedFeedQueue([path], updatedNodes);
    expect(queueAfter.map((q) => q.node.id)).toEqual(["child-1"]);
  });
});