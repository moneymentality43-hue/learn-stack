import "fake-indexeddb/auto";
import { describe, it, expect } from "vitest";
import {
  buildStage1BlueprintPrompt,
  buildStage2BatchPrompt,
  parseStage1Blueprint,
  parseStage2Episodes,
  pickNextNodesForBatchPrompt,
} from "@/lib/llm-pipeline";
import type { LocalConceptNode } from "@/lib/db";

const FENCE = "`".repeat(3);

describe("Milestone 3 & 7 — Stage 1 Blueprint Prompt & Kahn Cycle Validator", () => {
  it("UC-1 & EC-1: extracts JSON wrapped in LLM fences and enforces neutral Principal Engineer / Applied Scientist rules", () => {
    const prompt = buildStage1BlueprintPrompt({
      targetOutcome: "Master Raft Consensus",
      baselineGk: ["TCP", "JSON"],
    });
    expect(prompt).toContain("Principal Engineer");
    expect(prompt).toContain("Master Raft Consensus");
    expect(prompt).toContain("TCP, JSON");

    const wrappedReply = [
      "Here is your prerequisite DAG blueprint:",
      `${FENCE}json`,
      JSON.stringify({
        pathTitle: "Distributed Consensus with Raft",
        nodes: [
          {
            nodeKey: "ep_01",
            microTitle: "Quorum Intersection & Split-Brain Prevention",
            coreConcept: "Why majority quorums prevent divergent state",
            intrigueQuestion:
              "Why can two network partitions never simultaneously elect two valid leaders under a strict majority quorum?",
            prerequisites: [],
          },
          {
            nodeKey: "ep_02",
            microTitle: "Randomized Election Timeouts",
            coreConcept: "Breaking split-vote liveness deadlocks",
            intrigueQuestion:
              "How do randomized election timers prevent repeated split votes without synchronized clocks?",
            prerequisites: ["ep_01"],
          },
        ],
      }),
      FENCE,
    ].join("\n");

    const res = parseStage1Blueprint(wrappedReply);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.pathTitle).toBe("Distributed Consensus with Raft");
      expect(res.data.nodes).toHaveLength(2);
      expect(res.data.nodes.at(1)?.prerequisites).toEqual(["ep_01"]);
    }
  });

  it("EC-1: rejects circular prerequisite loops (A -> B -> C -> A) and unknown nodeKeys", () => {
    const cyclic = JSON.stringify({
      pathTitle: "Cyclic Broken Graph",
      nodes: [
        {
          nodeKey: "a",
          microTitle: "Node A",
          coreConcept: "Concept A",
          intrigueQuestion: "Q A?",
          prerequisites: ["c"],
        },
        {
          nodeKey: "b",
          microTitle: "Node B",
          coreConcept: "Concept B",
          intrigueQuestion: "Q B?",
          prerequisites: ["a"],
        },
        {
          nodeKey: "c",
          microTitle: "Node C",
          coreConcept: "Concept C",
          intrigueQuestion: "Q C?",
          prerequisites: ["b"],
        },
      ],
    });

    const cycleRes = parseStage1Blueprint(cyclic);
    expect(cycleRes.ok).toBe(false);
    if (!cycleRes.ok) {
      expect(cycleRes.error.toLowerCase()).toContain("circular");
    }

    const missingRef = JSON.stringify({
      pathTitle: "Missing Ref",
      nodes: [
        {
          nodeKey: "ep_01",
          microTitle: "Node 1",
          coreConcept: "C1",
          intrigueQuestion: "Q1?",
          prerequisites: ["ghost_node"],
        },
      ],
    });
    const missingRes = parseStage1Blueprint(missingRef);
    expect(missingRes.ok).toBe(false);
    if (!missingRes.ok) {
      expect(missingRes.error).toContain("ghost_node");
    }
  });
});

describe("Milestone 3 & 7 — Stage 2 Batch Picker & Legacy Check Compatibility", () => {
  it("UC-3: picks up to 3 unlocked content-empty nodes prioritized by downstream child count", () => {
    const now = new Date().toISOString();
    const nodes: LocalConceptNode[] = [
      {
        id: "1",
        nodeKey: "root_leaf",
        userId: "u1",
        pathId: "p1",
        microTitle: "Log Compaction",
        coreConcept: "Snapshotting",
        intrigueQuestion: "Q?",
        prerequisites: [],
        status: "unlocked",
        hasContent: false,
        lastParagraphIndex: 0,
        updatedAt: now,
      },
      {
        id: "2",
        nodeKey: "root_hub",
        userId: "u1",
        pathId: "p1",
        microTitle: "Leader Election",
        coreConcept: "Terms",
        intrigueQuestion: "Q?",
        prerequisites: [],
        status: "unlocked",
        hasContent: false,
        lastParagraphIndex: 0,
        updatedAt: now,
      },
      {
        id: "3",
        nodeKey: "child_1",
        userId: "u1",
        pathId: "p1",
        microTitle: "Log Replication",
        coreConcept: "C1",
        intrigueQuestion: "Q?",
        prerequisites: ["root_hub"],
        status: "locked",
        hasContent: false,
        lastParagraphIndex: 0,
        updatedAt: now,
      },
      {
        id: "4",
        nodeKey: "child_2",
        userId: "u1",
        pathId: "p1",
        microTitle: "Linearizable Reads",
        coreConcept: "C2",
        intrigueQuestion: "Q?",
        prerequisites: ["child_1"],
        status: "locked",
        hasContent: false,
        lastParagraphIndex: 0,
        updatedAt: now,
      },
    ];

    const picked = pickNextNodesForBatchPrompt(nodes, 3);
    expect(picked.map((n) => n.nodeKey)).toEqual(["root_hub", "root_leaf"]);

    const stage2Prompt = buildStage2BatchPrompt({
      pathTitle: "Distributed Consensus",
      targetOutcome: "Production Raft",
      completedTitles: [],
      targetNodes: picked,
    });
    expect(stage2Prompt).toContain("800 to 1,100 words");
    expect(stage2Prompt).toContain("### Clear Technical Sub-Heading");
    expect(stage2Prompt).toContain("===NODE:");
  });

  it("EC-1: remains backward-compatible with legacy ---CHECK--- blocks and converts them to Stage 3 questions", () => {
    const legacyBatch = [
      "===NODE: ep_01===",
      "---GK---",
      "",
      "---BODY---",
      "### Quorum Intersection Mechanics",
      'Requiring a strict **majority quorum** of `(N / 2) + 1` nodes guarantees that any two write quorums share at least one overlapping server holding the latest committed entry, preventing "split-brain" divergence.',
      "---TWIST---",
      "TYPE: production_pitfall",
      "TEXT: A 4-node cluster tolerates only 1 failure—the exact same fault tolerance as a 3-node cluster.",
      "---CHECK---",
      "QUESTION: How many node failures can a 4-node Raft cluster tolerate?",
      "OPTION_A: 0 failures",
      "OPTION_B: 1 failure",
      "ANSWER: B",
      "===END_NODE===",
    ].join("\n");

    const res = parseStage2Episodes(legacyBatch, new Set(["ep_01"]));
    expect(res.ok).toBe(true);
    if (res.ok) {
      const ep = res.episodes.at(0)!;
      expect(ep.gkNotes).toEqual([]);
      expect(ep.closingCheck?.correctIndex).toBe(1);
      expect(ep.questions).toHaveLength(1);
      expect(ep.questions.at(0)?.type).toBe("ab_misconception");
    }
  });
});