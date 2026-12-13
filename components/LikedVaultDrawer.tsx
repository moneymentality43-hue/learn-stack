"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { X, Star, Copy, Check, Trash2, Sparkles, Clock } from "lucide-react";
import { db, type LocalLikedItem } from "@/lib/db";
import {
  buildLikedRawMarkdown,
  buildLikedTastePrompt,
  filterLikesByTimeRange,
  removeLikedItemById,
  type LikeTimePreset,
} from "@/lib/likes-engine";

interface LikedVaultDrawerProps {
  open: boolean;
  onClose: () => void;
  userId: string;
}

const PRESETS: Array<{ id: LikeTimePreset; label: string }> = [
  { id: "24h", label: "24h" },
  { id: "7d", label: "7 Days" },
  { id: "30d", label: "30 Days" },
  { id: "all", label: "All Time" },
  { id: "custom", label: "Custom" },
];

export function LikedVaultDrawer({
  open,
  onClose,
  userId,
}: LikedVaultDrawerProps) {
  const [preset, setPreset] = useState<LikeTimePreset>("7d");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [copiedMode, setCopiedMode] = useState<"prompt" | "raw" | null>(null);
  const [copiedItemId, setCopiedItemId] = useState<string | null>(null);

  const allLikes = useLiveQuery(
    () => db.likedItems.where("userId").equals(userId).toArray(),
    [userId],
    [] as LocalLikedItem[]
  );

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const filteredLikes = useMemo(
    () =>
      filterLikesByTimeRange(allLikes, {
        preset,
        customStartIso: customStart || undefined,
        customEndIso: customEnd || undefined,
      }),
    [allLikes, preset, customStart, customEnd]
  );

  if (!open) return null;

  const rangeLabel =
    preset === "24h"
      ? "last 24 hours"
      : preset === "7d"
        ? "last 7 days"
        : preset === "30d"
          ? "last 30 days"
          : preset === "all"
            ? "all time"
            : `${customStart || "start"} to ${customEnd || "now"}`;

  async function handleCopyTastePrompt() {
    if (filteredLikes.length === 0) return;
    const text = buildLikedTastePrompt(filteredLikes, rangeLabel);
    await navigator.clipboard.writeText(text);
    setCopiedMode("prompt");
    setTimeout(() => setCopiedMode(null), 2400);
  }

  async function handleCopyRaw() {
    if (filteredLikes.length === 0) return;
    const text = buildLikedRawMarkdown(filteredLikes);
    await navigator.clipboard.writeText(text);
    setCopiedMode("raw");
    setTimeout(() => setCopiedMode(null), 2400);
  }

  async function handleCopySingle(item: LocalLikedItem) {
    await navigator.clipboard.writeText(item.contentText);
    setCopiedItemId(item.id);
    setTimeout(() => setCopiedItemId(null), 1800);
  }

  return (
    <div
      onClick={onClose}
      role="presentation"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4 cursor-pointer"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Liked Content & LLM Taste Exporter"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-t-3xl sm:rounded-3xl border p-6 shadow-xl max-h-[90dvh] overflow-y-auto cursor-default space-y-5"
        style={{
          backgroundColor: "var(--bg-canvas)",
          borderColor: "var(--border-subtle)",
          paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 1.5rem)",
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{ backgroundColor: "rgba(245, 158, 11, 0.15)" }}
            >
              <Star className="w-5 h-5 fill-[#F59E0B] text-[#F59E0B]" />
            </div>
            <div>
              <h2
                className="text-lg font-extrabold"
                style={{ fontFamily: "var(--font-heading), sans-serif" }}
              >
                Liked Content Vault
              </h2>
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                Double-tap any question or sub-section to calibrate future LLM
                prompts.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Liked Vault"
            className="p-2 rounded-full border cursor-pointer"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Time-Range Filter Strip */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <Clock
              className="w-3.5 h-3.5 mr-1"
              style={{ color: "var(--text-muted)" }}
            />
            {PRESETS.map((p) => {
              const active = preset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPreset(p.id)}
                  className="px-3 py-1.5 rounded-xl border text-xs font-extrabold cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active
                      ? "rgba(245, 158, 11, 0.16)"
                      : "var(--bg-card)",
                    borderColor: active ? "#F59E0B" : "var(--border-subtle)",
                    color: active ? "#F59E0B" : "var(--text-muted)",
                    fontFamily: "var(--font-heading), sans-serif",
                  }}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {preset === "custom" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label
                  className="block text-[10px] font-bold uppercase tracking-wider mb-1"
                  style={{
                    color: "var(--text-muted)",
                    fontFamily: "var(--font-heading), sans-serif",
                  }}
                >
                  From Date &amp; Time
                </label>
                <input
                  type="datetime-local"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border text-xs"
                  style={{
                    backgroundColor: "var(--bg-card)",
                    borderColor: "var(--border-subtle)",
                  }}
                />
              </div>
              <div>
                <label
                  className="block text-[10px] font-bold uppercase tracking-wider mb-1"
                  style={{
                    color: "var(--text-muted)",
                    fontFamily: "var(--font-heading), sans-serif",
                  }}
                >
                  To Date &amp; Time
                </label>
                <input
                  type="datetime-local"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border text-xs"
                  style={{
                    backgroundColor: "var(--bg-card)",
                    borderColor: "var(--border-subtle)",
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Export Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={filteredLikes.length === 0}
            onClick={() => void handleCopyTastePrompt()}
            className="flex-1 min-w-[220px] py-2.5 px-4 rounded-xl font-extrabold text-xs text-white inline-flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            style={{
              backgroundColor: "#F59E0B",
              fontFamily: "var(--font-heading), sans-serif",
            }}
          >
            {copiedMode === "prompt" ? (
              <>
                <Check className="w-4 h-4" />
                Copied Taste Prompt ({filteredLikes.length})!
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Copy LLM Taste &amp; Framing Prompt ({filteredLikes.length})
              </>
            )}
          </button>

          <button
            type="button"
            disabled={filteredLikes.length === 0}
            onClick={() => void handleCopyRaw()}
            className="py-2.5 px-4 rounded-xl border font-bold text-xs inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
              fontFamily: "var(--font-heading), sans-serif",
            }}
          >
            {copiedMode === "raw" ? (
              <>
                <Check
                  className="w-3.5 h-3.5"
                  style={{ color: "var(--accent-mastery)" }}
                />
                Copied!
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy Raw Excerpts
              </>
            )}
          </button>
        </div>

        {/* Filtered Liked Items List */}
        {filteredLikes.length === 0 ? (
          <div
            className="rounded-2xl border p-8 text-center space-y-2"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <p className="text-sm font-bold mb-0">
              No liked items in this time range.
            </p>
            <p className="text-xs mb-0" style={{ color: "var(--text-muted)" }}>
              Double-tap any curiosity question, technical sub-section, or
              practice prompt while reading to save it here.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredLikes.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border p-4 space-y-2"
                style={{
                  backgroundColor: "var(--bg-card)",
                  borderColor: "rgba(245, 158, 11, 0.35)",
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <div
                      className="text-[11px] font-extrabold uppercase tracking-wider"
                      style={{
                        color: "#F59E0B",
                        fontFamily: "var(--font-heading), sans-serif",
                      }}
                    >
                      {item.targetType.replace(/_/g, " ")} · {item.pathTitle}
                    </div>
                    <div
                      className="text-xs font-bold"
                      style={{ fontFamily: "var(--font-heading), sans-serif" }}
                    >
                      {item.nodeTitle}
                      {item.sectionHeading ? ` — ${item.sectionHeading}` : ""}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleCopySingle(item)}
                      title="Copy excerpt"
                      className="p-1.5 rounded-lg border cursor-pointer"
                      style={{
                        backgroundColor: "var(--bg-canvas)",
                        borderColor: "var(--border-subtle)",
                      }}
                    >
                      {copiedItemId === item.id ? (
                        <Check
                          className="w-3.5 h-3.5"
                          style={{ color: "var(--accent-mastery)" }}
                        />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeLikedItemById(item.id)}
                      title="Remove like"
                      className="p-1.5 rounded-lg border cursor-pointer"
                      style={{
                        backgroundColor: "var(--bg-canvas)",
                        borderColor: "var(--border-subtle)",
                        color: "var(--text-muted)",
                      }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <p className="text-xs sm:text-sm leading-relaxed line-clamp-4 mb-0">
                  {item.contentText}
                </p>

                <div
                  className="text-[10px] font-semibold"
                  style={{ color: "var(--text-muted)" }}
                >
                  Liked {new Date(item.likedAt).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}