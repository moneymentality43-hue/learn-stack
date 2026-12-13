"use client";

import React, { useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import type { BeforeAfterSpec } from "@/lib/visual-schema";
import { ArchitectureFlowPlayer } from "@/components/visuals/ArchitectureFlowPlayer";

interface BeforeAfterTogglePlayerProps {
  spec: BeforeAfterSpec;
  compact?: boolean;
}

export function BeforeAfterTogglePlayer({
  spec,
  compact = false,
}: BeforeAfterTogglePlayerProps) {
  const [mode, setMode] = useState<"naive" | "engineered">("naive");

  return (
    <div className="space-y-3" data-no-card-swipe="true">
      <div
        className="grid grid-cols-2 p-1 rounded-2xl border gap-1"
        style={{
          backgroundColor: "var(--bg-canvas)",
          borderColor: "var(--border-subtle)",
          fontFamily: "var(--font-heading), sans-serif",
        }}
      >
        <button
          type="button"
          onClick={() => setMode("naive")}
          className="py-2 px-3 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          style={{
            backgroundColor:
              mode === "naive"
                ? "color-mix(in srgb, #EF4444 16%, var(--bg-card))"
                : "transparent",
            color: mode === "naive" ? "#EF4444" : "var(--text-muted)",
          }}
        >
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">
            {spec.naiveLabel || "Naive (Fails)"}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMode("engineered")}
          className="py-2 px-3 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          style={{
            backgroundColor:
              mode === "engineered"
                ? "color-mix(in srgb, var(--accent-mastery) 16%, var(--bg-card))"
                : "transparent",
            color:
              mode === "engineered"
                ? "var(--accent-mastery)"
                : "var(--text-muted)",
          }}
        >
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">
            {spec.engineeredLabel || "Engineered (Wins)"}
          </span>
        </button>
      </div>

      <ArchitectureFlowPlayer
        key={mode}
        spec={mode === "naive" ? spec.naive : spec.engineered}
        compact={compact}
      />
    </div>
  );
}