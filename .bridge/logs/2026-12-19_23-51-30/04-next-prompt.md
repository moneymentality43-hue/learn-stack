<execution_report run_id="2026-12-19_23-51-30" repo_name="scroll-novel-learn" repo_id="ec7cfdd4" rolled_back="true">
  <rollback_notice>
    One or more file operations failed. ALL file changes from this turn were atomically rolled back and all terminal commands were skipped.
    Reverted items:
    - REMOVED (was created): lib/clipboard-markdown.ts
    - RESTORED: prompt/stage2-episode.ts
    - RESTORED: lib/reader-engine.ts
    - RESTORED: components/TranceReader.tsx
    - RESTORED: app/globals.css
    - RESTORED: lib/llm-pipeline.ts
    - RESTORED: components/PlanStudio.tsx
    - RESTORED: components/CardDeckReader.tsx
    - RESTORED: components/FeedStream.tsx
    - RESTORED: components/Stage3QuestionCard.tsx
    Please inspect the errors below and send a corrected patch.
  </rollback_notice>

  <applied_files>
    - CREATED -> ROLLED BACK: lib/clipboard-markdown.ts
    - UPDATED -> ROLLED BACK: prompt/stage2-episode.ts
    - UPDATED -> ROLLED BACK: lib/reader-engine.ts
    - UPDATED -> ROLLED BACK: components/TranceReader.tsx
    - UPDATED -> ROLLED BACK: app/globals.css
    - PATCHED -> ROLLED BACK: lib/llm-pipeline.ts
    - PATCHED -> ROLLED BACK: components/PlanStudio.tsx
    - PATCHED -> ROLLED BACK: components/CardDeckReader.tsx
    - PATCHED -> ROLLED BACK: components/FeedStream.tsx
    - PATCHED -> ROLLED BACK: components/Stage3QuestionCard.tsx
    - FAILED (Patch block #2 failed: SEARCH snippet not found in file.): tests/visual-dsl-and-parser.test.ts
  </applied_files>

  <command_results>
    <command cmd="npm test &amp;&amp; npx tsc --noEmit &amp;&amp; npm run lint" cwd="." status="skipped" exit_code="skipped" duration_ms="0">
      (skipped because file changes failed and were rolled back)
    </command>
  </command_results>

  <requested_files>
    <file path="tests/visual-dsl-and-parser.test.ts" lines="207">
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
    expect(stage2).toContain("DYNAMIC FORMAT-BY-FUNCTION");
    expect(stage2).toContain("ZERO FLUFF & STRICT RELEVANCE:");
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
    </file>
  </requested_files>
</execution_report>
