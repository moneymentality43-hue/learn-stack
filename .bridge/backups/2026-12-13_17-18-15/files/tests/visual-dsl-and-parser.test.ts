import { describe, it, expect } from "vitest";
import {
  parseAndValidateVisualSpec,
  summarizeVisualSpecForLike,
} from "@/lib/visual-schema";
import { parseVisualStoryBlocks } from "@/lib/reader-engine";
import {
  buildStage1BlueprintPrompt,
  buildStage2BatchPrompt,
} from "@/lib/llm-pipeline";

const FENCE = "`".repeat(3);

describe("Milestone 10 — KodeKloud Visual DSL Validators & Practical Prompt Calibration", () => {
  it("UC-1 & EC-2: validates all 6 visual specs, tolerates code fences & trailing commas, and summarizes for Likes", () => {
    const fencedFlow = [
      `${FENCE}json`,
      `{
        "type": "architecture_flow",
        "title": "Async Concurrent API Calls",
        "zones": [{"id": "app", "label": "Python Worker"}, {"id": "ext", "label": "LLM API"}],
        "nodes": [
          {"id": "loop", "label": "Event Loop", "icon": "cpu", "zoneId": "app"},
          {"id": "gather", "label": "asyncio.gather", "icon": "queue", "zoneId": "app"},
          {"id": "llm", "label": "Model Endpoint", "icon": "cloud", "zoneId": "ext"},
        ],
        "edges": [{"from": "loop", "to": "gather", "label": "Schedule"}, {"from": "gather", "to": "llm", "label": "20x HTTP"}],
        "frames": [
          {
            "title": "Fan-Out",
            "caption": "All 20 requests fire concurrently instead of waiting one by one.",
            "activeNodes": ["loop", "gather"],
            "nodeStates": {"gather": "active"},
            "packets": [{"from": "loop", "to": "gather", "label": "Tasks", "color": "curiosity"}],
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
      expect(summarizeVisualSpecForLike(flow)).toContain(
        "Async Concurrent API Calls"
      );
    }

    const beforeAfter = parseAndValidateVisualSpec(
      JSON.stringify({
        type: "before_after",
        title: "Sequential Loop vs Async Gather",
        naive: {
          title: "Blocking For-Loop",
          nodes: [
            { id: "a", label: "Python Loop", icon: "server" },
            { id: "b", label: "LLM API", icon: "cloud" },
          ],
          edges: [{ from: "a", to: "b" }],
          frames: [
            { title: "Slow", caption: "40s total wait", activeNodes: ["b"] },
          ],
        },
        engineered: {
          title: "Concurrent Gather",
          nodes: [
            { id: "a", label: "asyncio.gather", icon: "server" },
            { id: "b", label: "LLM API", icon: "cloud" },
          ],
          edges: [{ from: "a", to: "b" }],
          frames: [
            {
              title: "Fast",
              caption: "2s parallel I/O",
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
        title: "RAG Query Pipeline",
        actors: [
          { id: "c", label: "User" },
          { id: "r", label: "Retriever" },
          { id: "m", label: "LLM" },
        ],
        steps: [
          {
            from: "c",
            to: "r",
            label: "Question",
            kind: "request",
            note: "Embed & search",
          },
          {
            from: "r",
            to: "m",
            label: "Top-3 Chunks",
            kind: "request",
            note: "Grounded prompt",
          },
          {
            from: "m",
            to: "c",
            label: "Answer",
            kind: "response",
            note: "Cited reply",
          },
        ],
      })
    );
    expect(seq?.type).toBe("sequence_timeline");

    const cells = parseAndValidateVisualSpec(
      JSON.stringify({
        type: "state_cells",
        title: "Chunk Window Overlap",
        frames: [
          {
            title: "Sliding Window",
            caption: "50-token overlap keeps context intact across boundaries",
            cells: [
              { label: "Chunk 0", value: "Tok 0..250", state: "mastery", pointer: "hit" },
              { label: "Chunk 1", value: "Tok 200..450", state: "active" },
            ],
          },
        ],
      })
    );
    expect(cells?.type).toBe("state_cells");

    const lab = parseAndValidateVisualSpec(
      JSON.stringify({
        type: "interactive_lab",
        title: "Queueing Latency Cliff",
        caption: "Drag utilization toward 95% to see p99 climb.",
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
        title: "RAG vs LoRA Fine-Tuning",
        columns: ["RAG", "LoRA"],
        rows: [
          {
            criterion: "Fresh Facts",
            values: ["Instant index update", "Requires retraining"],
            winnerIndex: 0,
          },
          {
            criterion: "Consistent Output Style",
            values: ["Needs long few-shot", "Baked into weights"],
            winnerIndex: 1,
          },
        ],
        takeaway: "Use RAG for dynamic facts and LoRA for style/format.",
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
            cells: [{ label: "Slot 0", value: "Ready", state: "idle" }],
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

  it("UC-3: Stage 1 & Stage 2 prompts use practical Technical Hiring Manager tone and ban PhD math proofs", () => {
    const stage1 = buildStage1BlueprintPrompt({
      targetOutcome: "AI Engineer Interview Prep",
      baselineGk: ["Basic Python"],
    });
    expect(stage1).toContain("Technical Hiring Manager");
    expect(stage1).toContain("NO heavy mathematical proofs");
    expect(stage1).not.toContain("Applied Scientist");

    const stage2 = buildStage2BatchPrompt({
      pathTitle: "Practical AI Engineering",
      targetOutcome: "AI Engineer Interview Prep",
      completedTitles: [],
      targetNodes: [
        {
          nodeKey: "ep_01",
          microTitle: "Chunking Strategies & Hybrid Search",
          coreConcept: "Combining BM25 keyword search with dense embeddings",
          intrigueQuestion:
            "Why does pure vector search miss exact SKU codes that keyword search finds instantly?",
        },
      ],
    });
    expect(stage2).toContain("Technical Hiring Manager");
    expect(stage2).toContain("PhD-level math proofs");
    expect(stage2).toContain(":::visual");
    expect(stage2).toContain("before_after");
    expect(stage2).toContain("architecture_flow");
    expect(stage2).toContain("sequence_timeline");
  });
});