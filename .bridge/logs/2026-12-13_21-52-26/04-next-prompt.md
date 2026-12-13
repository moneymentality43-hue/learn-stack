<execution_report run_id="2026-12-13_21-52-26" repo_name="scroll-novel-learn" repo_id="ec7cfdd4">
  <applied_files>
    (none)
  </applied_files>

  <requested_files>
    <file path="description.md" lines="22">
# ScrollNovel — Architecture & Current Capabilities (V3 Visual Learning Complete)

## 1. Product Vision
ScrollNovel is a **Mobile-First Progressive Web App (PWA)** that replaces mindless short-form scrolling with **curiosity-driven scientific & engineering questions**, **KodeKloud-Shorts-style animated visual diagrams embedded inline inside expert deep dives**, and **tactile horizontal card mechanics**. Users generate unlimited structured curricula + visual animations at **$0 API cost** using ChatGPT Web or Gemini Web (pure structured JSON/DSL, zero image/video generation) synced via PostgreSQL (Supabase) + Prisma + Dexie `IndexedDB`.

---

## 2. Current Live Capabilities (V1 + V2 + V3 Complete)
- **Custom JWT Auth & Offline Sync:** `jose` HS256 + `bcryptjs` auth (`username`/`email` + `password`), PgBouncer-safe Prisma v6 client (`pgbouncer=true&statement_cache_size=0`), and `Dexie v4 <-> /api/sync` delta engine with monotonic stage merging.
- **Plan Studio (`Index | DAG` + Topological Batch Lookahead):** Neutral Principal Engineer & Applied Scientist prompts, mobile-friendly `Index` filter view + lazy-loaded React Flow `DAG`, topological lookahead batch picker (optimized to `2` rich visual modules per batch), and per-episode `Mark Unread` / `Mark Known` / `Clear & Re-Paste`.
- **Zero-Chrome 3-Stage Tactile Card Deck (`Home` & `Feed`):** Auto-hidden Top/Bottom bars with pull-down/scroll-up reveal, natural book-turn swipes (`Swipe Left ←` forward, `Swipe Right →` GK Prerequisite Card), Stage 1 **Mini-DAG Context Strip**, `85%` Stage 2 scroll gate, dynamic `0–4` gated Stage 3 Question Cards (`ab_misconception` + `complex_application` Answer Recorder), Slack-style circular Emerald check stamps (`✓`), and `Feed` Stage-3 bypass handoff to `Home`.
- **Inline KodeKloud-Style Visual Engine (`components/visuals/*`):**
  - 6 fault-isolated Visual DSL archetypes (`architecture_flow`, `before_after`, `sequence_timeline`, `state_cells`, `interactive_lab`, `decision_matrix`) embedded via `:::visual ... :::` blocks directly inside Stage 2 prose.
  - Responsive `@dagrejs/dagre` auto-layout (`TB` mobile portrait, `LR` desktop), animated SVG signal packets, `▶ Auto-Play` + manual step scrubbing, asymptote-safe parametric sliders (`queue_latency`, `quorum`, `roofline`, `amdahl`, `linear_ratio`), 1-tap **`⤢ Focus` Fullscreen Modal**, and strict `data-no-card-swipe="true"` touch isolation.
- **Granular Amber Likes & `Home`-Only Time-Range Vault:** Double-tap/double-click any Question, `###` sub-section, Application Callout, or Visual Diagram (`targetType = "visual_diagram"`) for an **Amber (`#F59E0B`)** burst, filter by `24h / 7d / 30d / All / Custom`, and export a 1-click **LLM Taste & Framing Prompt**.

---

## 3. V3 Visual Learning Milestones (All 3 Complete)
- [x] **Milestone 10 (`plans/10-visual-dsl-schema-prompts-and-parser.md`):** Visual DSL schemas & fault-isolated validators (`lib/visual-schema.ts`), `parseVisualStoryBlocks`, and 2-module visual Stage 2 prompts.
- [x] **Milestone 11 (`plans/11-kodekloud-svg-animation-and-simulators.md`):** 60fps `ArchitectureFlowPlayer`, `BeforeAfterTogglePlayer`, `SequenceTimelinePlayer`, `StateCellsInspector`, `InteractiveLabCard`, `VisualCheatSheetCard`, `MiniDagContextStrip`, and `⤢ Focus` Modal.
- [x] **Milestone 12 (`plans/12-visual-card-deck-feed-and-likes.md`):** Inline Stage 2 visual rendering + Stage 1 Mini-DAG in `Home` & `Feed`, gesture isolation, and Double-Tap Amber Visual Likes.
    </file>

    <file path="AGENTS.md" lines="38">
