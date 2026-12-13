"use client";

import React from "react";
import { Compass, BookOpen, Zap } from "lucide-react";
import type { ReaderSettings } from "@/lib/db";

interface BottomNavBarProps {
  activeTab: ReaderSettings["lastTab"];
  onSelectTab: (tab: ReaderSettings["lastTab"]) => void;
  visible: boolean;
}

const NAV_ITEMS: Array<{
  id: ReaderSettings["lastTab"];
  label: string;
  icon: typeof Compass;
}> = [
  { id: "plan", label: "Plan", icon: Compass },
  { id: "home", label: "Home", icon: BookOpen },
  { id: "feed", label: "Feed", icon: Zap },
];

export function BottomNavBar({
  activeTab,
  onSelectTab,
  visible,
}: BottomNavBarProps) {
  return (
    <nav
      aria-label="Primary Bottom Navigation"
      className={`fixed bottom-0 left-0 right-0 z-40 border-t transition-transform duration-300 ${
        visible ? "translate-y-0" : "translate-y-full"
      }`}
      style={{
        backgroundColor: "var(--bg-card)",
        borderColor: "var(--border-subtle)",
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
      }}
    >
      <div className="max-w-xl mx-auto grid grid-cols-3 h-16">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              className="flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors"
              style={{
                color: active ? "var(--accent-curiosity)" : "var(--text-muted)",
                fontFamily: "var(--font-heading), sans-serif",
              }}
            >
              <Icon className="w-5 h-5" strokeWidth={active ? 2.5 : 2} />
              <span className="text-xs font-bold">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}