"use client";

import React, { useMemo } from "react";
import { ArrowRight } from "lucide-react";
import type { LocalConceptNode } from "@/lib/db";

interface MiniDagContextStripProps {
  currentNode: LocalConceptNode;
  allPathNodes: LocalConceptNode[];
}

export function resolveMiniDagNeighbors(
  currentNode: LocalConceptNode,
  allPathNodes: LocalConceptNode[]
): {
  prereqs: LocalConceptNode[];
  unlocks: LocalConceptNode[];
} {
  const byKey = new Map(allPathNodes.map((n) => [n.nodeKey, n]));
  const prereqs = currentNode.prerequisites
    .map((k) => byKey.get(k))
    .filter((n): n is LocalConceptNode => Boolean(n));

  const unlocks = allPathNodes.filter((n) =>
    n.prerequisites.includes(currentNode.nodeKey)
  );

  return { prereqs, unlocks };
}

/**
 * Zero-LLM-token spatial DAG context breadcrumb displayed on Stage 1 Question Cards.
 */
export function MiniDagContextStrip({
  currentNode,
  allPathNodes,
}: MiniDagContextStripProps) {
  const { prereqs, unlocks } = useMemo(
    () => resolveMiniDagNeighbors(currentNode, allPathNodes),
    [currentNode, allPathNodes]
  );

  if (prereqs.length === 0 && unlocks.length === 0) {
    return null;
  }

  return (
    <div
      className="flex flex-wrap items-center gap-1.5 text-[10px] font-extrabold pt-2"
      style={{ fontFamily: "var(--font-heading), sans-serif" }}
    >
      {prereqs.slice(0, 2).map((p) => (
        <span
          key={p.id}
          className="px-2 py-0.5 rounded-md border"
          style={{
            backgroundColor: "var(--bg-canvas)",
            borderColor: "var(--border-subtle)",
            color: "var(--accent-mastery)",
          }}
        >
          {p.nodeKey}
        </span>
      ))}

      {prereqs.length > 0 && (
        <ArrowRight
          className="w-3 h-3 shrink-0"
          style={{ color: "var(--text-muted)" }}
        />
      )}

      <span
        className="px-2 py-0.5 rounded-md border"
        style={{
          backgroundColor:
            "color-mix(in srgb, var(--accent-curiosity) 14%, var(--bg-canvas))",
          borderColor: "var(--accent-curiosity)",
          color: "var(--accent-curiosity)",
        }}
      >
        {currentNode.nodeKey} (Now)
      </span>

      {unlocks.length > 0 && (
        <>
          <ArrowRight
            className="w-3 h-3 shrink-0"
            style={{ color: "var(--text-muted)" }}
          />
          {unlocks.slice(0, 2).map((u) => (
            <span
              key={u.id}
              className="px-2 py-0.5 rounded-md border"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-muted)",
              }}
            >
              {u.nodeKey}
            </span>
          ))}
        </>
      )}
    </div>
  );
}