<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, run `npx --no-install next internal agent-feedback-instructions` once from the directory whose `package.json` declares `next` without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->

    </file>

    <file path="package.json" lines="43">
{
  "name": "scroll-novel-learn",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "prisma generate && next build",
    "start": "next start",
    "lint": "eslint",
    "test": "vitest run",
    "test:watch": "vitest",
    "db:generate": "prisma generate",
    "db:push": "prisma db push",
    "db:studio": "prisma studio"
  },
  "dependencies": {
    "@dagrejs/dagre": "^1.1.4",
    "@prisma/client": "^6.6.0",
    "@xyflow/react": "^12.6.0",
    "bcryptjs": "^2.4.3",
    "dexie": "^4.0.11",
    "dexie-react-hooks": "^1.1.7",
    "jose": "^6.0.10",
    "lucide-react": "^0.511.0",
    "next": "16.5.1",
    "react": "19.3.1",
    "react-dom": "19.3.1"
  },
  "devDependencies": {
    "@tailwindcss/turbopack": "4.3.3",
    "@types/bcryptjs": "^2.4.6",
    "@types/node": "^20",
    "@types/react": "^19",
    "@types/react-dom": "^19",
    "eslint": "^10",
    "eslint-config-next": "16.5.1",
    "fake-indexeddb": "^6.0.0",
    "prisma": "^6.6.0",
    "tailwindcss": "4.3.3",
    "typescript": "^5",
    "vitest": "^3.0.8"
  }
}
    </file>

    <file path="prisma/schema.prisma" lines="157">
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")
}

enum NodeStatus {
  locked
  unlocked
  in_progress
  completed
  skipped
}

enum CardStage {
  hook
  content
  questions
}

model User {
  id                String             @id @default(uuid()) @db.Uuid
  username          String             @unique
  email             String?            @unique
  passwordHash      String             @map("password_hash")
  createdAt         DateTime           @default(now()) @map("created_at")
  updatedAt         DateTime           @updatedAt @map("updated_at")

  paths             Path[]
  nodes             ConceptNode[]
  episodes          Episode[]
  questionResponses QuestionResponse[]
  likedItems        LikedItem[]

  @@map("users")
}

model Path {
  id                String             @id @default(uuid()) @db.Uuid
  userId            String             @map("user_id") @db.Uuid
  title             String
  targetOutcome     String             @map("target_outcome")
  baselineGk        Json               @default("[]") @map("baseline_gk")
  isPaused          Boolean            @default(false) @map("is_paused")
  lastActiveNodeId  String?            @map("last_active_node_id") @db.Uuid
  createdAt         DateTime           @default(now()) @map("created_at")
  updatedAt         DateTime           @updatedAt @map("updated_at")

  user              User               @relation(fields: [userId], references: [id], onDelete: Cascade)
  nodes             ConceptNode[]
  episodes          Episode[]
  questionResponses QuestionResponse[]
  likedItems        LikedItem[]

  @@index([userId, isPaused])
  @@map("paths")
}

model ConceptNode {
  id                   String             @id @default(uuid()) @db.Uuid
  nodeKey              String             @map("node_key")
  userId               String             @map("user_id") @db.Uuid
  pathId               String             @map("path_id") @db.Uuid
  microTitle           String             @map("micro_title")
  coreConcept          String             @map("core_concept")
  intrigueQuestion     String             @map("intrigue_question")
  prerequisites        Json               @default("[]")
  status               NodeStatus         @default(locked)
  hasContent           Boolean            @default(false) @map("has_content")
  currentStage         CardStage          @default(hook) @map("current_stage")
  currentQuestionIndex Int                @default(0) @map("current_question_index")
  lastParagraphIndex   Int                @default(0) @map("last_paragraph_index")
  updatedAt            DateTime           @updatedAt @map("updated_at")

  user                 User               @relation(fields: [userId], references: [id], onDelete: Cascade)
  path                 Path               @relation(fields: [pathId], references: [id], onDelete: Cascade)
  episode              Episode?
  questionResponses    QuestionResponse[]
  likedItems           LikedItem[]

  @@unique([pathId, nodeKey])
  @@index([pathId, status])
  @@index([userId])
  @@map("concept_nodes")
}

model Episode {
  nodeId       String      @id @map("node_id") @db.Uuid
  userId       String      @map("user_id") @db.Uuid
  pathId       String      @map("path_id") @db.Uuid
  gkNotes      Json        @default("[]") @map("gk_notes")
  bodyMarkdown String      @map("body_markdown") @db.Text
  twistType    String?     @map("twist_type")
  twistCallout String?     @map("twist_callout") @db.Text
  closingCheck Json?       @map("closing_check")
  questions    Json        @default("[]")
  wordCount    Int         @default(0) @map("word_count")
  updatedAt    DateTime    @updatedAt @map("updated_at")

  user         User        @relation(fields: [userId], references: [id], onDelete: Cascade)
  node         ConceptNode @relation(fields: [nodeId], references: [id], onDelete: Cascade)
  path         Path        @relation(fields: [pathId], references: [id], onDelete: Cascade)

  @@index([pathId])
  @@index([userId])
  @@map("episodes")
}

