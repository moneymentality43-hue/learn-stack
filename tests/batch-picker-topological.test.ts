import { describe, it, expect } from "vitest";
import type { LocalConceptNode } from "@/lib/db";
import { pickNextNodesForBatchPrompt } from "@/lib/llm-pipeline";

describe("Bugfix Regression — Topological Lookahead in Copy Next Batch Prompt", () => {
  it("continues picking ep_02, ep_03, ep_04 in topological order even after ep_01 is hydrated (hasContent=true) and downstream nodes are still locked", () => {
    const now = "2026-12-13T13:15:00.000Z";
    const nodes: LocalConceptNode[] = [
      {
        id: "1",
        nodeKey: "ep_01",
        userId: "u1",
        pathId: "p1",
        microTitle: "Root Concept",
        coreConcept: "C1",
        intrigueQuestion: "Q1?",
        prerequisites: [],
        status: "unlocked",
        hasContent: true, // User already pasted ep_01!
        lastParagraphIndex: 0,
        updatedAt: now,
      },
      {
        id: "2",
        nodeKey: "ep_02",
        userId: "u1",
        pathId: "p1",
        microTitle: "Second Concept",
        coreConcept: "C2",
        intrigueQuestion: "Q2?",
        prerequisites: ["ep_01"],
        status: "locked", // Still locked for reading until ep_01 is read
        hasContent: false,
        lastParagraphIndex: 0,
        updatedAt: now,
      },
      {
        id: "3",
        nodeKey: "ep_03",
        userId: "u1",
        pathId: "p1",
        microTitle: "Third Concept",
        coreConcept: "C3",
        intrigueQuestion: "Q3?",
        prerequisites: ["ep_02"],
        status: "locked",
        hasContent: false,
        lastParagraphIndex: 0,
        updatedAt: now,
      },
      {
        id: "4",
        nodeKey: "ep_04",
        userId: "u1",
        pathId: "p1",
        microTitle: "Fourth Concept",
        coreConcept: "C4",
        intrigueQuestion: "Q4?",
        prerequisites: ["ep_03"],
        status: "locked",
        hasContent: false,
        lastParagraphIndex: 0,
        updatedAt: now,
      },
    ];

    const nextBatch = pickNextNodesForBatchPrompt(nodes, 3);
    expect(nextBatch.map((n) => n.nodeKey)).toEqual([
      "ep_02",
      "ep_03",
      "ep_04",
    ]);
  });
});