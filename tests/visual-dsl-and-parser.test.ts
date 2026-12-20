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
  parseStage2Episodes,
} from "@/lib/llm-pipeline";
import {
  repairBrokenOrderedMarkers,
  resolvePastedStage2Input,
} from "@/lib/clipboard-markdown";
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
            coreConcept:
              "How genetic information is copied and transcribed into mRNA",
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

    const structuredBlocks = parseVisualStoryBlocks(
      [
        "Lead-in framing sentence.",
        "- **TTL:** Prevents routing loops",
        "- **CIDR:** Compact prefix notation",
        "",
        "1. Client sends SYN",
        "",
        "2. Server replies SYN-ACK",
        "   - Carries MSS option",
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
      "\n2. Server replies SYN-ACK\n  - Carries MSS option"
    );
    expect(structuredParagraphs.at(3)?.text).toContain(
      "| Field | Bits |\n|---|---|\n| Port | 16 |"
    );

    expect(humanizeLatexString("\\text{CO}_2 + O(N \\log N)")).toBe(
      "CO_2 + O(N log N)"
    );

    const tokens = tokenizeInlineFormatting(
      "Complexity is $O(N \\log N)$ using `sort()` with **zero extra RAM** *(Merged into Link)*."
    );
    expect(tokens.map((t) => t.kind)).toEqual([
      "text",
      "math",
      "text",
      "code",
      "text",
      "bold",
      "text",
      "italic",
      "text",
    ]);
  });

  it("repairs Gemini NaN. ordered-list markers, nested LaTeX inside **bold**, and \\left(\\frac{}{}\\right) macros", () => {
    const brokenMd = [
      "### Anatomy of Latency",
      "",
      "NaN. **Processing Delay ($d_{\\text{proc}}$):** Router header inspection.",
      "",
      "NaN. **Transmission Delay ($d_{\\text{trans}}$):** Pushing \\*all\\* $L$ bits:",
      "   \$\$",
      "   d_{\\text{trans}} = \\frac{4,000\\text{ bits}}{10^{10}\\text{ bits/s}}",
      "   \$\$",
      "",
      "### Resolution",
      "",
      "NaN. **First Step:** Resets numbering per section.",
    ].join("\n");

    const repaired = repairBrokenOrderedMarkers(brokenMd);
    expect(repaired).toContain("1. **Processing Delay");
    expect(repaired).toContain("2. **Transmission Delay");
    expect(repaired).toContain("1. **First Step:**");
    expect(repaired).not.toContain("NaN.");

    expect(
      humanizeLatexString(
        "\\min\\left(R,\\ \\frac{4,000\\text{ bits}}{10^{10}\\text{ bps}}\\right) + \\boldsymbol{30\\text{ ms}} + R_1, \\ldots, R_n"
      )
    ).toBe(
      "min(R, (4,000 bits)/(10^{10} bps)) + 30 ms + R_1, ..., R_n"
    );

    const outerTokens = tokenizeInlineFormatting(
      "**Processing Delay ($d_{\\text{proc}}$):**"
    );
    expect(outerTokens.at(0)?.kind).toBe("bold");
    const innerTokens = tokenizeInlineFormatting(
      outerTokens.at(0)?.value ?? ""
    );
    expect(innerTokens.some((t) => t.kind === "math")).toBe(true);
  });

  it("preserves Gemini Enterprise rich HTML clipboard formatting including 5-column layer tables like image.png", () => {
    const geminiHtml = [
      "<p>===NODE: ep_01===</p>",
      "<p>---GK---</p>",
      '<ul><li><p><strong style="font-weight:700">Packet:</strong> Network-layer protocol data unit.</p></li></ul>',
      "<p>---BODY---</p>",
      "<p>Why does upgrading a link from <code>1 Gbps</code> to <code>10 Gbps</code> sometimes yield <strong>zero</strong> speedup?</p>",
      "<h3><strong>1. OSI vs TCP/IP Layering</strong></h3>",
      "<table>",
      "<thead><tr><th>Layer</th><th>OSI</th><th>TCP/IP</th><th>PDU</th><th>Function</th></tr></thead>",
      "<tbody>",
      '<tr><td>L4</td><td><strong>Transport</strong></td><td>Transport</td><td><strong>Segment</strong> (<code>TCP</code>) / <strong>Datagram</strong> (<code>UDP</code>)</td><td>End-to-end port addressing (<code>TCP</code> <span class="katex"><annotation encoding="application/x-tex">20\\text{ B}</annotation><span class="katex-html">20 B</span></span> header)</td></tr>',
      "<tr><td>L1</td><td><strong>Physical</strong></td><td><em>(Merged into Link)</em></td><td><strong>Bits</strong></td><td>Raw signal transmission over copper or fiber</td></tr>",
      "</tbody>",
      "</table>",
      "<p>Export to Sheets</p>",
      '<div class="katex-display"><span class="katex"><annotation encoding="application/x-tex">d_{\\text{trans}} = \\frac{L}{R}</annotation><span class="katex-html">L/R</span></span></div>',
      '<p>:::visual<br>{"type":"state_cells","title":"Buffer","frames":[{"title":"F1","caption":"Cap","cells":[{"label":"Slot","value":"OK","state":"active"}]}]}<br>:::</p>',
      "<p>---TWIST---</p>",
      "<p>TYPE: production_pitfall</p>",
      "<p>TEXT: Small payloads are RTT-bound rather than bandwidth-bound.</p>",
      "<p>===END_NODE===</p>",
    ].join("");

    const strippedPlain =
      "===NODE: ep_01===\n---GK---\nPacket: Network-layer protocol data unit.\n---BODY---\nWhy does upgrading a link...";

    const resolved = resolvePastedStage2Input({
      html: geminiHtml,
      plainText: strippedPlain,
    });

    expect(resolved.usedRichHtml).toBe(true);
    expect(resolved.text).toContain("### 1. OSI vs TCP/IP Layering");
    expect(resolved.text).toContain(
      "| L4 | **Transport** | Transport | **Segment** (`TCP`) / **Datagram** (`UDP`) | End-to-end port addressing (`TCP` $20\\text{ B}$ header) |"
    );
    expect(resolved.text).toContain("*(Merged into Link)*");
    expect(resolved.text).not.toContain("Export to Sheets");
    expect(resolved.text).toContain("$$\nd_{\\text{trans}} = \\frac{L}{R}\n$$");

    const parsedEp = parseStage2Episodes(resolved.text, new Set(["ep_01"]));
    expect(parsedEp.ok).toBe(true);
    if (parsedEp.ok) {
      const ep = parsedEp.episodes.at(0)!;
      const storyBlocks = parseVisualStoryBlocks(ep.bodyMarkdown);
      expect(storyBlocks.some((b) => b.type === "heading")).toBe(true);
      expect(storyBlocks.some((b) => b.type === "visual")).toBe(true);
    }
  });
});