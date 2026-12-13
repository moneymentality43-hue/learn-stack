"use client";

import React, { useEffect, useState } from "react";
import { Play, Pause, ChevronLeft, ChevronRight } from "lucide-react";
import type { CellVisualState, StateCellsSpec } from "@/lib/visual-schema";

interface StateCellsInspectorProps {
  spec: StateCellsSpec;
}

function getCellStyle(state: CellVisualState): React.CSSProperties {
  switch (state) {
    case "mastery":
      return {
        borderColor: "var(--accent-mastery)",
        backgroundColor:
          "color-mix(in srgb, var(--accent-mastery) 14%, var(--bg-canvas))",
      };
    case "active":
      return {
        borderColor: "var(--accent-curiosity)",
        backgroundColor:
          "color-mix(in srgb, var(--accent-curiosity) 14%, var(--bg-canvas))",
      };
    case "dirty":
      return {
        borderColor: "#F59E0B",
        backgroundColor: "color-mix(in srgb, #F59E0B 14%, var(--bg-canvas))",
      };
    case "evicted":
      return {
        borderColor: "#EF4444",
        borderStyle: "dashed",
        opacity: 0.65,
        backgroundColor: "color-mix(in srgb, #EF4444 10%, var(--bg-canvas))",
      };
    default:
      return {
        borderColor: "var(--border-subtle)",
        backgroundColor: "var(--bg-canvas)",
      };
  }
}

export function StateCellsInspector({ spec }: StateCellsInspectorProps) {
  const [frameIdx, setFrameIdx] = useState(0);
  const [playing, setPlaying] = useState(false);

  const total = spec.frames.length;
  const safeIdx = Math.min(frameIdx, Math.max(0, total - 1));
  const frame = spec.frames.at(safeIdx)!;

  useEffect(() => {
    if (!playing || total <= 1) return;
    const t = setInterval(() => {
      setFrameIdx((prev) => (prev + 1) % total);
    }, 2800);
    return () => clearInterval(t);
  }, [playing, total]);

  return (
    <div className="space-y-3" data-no-card-swipe="true">
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
        {frame.cells.map((cell, idx) => (
          <div
            key={idx}
            className="rounded-xl border p-3 transition-all space-y-1 relative"
            style={getCellStyle(cell.state)}
          >
            <div className="flex items-center justify-between gap-1">
              <span
                className="text-[10px] font-extrabold uppercase tracking-wider"
                style={{
                  color: "var(--text-muted)",
                  fontFamily: "var(--font-heading), sans-serif",
                }}
              >
                {cell.label}
              </span>
              {cell.pointer && (
                <span
                  className="text-[9px] font-extrabold px-1.5 py-0.5 rounded-full text-white"
                  style={{
                    backgroundColor: "var(--accent-curiosity)",
                    fontFamily: "var(--font-heading), sans-serif",
                  }}
                >
                  ↑ {cell.pointer}
                </span>
              )}
            </div>
            <div
              className="text-xs sm:text-sm font-extrabold font-mono break-words"
              style={{ color: "var(--text-body)" }}
            >
              {cell.value}
            </div>
          </div>
        ))}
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
            color: "var(--accent-curiosity)",
            fontFamily: "var(--font-heading), sans-serif",
          }}
        >
          State {safeIdx + 1}/{total} · {frame.title}
        </div>
        <p className="text-xs sm:text-sm font-medium leading-relaxed mb-0">
          {frame.caption}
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
                Step Play
              </>
            )}
          </button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Previous state"
              onClick={() => {
                setPlaying(false);
                setFrameIdx((prev) => (prev === 0 ? total - 1 : prev - 1));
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
              aria-label="Next state"
              onClick={() => {
                setPlaying(false);
                setFrameIdx((prev) => (prev + 1) % total);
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