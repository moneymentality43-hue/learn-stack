import { describe, it, expect } from "vitest";
import type { LocalConceptNode } from "@/lib/db";
import { computeFlowVisualLayout } from "@/lib/visual-layout";
import { evaluateLabModel } from "@/lib/visual-lab-math";
import { resolveMiniDagNeighbors } from "@/components/visuals/MiniDagContextStrip";

describe("Milestone 11 — Dagre Responsive Layout, Parametric Lab Math & Mini-DAG Context (Plan 11 TEST-1)", () => {
  it("UC-1: computes valid TB (mobile) and LR (desktop) Dagre coordinates, zone boxes, and SVG paths", () => {
    const base = {
      nodes: [
        { id: "c", label: "Client", icon: "client" as const, zoneId: "edge" },
        { id: "s", label: "API Server", icon: "server" as const, zoneId: "core" },
        { id: "d", label: "NVMe WAL", icon: "disk" as const, zoneId: "core" },
      ],
      edges: [
        { from: "c", to: "s", label: "RPC" },
        { from: "s", to: "d", label: "fsync" },
      ],
      zones: [
        { id: "edge", label: "Edge" },
        { id: "core", label: "Storage Node" },
      ],
    };

    const mobileTB = computeFlowVisualLayout({ ...base, direction: "TB" });
    const desktopLR = computeFlowVisualLayout({ ...base, direction: "LR" });

    expect(mobileTB.nodes).toHaveLength(3);
    expect(mobileTB.edges).toHaveLength(2);
    expect(mobileTB.zones).toHaveLength(2);
    expect(mobileTB.edges.at(0)?.pathD).toMatch(/^M \d+ \d+ Q/);

    // Desktop LR should be wider than tall relative to mobile TB
    expect(desktopLR.width).toBeGreaterThan(mobileTB.width);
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