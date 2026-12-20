"use client";

import "katex/dist/katex.min.css";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { SlidersHorizontal, RefreshCw, Star } from "lucide-react";
import type { PublicUser } from "@/lib/auth-service";
import { db, type ReaderSettings } from "@/lib/db";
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
import { LikedVaultDrawer } from "@/components/LikedVaultDrawer";
import { PlanStudio } from "@/components/PlanStudio";
import { HomeHub } from "@/components/HomeHub";
import { FeedStream } from "@/components/FeedStream";

export function AppShell() {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [bootStatus, setBootStatus] = useState<"checking" | "ready">(
    "checking"
  );
  const [settings, setSettings] = useState<ReaderSettings>(
    DEFAULT_READER_SETTINGS
  );
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [likesOpen, setLikesOpen] = useState(false);
  const [navVisible, setNavVisible] = useState(true);
  const [deckChromeVisible, setDeckChromeVisible] = useState(false);
  const [feedChromeVisible, setFeedChromeVisible] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [homeReaderImmersed, setHomeReaderImmersed] = useState(false);

  const prevScrollYRef = useRef(0);
  const directionAnchorYRef = useRef(0);
  const lastDirectionRef = useRef<"up" | "down" | null>(null);

  const likedCount = useLiveQuery(
    () => (user ? db.likedItems.where("userId").equals(user.id).count() : 0),
    [user?.id],
    0
  );

  const triggerCloudSync = useCallback(async () => {
    setSyncing(true);
    try {
      await syncWorkspaceNow();
    } finally {
      setSyncing(false);
    }
  }, []);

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

    void initialize();
    return () => {
      mounted = false;
    };
  }, [triggerCloudSync]);

  useEffect(() => {
    if (!user) return;
    function handleOnline() {
      void triggerCloudSync();
    }
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [user, triggerCloudSync]);

  const isZeroChromeSurface =
    (settings.lastTab === "home" && homeReaderImmersed) ||
    settings.lastTab === "feed";

  useEffect(() => {
    if (isZeroChromeSurface) return;

    function onScroll() {
      const currentY = Math.max(0, window.scrollY);
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const frameDelta = currentY - prevScrollYRef.current;

      if (frameDelta > 0 && lastDirectionRef.current !== "down") {
        lastDirectionRef.current = "down";
        directionAnchorYRef.current = prevScrollYRef.current;
      } else if (frameDelta < 0 && lastDirectionRef.current !== "up") {
        lastDirectionRef.current = "up";
        directionAnchorYRef.current = prevScrollYRef.current;
      }
      prevScrollYRef.current = currentY;

      setNavVisible((prevVisible) =>
        computeNextNavVisibility({
          previousScrollY: directionAnchorYRef.current,
          currentScrollY: currentY,
          currentlyVisible: prevVisible,
          maxScrollY: maxScroll,
        })
      );
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [isZeroChromeSurface]);

  async function handleSelectTab(tab: ReaderSettings["lastTab"]) {
    setNavVisible(true);
    setHomeReaderImmersed(false);
    setDeckChromeVisible(false);
    setFeedChromeVisible(false);
    prevScrollYRef.current = 0;
    directionAnchorYRef.current = 0;
    lastDirectionRef.current = null;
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
    setLikesOpen(false);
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

  const containerMaxWidth =
    settings.lastTab === "plan" ? "max-w-5xl" : "max-w-2xl";
  const showHomeOnlyLikesButton =
    settings.lastTab === "home" && !homeReaderImmersed;

  const effectiveBottomNavVisible =
    settings.lastTab === "home" && homeReaderImmersed
      ? deckChromeVisible
      : settings.lastTab === "feed"
        ? feedChromeVisible
        : navVisible;

  return (
    <div
      className={`min-h-dvh flex flex-col ${isZeroChromeSurface ? "pb-0" : "pb-24"}`}
    >
      {!isZeroChromeSurface && (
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
            {/* UC-2: Amber Likes Vault Button — STRICTLY visible on Home hub ONLY */}
            {showHomeOnlyLikesButton && (
              <button
                type="button"
                onClick={() => setLikesOpen(true)}
                aria-label="Open Liked Content Vault"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-extrabold cursor-pointer"
                style={{
                  backgroundColor: "rgba(245, 158, 11, 0.12)",
                  borderColor: "rgba(245, 158, 11, 0.5)",
                  color: "#F59E0B",
                  fontFamily: "var(--font-heading), sans-serif",
                }}
              >
                <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                Likes{likedCount > 0 ? ` (${likedCount})` : ""}
              </button>
            )}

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
          isZeroChromeSurface
            ? "flex-1 w-full"
            : `flex-1 w-full ${containerMaxWidth} mx-auto px-5 pt-6`
        }
      >
        {settings.lastTab === "plan" && <PlanStudio user={user} />}

        {settings.lastTab === "home" && (
          <HomeHub
            user={user}
            onOpenPlanStudio={() => void handleSelectTab("plan")}
            onReaderOpenChange={setHomeReaderImmersed}
            onReaderChromeVisibilityChange={setDeckChromeVisible}
          />
        )}

        {settings.lastTab === "feed" && (
          <FeedStream
            user={user}
            onOpenPlanStudio={() => void handleSelectTab("plan")}
            onOpenHomeHub={() => void handleSelectTab("home")}
            onChromeVisibilityChange={setFeedChromeVisible}
          />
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

      <LikedVaultDrawer
        open={likesOpen}
        onClose={() => setLikesOpen(false)}
        userId={user.id}
      />

      <BottomNavBar
        activeTab={settings.lastTab}
        onSelectTab={handleSelectTab}
        visible={effectiveBottomNavVisible}
      />
    </div>
  );
}