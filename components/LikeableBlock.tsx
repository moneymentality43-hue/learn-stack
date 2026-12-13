"use client";

import React, { useRef, useState } from "react";
import { Star } from "lucide-react";

interface LikeableBlockProps {
  isLiked: boolean;
  onToggleLike: () => Promise<{ liked: boolean }>;
  className?: string;
  children: React.ReactNode;
}

/**
 * UC-1 & EC-1: Wraps any Question Card, Stage 2 ### Sub-Section, or Expert Callout
 * with tactile Double-Tap (280ms mobile) & Double-Click (desktop, selection-cleared)
 * Amber (#F59E0B) liking.
 */
export function LikeableBlock({
  isLiked,
  onToggleLike,
  className = "",
  children,
}: LikeableBlockProps) {
  const [burstVisible, setBurstVisible] = useState(false);
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(
    null
  );
  const touchDownRef = useRef<{ x: number; y: number } | null>(null);

  function isInteractiveChild(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    return Boolean(
      target.closest("button, a, input, textarea, select, [role='switch']")
    );
  }

  async function triggerToggle() {
    const result = await onToggleLike();
    if (result.liked) {
      setBurstVisible(true);
      setTimeout(() => setBurstVisible(false), 950);
    }
  }

  function handleDoubleClick(e: React.MouseEvent) {
    if (isInteractiveChild(e.target)) return;
    if (typeof window !== "undefined") {
      window.getSelection()?.removeAllRanges();
    }
    void triggerToggle();
  }

  function handleTouchStart(e: React.TouchEvent) {
    if (isInteractiveChild(e.target)) return;
    const t = e.touches.item(0);
    if (!t) return;
    touchDownRef.current = { x: t.clientX, y: t.clientY };
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (isInteractiveChild(e.target)) return;
    const start = touchDownRef.current;
    const t = e.changedTouches.item(0);
    touchDownRef.current = null;
    if (!start || !t) return;

    // Ignore scroll flicks (>16px movement during a single tap)
    const moveDist = Math.hypot(t.clientX - start.x, t.clientY - start.y);
    if (moveDist > 16) return;

    const now = Date.now();
    const prev = lastTapRef.current;
    if (
      prev &&
      now - prev.time <= 280 &&
      Math.hypot(t.clientX - prev.x, t.clientY - prev.y) <= 24
    ) {
      lastTapRef.current = null;
      void triggerToggle();
    } else {
      lastTapRef.current = { time: now, x: t.clientX, y: t.clientY };
    }
  }

  return (
    <div
      onDoubleClick={handleDoubleClick}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className={`relative rounded-2xl transition-colors duration-200 ${className}`}
      style={
        isLiked
          ? {
              boxShadow: "inset 0 0 0 1.5px rgba(245, 158, 11, 0.5)",
              backgroundColor:
                "color-mix(in srgb, #F59E0B 6%, transparent)",
            }
          : undefined
      }
    >
      {/* Persistent Subtle Amber Star Pill when Liked */}
      {isLiked && (
        <span
          title="Liked (Double-tap again to remove)"
          className="absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold pointer-events-none"
          style={{
            backgroundColor: "rgba(245, 158, 11, 0.16)",
            color: "#F59E0B",
            border: "1px solid rgba(245, 158, 11, 0.45)",
            fontFamily: "var(--font-heading), sans-serif",
          }}
        >
          <Star className="w-3 h-3 fill-[#F59E0B] text-[#F59E0B]" />
          Liked
        </span>
      )}

      {/* Spring-Pop Amber Burst Feedback on Double-Tap */}
      {burstVisible && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          <div
            className="animate-amber-burst inline-flex items-center gap-1.5 px-4 py-2 rounded-full shadow-lg text-xs font-extrabold text-white"
            style={{
              backgroundColor: "#F59E0B",
              fontFamily: "var(--font-heading), sans-serif",
            }}
          >
            <Star className="w-4 h-4 fill-white text-white" />
            Saved to Likes
          </div>
        </div>
      )}

      {children}
    </div>
  );
}