model QuestionResponse {
  id             String      @id @default(uuid()) @db.Uuid
  userId         String      @map("user_id") @db.Uuid
  pathId         String      @map("path_id") @db.Uuid
  nodeId         String      @map("node_id") @db.Uuid
  questionId     String      @map("question_id")
  questionType   String      @map("question_type")
  selectedOption String?     @map("selected_option")
  answerText     String?     @map("answer_text") @db.Text
  isCompleted    Boolean     @default(false) @map("is_completed")
  updatedAt      DateTime    @updatedAt @map("updated_at")

  user           User        @relation(fields: [userId], references: [id], onDelete: Cascade)
  path           Path        @relation(fields: [pathId], references: [id], onDelete: Cascade)
  node           ConceptNode @relation(fields: [nodeId], references: [id], onDelete: Cascade)

  @@unique([userId, nodeId, questionId])
  @@index([userId])
  @@index([nodeId])
  @@map("question_responses")
}

model LikedItem {
  id             String      @id @default(uuid()) @db.Uuid
  userId         String      @map("user_id") @db.Uuid
  pathId         String      @map("path_id") @db.Uuid
  nodeId         String      @map("node_id") @db.Uuid
  blockKey       String      @map("block_key")
  targetType     String      @map("target_type")
  pathTitle      String      @map("path_title")
  nodeTitle      String      @map("node_title")
  sectionHeading String?     @map("section_heading")
  contentText    String      @map("content_text") @db.Text
  likedAt        DateTime    @default(now()) @map("liked_at")
  updatedAt      DateTime    @updatedAt @map("updated_at")

  user           User        @relation(fields: [userId], references: [id], onDelete: Cascade)
  path           Path        @relation(fields: [pathId], references: [id], onDelete: Cascade)
  node           ConceptNode @relation(fields: [nodeId], references: [id], onDelete: Cascade)

  @@unique([userId, nodeId, blockKey])
  @@index([userId, likedAt])
  @@index([nodeId])
  @@map("liked_items")
}
    </file>

    <file path="plans/12-visual-card-deck-feed-and-likes.md" lines="23">
# Plan 12: Stage 2 Inline Visual Integration (`Home` & `Feed`), Gesture Isolation & Amber Visual Likes

## Goal
**Execution Order: Milestone 12 (Depends On: Plan 11).**
Integrate `VisualRenderer` inline inside Stage 2 Deep-Dive Cards and `MiniDagContextStrip` on Stage 1 Question Cards across both `CardDeckReader` (`Home`) and `FeedStream` (`Feed`), enforce touch gesture isolation for interactive diagrams, and wire Double-Tap **Amber (`#F59E0B`)** Visual Likes into the `Home` Time-Range Vault.

## Use Cases
- [x] UC-1: Stage 1 Question Cards in `Home` and `Feed` display the zero-token `MiniDagContextStrip` (`[Prerequisites] ──▶ [Current Module] ──▶ [Unlocks]`) when DAG neighbors exist.
- [x] UC-2: Stage 2 Deep-Dive Content Cards in `Home` and `Feed` render inline `:::visual` blocks seamlessly alongside `###` sub-sections using `VisualRenderer` (with `⤢ Focus` fullscreen support and intact `lastParagraphIndex` scroll resumption).
- [x] UC-3: Card horizontal swipe handlers in `CardDeckReader` and `FeedStream` ignore touches originating inside `[data-no-card-swipe="true"]` so scrubbing steps or dragging lab sliders is 100% conflict-free.
- [x] UC-4: Double-tapping/clicking any inline visual card triggers the **Amber (`#F59E0B`)** star burst, saves `targetType = "visual_diagram"` (`blockKey = "visual:<idx>"`) to `LikedVaultDrawer`, and exports liked diagram patterns in `buildLikedTastePrompt()`.

## Edge Cases
- [x] EC-1: Modules without any `:::visual` blocks render identically to V2 with zero extra spacing or empty containers.
- [x] EC-2: Opening `⤢ Focus` fullscreen modal inside Stage 2 locks background card swiping until closed via `Esc`, backdrop click, or `Close`.
- [x] EC-3: Exporting liked items in `LikedVaultDrawer` groups `visual_diagram` items under `### Visual Diagrams & Mental Models I Liked` so ChatGPT/Gemini Web learns which diagram types resonate best.

## Verification Tests (Required Before Checking Off)
- [x] TEST-1: `npm test` passes unit tests for section + inline visual grouping (`buildStage2RenderItems`), `visual_diagram` toggling & `buildLikedTastePrompt` formatting, and gesture isolation.
- [x] TEST-2: `npx tsc --noEmit`, `npm run lint`, and `npm run build` pass with zero errors across the completed V3 application.

## Status
- Verified Live: [x]
    </file>

    <file path="app/page.tsx" lines="5">
import { AppShell } from "@/components/AppShell";

export default function HomePage() {
  return <AppShell />;
}
    </file>

    <file path="components/AppShell.tsx" lines="358">
"use client";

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
    </file>
  </requested_files>
</execution_report>
