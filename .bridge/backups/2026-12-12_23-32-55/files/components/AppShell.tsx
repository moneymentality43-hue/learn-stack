"use client";

import React, { useEffect, useRef, useState } from "react";
import { SlidersHorizontal, Zap, RefreshCw } from "lucide-react";
import type { PublicUser } from "@/lib/auth-service";
import type { ReaderSettings } from "@/lib/db";
import {
  DEFAULT_READER_SETTINGS,
  applyReaderSettingsToDOM,
  clearLocalUserWorkspace,
  computeNextNavVisibility,
  loadOrCreateReaderSettings,
  readCachedUser,
  saveReaderSettings,
  writeCachedUser,
} from "@/lib/preferences";
import { syncWorkspaceNow } from "@/lib/sync-client";
import { IntroAuthScreen } from "@/components/IntroAuthScreen";
import { BottomNavBar } from "@/components/BottomNavBar";
import { PreferencesDrawer } from "@/components/PreferencesDrawer";
import { PlanStudio } from "@/components/PlanStudio";
import { HomeHub } from "@/components/HomeHub";

export function AppShell() {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [bootStatus, setBootStatus] = useState<"checking" | "ready">(
    "checking"
  );
  const [settings, setSettings] = useState<ReaderSettings>(
    DEFAULT_READER_SETTINGS
  );
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [navVisible, setNavVisible] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [homeReaderImmersed, setHomeReaderImmersed] = useState(false);
  const lastScrollYRef = useRef(0);

  async function triggerCloudSync() {
    setSyncing(true);
    try {
      await syncWorkspaceNow();
    } finally {
      setSyncing(false);
    }
  }

  useEffect(() => {
    let mounted = true;

    async function initialize() {
      const localPrefs = await loadOrCreateReaderSettings();
      if (mounted) {
        setSettings(localPrefs);
        applyReaderSettingsToDOM(localPrefs);
      }

      const cached = readCachedUser();
      if (cached && mounted) {
        setUser(cached);
        setBootStatus("ready");
      }

      try {
        const res = await fetch("/api/auth/me", { method: "GET" });
        if (res.status === 401) {
          await clearLocalUserWorkspace();
          if (mounted) {
            setUser(null);
            setBootStatus("ready");
          }
          return;
        }

        if (res.ok) {
          const data = (await res.json()) as {
            authenticated?: boolean;
            user?: PublicUser;
          };
          if (data.authenticated && data.user && mounted) {
            writeCachedUser(data.user);
            setUser(data.user);
            void triggerCloudSync();
          }
        }
      } catch {
        // Offline launch: local-first Dexie data remains instantly accessible
      } finally {
        if (mounted) {
          setBootStatus("ready");
        }
      }
    }

    initialize();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    function handleOnline() {
      void triggerCloudSync();
    }
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [user]);

  useEffect(() => {
    function onScroll() {
      const currentY = window.scrollY;
      setNavVisible((prevVisible) =>
        computeNextNavVisibility({
          previousScrollY: lastScrollYRef.current,
          currentScrollY: currentY,
          currentlyVisible: prevVisible,
        })
      );
      lastScrollYRef.current = currentY;
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  async function handleSelectTab(tab: ReaderSettings["lastTab"]) {
    setNavVisible(true);
    setHomeReaderImmersed(false);
    const updated = await saveReaderSettings({ lastTab: tab });
    setSettings(updated);
  }

  async function handleUpdateSettings(
    partial: Partial<Omit<ReaderSettings, "id">>
  ) {
    const updated = await saveReaderSettings(partial);
    setSettings(updated);
  }

  function handleAuthenticated(authedUser: PublicUser) {
    writeCachedUser(authedUser);
    setUser(authedUser);
    void triggerCloudSync();
  }

  async function handleLogout() {
    setPrefsOpen(false);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Ignore offline network error during logout
    }
    await clearLocalUserWorkspace();
    setUser(null);
  }

  if (bootStatus === "checking" && !user) {
    return <div className="min-h-dvh" />;
  }

  if (!user) {
    return <IntroAuthScreen onAuthenticated={handleAuthenticated} />;
  }

  const isReaderFullscreen =
    settings.lastTab === "home" && homeReaderImmersed;
  const containerMaxWidth =
    settings.lastTab === "plan" ? "max-w-5xl" : "max-w-2xl";

  return (
    <div className="min-h-dvh flex flex-col pb-24">
      {!isReaderFullscreen && (
        <header
          className="sticky top-0 z-30 border-b backdrop-blur-md px-5 py-3.5 flex items-center justify-between"
          style={{
            backgroundColor:
              "color-mix(in srgb, var(--bg-canvas) 88%, transparent)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="flex items-center gap-2.5">
            <span
              className="text-lg font-extrabold tracking-tight"
              style={{ fontFamily: "var(--font-heading), sans-serif" }}
            >
              ScrollNovel
            </span>
            <span
              className="text-xs px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider border"
              style={{
                backgroundColor: "var(--bg-card)",
                borderColor: "var(--border-subtle)",
                color: "var(--accent-curiosity)",
                fontFamily: "var(--font-heading), sans-serif",
              }}
            >
              {settings.lastTab}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void triggerCloudSync()}
              title="Sync with Cloud"
              className="p-2 rounded-xl border cursor-pointer"
              style={{
                backgroundColor: "var(--bg-card)",
                borderColor: "var(--border-subtle)",
                color: syncing
                  ? "var(--accent-curiosity)"
                  : "var(--accent-mastery)",
              }}
            >
              <RefreshCw
                className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`}
              />
            </button>

            <button
              type="button"
              onClick={() => setPrefsOpen(true)}
              aria-label="Open Reader Preferences"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer"
              style={{
                backgroundColor: "var(--bg-card)",
                borderColor: "var(--border-subtle)",
                fontFamily: "var(--font-heading), sans-serif",
              }}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Reader
            </button>
          </div>
        </header>
      )}

      <main
        className={
          isReaderFullscreen
            ? "flex-1 w-full"
            : `flex-1 w-full ${containerMaxWidth} mx-auto px-5 pt-6`
        }
      >
        {settings.lastTab === "plan" && <PlanStudio user={user} />}

        {settings.lastTab === "home" && (
          <HomeHub
            user={user}
            enableClosingQA={settings.enableClosingQA}
            onToggleClosingQA={(enabled) =>
              void handleUpdateSettings({ enableClosingQA: enabled })
            }
            onOpenPlanStudio={() => void handleSelectTab("plan")}
            onReaderOpenChange={setHomeReaderImmersed}
          />
        )}

        {settings.lastTab === "feed" && (
          <section className="story-reader py-2">
            <div
              className="rounded-2xl border p-5 mb-6"
              style={{
                backgroundColor: "var(--bg-card)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div className="flex items-center gap-2 mb-2">
                <Zap
                  className="w-4 h-4"
                  style={{ color: "var(--accent-curiosity)" }}
                />
                <span
                  className="text-xs font-bold uppercase tracking-wider"
                  style={{
                    color: "var(--accent-curiosity)",
                    fontFamily: "var(--font-heading), sans-serif",
                  }}
                >
                  Feed Stream (Next Milestone)
                </span>
              </div>
              <p className="font-bold text-lg mb-0">
                Multi-path shuffled stream coming right up in Milestone 6!
              </p>
            </div>
          </section>
        )}
      </main>

      <PreferencesDrawer
        open={prefsOpen}
        onClose={() => setPrefsOpen(false)}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        user={user}
        onLogout={handleLogout}
      />

      <BottomNavBar
        activeTab={settings.lastTab}
        onSelectTab={handleSelectTab}
        visible={navVisible}
      />
    </div>
  );
}