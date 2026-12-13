"use client";

import React, { useEffect } from "react";
import { X, Sun, Moon, Monitor, LogOut, Check } from "lucide-react";
import type { ReaderSettings } from "@/lib/db";
import type { PublicUser } from "@/lib/auth-service";
import { FONT_FAMILY_CSS_MAP } from "@/lib/preferences";

interface PreferencesDrawerProps {
  open: boolean;
  onClose: () => void;
  settings: ReaderSettings;
  onUpdateSettings: (partial: Partial<Omit<ReaderSettings, "id">>) => void;
  user: PublicUser;
  onLogout: () => void;
}

const FONT_OPTIONS: Array<{
  id: ReaderSettings["fontFamily"];
  label: string;
  tag: string;
}> = [
  { id: "literata", label: "Literata", tag: "Book Serif" },
  { id: "merriweather", label: "Merriweather", tag: "Crisp Serif" },
  { id: "inter", label: "Inter", tag: "Clean Sans" },
  { id: "atkinson", label: "Atkinson", tag: "High Legibility" },
];

export function PreferencesDrawer({
  open,
  onClose,
  settings,
  onUpdateSettings,
  user,
  onLogout,
}: PreferencesDrawerProps) {
  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      onClick={onClose}
      role="presentation"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4 cursor-pointer"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Reader and Preferences"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl border p-6 shadow-xl max-h-[88dvh] overflow-y-auto cursor-default"
        style={{
          backgroundColor: "var(--bg-canvas)",
          borderColor: "var(--border-subtle)",
          paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 1.5rem)",
        }}
      >
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2
              className="text-lg font-extrabold"
              style={{ fontFamily: "var(--font-heading), sans-serif" }}
            >
              Reader &amp; Preferences
            </h2>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Signed in as @{user.username}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preferences"
            className="p-2 rounded-full border cursor-pointer"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 1. Theme Polarity Selector */}
        <div className="mb-6">
          <p
            className="text-xs font-bold uppercase tracking-wider mb-2.5"
            style={{
              color: "var(--text-muted)",
              fontFamily: "var(--font-heading), sans-serif",
            }}
          >
            Reading Polarity (Theme)
          </p>
          <div className="grid grid-cols-3 gap-2.5">
            {(
              [
                { id: "parchment", label: "Parchment", icon: Sun },
                { id: "midnight", label: "Midnight", icon: Moon },
                { id: "system", label: "Auto OS", icon: Monitor },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = settings.theme === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onUpdateSettings({ theme: id })}
                  className="flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl border text-xs font-bold cursor-pointer transition-all"
                  style={{
                    backgroundColor: "var(--bg-card)",
                    borderColor: active
                      ? "var(--accent-curiosity)"
                      : "var(--border-subtle)",
                    fontFamily: "var(--font-heading), sans-serif",
                  }}
                >
                  <Icon
                    className="w-4 h-4"
                    style={{
                      color: active
                        ? "var(--accent-curiosity)"
                        : "var(--text-muted)",
                    }}
                  />
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. 4-Font Individual Speed Switcher */}
        <div className="mb-6">
          <p
            className="text-xs font-bold uppercase tracking-wider mb-2.5"
            style={{
              color: "var(--text-muted)",
              fontFamily: "var(--font-heading), sans-serif",
            }}
          >
            Personal Speed Font (+35% WPM Calibrator)
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            {FONT_OPTIONS.map((font) => {
              const active = settings.fontFamily === font.id;
              return (
                <button
                  key={font.id}
                  type="button"
                  onClick={() => onUpdateSettings({ fontFamily: font.id })}
                  className="text-left p-3 rounded-xl border cursor-pointer flex items-center justify-between"
                  style={{
                    backgroundColor: "var(--bg-card)",
                    borderColor: active
                      ? "var(--accent-curiosity)"
                      : "var(--border-subtle)",
                    fontFamily: FONT_FAMILY_CSS_MAP[font.id],
                  }}
                >
                  <div>
                    <div className="text-sm font-bold">{font.label}</div>
                    <div
                      className="text-xs"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {font.tag}
                    </div>
                  </div>
                  {active && (
                    <Check
                      className="w-4 h-4 shrink-0"
                      style={{ color: "var(--accent-curiosity)" }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Global Closing Q&A Toggle */}
        <div
          className="flex items-center justify-between p-4 rounded-xl border mb-6"
          style={{
            backgroundColor: "var(--bg-card)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="pr-4">
            <div
              className="text-sm font-bold"
              style={{ fontFamily: "var(--font-heading), sans-serif" }}
            >
              End-of-Chapter Closing Q&amp;A
            </div>
            <div className="text-xs" style={{ color: "var(--text-muted)" }}>
              When OFF, crossing 90% scroll depth after 45s auto-completes for
              unbroken scrolling.
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.enableClosingQA}
            onClick={() =>
              onUpdateSettings({ enableClosingQA: !settings.enableClosingQA })
            }
            className="w-12 h-7 rounded-full p-1 transition-colors shrink-0 cursor-pointer"
            style={{
              backgroundColor: settings.enableClosingQA
                ? "var(--accent-mastery)"
                : "var(--border-subtle)",
            }}
          >
            <div
              className={`w-5 h-5 rounded-full bg-white transition-transform ${
                settings.enableClosingQA ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        {/* 4. Sign Out */}
        <button
          type="button"
          onClick={onLogout}
          className="w-full py-3 px-4 rounded-xl border font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
          style={{
            backgroundColor: "var(--bg-card)",
            borderColor: "var(--border-subtle)",
            color: "var(--accent-curiosity)",
            fontFamily: "var(--font-heading), sans-serif",
          }}
        >
          <LogOut className="w-4 h-4" />
          Sign Out (@{user.username})
        </button>
      </div>
    </div>
  );
}