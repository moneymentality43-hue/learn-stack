import { describe, it, expect } from "vitest";
import type { LocalConceptNode } from "@/lib/db";
import { computeFlowVisualLayout } from "@/lib/visual-layout";
import { evaluateLabModel } from "@/lib/visual-lab-math";
import { resolveMiniDagNeighbors } from "@/components/visuals/MiniDagContextStrip";

describe("Milestone 11 — Dagre Multi-Rank Routing, Parametric Lab Math & Mini-DAG Context", () => {
  it("UC-1: computes valid TB and LR Dagre coordinates and routes skip-rank bypass edges AROUND intermediate nodes", () => {
    const skipRankGraph = {
      nodes: [
        { id: "p", label: "User Process", icon: "client" as const },
        { id: "buf", label: "User Stdio Buffer", icon: "cache" as const },
        { id: "sys", label: "CPU Syscall Gate", icon: "lock" as const },
      ],
      edges: [
        { from: "p", to: "buf", label: "fwrite(1B)" },
        { from: "buf", to: "sys", label: "Flush 4KB" },
        // Skip-rank bypass edge from rank 0 -> rank 2 (previously sliced straight through `buf`!)
        { from: "p", to: "sys", label: "Raw write(1B)" },
      ],
    };

    const lr = computeFlowVisualLayout({ ...skipRankGraph, direction: "LR" });
    const tb = computeFlowVisualLayout({ ...skipRankGraph, direction: "TB" });

    expect(lr.nodes).toHaveLength(3);
    expect(lr.edges).toHaveLength(3);
    expect(lr.width).toBeGreaterThan(tb.width);

    const middleNode = lr.nodes.find((n) => n.node.id === "buf")!;
    const bypassEdge = lr.edges.find((e) => e.edge.label === "Raw write(1B)")!;

    // Verify the bypass edge's label anchor is routed vertically outside the middle node's bounding box
    const overlapsMiddleVertically =
      bypassEdge.labelY >= middleNode.y &&
      bypassEdge.labelY <= middleNode.y + middleNode.height;
    expect(overlapsMiddleVertically).toBe(false);
  });

  it("UC-3 & EC-2: evaluates queue_latency asymptote safely and proves 4-node quorum wastes a server", () => {
    const cliff = evaluateLabModel(
      "queue_latency",
      [
        {
          id: "u",
          label: "Utilization",
          min: 10,
          max: 100,
          step: 1,
          defaultValue: 99,
          unit: "%",
        },
      ],
      { u: 100 }
    );
    expect(cliff.metrics.every((m) => !m.valueText.includes("NaN"))).toBe(true);
    expect(cliff.metrics.every((m) => !m.valueText.includes("Infinity"))).toBe(
      true
    );
    expect(cliff.insight.toLowerCase()).toContain("latency cliff");

    const q4 = evaluateLabModel(
      "quorum",
      [
        {
          id: "n",
          label: "Cluster Size",
          min: 3,
          max: 9,
          step: 1,
          defaultValue: 4,
        },
      ],
      { n: 4 }
    );
    expect(q4.insight).toContain("wastes a server");
  });

  it("UC-4: resolves incoming prerequisites and outgoing dependent nodes for Stage 1 MiniDagContextStrip", () => {
    const now = "2026-12-13T14:00:00.000Z";
    const nodes: LocalConceptNode[] = [
      {
        id: "1",
        nodeKey: "ep_01",
        userId: "u1",
        pathId: "p1",
        microTitle: "Prereq",
        coreConcept: "C1",
        intrigueQuestion: "Q1?",
        prerequisites: [],
        status: "completed",
        hasContent: true,
        lastParagraphIndex: 0,
        updatedAt: now,
      },
      {
        id: "2",
        nodeKey: "ep_02",
        userId: "u1",
        pathId: "p1",
        microTitle: "Current",
        coreConcept: "C2",
        intrigueQuestion: "Q2?",
        prerequisites: ["ep_01"],
        status: "unlocked",
        hasContent: true,
        lastParagraphIndex: 0,
        updatedAt: now,
      },
      {
        id: "3",
        nodeKey: "ep_03",
        userId: "u1",
        pathId: "p1",
        microTitle: "Child",
        coreConcept: "C3",
        intrigueQuestion: "Q3?",
        prerequisites: ["ep_02"],
        status: "locked",
        hasContent: false,
        lastParagraphIndex: 0,
        updatedAt: now,
      },
    ];

    const { prereqs, unlocks } = resolveMiniDagNeighbors(nodes.at(1)!, nodes);
    expect(prereqs.map((n) => n.nodeKey)).toEqual(["ep_01"]);
    expect(unlocks.map((n) => n.nodeKey)).toEqual(["ep_03"]);
  });
});