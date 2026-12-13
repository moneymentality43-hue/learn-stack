"use client";

import React, { useMemo } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MarkerType,
  Position,
  type Node,
  type Edge,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import dagre from "@dagrejs/dagre";
import type { LocalConceptNode } from "@/lib/db";

interface DagGraphCanvasProps {
  nodes: LocalConceptNode[];
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
}

const NODE_WIDTH = 240;
const NODE_HEIGHT = 86;

function getVisualStyleForNode(
  node: LocalConceptNode,
  isSelected: boolean
): React.CSSProperties {
  const isDone = node.status === "completed" || node.status === "skipped";
  const isUnlocked =
    node.status === "unlocked" || node.status === "in_progress";

  let border = "1.5px solid var(--border-subtle)";
  let opacity = 0.58;

  if (isDone) {
    border = "2px solid var(--accent-mastery)";
    opacity = 1;
  } else if (isUnlocked && node.hasContent) {
    border = "2px solid var(--accent-curiosity)";
    opacity = 1;
  } else if (isUnlocked && !node.hasContent) {
    border = "2px dashed var(--accent-curiosity)";
    opacity = 0.95;
  }

  return {
    width: NODE_WIDTH,
    borderRadius: "16px",
    padding: "10px 12px",
    backgroundColor: "var(--bg-card)",
    color: "var(--text-body)",
    border,
    opacity,
    boxShadow: isSelected
      ? "0 0 0 3px color-mix(in srgb, var(--accent-curiosity) 35%, transparent)"
      : "none",
    cursor: "pointer",
    textAlign: "left",
    fontFamily: "var(--font-heading), sans-serif",
  };
}

function getStatusBadgeText(node: LocalConceptNode): string {
  if (node.status === "completed") return "Completed";
  if (node.status === "skipped") return "Skipped (GK)";
  if (
    (node.status === "unlocked" || node.status === "in_progress") &&
    node.hasContent
  ) {
    return "Ready to Read";
  }
  if (node.status === "unlocked" && !node.hasContent) {
    return "Needs Text";
  }
  return "Locked";
}

export default function DagGraphCanvas({
  nodes,
  selectedNodeId,
  onSelectNode,
}: DagGraphCanvasProps) {
  const { flowNodes, flowEdges } = useMemo(() => {
    const g = new dagre.graphlib.Graph();
    g.setDefaultEdgeLabel(() => ({}));
    g.setGraph({ rankdir: "TB", nodesep: 44, ranksep: 68 });

    const byKey = new Map<string, LocalConceptNode>();
    for (const n of nodes) {
      byKey.set(n.nodeKey, n);
      g.setNode(n.id, { width: NODE_WIDTH, height: NODE_HEIGHT });
    }

    const builtEdges: Edge[] = [];
    for (const n of nodes) {
      for (const reqKey of n.prerequisites) {
        const parent = byKey.get(reqKey);
        if (parent) {
          g.setEdge(parent.id, n.id);
          const parentDone =
            parent.status === "completed" || parent.status === "skipped";
          builtEdges.push({
            id: `${parent.id}->${n.id}`,
            source: parent.id,
            target: n.id,
            animated:
              parentDone &&
              (n.status === "unlocked" || n.status === "in_progress"),
            style: {
              stroke: parentDone
                ? "var(--accent-mastery)"
                : "var(--border-subtle)",
              strokeWidth: 2,
            },
            markerEnd: {
              type: MarkerType.ArrowClosed,
              color: parentDone
                ? "var(--accent-mastery)"
                : "var(--border-subtle)",
            },
          });
        }
      }
    }

    dagre.layout(g);

    const builtNodes: Node[] = nodes.map((n) => {
      const pos = g.node(n.id) ?? { x: 0, y: 0 };
      const isSelected = n.id === selectedNodeId;
      const badge = getStatusBadgeText(n);

      return {
        id: n.id,
        position: {
          x: pos.x - NODE_WIDTH / 2,
          y: pos.y - NODE_HEIGHT / 2,
        },
        sourcePosition: Position.Bottom,
        targetPosition: Position.Top,
        style: getVisualStyleForNode(n, isSelected),
        data: {
          label: (
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider">
                <span style={{ color: "var(--text-muted)" }}>{n.nodeKey}</span>
                <span
                  style={{
                    color:
                      n.status === "completed" || n.status === "skipped"
                        ? "var(--accent-mastery)"
                        : n.status === "locked"
                          ? "var(--text-muted)"
                          : "var(--accent-curiosity)",
                  }}
                >
                  {badge}
                </span>
              </div>
              <div className="text-xs font-extrabold leading-snug line-clamp-2">
                {n.microTitle}
              </div>
            </div>
          ),
        },
      };
    });

    return { flowNodes: builtNodes, flowEdges: builtEdges };
  }, [nodes, selectedNodeId]);

  return (
    <div
      className="w-full h-[420px] sm:h-[500px] rounded-2xl border overflow-hidden"
      style={{
        backgroundColor: "var(--bg-canvas)",
        borderColor: "var(--border-subtle)",
      }}
    >
      <ReactFlow
        nodes={flowNodes}
        edges={flowEdges}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        nodesDraggable={false}
        nodesConnectable={false}
        onNodeClick={(_, clickedNode) => onSelectNode(clickedNode.id)}
        proOptions={{ hideAttribution: true }}
      >
        <Background gap={22} size={1} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}