"use client";

import React, { useEffect, useRef } from "react";
import { ArrowRight, Sparkles, BookOpenCheck } from "lucide-react";
import { renderInlineBold } from "@/components/TranceReader";

interface GkSlideCardProps {
  open: boolean;
  nodeTitle: string;
  gkNotes: string[];
  baselineGk: string[];
  onClose: () => void;
}

/**
 * Left-Swipe GK Prerequisite Points Card.
 * Swiping Right (->) anywhere on the card or clicking "Return" closes it
 * without disturbing Stage 2's exact scroll offset.
 */
export function GkSlideCard({
  open,
  nodeTitle,
  gkNotes,
  baselineGk,
  onClose,
}: GkSlideCardProps) {
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" || e.key === "ArrowRight") {
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  function handleTouchStart(e: React.TouchEvent) {
    const t = e.touches.item(0);
    if (!t) return;
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  }

  function handleTouchEnd(e: React.TouchEvent) {
    const start = touchStartRef.current;
    const t = e.changedTouches.item(0);
    touchStartRef.current = null;
    if (!start || !t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (dx > 65 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      onClose();
    }
  }

  return (
    <div
      onClick={onClose}
      role="presentation"
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-xs cursor-pointer"
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="GK Prerequisite Points"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="animate-card-deal w-full max-w-md h-full border-l p-6 overflow-y-auto flex flex-col justify-between gap-6 cursor-default"
        style={{
          backgroundColor: "var(--bg-canvas)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles
                className="w-4 h-4"
                style={{ color: "var(--accent-curiosity)" }}
              />
              <span
                className="text-xs font-extrabold uppercase tracking-wider"
                style={{
                  color: "var(--accent-curiosity)",
                  fontFamily: "var(--font-heading), sans-serif",
                }}
              >
                Prerequisite GK Points
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer"
              style={{
                backgroundColor: "var(--bg-card)",
                borderColor: "var(--border-subtle)",
                fontFamily: "var(--font-heading), sans-serif",
              }}
            >
              Return
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div>
            <h2
              className="text-lg font-extrabold leading-snug"
              style={{ fontFamily: "var(--font-heading), sans-serif" }}
            >
              {nodeTitle}
            </h2>
            <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
              Quick foundational definitions so you never hit an unexplained term.
            </p>
          </div>

          {gkNotes.length > 0 ? (
            <ul className="space-y-3">
              {gkNotes.map((note, idx) => (
                <li
                  key={idx}
                  className="rounded-2xl border p-4 text-sm leading-relaxed"
                  style={{
                    backgroundColor: "var(--bg-card)",
                    borderColor: "var(--border-subtle)",
                  }}
                >
                  {renderInlineBold(note)}
                </li>
              ))}
            </ul>
          ) : (
            <div
              className="rounded-2xl border p-5 space-y-2.5"
              style={{
                backgroundColor: "var(--bg-card)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div className="flex items-center gap-2">
                <BookOpenCheck
                  className="w-4 h-4"
                  style={{ color: "var(--accent-mastery)" }}
                />
                <span
                  className="text-sm font-extrabold"
                  style={{ fontFamily: "var(--font-heading), sans-serif" }}
                >
                  Self-Contained Module
                </span>
              </div>
              <p
                className="text-xs leading-relaxed mb-0"
                style={{ color: "var(--text-muted)" }}
              >
                No special obscure prerequisite terms are required for this
                concept—everything is built from first principles inside the card.
              </p>
            </div>
          )}

          {baselineGk.length > 0 && (
            <div className="space-y-2 pt-2">
              <div
                className="text-[11px] font-bold uppercase tracking-wider"
                style={{
                  color: "var(--text-muted)",
                  fontFamily: "var(--font-heading), sans-serif",
                }}
              >
                Assumed Path Baseline
              </div>
              <div className="flex flex-wrap gap-1.5">
                {baselineGk.map((term, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-1 rounded-full border text-xs font-semibold"
                    style={{
                      backgroundColor: "var(--bg-card)",
                      borderColor: "var(--border-subtle)",
                    }}
                  >
                    {term}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div
          className="text-center text-xs font-bold pt-4 border-t"
          style={{
            borderColor: "var(--border-subtle)",
            color: "var(--text-muted)",
            fontFamily: "var(--font-heading), sans-serif",
          }}
        >
          Swipe Right &rarr; to return to your exact reading spot
        </div>
      </aside>
    </div>
  );
}