"use client";

import React, { useMemo, useState } from "react";
import type { InteractiveLabSpec } from "@/lib/visual-schema";
import { evaluateLabModel } from "@/lib/visual-lab-math";

interface InteractiveLabCardProps {
  spec: InteractiveLabSpec;
}

export function InteractiveLabCard({ spec }: InteractiveLabCardProps) {
  const [values, setValues] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    for (const s of spec.sliders) {
      initial[s.id] = s.defaultValue;
    }
    return initial;
  });

  const evaluation = useMemo(
    () => evaluateLabModel(spec.model, spec.sliders, values),
    [spec.model, spec.sliders, values]
  );

  return (
    <div className="space-y-4" data-no-card-swipe="true">
      {spec.caption && (
        <p className="text-xs sm:text-sm mb-0" style={{ color: "var(--text-muted)" }}>
          {spec.caption}
        </p>
      )}

      {/* Sliders */}
      <div className="space-y-3">
        {spec.sliders.map((sl) => {
          const val = values[sl.id] ?? sl.defaultValue;
          return (
            <div key={sl.id} className="space-y-1.5">
              <div
                className="flex items-center justify-between text-xs font-extrabold"
                style={{ fontFamily: "var(--font-heading), sans-serif" }}
              >
                <span>{sl.label}</span>
                <span style={{ color: "var(--accent-curiosity)" }}>
                  {val}
                  {sl.unit ? ` ${sl.unit}` : ""}
                </span>
              </div>
              <input
                type="range"
                min={sl.min}
                max={sl.max}
                step={sl.step}
                value={val}
                onChange={(e) =>
                  setValues((prev) => ({
                    ...prev,
                    [sl.id]: Number(e.target.value),
                  }))
                }
                className="w-full cursor-pointer accent-[var(--accent-curiosity)]"
              />
            </div>
          );
        })}
      </div>

      {/* Live Metric Bars */}
      <div
        className="rounded-2xl border p-4 space-y-3"
        style={{
          backgroundColor: "var(--bg-canvas)",
          borderColor: "var(--border-subtle)",
        }}
      >
        {evaluation.metrics.map((m, idx) => {
          const barColor =
            m.status === "danger"
              ? "#EF4444"
              : m.status === "warning"
                ? "#F59E0B"
                : "var(--accent-mastery)";

          return (
            <div key={idx} className="space-y-1">
              <div
                className="flex items-center justify-between text-xs font-bold"
                style={{ fontFamily: "var(--font-heading), sans-serif" }}
              >
                <span style={{ color: "var(--text-muted)" }}>{m.label}</span>
                <span style={{ color: barColor }}>{m.valueText}</span>
              </div>
              <div
                className="h-2.5 w-full rounded-full overflow-hidden"
                style={{ backgroundColor: "var(--bg-card)" }}
              >
                <div
                  className="h-full rounded-full transition-all duration-150"
                  style={{ width: `${m.percent}%`, backgroundColor: barColor }}
                />
              </div>
            </div>
          );
        })}

        <p className="text-xs font-semibold leading-relaxed pt-2 border-t mb-0" style={{ borderColor: "var(--border-subtle)" }}>
          {evaluation.insight}
        </p>
      </div>
    </div>
  );
}