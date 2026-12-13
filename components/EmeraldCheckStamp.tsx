"use client";

import React from "react";
import { Check } from "lucide-react";

interface EmeraldCheckStampProps {
  label: string;
  sublabel?: string;
  size?: "sm" | "lg";
}

/**
 * Slack-style circular Emerald completion stamp (#10B981 / #2E7D5B)
 * with bold white checkmark and tactile spring-pop entrance.
 */
export function EmeraldCheckStamp({
  label,
  sublabel,
  size = "sm",
}: EmeraldCheckStampProps) {
  const isLarge = size === "lg";

  return (
    <div
      className={`animate-emerald-stamp inline-flex items-center gap-3 rounded-2xl border ${
        isLarge ? "px-5 py-3.5" : "px-3.5 py-2"
      }`}
      style={{
        backgroundColor:
          "color-mix(in srgb, var(--accent-mastery) 13%, var(--bg-card))",
        borderColor: "var(--accent-mastery)",
      }}
    >
      <span
        className={`inline-flex items-center justify-center rounded-full shrink-0 text-white shadow-sm ${
          isLarge ? "w-9 h-9" : "w-6 h-6"
        }`}
        style={{
          backgroundColor: "var(--accent-mastery)",
          boxShadow:
            "0 0 0 4px color-mix(in srgb, var(--accent-mastery) 24%, transparent)",
        }}
      >
        <Check
          className={isLarge ? "w-5 h-5" : "w-3.5 h-3.5"}
          strokeWidth={3.25}
        />
      </span>

      <div className="text-left">
        <div
          className={`${isLarge ? "text-sm" : "text-xs"} font-extrabold leading-tight`}
          style={{
            color: "var(--accent-mastery)",
            fontFamily: "var(--font-heading), sans-serif",
          }}
        >
          {label}
        </div>
        {sublabel && (
          <div
            className="text-[11px] font-medium leading-snug"
            style={{ color: "var(--text-muted)" }}
          >
            {sublabel}
          </div>
        )}
      </div>
    </div>
  );
}