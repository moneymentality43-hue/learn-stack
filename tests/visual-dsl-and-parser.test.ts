import { describe, it, expect } from "vitest";
import {
  parseAndValidateVisualSpec,
  summarizeVisualSpecForLike,
} from "@/lib/visual-schema";
import { parseVisualStoryBlocks } from "@/lib/reader-engine";
import {
  buildStage1BlueprintPrompt,
  buildStage2BatchPrompt,
  parseStage1Blueprint,
} from "@/lib/llm-pipeline";
import {
  humanizeLatexString,
  tokenizeInlineFormatting,
} from "@/components/TranceReader";

const FENCE = "`".repeat(3);

describe("Milestone 10 — Visual DSL Validators, Auto-Calibrated General Prompts & LaTeX Formatting", () => {
  it("UC-1 & EC-2: validates visual specs, tolerates code fences & trailing commas, and summarizes for Likes", () => {
    const fencedFlow = [
      `${FENCE}json`,
      `{
        "type": "architecture_flow",
        "title": "DNA Transcription Pipeline",
        "zones": [{"id": "nuc", "label": "Nucleus"}],
        "nodes": [
          {"id": "dna", "label": "DNA Template", "icon": "db", "zoneId": "nuc"},
          {"id": "pol", "label": "RNA Polymerase", "icon": "cpu", "zoneId": "nuc"},
          {"id": "mrna", "label": "mRNA Strand", "icon": "queue", "zoneId": "nuc"},
        ],
        "edges": [{"from": "dna", "to": "pol", "label": "Bind"}, {"from": "pol", "to": "mrna", "label": "Elongate"}],
        "frames": [
          {
            "title": "Initiation",
            "caption": "RNA Polymerase binds to the promoter region.",
            "activeNodes": ["dna", "pol"],
            "nodeStates": {"pol": "active"},
            "packets": [{"from": "dna", "to": "pol", "label": "Promoter", "color": "curiosity"}],
          }
        ]
      }`,
      FENCE,
    ].join("\n");

    const flow = parseAndValidateVisualSpec(fencedFlow);
    expect(flow?.type).toBe("architecture_flow");
    if (flow?.type === "architecture_flow") {
      expect(flow.nodes).toHaveLength(3);
      expect(summarizeVisualSpecForLike(flow)).toContain(
        "DNA Transcription Pipeline"
      );
    }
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
            cells: [{ label: "Slot 0", value: "Clean", state: "idle" }],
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
      "{ broken json...",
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

  it("UC-3: Stage 1 & Stage 2 prompts are domain-general, auto-calibrate from outcome, and parse calibratedPersona", () => {
    const stage1 = buildStage1BlueprintPrompt({
      targetOutcome: "understanding biotechnology",
      baselineGk: [],
    });
    expect(stage1).toContain(
      "Act as a Master Curriculum Architect and Experienced Domain Practitioner."
    );
    expect(stage1).toContain("CALIBRATION RULES (READ FIRST):");
    expect(stage1).toContain("Broad/Conceptual");
    expect(stage1).toContain("Career/Interview/Applied");
    expect(stage1).toContain("Deep/Specialized");
    expect(stage1).toContain('"calibratedPersona"');

    const blueprintRes = parseStage1Blueprint(
      JSON.stringify({
        calibratedPersona:
          "Biotechnology Educator — Foundational Intuition & Core Molecular Mechanisms",
        pathTitle: "Foundations of Modern Biotechnology",
        nodes: [
          {
            nodeKey: "ep_01",
            microTitle: "DNA Replication & Transcription",
            coreConcept: "How genetic information is copied and transcribed into mRNA",
            intrigueQuestion:
              "How does a cell copy 3 billion base pairs in hours with fewer than 1 mistake per billion letters?",
            prerequisites: [],
          },
        ],
      })
    );
    expect(blueprintRes.ok).toBe(true);
    if (blueprintRes.ok) {
      expect(blueprintRes.data.calibratedPersona).toContain(
        "Biotechnology Educator"
      );
    }

    const stage2 = buildStage2BatchPrompt({
      pathTitle: "Foundations of Modern Biotechnology",
      targetOutcome: "understanding biotechnology",
      calibratedPersona:
        "Biotechnology Educator — Foundational Intuition & Core Molecular Mechanisms",
      completedTitles: [],
      targetNodes: [
        {
          nodeKey: "ep_01",
          microTitle: "DNA Replication & Transcription",
          coreConcept: "How genetic information is copied into mRNA",
          intrigueQuestion: "How does polymerase proofread base pairs?",
        },
      ],
    });
    expect(stage2).toContain("Experienced Domain Practitioner");
    expect(stage2).toContain("Biotechnology Educator");
    expect(stage2).toContain(
      "CALIBRATION & FIRST-PRINCIPLES RULES (READ FIRST):"
    );
    expect(stage2).toContain("THE INTRIGUE HOOK (DO NOT ANSWER IMMEDIATELY):");
    expect(stage2).toContain("MANDATORY 4-STAGE BOTTOM-UP PROGRESSION");
    expect(stage2).toContain("DYNAMIC FORMAT-BY-FUNCTION");
    expect(stage2).toContain(":::visual");

    // Verify dynamic Format-by-Function blocks (lists + micro-table) preserve line breaks
    const structuredBlocks = parseVisualStoryBlocks(
      [
        "Lead-in framing sentence.",
        "- **TTL:** Prevents routing loops",
        "- **CIDR:** Compact prefix notation",
        "",
        "1. Client sends SYN",
        "2. Server replies SYN-ACK",
        "",
        "| Field | Bits |",
        "|---|---|",
        "| Port | 16 |",
      ].join("\n")
    );
    const structuredParagraphs = structuredBlocks.filter(
      (b) => b.type === "paragraph"
    );
    expect(structuredParagraphs).toHaveLength(4);
    expect(structuredParagraphs.at(1)?.text).toContain("\n- **CIDR:**");
    expect(structuredParagraphs.at(2)?.text).toContain(
      "\n2. Server replies SYN-ACK"
    );
    expect(structuredParagraphs.at(3)?.text).toContain(
      "| Field | Bits |\n|---|---|\n| Port | 16 |"
    );

    // Verify LaTeX & inline code tokenization
    expect(humanizeLatexString("\\text{CO}_2 + O(N \\log N)")).toBe(
      "CO_2 + O(N log N)"
    );
    const tokens = tokenizeInlineFormatting(
      "Complexity is $O(N \\log N)$ using `sort()` with **zero extra RAM**."
    );
    expect(tokens.map((t) => t.kind)).toEqual([
      "text",
      "math",
      "text",
      "code",
      "text",
      "bold",
      "text",
    ]);
  });
});