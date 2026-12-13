"use client";

import React, { useEffect, useState } from "react";
import { Play, Pause, ChevronLeft, ChevronRight } from "lucide-react";
import type { SequenceTimelineSpec } from "@/lib/visual-schema";

interface SequenceTimelinePlayerProps {
  spec: SequenceTimelineSpec;
}

export function SequenceTimelinePlayer({ spec }: SequenceTimelinePlayerProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(false);

  const total = spec.steps.length;
  const safeIdx = Math.min(stepIdx, Math.max(0, total - 1));
  const currentStep = spec.steps.at(safeIdx)!;

  useEffect(() => {
    if (!playing || total <= 1) return;
    const t = setInterval(() => {
      setStepIdx((prev) => (prev + 1) % total);
    }, 2800);
    return () => clearInterval(t);
  }, [playing, total]);

  const actorIndex = new Map(spec.actors.map((a, i) => [a.id, i]));
  const colWidth = 115;
  const svgWidth = Math.max(300, spec.actors.length * colWidth + 24);
  const rowHeight = 46;
  const headerY = 44;
  const svgHeight = headerY + total * rowHeight + 22;

  return (
    <div className="space-y-3" data-no-card-swipe="true">
      <div
        className="w-full overflow-x-auto rounded-2xl border p-2"
        style={{
          backgroundColor: "var(--bg-canvas)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full h-auto block mx-auto"
          style={{ minWidth: "280px" }}
          role="img"
          aria-label={spec.title}
        >
          {/* Actor Headers & Vertical Lifelines */}
          {spec.actors.map((actor, idx) => {
            const cx = idx * colWidth + colWidth / 2 + 12;
            return (
              <g key={actor.id}>
                <line
                  x1={cx}
                  y1={headerY}
                  x2={cx}
                  y2={svgHeight - 10}
                  stroke="var(--border-subtle)"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                />
                <rect
                  x={cx - 46}
                  y={8}
                  width="92"
                  height="30"
                  rx="10"
                  fill="var(--bg-card)"
                  stroke="var(--border-subtle)"
                  strokeWidth="1.3"
                />
                <text
                  x={cx}
                  y={27}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="800"
                  fill="var(--text-body)"
                  style={{ fontFamily: "var(--font-heading), sans-serif" }}
                >
                  {actor.label.slice(0, 14)}
                </text>
              </g>
            );
          })}

          {/* Step Message Arrows */}
          {spec.steps.map((step, idx) => {
            const fromCol = actorIndex.get(step.from) ?? 0;
            const toCol = actorIndex.get(step.to) ?? 0;
            const x1 = fromCol * colWidth + colWidth / 2 + 12;
            const x2 = toCol * colWidth + colWidth / 2 + 12;
            const y = headerY + idx * rowHeight + 28;
            const isActive = idx === safeIdx;
            const isPast = idx < safeIdx;

            const strokeColor =
              step.kind === "error" || step.kind === "timeout"
                ? "#EF4444"
                : step.kind === "response"
                  ? "var(--accent-mastery)"
                  : "var(--accent-curiosity)";

            const dir = x2 >= x1 ? 1 : -1;
            const endX = x2 === x1 ? x1 + 36 : x2 - dir * 8;

            return (
              <g
                key={idx}
                opacity={isActive ? 1 : isPast ? 0.65 : 0.25}
                onClick={() => {
                  setPlaying(false);
                  setStepIdx(idx);
                }}
                style={{ cursor: "pointer" }}
              >
                <line
                  x1={x1}
                  y1={y}
                  x2={endX}
                  y2={y}
                  stroke={strokeColor}
                  strokeWidth={isActive ? 2.6 : 1.6}
                  strokeDasharray={step.kind === "response" ? "5 3" : undefined}
                />
                {x2 !== x1 && (
                  <polygon
                    points={`${x2},${y} ${x2 - dir * 8},${y - 4.5} ${x2 - dir * 8},${y + 4.5}`}
                    fill={strokeColor}
                  />
                )}
                <text
                  x={(x1 + x2) / 2}
                  y={y - 7}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight={isActive ? "800" : "600"}
                  fill={isActive ? strokeColor : "var(--text-body)"}
                  style={{ fontFamily: "var(--font-heading), sans-serif" }}
                >
                  {step.kind === "error" || step.kind === "timeout" ? "✗ " : ""}
                  {step.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div
        className="rounded-2xl border px-4 py-3 space-y-1"
        style={{
          backgroundColor: "var(--bg-canvas)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div
          className="text-[11px] font-extrabold uppercase tracking-wider"
          style={{
            color:
              currentStep.kind === "error" || currentStep.kind === "timeout"
                ? "#EF4444"
                : "var(--accent-curiosity)",
            fontFamily: "var(--font-heading), sans-serif",
          }}
        >
          Event {safeIdx + 1}/{total} · {currentStep.label}
        </div>
        <p className="text-xs sm:text-sm font-medium leading-relaxed mb-0">
          {currentStep.note}
        </p>
      </div>

      {total > 1 && (
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-extrabold cursor-pointer"
            style={{
              backgroundColor: playing
                ? "var(--accent-curiosity)"
                : "var(--bg-canvas)",
              borderColor: playing
                ? "var(--accent-curiosity)"
                : "var(--border-subtle)",
              color: playing ? "#FFFFFF" : "var(--text-body)",
              fontFamily: "var(--font-heading), sans-serif",
            }}
          >
            {playing ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                Pause
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                Play
              </>
            )}
          </button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Previous event"
              onClick={() => {
                setPlaying(false);
                setStepIdx((prev) => (prev === 0 ? total - 1 : prev - 1));
              }}
              className="p-1.5 rounded-xl border cursor-pointer"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Next event"
              onClick={() => {
                setPlaying(false);
                setStepIdx((prev) => (prev + 1) % total);
              }}
              className="p-1.5 rounded-xl border cursor-pointer"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}