"use client";

import React from "react";
import { Check } from "lucide-react";
import type { DecisionMatrixSpec } from "@/lib/visual-schema";

interface VisualCheatSheetCardProps {
  spec: DecisionMatrixSpec;
}

export function VisualCheatSheetCard({ spec }: VisualCheatSheetCardProps) {
  return (
    <div className="space-y-3" data-no-card-swipe="true">
      <div
        className="w-full overflow-x-auto rounded-2xl border"
        style={{
          backgroundColor: "var(--bg-canvas)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr
              className="border-b"
              style={{
                borderColor: "var(--border-subtle)",
                fontFamily: "var(--font-heading), sans-serif",
              }}
            >
              <th className="py-2.5 px-3 font-extrabold">Criterion</th>
              {spec.columns.map((col, idx) => (
                <th key={idx} className="py-2.5 px-3 font-extrabold">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {spec.rows.map((row, rIdx) => (
              <tr
                key={rIdx}
                className="border-b last:border-b-0"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <td
                  className="py-2.5 px-3 font-bold"
                  style={{ fontFamily: "var(--font-heading), sans-serif" }}
                >
                  {row.criterion}
                </td>
                {spec.columns.map((_, cIdx) => {
                  const val = row.values.at(cIdx) ?? "—";
                  const isWinner = row.winnerIndex === cIdx;
                  return (
                    <td
                      key={cIdx}
                      className="py-2.5 px-3 font-medium"
                      style={{
                        color: isWinner
                          ? "var(--accent-mastery)"
                          : "var(--text-body)",
                        fontWeight: isWinner ? 800 : 500,
                      }}
                    >
                      <span className="inline-flex items-center gap-1">
                        {isWinner && <Check className="w-3 h-3 shrink-0" />}
                        {val}
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {spec.takeaway && (
        <div
          className="rounded-xl border px-3.5 py-2.5 text-xs font-bold leading-relaxed"
          style={{
            backgroundColor: "var(--bg-canvas)",
            borderColor: "var(--accent-mastery)",
            color: "var(--accent-mastery)",
          }}
        >
          Rule of Thumb: {spec.takeaway}
        </div>
      )}
    </div>
  );
}