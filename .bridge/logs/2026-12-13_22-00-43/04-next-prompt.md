<execution_report run_id="2026-12-13_22-00-43" repo_name="scroll-novel-learn" repo_id="ec7cfdd4">
  <applied_files>
    (none)
  </applied_files>

  <requested_files>
    <file path="tests/visual-dsl-and-parser.test.ts" lines="175">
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
    expect(stage2).toContain("CALIBRATION RULES (READ FIRST):");
    expect(stage2).toContain(":::visual");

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

    <file path="tests/repo-audit-hardening.test.ts" lines="189">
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
    </file>
  </requested_files>
</execution_report>
