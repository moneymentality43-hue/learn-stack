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

describe("Milestone 3 — Stage 1 Blueprint Prompt & Kahn Cycle Validator (Plan 03 TEST-1)", () => {
  it("UC-1 & EC-1: extracts JSON wrapped in LLM markdown fences + chatter and validates DAG structure", () => {
    const prompt = buildStage1BlueprintPrompt({
      targetOutcome: "Master Raft Consensus",
      baselineGk: ["TCP", "JSON"],
    });
    expect(prompt).toContain("Master Raft Consensus");
    expect(prompt).toContain("TCP, JSON");

    const wrappedReply = [
      "Here is your tailored DAG blueprint!",
      `${FENCE}json`,
      JSON.stringify({
        pathTitle: "Distributed Consensus with Raft",
        nodes: [
          {
            nodeKey: "ep_01",
            microTitle: "Split-Brain Nightmares",
            coreConcept: "Why two leaders corrupt state",
            intrigueQuestion: "What happens when a cut cable makes two servers think they are king?",
            prerequisites: [],
          },
          {
            nodeKey: "ep_02",
            microTitle: "Randomized Election Timers",
            coreConcept: "Breaking symmetry without a central clock",
            intrigueQuestion: "How can rolling dice elect a leader faster than a strict schedule?",
            prerequisites: ["ep_01"],
          },
        ],
      }),
      FENCE,
      "Let me know when you want Stage 2!",
    ].join("\n");

    const res = parseStage1Blueprint(wrappedReply);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.pathTitle).toBe("Distributed Consensus with Raft");
      expect(res.data.nodes).toHaveLength(2);
      expect(res.data.nodes.prerequisites).toEqual(["ep_01"]);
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

describe("Milestone 3 — Stage 2 Batch Picker & Crash-Proof Delimiter Parser (UC-3, UC-4, EC-2)", () => {
  it("UC-3: picks up to 3 unlocked content-empty nodes prioritized by downstream child count", () => {
    const now = new Date().toISOString();
    const nodes: LocalConceptNode[] = [
      {
        id: "1",
        nodeKey: "root_leaf",
        userId: "u1",
        pathId: "p1",
        microTitle: "Standalone Side Topic",
        coreConcept: "No children",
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
        microTitle: "Core Bottleneck Concept",
        coreConcept: "Unlocks 2 children",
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
        microTitle: "Child 1",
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
        microTitle: "Child 2",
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
      pathTitle: "Systems",
      targetOutcome: "Distributed Systems",
      completedTitles: [],
      targetNodes: picked,
    });
    expect(stage2Prompt).toContain("800 to 1,100 words");
    expect(stage2Prompt).toContain("### Clear Curiosity Sub-Heading");
    expect(stage2Prompt).toContain("===NODE:");
  });

  it("UC-4 & EC-2: parses multi-node delimiter output with unescaped quotes, ### headings, empty GK, Twist, and Check", () => {
    const rawBatch = [
      "===NODE: ep_01===",
      "---GK---",
      "",
      "---BODY---",
      "### The Midnight Split-Brain Crash",
      '"Wait," the on-call engineer whispered, staring at two green primary dashboards at 2:14 AM. Both database nodes swore **they alone held the crown**, accepting conflicting bank transfers while the underwater fiber line lay severed.',
      "",
      "### Why Majority Quorums Save the Kingdom",
      "Instead of trusting heartbeats alone, Raft demands a strict **majority quorum** of `(N / 2) + 1` votes before any leader can commit a single write to disk.",
      "---TWIST---",
      "TYPE: real_world_disaster",
      'TEXT: Adding a 4th server to a 3-server cluster actually makes availability WORSE—both 3-node and 4-node clusters can only survive 1 dead server, yet 4 servers give you 33% more hardware that can fail!',
      "---CHECK---",
      "QUESTION: How many node failures can a 4-node Raft cluster tolerate while keeping a majority quorum?",
      "OPTION_A: 0 failures",
      "OPTION_B: 1 failure",
      "OPTION_C: 2 failures",
      "OPTION_D: 3 failures",
      "ANSWER: B",
      "===END_NODE===",
      "",
      "===NODE: ep_02===",
      "---GK---",
      "- Quorum: The minimum majority of servers required to agree on an action.",
      "---BODY---",
      "### Rolling Dice to Silence Election Ties",
      "When three followers wake up at the exact same millisecond, they all vote for themselves and deadlock—unless each server picks a **randomized timeout between 150ms and 300ms** before campaigning.",
      "---TWIST---",
      "TYPE: counterintuitive_fact",
      "TEXT: Pure randomness solves distributed symmetry faster than deterministic priority tables whenever network latency fluctuates.",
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

      // Chapter 1: empty GK -> [], preserves dialogue quotes & ### headings
      expect(res.episodes[0].nodeKey).toBe("ep_01");
      expect(res.episodes[0].gkNotes).toEqual([]);
      expect(res.episodes[0].bodyMarkdown).toContain(
        "### The Midnight Split-Brain Crash"
      );
      expect(res.episodes[0].bodyMarkdown).toContain('"Wait,"');
      expect(res.episodes[0].twistType).toBe("real_world_disaster");
      expect(res.episodes[0].closingCheck?.correctIndex).toBe(1);

      // Chapter 2: populated GK -> 1 clean item
      expect(res.episodes.gkNotes).toHaveLength(1);
      expect(res.episodes.gkNotes[0]).toContain("Quorum:");
    }
  });
});