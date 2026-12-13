"use client";

import React, { useEffect, useState } from "react";
import { Maximize2, X, Layers } from "lucide-react";
import type { VisualSpec } from "@/lib/visual-schema";
import { ArchitectureFlowPlayer } from "@/components/visuals/ArchitectureFlowPlayer";
import { BeforeAfterTogglePlayer } from "@/components/visuals/BeforeAfterTogglePlayer";
import { SequenceTimelinePlayer } from "@/components/visuals/SequenceTimelinePlayer";
import { StateCellsInspector } from "@/components/visuals/StateCellsInspector";
import { InteractiveLabCard } from "@/components/visuals/InteractiveLabCard";
import { VisualCheatSheetCard } from "@/components/visuals/VisualCheatSheetCard";

interface VisualRendererProps {
  spec: VisualSpec;
}

function getTypeLabel(type: VisualSpec["type"]): string {
  switch (type) {
    case "architecture_flow":
      return "Animated Flow";
    case "before_after":
      return "Naive vs. Engineered";
    case "sequence_timeline":
      return "Sequence Waterfall";
    case "state_cells":
      return "State Inspector";
    case "interactive_lab":
      return "Interactive Lab";
    case "decision_matrix":
      return "Trade-Off Matrix";
  }
}

function renderVisualBody(spec: VisualSpec, compact: boolean): React.ReactNode {
  switch (spec.type) {
    case "architecture_flow":
      return <ArchitectureFlowPlayer spec={spec} compact={compact} />;
    case "before_after":
      return <BeforeAfterTogglePlayer spec={spec} compact={compact} />;
    case "sequence_timeline":
      return <SequenceTimelinePlayer spec={spec} />;
    case "state_cells":
      return <StateCellsInspector spec={spec} />;
    case "interactive_lab":
      return <InteractiveLabCard spec={spec} />;
    case "decision_matrix":
      return <VisualCheatSheetCard spec={spec} />;
  }
}

/**
 * Unified inline Visual Card with 1-tap `Focus` Fullscreen KodeKloud Modal
 * and strict `data-no-card-swipe="true"` touch isolation.
 */
export function VisualRenderer({ spec }: VisualRendererProps) {
  const [fullscreenOpen, setFullscreenOpen] = useState(false);

  useEffect(() => {
    if (!fullscreenOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setFullscreenOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [fullscreenOpen]);

  return (
    <>
      <section
        data-no-card-swipe="true"
        className="my-7 rounded-2xl border p-4 sm:p-5 space-y-3.5"
        style={{
          backgroundColor: "var(--bg-canvas)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5 min-w-0">
            <div
              className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider"
              style={{
                color: "var(--accent-curiosity)",
                fontFamily: "var(--font-heading), sans-serif",
              }}
            >
              <Layers className="w-3 h-3" />
              {getTypeLabel(spec.type)}
            </div>
            <h4
              className="text-sm sm:text-base font-extrabold leading-snug"
              style={{ fontFamily: "var(--font-heading), sans-serif" }}
            >
              {spec.title}
            </h4>
          </div>

          <button
            type="button"
            onClick={() => setFullscreenOpen(true)}
            aria-label={`Expand ${spec.title} fullscreen`}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold shrink-0 cursor-pointer"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-muted)",
              fontFamily: "var(--font-heading), sans-serif",
            }}
          >
            <Maximize2 className="w-3 h-3" />
            Focus
          </button>
        </div>

        {renderVisualBody(spec, true)}
      </section>

      {fullscreenOpen && (
        <div
          data-no-card-swipe="true"
          onClick={() => setFullscreenOpen(false)}
          role="presentation"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-6 cursor-pointer"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={spec.title}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl max-h-[92dvh] overflow-y-auto rounded-3xl border p-5 sm:p-7 shadow-2xl space-y-4 cursor-default"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div
                  className="text-[11px] font-extrabold uppercase tracking-wider"
                  style={{
                    color: "var(--accent-curiosity)",
                    fontFamily: "var(--font-heading), sans-serif",
                  }}
                >
                  {getTypeLabel(spec.type)} · Focus Mode
                </div>
                <h3
                  className="text-lg sm:text-xl font-extrabold leading-snug mt-0.5"
                  style={{ fontFamily: "var(--font-heading), sans-serif" }}
                >
                  {spec.title}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setFullscreenOpen(false)}
                aria-label="Close fullscreen visual"
                className="p-2 rounded-full border cursor-pointer"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {renderVisualBody(spec, false)}
          </div>
        </div>
      )}
    </>
  );
}