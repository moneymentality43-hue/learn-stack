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

describe("Milestone 3 — Stage 1 Industry-Expert Blueprint Prompt & Kahn Cycle Validator", () => {
  it("UC-1 & EC-1: enforces Principal Engineer neutral concept rules and extracts JSON wrapped in LLM fences", () => {
    const prompt = buildStage1BlueprintPrompt({
      targetOutcome: "Master Raft Consensus",
      baselineGk: ["TCP", "JSON"],
    });
    expect(prompt).toContain("Principal Engineer");
    expect(prompt).toContain("Do NOT use fictional, dramatic, or story-style titles");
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
            coreConcept: "Why majority quorums guarantee overlap across partitions",
            intrigueQuestion:
              "Why can two network partitions never simultaneously elect two valid leaders under a strict majority rule?",
            prerequisites: [],
          },
          {
            nodeKey: "ep_02",
            microTitle: "Randomized Election Timeouts",
            coreConcept: "Breaking split-vote liveness deadlocks without synchronized clocks",
            intrigueQuestion:
              "How do randomized election timers prevent repeated split votes when multiple followers time out simultaneously?",
            prerequisites: ["ep_01"],
          },
        ],
      }),
      FENCE,
      "Ready for Stage 2 when you are!",
    ].join("\n");

    const res = parseStage1Blueprint(wrappedReply);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.pathTitle).toBe("Distributed Consensus with Raft");
      expect(res.data.nodes).toHaveLength(2);
      const secondNode = res.data.nodes.at(1);
      expect(secondNode?.prerequisites).toEqual(["ep_01"]);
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

describe("Milestone 3 — Stage 2 Industry-Expert Prompt & Delimiter Parser", () => {
  it("UC-3: picks up to 3 unlocked content-empty nodes and generates neutral industry-expert Stage 2 prompt", () => {
    const now = new Date().toISOString();
    const nodes: LocalConceptNode[] = [
      {
        id: "1",
        nodeKey: "root_leaf",
        userId: "u1",
        pathId: "p1",
        microTitle: "Log Compaction & Snapshotting",
        coreConcept: "Bounding disk growth",
        intrigueQuestion: "How do you truncate logs safely?",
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
        microTitle: "Leader Election & Term Numbers",
        coreConcept: "Logical clocks via monotonic terms",
        intrigueQuestion: "How do nodes detect stale leaders?",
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
        microTitle: "Log Replication Safety",
        coreConcept: "Log matching invariant",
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
        coreConcept: "ReadIndex protocol",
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
      targetOutcome: "Production Raft Systems",
      completedTitles: [],
      targetNodes: picked,
    });
    expect(stage2Prompt).toContain("Principal Engineer");
    expect(stage2Prompt).toContain("Do NOT write fictional stories");
    expect(stage2Prompt).toContain("800 to 1,100 words");
    expect(stage2Prompt).toContain("### Clear Technical Sub-Heading");
    expect(stage2Prompt).toContain("===NODE:");
  });

  it("UC-4 & EC-2: parses multi-module delimiter output with quotes, ### headings, empty GK, production_pitfall, and Check", () => {
    const rawBatch = [
      "===NODE: ep_01===",
      "---GK---",
      "",
      "---BODY---",
      "### Why Split-Brain Corrupts Replicated State",
      'When a network partition isolates two halves of a cluster, accepting writes on both sides violates "linearizability" because neither side observes the other\'s state transitions.',
      "",
      "### Majority Quorum Intersection Guarantee",
      "Requiring a strict **majority quorum** of `(N / 2) + 1` nodes guarantees that any two write quorums share at least one overlapping server holding the latest term.",
      "---TWIST---",
      "TYPE: production_pitfall",
      "TEXT: Adding a 4th server to a 3-server Raft cluster lowers availability—both 3-node and 4-node clusters tolerate only 1 failed node, yet 4 nodes increase failure surface by 33%.",
      "---CHECK---",
      "QUESTION: How many simultaneous node failures can a 4-node Raft cluster tolerate while maintaining a majority quorum?",
      "OPTION_A: 0 failures",
      "OPTION_B: 1 failure",
      "OPTION_C: 2 failures",
      "OPTION_D: 3 failures",
      "ANSWER: B",
      "===END_NODE===",
      "",
      "===NODE: ep_02===",
      "---GK---",
      "- Quorum: The minimum majority of nodes required to agree on a state transition.",
      "---BODY---",
      "### Breaking Split-Vote Symmetry Without Clocks",
      "If followers use identical fixed timeouts, simultaneous leader failure triggers repeated split votes—solved cleanly by sampling a **randomized election timeout between 150ms and 300ms**.",
      "---TWIST---",
      "TYPE: counterintuitive_tradeoff",
      "TEXT: Setting election timeouts too close to network RTT causes healthy clusters to waste throughput on spurious leader elections during minor GC pauses.",
      "---CHECK---",
      "QUESTION: What prevents repeated split votes during Raft leader elections?",
      "OPTION_A: Larger disk buffers",
      "OPTION_B: Randomized election timeouts",
      "ANSWER: B",
      "===END_NODE===",
    ].join("\n");

    const res = parseStage2Episodes(rawBatch, new Set(["ep_01", "ep_02"]));
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.episodes).toHaveLength(2);

      const firstEp = res.episodes.at(0)!;
      expect(firstEp.nodeKey).toBe("ep_01");
      expect(firstEp.gkNotes).toEqual([]);
      expect(firstEp.bodyMarkdown).toContain(
        "### Why Split-Brain Corrupts Replicated State"
      );
      expect(firstEp.bodyMarkdown).toContain('"linearizability"');
      expect(firstEp.twistType).toBe("production_pitfall");
      expect(firstEp.closingCheck?.correctIndex).toBe(1);

      const secondEp = res.episodes.at(1)!;
      expect(secondEp.gkNotes).toHaveLength(1);
      expect(secondEp.gkNotes.at(0)).toContain("Quorum:");
    }
  });
});