<execution_report run_id="2026-12-20_12-45-12" repo_name="scroll-novel-learn" repo_id="ec7cfdd4">
  <applied_files>
    (none)
  </applied_files>

  <requested_files>
    <file path="components/HomeHub.tsx" lines="500">
"use client";

import React, { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  BookOpen,
  Pause,
  Play,
  Zap,
  ArrowRight,
  Sparkles,
  ArrowLeft,
} from "lucide-react";
import type { PublicUser } from "@/lib/auth-service";
import {
  db,
  getNodeStage,
  type LocalConceptNode,
  type LocalEpisode,
  type LocalPath,
} from "@/lib/db";
import {
  findResumeCandidate,
  pickNextLessonForPath,
} from "@/lib/reader-engine";
import { enqueueSyncMutations } from "@/lib/sync-client";
import { CardDeckReader } from "@/components/CardDeckReader";

interface HomeHubProps {
  user: PublicUser;
  onOpenPlanStudio: () => void;
  onReaderOpenChange: (isOpen: boolean) => void;
  onReaderChromeVisibilityChange: (visible: boolean) => void;
}

export function HomeHub({
  user,
  onOpenPlanStudio,
  onReaderOpenChange,
  onReaderChromeVisibilityChange,
}: HomeHubProps) {
  const [openedPathId, setOpenedPathId] = useState<string | null>(null);
  const [explicitNodeId, setExplicitNodeId] = useState<string | null>(null);

  const paths = useLiveQuery(
    () => db.paths.where("userId").equals(user.id).toArray(),
    [user.id],
    [] as LocalPath[]
  );

  const nodes = useLiveQuery(
    () => db.conceptNodes.where("userId").equals(user.id).toArray(),
    [user.id],
    [] as LocalConceptNode[]
  );

  const activePaths = useMemo(
    () =>
      paths
        .filter((p) => !p.isPaused)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [paths]
  );

  const pausedPaths = useMemo(
    () =>
      paths
        .filter((p) => p.isPaused)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [paths]
  );

  const resumeCandidate = useMemo(
    () => findResumeCandidate(paths, nodes),
    [paths, nodes]
  );

  const openedPath = useMemo(
    () => paths.find((p) => p.id === openedPathId) ?? null,
    [paths, openedPathId]
  );

  const openedPathNodes = useMemo(
    () => nodes.filter((n) => n.pathId === openedPathId),
    [nodes, openedPathId]
  );

  const lessonSelection = useMemo(() => {
    if (!openedPath) return null;
    return pickNextLessonForPath(
      openedPathNodes,
      explicitNodeId ?? openedPath.lastActiveNodeId
    );
  }, [openedPath, openedPathNodes, explicitNodeId]);

  const activeEpisode = useLiveQuery(
    async () =>
      lessonSelection?.primary
        ? ((await db.episodes.get(lessonSelection.primary.id)) ?? null)
        : null,
    [lessonSelection?.primary?.id],
    null as LocalEpisode | null
  );

  function openPathReader(pathId: string, preferredNodeId?: string | null) {
    setOpenedPathId(pathId);
    setExplicitNodeId(preferredNodeId ?? null);
    onReaderOpenChange(true);
  }

  function closePathReader() {
    setOpenedPathId(null);
    setExplicitNodeId(null);
    onReaderOpenChange(false);
    onReaderChromeVisibilityChange(true);
  }

  async function handleTogglePause(path: LocalPath, e: React.MouseEvent) {
    e.stopPropagation();
    const now = new Date().toISOString();
    const updated: LocalPath = {
      ...path,
      isPaused: !path.isPaused,
      updatedAt: now,
    };
    await db.paths.put(updated);
    await enqueueSyncMutations([
      {
        entityType: "path",
        entityId: updated.id,
        action: "upsert",
        payload: updated,
        updatedAt: now,
      },
    ]);
  }

  if (openedPath && lessonSelection) {
    if (!lessonSelection.primary) {
      const allDone =
        openedPathNodes.length > 0 &&
        openedPathNodes.every(
          (n) => n.status === "completed" || n.status === "skipped"
        );

      return (
        <div className="max-w-xl mx-auto px-5 pt-8 space-y-5">
          <button
            type="button"
            onClick={closePathReader}
            className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer"
            style={{
              color: "var(--text-muted)",
              fontFamily: "var(--font-heading), sans-serif",
            }}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Home
          </button>

          <div
            className="rounded-2xl border p-7 text-center space-y-4"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <Sparkles
              className="w-8 h-8 mx-auto"
              style={{
                color: allDone
                  ? "var(--accent-mastery)"
                  : "var(--accent-curiosity)",
              }}
            />
            <h2
              className="text-xl font-extrabold"
              style={{ fontFamily: "var(--font-heading), sans-serif" }}
            >
              {allDone
                ? `You Mastered "${openedPath.title}"!`
                : `${lessonSelection.unlockedNeedsContentCount} Unlocked Module(s) Need Text`}
            </h2>
            <p className="text-sm" style={{ color: "var(--text-muted)" }}>
              {allDone
                ? "Every node in this prerequisite DAG has been completed."
                : "Copy the next 3-Module Batch Prompt in Plan Studio and paste your Web LLM's output to continue."}
            </p>
            {!allDone && (
              <button
                type="button"
                onClick={() => {
                  closePathReader();
                  onOpenPlanStudio();
                }}
                className="px-5 py-3 rounded-xl font-bold text-sm text-white inline-flex items-center gap-2 cursor-pointer"
                style={{
                  backgroundColor: "var(--accent-curiosity)",
                  fontFamily: "var(--font-heading), sans-serif",
                }}
              >
                Generate Next 3 Modules in Plan &rarr;
              </button>
            )}
          </div>
        </div>
      );
    }

    if (!activeEpisode) {
      return <div className="min-h-dvh" />;
    }

    return (
      <CardDeckReader
        key={lessonSelection.primary.id}
        userId={user.id}
        path={openedPath}
        node={lessonSelection.primary}
        episode={activeEpisode}
        allPathNodes={openedPathNodes}
        unlockedReadySiblings={lessonSelection.unlockedReadySiblings}
        onSelectNode={(nextId) => setExplicitNodeId(nextId)}
        onBackToHome={closePathReader}
        onGoToPlanForRefuel={() => {
          closePathReader();
          onOpenPlanStudio();
        }}
        onChromeVisibilityChange={onReaderChromeVisibilityChange}
      />
    );
  }

  if (paths.length === 0) {
    return (
      <section
        className="rounded-2xl border p-7 text-center space-y-4"
        style={{
          backgroundColor: "var(--bg-card)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <BookOpen
          className="w-8 h-8 mx-auto"
          style={{ color: "var(--accent-curiosity)" }}
        />
        <div className="max-w-md mx-auto space-y-1.5">
          <h2
            className="text-xl font-extrabold"
            style={{ fontFamily: "var(--font-heading), sans-serif" }}
          >
            Welcome, @{user.username}
          </h2>
          <p className="text-sm" style={{ color: "var(--text-muted)" }}>
            Your Active Learning Paths live here on top, while Paused Paths sink
            to the bottom. Architect your first technical Path in Plan Studio!
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenPlanStudio}
          className="px-5 py-2.5 rounded-xl font-bold text-sm text-white cursor-pointer"
          style={{
            backgroundColor: "var(--accent-curiosity)",
            fontFamily: "var(--font-heading), sans-serif",
          }}
        >
          Open Plan Studio &rarr;
        </button>
      </section>
    );
  }

  function renderPathCard(path: LocalPath) {
    const pNodes = nodes.filter((n) => n.pathId === path.id);
    const total = pNodes.length || 1;
    const done = pNodes.filter(
      (n) => n.status === "completed" || n.status === "skipped"
    ).length;
    const readyCount = pNodes.filter(
      (n) =>
        (n.status === "unlocked" || n.status === "in_progress") && n.hasContent
    ).length;
    const pendingQuestionsCount = pNodes.filter(
      (n) =>
        n.status === "in_progress" &&
        n.hasContent &&
        getNodeStage(n) === "questions"
    ).length;
    const pct = Math.round((done / total) * 100);

    return (
      <div
        key={path.id}
        role="button"
        tabIndex={0}
        onClick={() => {
          if (!path.isPaused) {
            openPathReader(path.id);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !path.isPaused) {
            openPathReader(path.id);
          }
        }}
        className={`rounded-2xl border p-5 transition-all space-y-3.5 ${
          path.isPaused
            ? "opacity-65 cursor-default"
            : "cursor-pointer hover:shadow-xs"
        }`}
        style={{
          backgroundColor: "var(--bg-card)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h3
              className="text-base font-extrabold leading-snug"
              style={{ fontFamily: "var(--font-heading), sans-serif" }}
            >
              {path.title}
            </h3>
            <p
              className="text-xs line-clamp-1"
              style={{ color: "var(--text-muted)" }}
            >
              {path.targetOutcome}
            </p>
          </div>

          <button
            type="button"
            onClick={(e) => void handleTogglePause(path, e)}
            title={path.isPaused ? "Resume Path" : "Pause Path"}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold shrink-0 cursor-pointer"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-subtle)",
              color: path.isPaused
                ? "var(--accent-mastery)"
                : "var(--text-muted)",
              fontFamily: "var(--font-heading), sans-serif",
            }}
          >
            {path.isPaused ? (
              <>
                <Play className="w-3.5 h-3.5" />
                Resume
              </>
            ) : (
              <>
                <Pause className="w-3.5 h-3.5" />
                Pause
              </>
            )}
          </button>
        </div>

        <div className="space-y-1.5">
          <div
            className="h-2 w-full rounded-full overflow-hidden"
            style={{ backgroundColor: "var(--bg-canvas)" }}
          >
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${pct}%`,
                backgroundColor: "var(--accent-mastery)",
              }}
            />
          </div>

          <div
            className="flex items-center justify-between text-xs font-bold"
            style={{ fontFamily: "var(--font-heading), sans-serif" }}
          >
            <span style={{ color: "var(--text-muted)" }}>
              {done}/{pNodes.length} Mastered ({pct}%)
            </span>

            {!path.isPaused && (
              <span
                style={{
                  color:
                    pendingQuestionsCount > 0
                      ? "var(--accent-curiosity)"
                      : readyCount > 0
                        ? "var(--accent-mastery)"
                        : "var(--accent-curiosity)",
                }}
              >
                {pendingQuestionsCount > 0
                  ? `${pendingQuestionsCount} Practice Queued`
                  : readyCount > 0
                    ? `${readyCount} Ready`
                    : "Refuel in Plan →"}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-7">
      {resumeCandidate && (
        <button
          type="button"
          onClick={() =>
            openPathReader(resumeCandidate.path.id, resumeCandidate.node.id)
          }
          className="w-full rounded-2xl border p-4 flex items-center justify-between gap-3 text-left cursor-pointer transition-all hover:shadow-xs"
          style={{
            backgroundColor: "var(--bg-card)",
            borderColor: "var(--accent-curiosity)",
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: "var(--bg-canvas)" }}
            >
              <Zap
                className="w-4 h-4"
                style={{ color: "var(--accent-curiosity)" }}
              />
            </div>
            <div className="min-w-0">
              <div
                className="text-[11px] font-extrabold uppercase tracking-wider"
                style={{
                  color: "var(--accent-curiosity)",
                  fontFamily: "var(--font-heading), sans-serif",
                }}
              >
                Resume · {resumeCandidate.stageLabel}
              </div>
              <div
                className="text-sm font-bold truncate"
                style={{ fontFamily: "var(--font-heading), sans-serif" }}
              >
                {resumeCandidate.node.microTitle}
              </div>
            </div>
          </div>
          <ArrowRight
            className="w-4 h-4 shrink-0"
            style={{ color: "var(--accent-curiosity)" }}
          />
        </button>
      )}

      <section className="space-y-3">
        <h2
          className="text-xs font-extrabold uppercase tracking-wider"
          style={{
            color: "var(--text-muted)",
            fontFamily: "var(--font-heading), sans-serif",
          }}
        >
          Active Learning Paths ({activePaths.length})
        </h2>

        {activePaths.length === 0 ? (
          <div
            className="rounded-2xl border p-5 text-sm"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-muted)",
            }}
          >
            All your paths are currently paused below. Resume one or add a new
            Path in Plan Studio.
          </div>
        ) : (
          <div className="space-y-3">{activePaths.map(renderPathCard)}</div>
        )}
      </section>

      {pausedPaths.length > 0 && (
        <section className="space-y-3 pt-2">
          <h2
            className="text-xs font-extrabold uppercase tracking-wider"
            style={{
              color: "var(--text-muted)",
              fontFamily: "var(--font-heading), sans-serif",
            }}
          >
            Paused Paths · Excluded from Feed ({pausedPaths.length})
          </h2>
          <div className="space-y-3">{pausedPaths.map(renderPathCard)}</div>
        </section>
      )}
    </div>
  );
}
    </file>

    <file path="lib/card-deck-engine.ts" lines="182">
import type { CardStage } from "@/lib/db";

export type GestureAxis = "undecided" | "vertical" | "horizontal";

export type HorizontalSwipeCommit =
  | "advance"
  | "open_gk"
  | "blocked_right"
  | "none";

export function classifyGestureAxis(params: {
  dx: number;
  dy: number;
  currentAxis: GestureAxis;
}): GestureAxis {
  const { dx, dy, currentAxis } = params;
  if (currentAxis !== "undecided") {
    return currentAxis;
  }

  const absX = Math.abs(dx);
  const absY = Math.abs(dy);

  if (absY >= 12 && absY >= absX) {
    return "vertical";
  }

  if (absX >= 20 && absX > absY * 1.8) {
    return "horizontal";
  }

  return "undecided";
}

/**
 * Natural book-turn / carousel touch physics:
 * - Swiping finger LEFT (dx <= -80px) advances forward to the next card stage.
 * - Swiping finger RIGHT (dx >= +80px) pulls open the GK Prerequisite Points card.
 */
export function evaluateHorizontalSwipeCommit(params: {
  dx: number;
  elapsedMs: number;
  canSwipeRight: boolean;
  canSwipeLeftForGk: boolean;
}): HorizontalSwipeCommit {
  const { dx, elapsedMs, canSwipeRight, canSwipeLeftForGk } = params;
  const velocity = elapsedMs > 0 ? Math.abs(dx) / elapsedMs : 0;

  if (dx <= -80 || (dx <= -45 && velocity >= 0.45)) {
    return canSwipeRight ? "advance" : "blocked_right";
  }

  if (dx >= 80 || (dx >= 45 && velocity >= 0.45)) {
    return canSwipeLeftForGk ? "open_gk" : "none";
  }

  return "none";
}

export function canAdvanceFromCardStage(params: {
  stage: CardStage;
  scrollRatio: number;
  maxScrollY: number;
  isCurrentQuestionAnswered: boolean;
}): { allowed: boolean; reason: string | null } {
  const { stage, scrollRatio, maxScrollY, isCurrentQuestionAnswered } = params;

  if (stage === "hook") {
    return { allowed: true, reason: null };
  }

  if (stage === "content") {
    if (maxScrollY <= 8 || scrollRatio >= 0.85) {
      return { allowed: true, reason: null };
    }
    return {
      allowed: false,
      reason: "Scroll to the bottom of the concept to unlock Next Card",
    };
  }

  if (!isCurrentQuestionAnswered) {
    return {
      allowed: false,
      reason: "Complete this question first to unlock Next Card",
    };
  }

  return { allowed: true, reason: null };
}

export function computeNextStageTransition(params: {
  currentStage: CardStage;
  currentQuestionIndex: number;
  totalQuestions: number;
  skipQuestionsStage?: boolean;
}): {
  nextStage: CardStage;
  nextQuestionIndex: number;
  completesNode: boolean;
  queuesQuestionsForHome: boolean;
} {
  const {
    currentStage,
    currentQuestionIndex,
    totalQuestions,
    skipQuestionsStage = false,
  } = params;

  if (currentStage === "hook") {
    return {
      nextStage: "content",
      nextQuestionIndex: 0,
      completesNode: false,
      queuesQuestionsForHome: false,
    };
  }

  if (currentStage === "content") {
    if (totalQuestions <= 0) {
      return {
        nextStage: "content",
        nextQuestionIndex: 0,
        completesNode: true,
        queuesQuestionsForHome: false,
      };
    }

    if (skipQuestionsStage) {
      return {
        nextStage: "questions",
        nextQuestionIndex: 0,
        completesNode: false,
        queuesQuestionsForHome: true,
      };
    }

    return {
      nextStage: "questions",
      nextQuestionIndex: 0,
      completesNode: false,
      queuesQuestionsForHome: false,
    };
  }

  if (currentQuestionIndex + 1 < totalQuestions) {
    return {
      nextStage: "questions",
      nextQuestionIndex: currentQuestionIndex + 1,
      completesNode: false,
      queuesQuestionsForHome: false,
    };
  }

  return {
    nextStage: "questions",
    nextQuestionIndex: currentQuestionIndex,
    completesNode: true,
    queuesQuestionsForHome: false,
  };
}

export function evaluatePullToRevealChrome(params: {
  scrollTop: number;
  pullDeltaY?: number;
  wheelDeltaY?: number;
  currentlyVisible: boolean;
}): boolean {
  const { scrollTop, pullDeltaY = 0, wheelDeltaY = 0, currentlyVisible } =
    params;

  if (scrollTop <= 2) {
    if (pullDeltaY >= 40 || wheelDeltaY <= -18) {
      return true;
    }
    if (pullDeltaY <= -25 || wheelDeltaY >= 18) {
      return false;
    }
  }

  return currentlyVisible;
}
    </file>

    <file path="components/FeedStream.tsx" lines="1002" range="1-500">
1| "use client";
2| 
3| import React, {
4|   useCallback,
5|   useEffect,
6|   useMemo,
7|   useRef,
8|   useState,
9| } from "react";
10| import { useLiveQuery } from "dexie-react-hooks";
11| import {
12|   Zap,
13|   RotateCw,
14|   Sparkles,
15|   ArrowRight,
16|   BookOpen,
17| } from "lucide-react";
18| import type { PublicUser } from "@/lib/auth-service";
19| import {
20|   db,
21|   normalizeEpisodeQuestions,
22|   recomputePathUnlocks,
23|   type LocalConceptNode,
24|   type LocalEpisode,
25|   type LocalLikedItem,
26|   type LocalPath,
27| } from "@/lib/db";
28| import {
29|   canAdvanceFromCardStage,
30|   classifyGestureAxis,
31|   computeNextStageTransition,
32|   evaluateHorizontalSwipeCommit,
33|   evaluatePullToRevealChrome,
34|   type GestureAxis,
35| } from "@/lib/card-deck-engine";
36| import {
37|   buildInterleavedFeedQueue,
38|   countPendingPracticeNodesForHome,
39|   pickNextHookAfterSkip,
40|   type FeedQueueItem,
41| } from "@/lib/feed-engine";
42| import {
43|   buildStage2RenderItems,
44|   toggleLikedBlock,
45| } from "@/lib/likes-engine";
46| import {
47|   computeThreeSegmentProgress,
48|   parseVisualStoryBlocks,
49| } from "@/lib/reader-engine";
50| import { summarizeVisualSpecForLike } from "@/lib/visual-schema";
51| import { computeNextNavVisibility } from "@/lib/preferences";
52| import { enqueueSyncMutations } from "@/lib/sync-client";
53| import { EmeraldCheckStamp } from "@/components/EmeraldCheckStamp";
54| import { GkSlideCard } from "@/components/GkSlideCard";
55| import { LikeableBlock } from "@/components/LikeableBlock";
56| import {
57|   renderInlineBold,
58|   RichMarkdownBlocks,
59|   StoryParagraphBlock,
60| } from "@/components/TranceReader";
61| import { VisualRenderer } from "@/components/visuals/VisualRenderer";
62| import { MiniDagContextStrip } from "@/components/visuals/MiniDagContextStrip";
63| 
64| interface FeedStreamProps {
65|   user: PublicUser;
66|   onOpenPlanStudio: () => void;
67|   onOpenHomeHub: () => void;
68|   onChromeVisibilityChange: (visible: boolean) => void;
69| }
70| 
71| interface FeedCardDeckSurfaceProps {
72|   userId: string;
73|   currentItem: FeedQueueItem;
74|   episode: LocalEpisode;
75|   pathNodes: LocalConceptNode[];
76|   onSkipTopic: () => void;
77|   onCompleteFeedItem: (queuesPracticeInHome: boolean) => Promise<void>;
78|   onChromeVisibilityChange: (visible: boolean) => void;
79|   skipToast: string | null;
80| }
81| 
82| function FeedCardDeckSurface({
83|   userId,
84|   currentItem,
85|   episode,
86|   pathNodes,
87|   onSkipTopic,
88|   onCompleteFeedItem,
89|   onChromeVisibilityChange,
90|   skipToast,
91| }: FeedCardDeckSurfaceProps) {
92|   const { path, node } = currentItem;
93|   const [stage, setStage] = useState<"hook" | "content">("hook");
94|   const [chromeVisible, setChromeVisible] = useState(false);
95|   const [gkOpen, setGkOpen] = useState(false);
96|   const [scrollRatio, setScrollRatio] = useState(0);
97|   const [maxScrollY, setMaxScrollY] = useState(0);
98|   const [dragX, setDragX] = useState(0);
99|   const [gateHint, setGateHint] = useState<string | null>(null);
100|   const [stampBanner, setStampBanner] = useState<{
101|     label: string;
102|     sublabel: string;
103|   } | null>(null);
104| 
105|   const prevScrollYRef = useRef(0);
106|   const directionAnchorYRef = useRef(0);
107|   const lastDirectionRef = useRef<"up" | "down" | null>(null);
108|   const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(
109|     null
110|   );
111|   const gestureAxisRef = useRef<GestureAxis>("undecided");
112|   const completingRef = useRef(false);
113| 
114|   const questions = useMemo(
115|     () => normalizeEpisodeQuestions(episode),
116|     [episode]
117|   );
118| 
119|   const visualStoryBlocks = useMemo(
120|     () => parseVisualStoryBlocks(episode.bodyMarkdown),
121|     [episode.bodyMarkdown]
122|   );
123| 
124|   const renderItems = useMemo(
125|     () => buildStage2RenderItems(visualStoryBlocks),
126|     [visualStoryBlocks]
127|   );
128| 
129|   const insightAfterItemIndex = useMemo(
130|     () => Math.max(0, Math.floor(renderItems.length * 0.65) - 1),
131|     [renderItems.length]
132|   );
133| 
134|   const nodeLikes = useLiveQuery(
135|     () => db.likedItems.where("nodeId").equals(node.id).toArray(),
136|     [node.id],
137|     [] as LocalLikedItem[]
138|   );
139| 
140|   const likedBlockKeys = useMemo(
141|     () => new Set(nodeLikes.map((l) => l.blockKey)),
142|     [nodeLikes]
143|   );
144| 
145|   useEffect(() => {
146|     onChromeVisibilityChange(chromeVisible);
147|   }, [chromeVisible, onChromeVisibilityChange]);
148| 
149|   useEffect(() => {
150|     window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
151|     prevScrollYRef.current = 0;
152|     directionAnchorYRef.current = 0;
153|     const timer = setTimeout(() => {
154|       const max = Math.max(
155|         0,
156|         document.documentElement.scrollHeight - window.innerHeight
157|       );
158|       setMaxScrollY(max);
159|       setScrollRatio(max > 0 ? 0 : 1);
160|     }, 45);
161|     return () => clearTimeout(timer);
162|   }, [stage, node.id]);
163| 
164|   useEffect(() => {
165|     function handleScroll() {
166|       const y = Math.max(0, window.scrollY);
167|       const max = Math.max(
168|         0,
169|         document.documentElement.scrollHeight - window.innerHeight
170|       );
171|       setMaxScrollY(max);
172|       setScrollRatio(max > 0 ? Math.min(1, y / max) : 1);
173| 
174|       const frameDelta = y - prevScrollYRef.current;
175|       if (frameDelta > 0 && lastDirectionRef.current !== "down") {
176|         lastDirectionRef.current = "down";
177|         directionAnchorYRef.current = prevScrollYRef.current;
178|       } else if (frameDelta < 0 && lastDirectionRef.current !== "up") {
179|         lastDirectionRef.current = "up";
180|         directionAnchorYRef.current = prevScrollYRef.current;
181|       }
182|       prevScrollYRef.current = y;
183| 
184|       if (max > 16) {
185|         setChromeVisible((prevVisible) =>
186|           computeNextNavVisibility({
187|             previousScrollY: directionAnchorYRef.current,
188|             currentScrollY: y,
189|             currentlyVisible: prevVisible,
190|             maxScrollY: max,
191|           })
192|         );
193|       }
194|     }
195| 
196|     function handleWheel(e: WheelEvent) {
197|       if (gkOpen) return;
198|       const y = Math.max(0, window.scrollY);
199|       setChromeVisible((prevVisible) =>
200|         evaluatePullToRevealChrome({
201|           scrollTop: y,
202|           wheelDeltaY: e.deltaY,
203|           currentlyVisible: prevVisible,
204|         })
205|       );
206|     }
207| 
208|     window.addEventListener("scroll", handleScroll, { passive: true });
209|     window.addEventListener("wheel", handleWheel, { passive: true });
210|     return () => {
211|       window.removeEventListener("scroll", handleScroll);
212|       window.removeEventListener("wheel", handleWheel);
213|     };
214|   }, [gkOpen]);
215| 
216|   const stageGate = canAdvanceFromCardStage({
217|     stage,
218|     scrollRatio,
219|     maxScrollY,
220|     isCurrentQuestionAnswered: true,
221|   });
222| 
223|   const flashGateHint = useCallback((msg: string) => {
224|     setGateHint(msg);
225|     setTimeout(() => setGateHint(null), 2200);
226|   }, []);
227| 
228|   const handleAdvanceForward = useCallback(() => {
229|     if (completingRef.current) return;
230| 
231|     if (!stageGate.allowed) {
232|       if (stageGate.reason) flashGateHint(stageGate.reason);
233|       return;
234|     }
235| 
236|     setChromeVisible(false);
237| 
238|     if (stage === "hook") {
239|       setStage("content");
240|       return;
241|     }
242| 
243|     completingRef.current = true;
244|     const transition = computeNextStageTransition({
245|       currentStage: "content",
246|       currentQuestionIndex: 0,
247|       totalQuestions: questions.length,
248|       skipQuestionsStage: true,
249|     });
250| 
251|     setStampBanner(
252|       transition.queuesQuestionsForHome
253|         ? {
254|             label: "Concept Read",
255|             sublabel: `${questions.length} practice card(s) queued in Home`,
256|           }
257|         : {
258|             label: "Module Mastered",
259|             sublabel: "Loading next topic...",
260|           }
261|     );
262| 
263|     setTimeout(() => {
264|       void onCompleteFeedItem(transition.queuesQuestionsForHome);
265|     }, 650);
266|   }, [stageGate, flashGateHint, stage, questions.length, onCompleteFeedItem]);
267| 
268|   useEffect(() => {
269|     function handleKeyDown(e: KeyboardEvent) {
270|       if (gkOpen) return;
271|       if (e.key === "ArrowRight") {
272|         handleAdvanceForward();
273|       } else if (e.key === "ArrowLeft") {
274|         setGkOpen(true);
275|       }
276|     }
277|     window.addEventListener("keydown", handleKeyDown);
278|     return () => window.removeEventListener("keydown", handleKeyDown);
279|   }, [gkOpen, handleAdvanceForward]);
280| 
281|   function handleTouchStart(e: React.TouchEvent) {
282|     if (gkOpen) return;
283|     const target = e.target as HTMLElement | null;
284|     if (target?.closest('[data-no-card-swipe="true"]')) {
285|       return;
286|     }
287|     const t = e.touches.item(0);
288|     if (!t) return;
289|     touchStartRef.current = { x: t.clientX, y: t.clientY, time: Date.now() };
290|     gestureAxisRef.current = "undecided";
291|   }
292| 
293|   function handleTouchMove(e: React.TouchEvent) {
294|     const start = touchStartRef.current;
295|     const t = e.touches.item(0);
296|     if (!start || !t) return;
297| 
298|     const dx = t.clientX - start.x;
299|     const dy = t.clientY - start.y;
300|     const nextAxis = classifyGestureAxis({
301|       dx,
302|       dy,
303|       currentAxis: gestureAxisRef.current,
304|     });
305|     gestureAxisRef.current = nextAxis;
306| 
307|     if (nextAxis === "horizontal") {
308|       const dampened =
309|         dx < 0 && !stageGate.allowed ? Math.max(-34, dx * 0.22) : dx * 0.65;
310|       setDragX(Math.max(-140, Math.min(140, dampened)));
311|     }
312|   }
313| 
314|   function handleTouchEnd(e: React.TouchEvent) {
315|     const start = touchStartRef.current;
316|     const t = e.changedTouches.item(0);
317|     const axis = gestureAxisRef.current;
318|     touchStartRef.current = null;
319|     gestureAxisRef.current = "undecided";
320|     setDragX(0);
321| 
322|     if (!start || !t) return;
323|     const dx = t.clientX - start.x;
324|     const dy = t.clientY - start.y;
325| 
326|     if (axis === "horizontal") {
327|       const commit = evaluateHorizontalSwipeCommit({
328|         dx,
329|         elapsedMs: Date.now() - start.time,
330|         canSwipeRight: stageGate.allowed,
331|         canSwipeLeftForGk: true,
332|       });
333| 
334|       if (commit === "advance") {
335|         handleAdvanceForward();
336|       } else if (commit === "open_gk") {
337|         setGkOpen(true);
338|       } else if (commit === "blocked_right" && stageGate.reason) {
339|         flashGateHint(stageGate.reason);
340|       }
341|       return;
342|     }
343| 
344|     const y = Math.max(0, window.scrollY);
345|     setChromeVisible((prevVisible) =>
346|       evaluatePullToRevealChrome({
347|         scrollTop: y,
348|         pullDeltaY: dy,
349|         currentlyVisible: prevVisible,
350|       })
351|     );
352|   }
353| 
354|   const [seg1, seg2, seg3] =
355|     stage === "hook"
356|       ? [100, 0, 0]
357|       : computeThreeSegmentProgress(scrollRatio);
358| 
359|   return (
360|     <div
361|       className="min-h-dvh card-touch-surface relative overflow-x-clip"
362|       onTouchStart={handleTouchStart}
363|       onTouchMove={handleTouchMove}
364|       onTouchEnd={handleTouchEnd}
365|     >
366|       <div className="fixed top-0 left-0 right-0 z-50 grid grid-cols-3 gap-1 px-0.5 pointer-events-none">
367|         {[seg1, seg2, seg3].map((pct, idx) => (
368|           <div
369|             key={idx}
370|             className="h-[2.5px] w-full overflow-hidden"
371|             style={{ backgroundColor: "var(--border-subtle)" }}
372|           >
373|             <div
374|               className="h-full transition-all duration-150"
375|               style={{
376|                 width: `${pct}%`,
377|                 backgroundColor: stampBanner
378|                   ? "var(--accent-mastery)"
379|                   : "var(--accent-curiosity)",
380|               }}
381|             />
382|           </div>
383|         ))}
384|       </div>
385| 
386|       <header
387|         className={`fixed top-0.5 left-0 right-0 z-40 border-b backdrop-blur-md px-4 py-3 transition-transform duration-300 ${
388|           chromeVisible ? "translate-y-0" : "-translate-y-full"
389|         }`}
390|         style={{
391|           backgroundColor:
392|             "color-mix(in srgb, var(--bg-canvas) 92%, transparent)",
393|           borderColor: "var(--border-subtle)",
394|         }}
395|       >
396|         <div className="max-w-2xl mx-auto flex items-center justify-between gap-2">
397|           <div className="flex items-center gap-2 min-w-0">
398|             <span
399|               className="text-sm font-extrabold tracking-tight truncate"
400|               style={{ fontFamily: "var(--font-heading), sans-serif" }}
401|             >
402|               Feed · {path.title}
403|             </span>
404|           </div>
405| 
406|           <button
407|             type="button"
408|             onClick={() => {
409|               setChromeVisible(false);
410|               onSkipTopic();
411|             }}
412|             className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border text-xs font-extrabold cursor-pointer shrink-0"
413|             style={{
414|               backgroundColor: "var(--bg-card)",
415|               borderColor: "var(--accent-curiosity)",
416|               color: "var(--accent-curiosity)",
417|               fontFamily: "var(--font-heading), sans-serif",
418|             }}
419|           >
420|             <RotateCw className="w-3.5 h-3.5" />
421|             Skip Topic
422|           </button>
423|         </div>
424|       </header>
425| 
426|       {skipToast && (
427|         <div
428|           role="status"
429|           className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full border text-xs font-extrabold shadow-md whitespace-nowrap"
430|           style={{
431|             backgroundColor: "var(--bg-card)",
432|             borderColor: "var(--border-subtle)",
433|             color: "var(--text-muted)",
434|             fontFamily: "var(--font-heading), sans-serif",
435|           }}
436|         >
437|           {skipToast}
438|         </div>
439|       )}
440| 
441|       {gateHint && (
442|         <div
443|           className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full border text-xs font-extrabold shadow-lg whitespace-nowrap"
444|           style={{
445|             backgroundColor: "var(--bg-card)",
446|             borderColor: "var(--accent-curiosity)",
447|             color: "var(--accent-curiosity)",
448|             fontFamily: "var(--font-heading), sans-serif",
449|           }}
450|         >
451|           {gateHint}
452|         </div>
453|       )}
454| 
455|       {stampBanner && (
456|         <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-xs px-4">
457|           <EmeraldCheckStamp
458|             size="lg"
459|             label={stampBanner.label}
460|             sublabel={stampBanner.sublabel}
461|           />
462|         </div>
463|       )}
464| 
465|       <div
466|         style={{
467|           transform:
468|             dragX !== 0
469|               ? `translate3d(${dragX}px, 0, 0) rotate(${dragX * 0.015}deg)`
470|               : "none",
471|           transition:
472|             dragX === 0
473|               ? "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)"
474|               : "none",
475|         }}
476|       >
477|         {stage === "hook" ? (
478|           <div className="min-h-dvh flex flex-col justify-center px-4 py-5 max-w-2xl mx-auto">
479|             <LikeableBlock
480|               isLiked={likedBlockKeys.has("hook")}
481|               onToggleLike={() =>
482|                 toggleLikedBlock({
483|                   userId,
484|                   pathId: path.id,
485|                   nodeId: node.id,
486|                   blockKey: "hook",
487|                   targetType: "hook_question",
488|                   pathTitle: path.title,
489|                   nodeTitle: node.microTitle,
490|                   contentText: node.intrigueQuestion,
491|                 })
492|               }
493|             >
494|               <div
495|                 className="animate-card-deal min-h-[84dvh] rounded-3xl border p-6 sm:p-10 flex flex-col justify-between shadow-xs"
496|                 style={{
497|                   backgroundColor: "var(--bg-card)",
498|                   borderColor: "var(--border-subtle)",
499|                 }}
500|               >
    </file>
  </requested_files>
</execution_report>
