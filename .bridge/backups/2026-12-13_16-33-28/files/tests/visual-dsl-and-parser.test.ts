import { describe, it, expect } from "vitest";
import {
  parseAndValidateVisualSpec,
  summarizeVisualSpecForLike,
} from "@/lib/visual-schema";
import { parseVisualStoryBlocks } from "@/lib/reader-engine";
import { buildStage2BatchPrompt } from "@/lib/llm-pipeline";

const FENCE = "`".repeat(3);

describe("Milestone 10 — KodeKloud Visual DSL Validators & Fault Isolation (Plan 10 TEST-1)", () => {
  it("UC-1 & EC-2: validates all 6 visual specs, tolerates code fences & trailing commas, and summarizes for Likes", () => {
    const fencedFlow = [
      `${FENCE}json`,
      `{
        "type": "architecture_flow",
        "title": "Write-Ahead Log Group Commit",
        "zones": [{"id": "mem", "label": "RAM"}, {"id": "disk", "label": "NVMe"}],
        "nodes": [
          {"id": "tx", "label": "Client Tx", "icon": "client", "zoneId": "mem"},
          {"id": "wal", "label": "WAL Buffer", "icon": "cache", "zoneId": "mem"},
          {"id": "ssd", "label": "NVMe Segment", "icon": "disk", "zoneId": "disk"},
        ],
        "edges": [{"from": "tx", "to": "wal", "label": "Append"}, {"from": "wal", "to": "ssd", "label": "fsync"}],
        "frames": [
          {
            "title": "Batching",
            "caption": "Concurrent transactions coalesce into one RAM buffer.",
            "activeNodes": ["tx", "wal"],
            "nodeStates": {"wal": "active"},
            "packets": [{"from": "tx", "to": "wal", "label": "Tx1..4", "color": "curiosity"}],
          }
        ]
      }`,
      FENCE,
    ].join("\n");

    const flow = parseAndValidateVisualSpec(fencedFlow);
    expect(flow?.type).toBe("architecture_flow");
    if (flow?.type === "architecture_flow") {
      expect(flow.nodes).toHaveLength(3);
      expect(flow.frames.at(0)?.packets).toHaveLength(1);
      expect(summarizeVisualSpecForLike(flow)).toContain("Write-Ahead Log");
    }

    const beforeAfter = parseAndValidateVisualSpec(
      JSON.stringify({
        type: "before_after",
        title: "Random Page Writes vs Sequential WAL",
        naive: {
          title: "Random B-Tree Flush",
          nodes: [
            { id: "a", label: "Writer", icon: "server" },
            { id: "b", label: "Scattered Pages", icon: "disk" },
          ],
          edges: [{ from: "a", to: "b" }],
          frames: [
            { title: "Stall", caption: "IOPS bottleneck", activeNodes: ["b"] },
          ],
        },
        engineered: {
          title: "Sequential Log + MemTable",
          nodes: [
            { id: "a", label: "Writer", icon: "server" },
            { id: "b", label: "Append Log", icon: "disk" },
          ],
          edges: [{ from: "a", to: "b" }],
          frames: [
            {
              title: "Fast",
              caption: "0.2ms sequential append",
              activeNodes: ["b"],
            },
          ],
        },
      })
    );
    expect(beforeAfter?.type).toBe("before_after");

    const seq = parseAndValidateVisualSpec(
      JSON.stringify({
        type: "sequence_timeline",
        title: "Raft Quorum Write",
        actors: [
          { id: "c", label: "Client" },
          { id: "l", label: "Leader" },
          { id: "f", label: "Follower" },
        ],
        steps: [
          {
            from: "c",
            to: "l",
            label: "SET k=1",
            kind: "request",
            note: "Propose",
          },
          {
            from: "l",
            to: "f",
            label: "AppendEntries",
            kind: "request",
            note: "Replicate",
          },
          {
            from: "f",
            to: "l",
            label: "ACK",
            kind: "response",
            note: "Quorum met",
          },
        ],
      })
    );
    expect(seq?.type).toBe("sequence_timeline");

    const cells = parseAndValidateVisualSpec(
      JSON.stringify({
        type: "state_cells",
        title: "Ring Buffer Pointers",
        frames: [
          {
            title: "Enqueue",
            caption: "Tail advances by 1 slot",
            cells: [
              { label: "0", value: "MsgA", state: "mastery", pointer: "head" },
              { label: "1", value: "MsgB", state: "active", pointer: "tail" },
            ],
          },
        ],
      })
    );
    expect(cells?.type).toBe("state_cells");

    const lab = parseAndValidateVisualSpec(
      JSON.stringify({
        type: "interactive_lab",
        title: "Queueing Latency Cliff (M/M/1)",
        caption: "Drag utilization toward 95% to see p99 explode.",
        model: "queue_latency",
        sliders: [
          {
            id: "utilization",
            label: "Server Utilization",
            min: 10,
            max: 98,
            step: 1,
            defaultValue: 70,
            unit: "%",
          },
        ],
      })
    );
    expect(lab?.type).toBe("interactive_lab");

    const matrix = parseAndValidateVisualSpec(
      JSON.stringify({
        type: "decision_matrix",
        title: "B+Tree vs LSM-Tree",
        columns: ["B+Tree", "LSM-Tree"],
        rows: [
          {
            criterion: "Write Amplification",
            values: ["High", "Low"],
            winnerIndex: 1,
          },
          {
            criterion: "Point Read Latency",
            values: ["Predictable", "Bloom-assisted"],
            winnerIndex: 0,
          },
        ],
        takeaway: "Pick LSM-Trees for write-heavy telemetry ingestion.",
      })
    );
    expect(matrix?.type).toBe("decision_matrix");
  });

  it("UC-2 & EC-1: extracts inline :::visual blocks while fault-isolating broken JSON and preserving sequential paragraphIndex", () => {
    const markdown = [
      "Opening setup paragraph zero.",
      "",
      ":::visual",
      JSON.stringify({
        type: "state_cells",
        title: "Valid Visual",
        frames: [
          {
            title: "F1",
            caption: "Cap",
            cells: [{ label: "Page 0", value: "Clean", state: "idle" }],
          },
        ],
      }),
      ":::",
      "",
      "### Sub-Heading After Visual",
      "",
      "Paragraph one after first visual.",
      "",
      ":::visual",
      "{ broken json that did not close properly...",
      ":::",
      "",
      "Paragraph two after skipped broken visual.",
    ].join("\n");

    const blocks = parseVisualStoryBlocks(markdown);
    expect(blocks.map((b) => b.type)).toEqual([
      "paragraph",
      "visual",
      "heading",
      "paragraph",
      "paragraph",
    ]);

    const paragraphs = blocks.filter((b) => b.type === "paragraph");
    expect(paragraphs.map((p) => p.paragraphIndex)).toEqual(
      Array.of(0, 1, 2)
    );
  });

  it("UC-3: includes inline :::visual KodeKloud instructions in Stage 2 batch prompt", () => {
    const prompt = buildStage2BatchPrompt({
      pathTitle: "GPU Systems",
      targetOutcome: "FlashAttention",
      completedTitles: [],
      targetNodes: [
        {
          nodeKey: "ep_01",
          microTitle: "SRAM Tiling",
          coreConcept: "Memory hierarchy",
          intrigueQuestion: "Why is attention HBM-bound?",
        },
      ],
    });
    expect(prompt).toContain(":::visual");
    expect(prompt).toContain("before_after");
    expect(prompt).toContain("architecture_flow");
    expect(prompt).toContain("sequence_timeline");
  });
});