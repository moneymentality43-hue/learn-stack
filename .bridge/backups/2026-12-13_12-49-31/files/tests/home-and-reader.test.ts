import "fake-indexeddb/auto";
import { describe, it, expect } from "vitest";
import type { LocalConceptNode } from "@/lib/db";
import {
  evaluateImplicitScrollCompletion,
  parseStoryBlocks,
  pickNextLessonForPath,
  sanitizeAntiBionicBold,
} from "@/lib/reader-engine";

describe("Milestone 5 — DAG Next-Lesson Tie-Breaker (Plan 05 TEST-1)", () => {
  it("UC-2: prioritizes in_progress first, then highest downstream child count, and exposes parallel ready siblings", () => {
    const now = "2026-12-12T18:00:00.000Z";
    const nodes: LocalConceptNode[] = [
      {
        id: "leaf-ready",
        nodeKey: "ep_01",
        userId: "u1",
        pathId: "p1",
        microTitle: "Leaf Root",
        coreConcept: "No dependents",
        intrigueQuestion: "Q1?",
        prerequisites: [],
        status: "unlocked",
        hasContent: true,
        lastParagraphIndex: 0,
        updatedAt: now,
      },
      {
        id: "hub-ready",
        nodeKey: "ep_02",
        userId: "u1",
        pathId: "p1",
        microTitle: "Bottleneck Root",
        coreConcept: "Unlocks 2 children",
        intrigueQuestion: "Q2?",
        prerequisites: [],
        status: "unlocked",
        hasContent: true,
        lastParagraphIndex: 0,
        updatedAt: now,
      },
      {
        id: "child-a",
        nodeKey: "ep_03",
        userId: "u1",
        pathId: "p1",
        microTitle: "Child A",
        coreConcept: "Depends on ep_02",
        intrigueQuestion: "Q3?",
        prerequisites: ["ep_02"],
        status: "locked",
        hasContent: false,
        lastParagraphIndex: 0,
        updatedAt: now,
      },
      {
        id: "child-b",
        nodeKey: "ep_04",
        userId: "u1",
        pathId: "p1",
        microTitle: "Child B",
        coreConcept: "Depends on ep_03",
        intrigueQuestion: "Q4?",
        prerequisites: ["ep_03"],
        status: "locked",
        hasContent: false,
        lastParagraphIndex: 0,
        updatedAt: now,
      },
    ];

    // Both ep_01 and ep_02 are unlocked & ready -> ep_02 wins because it unlocks 2 downstream nodes
    const pick1 = pickNextLessonForPath(nodes);
    expect(pick1.primary?.nodeKey).toBe("ep_02");
    expect(pick1.unlockedReadySiblings).toHaveLength(2);

    // Once ep_01 becomes in_progress, in_progress takes top priority
    const withInProgress = nodes.map((n) =>
      n.nodeKey === "ep_01" ? { ...n, status: "in_progress" as const } : n
    );
    const pick2 = pickNextLessonForPath(withInProgress);
    expect(pick2.primary?.nodeKey).toBe("ep_01");
  });
});

describe("Milestone 5 — Dual Completion Guard & Anti-Bionic Story Parser (UC-4, EC-1, EC-3)", () => {
  it("UC-4 & EC-1: auto-completes at >=90% scroll + >=45s dwell when Q&A OFF, and blocks <45s fast-skims", () => {
    // Fast-skim (<45s) at 95% scroll -> does NOT auto-complete; prompts manual confirm
    const fastSkim = evaluateImplicitScrollCompletion({
      enableClosingQA: false,
      scrollProgressRatio: 0.95,
      dwellSeconds: 18,
      alreadyCompleted: false,
    });
    expect(fastSkim.shouldAutoComplete).toBe(false);
    expect(fastSkim.showManualFastSkimPrompt).toBe(true);

    // Genuine read (>=45s) at 92% scroll -> auto-completes!
    const genuineRead = evaluateImplicitScrollCompletion({
      enableClosingQA: false,
      scrollProgressRatio: 0.92,
      dwellSeconds: 52,
      alreadyCompleted: false,
    });
    expect(genuineRead.shouldAutoComplete).toBe(true);
    expect(genuineRead.showManualFastSkimPrompt).toBe(false);

    // When Closing Q&A is ON, scroll alone never auto-completes
    const qaMode = evaluateImplicitScrollCompletion({
      enableClosingQA: true,
      scrollProgressRatio: 0.99,
      dwellSeconds: 120,
      alreadyCompleted: false,
    });
    expect(qaMode.shouldAutoComplete).toBe(false);
  });

  it("EC-3: strips half-word Bionic bolding while preserving ### sub-headings and semantic phrase bolding", () => {
    const raw = [
      "### Why Locks Collapse Under Contention",
      "When **th**ree **se**rvers fight over a **shared mutex lock**, latency spikes exponentially.",
      "",
      "### Queueing Theory to the Rescue",
      "At 95% utilization, wait times explode.",
    ].join("\n");

    expect(sanitizeAntiBionicBold("**ba**sic **alg**orithm")).toBe(
      "basic algorithm"
    );

    const blocks = parseStoryBlocks(raw);
    expect(blocks).toHaveLength(4);
    expect(blocks.at(0)).toEqual({
      type: "heading",
      text: "Why Locks Collapse Under Contention",
    });

    const firstPara = blocks.at(1);
    expect(firstPara?.type).toBe("paragraph");
    if (firstPara?.type === "paragraph") {
      expect(firstPara.paragraphIndex).toBe(0);
      expect(firstPara.text).toContain("three servers");
      expect(firstPara.text).toContain("**shared mutex lock**");
    }
  });
});