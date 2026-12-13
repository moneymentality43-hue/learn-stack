<execution_report run_id="2026-12-13_21-53-56" repo_name="scroll-novel-learn" repo_id="ec7cfdd4">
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

    <file path="components/CardDeckReader.tsx" lines="1508">
"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ArrowLeft,
  ArrowRight,
  Menu,
  X,
  ChevronDown,
  Sparkles,
  CheckCircle2,
  CircleDot,
  Lock,
  RotateCcw,
  Zap,
  BookOpen,
} from "lucide-react";
import {
  db,
  getNodeQuestionIndex,
  getNodeStage,
  normalizeEpisodeQuestions,
  recomputePathUnlocks,
  type CardStage,
  type LocalConceptNode,
  type LocalEpisode,
  type LocalLikedItem,
  type LocalPath,
  type LocalQuestionResponse,
} from "@/lib/db";
import {
  canAdvanceFromCardStage,
  classifyGestureAxis,
  computeNextStageTransition,
  evaluateHorizontalSwipeCommit,
  evaluatePullToRevealChrome,
  type GestureAxis,
} from "@/lib/card-deck-engine";
import {
  buildStage2RenderItems,
  toggleLikedBlock,
} from "@/lib/likes-engine";
import {
  computeThreeSegmentProgress,
  parseVisualStoryBlocks,
} from "@/lib/reader-engine";
import { summarizeVisualSpecForLike } from "@/lib/visual-schema";
import { computeNextNavVisibility } from "@/lib/preferences";
import {
  createScrollProgressSyncer,
  enqueueSyncMutations,
} from "@/lib/sync-client";
import { EmeraldCheckStamp } from "@/components/EmeraldCheckStamp";
import { GkSlideCard } from "@/components/GkSlideCard";
import { LikeableBlock } from "@/components/LikeableBlock";
import { Stage3QuestionCard } from "@/components/Stage3QuestionCard";
import { renderInlineBold } from "@/components/TranceReader";
import { VisualRenderer } from "@/components/visuals/VisualRenderer";
import { MiniDagContextStrip } from "@/components/visuals/MiniDagContextStrip";

interface CardDeckReaderProps {
  userId: string;
  path: LocalPath;
  node: LocalConceptNode;
  episode: LocalEpisode;
  allPathNodes: LocalConceptNode[];
  unlockedReadySiblings: LocalConceptNode[];
  onSelectNode: (nodeId: string) => void;
  onBackToHome: () => void;
  onGoToPlanForRefuel: () => void;
  onChromeVisibilityChange: (visible: boolean) => void;
}

const STAGE_ORDER: Record<CardStage, number> = {
  hook: 0,
  content: 1,
  questions: 2,
};

export function CardDeckReader({
  userId,
  path,
  node,
  episode,
  allPathNodes,
  unlockedReadySiblings,
  onSelectNode,
  onBackToHome,
  onGoToPlanForRefuel,
  onChromeVisibilityChange,
}: CardDeckReaderProps) {
  const questions = useMemo(
    () => normalizeEpisodeQuestions(episode),
    [episode]
  );

  const initialStage = useMemo<CardStage>(() => {
    const saved = getNodeStage(node);
    if (saved === "questions" && questions.length === 0) {
      return "content";
    }
    return saved;
  }, [node, questions.length]);

  const [stage, setStage] = useState<CardStage>(() => initialStage);
  const [maxUnlockedStage, setMaxUnlockedStage] = useState<CardStage>(
    () => initialStage
  );
  const [questionIndex, setQuestionIndex] = useState<number>(() =>
    Math.min(getNodeQuestionIndex(node), Math.max(0, questions.length - 1))
  );
  const [chromeVisible, setChromeVisible] = useState(false);
  const [gkOpen, setGkOpen] = useState(false);
  const [branchMenuOpen, setBranchMenuOpen] = useState(false);
  const [checklistOpen, setChecklistOpen] = useState(false);
  const [scrollRatio, setScrollRatio] = useState(0);
  const [maxScrollY, setMaxScrollY] = useState(0);
  const [dragX, setDragX] = useState(0);
  const [gateHint, setGateHint] = useState<string | null>(null);
  const [moduleMastered, setModuleMastered] = useState(
    () => node.status === "completed" || node.status === "skipped"
  );

  const contentArticleRef = useRef<HTMLElement | null>(null);
  const initialRestoreDoneRef = useRef<string | null>(null);
  const prevScrollYRef = useRef(0);
  const directionAnchorYRef = useRef(0);
  const lastDirectionRef = useRef<"up" | "down" | null>(null);

  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(
    null
  );
  const gestureAxisRef = useRef<GestureAxis>("undecided");

  const nodeResponses = useLiveQuery(
    () => db.questionResponses.where("nodeId").equals(node.id).toArray(),
    [node.id],
    [] as LocalQuestionResponse[]
  );

  const nodeLikes = useLiveQuery(
    () => db.likedItems.where("nodeId").equals(node.id).toArray(),
    [node.id],
    [] as LocalLikedItem[]
  );

  const likedBlockKeys = useMemo(
    () => new Set(nodeLikes.map((l) => l.blockKey)),
    [nodeLikes]
  );

  const responseByQuestionId = useMemo(
    () => new Map(nodeResponses.map((r) => [r.questionId, r])),
    [nodeResponses]
  );

  const visualStoryBlocks = useMemo(
    () => parseVisualStoryBlocks(episode.bodyMarkdown),
    [episode.bodyMarkdown]
  );

  const renderItems = useMemo(
    () => buildStage2RenderItems(visualStoryBlocks),
    [visualStoryBlocks]
  );

  const insightAfterItemIndex = useMemo(
    () => Math.max(0, Math.floor(renderItems.length * 0.65) - 1),
    [renderItems.length]
  );

  useEffect(() => {
    onChromeVisibilityChange(chromeVisible);
  }, [chromeVisible, onChromeVisibilityChange]);

  useEffect(() => {
    return () => {
      onChromeVisibilityChange(true);
    };
  }, [onChromeVisibilityChange]);

  const persistNodeStageState = useCallback(
    async (updates: {
      nextStage?: CardStage;
      nextQuestionIndex?: number;
      nextStatus?: LocalConceptNode["status"];
      resetParagraph?: boolean;
    }) => {
      const latest = (await db.conceptNodes.get(node.id)) ?? node;
      const now = new Date().toISOString();
      const updatedNode: LocalConceptNode = {
        ...latest,
        status: updates.nextStatus ?? latest.status,
        currentStage: updates.nextStage ?? latest.currentStage ?? "hook",
        currentQuestionIndex:
          updates.nextQuestionIndex ?? latest.currentQuestionIndex ?? 0,
        lastParagraphIndex: updates.resetParagraph
          ? 0
          : latest.lastParagraphIndex,
        updatedAt: now,
      };
      const updatedPath: LocalPath = {
        ...path,
        lastActiveNodeId:
          updates.nextStatus === "completed" ? null : updatedNode.id,
        updatedAt: now,
      };

      await db.conceptNodes.put(updatedNode);
      await db.paths.put(updatedPath);

      const newlyUnlocked =
        updates.nextStatus === "completed"
          ? await recomputePathUnlocks(path.id)
          : [];

      await enqueueSyncMutations([
        {
          entityType: "path",
          entityId: updatedPath.id,
          action: "upsert",
          payload: updatedPath,
          updatedAt: now,
        },
        {
          entityType: "node",
          entityId: updatedNode.id,
          action: "upsert",
          payload: updatedNode,
          updatedAt: now,
        },
        ...newlyUnlocked.map((child) => ({
          entityType: "node" as const,
          entityId: child.id,
          action: "upsert" as const,
          payload: child,
          updatedAt: child.updatedAt,
        })),
      ]);
    },
    [node, path]
  );

  useEffect(() => {
    if (node.status === "unlocked") {
      void persistNodeStageState({
        nextStatus: "in_progress",
        nextStage: initialStage,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (stage !== "content") {
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      prevScrollYRef.current = 0;
      directionAnchorYRef.current = 0;
      return;
    }

    const measureDoc = () => {
      const max = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      setMaxScrollY(max);
      const y = Math.max(0, window.scrollY);
      setScrollRatio(max > 0 ? Math.min(1, y / max) : 1);
    };

    const timer = setTimeout(() => {
      if (
        initialRestoreDoneRef.current !== node.id &&
        node.lastParagraphIndex > 0 &&
        contentArticleRef.current
      ) {
        initialRestoreDoneRef.current = node.id;
        const targetEl = contentArticleRef.current.querySelector(
          `[data-paragraph-index="${node.lastParagraphIndex}"]`
        );
        if (targetEl && "scrollIntoView" in targetEl) {
          targetEl.scrollIntoView({
            behavior: "instant" as ScrollBehavior,
            block: "start",
          });
          const settledY = Math.max(0, window.scrollY);
          prevScrollYRef.current = settledY;
          directionAnchorYRef.current = settledY;
          measureDoc();
          return;
        }
      }
      initialRestoreDoneRef.current = node.id;
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      prevScrollYRef.current = 0;
      directionAnchorYRef.current = 0;
      measureDoc();
    }, 45);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, node.id]);

  const progressSyncer = useMemo(
    () =>
      createScrollProgressSyncer({
        onLocalPersist: async (targetNodeId, paragraphIdx) => {
          const latest = await db.conceptNodes.get(targetNodeId);
          if (
            !latest ||
            latest.status === "completed" ||
            latest.lastParagraphIndex === paragraphIdx
          ) {
            return;
          }
          await db.conceptNodes.update(targetNodeId, {
            lastParagraphIndex: paragraphIdx,
            updatedAt: new Date().toISOString(),
          });
        },
        onCloudFlush: async (targetNodeId, paragraphIdx) => {
          const latest = await db.conceptNodes.get(targetNodeId);
          if (!latest) return;
          const now = new Date().toISOString();
          const payload: LocalConceptNode = {
            ...latest,
            lastParagraphIndex: paragraphIdx,
            updatedAt: now,
          };
          await enqueueSyncMutations([
            {
              entityType: "node",
              entityId: payload.id,
              action: "upsert",
              payload,
              updatedAt: now,
            },
          ]);
        },
      }),
    []
  );

  useEffect(() => {
    function handleVisibilityChange() {
      if (document.visibilityState === "hidden") {
        void progressSyncer.flushImmediately();
      }
    }
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      void progressSyncer.flushImmediately();
    };
  }, [progressSyncer]);

  useEffect(() => {
    function handleScroll() {
      const y = Math.max(0, window.scrollY);
      const max = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      setMaxScrollY(max);
      setScrollRatio(max > 0 ? Math.min(1, y / max) : 1);

      const frameDelta = y - prevScrollYRef.current;
      if (frameDelta > 0 && lastDirectionRef.current !== "down") {
        lastDirectionRef.current = "down";
        directionAnchorYRef.current = prevScrollYRef.current;
      } else if (frameDelta < 0 && lastDirectionRef.current !== "up") {
        lastDirectionRef.current = "up";
        directionAnchorYRef.current = prevScrollYRef.current;
      }
      prevScrollYRef.current = y;

      if (max > 16) {
        setChromeVisible((prevVisible) =>
          computeNextNavVisibility({
            previousScrollY: directionAnchorYRef.current,
            currentScrollY: y,
            currentlyVisible: prevVisible,
            maxScrollY: max,
          })
        );
      }

      if (stage === "content" && contentArticleRef.current) {
        const paragraphs = contentArticleRef.current.querySelectorAll(
          "[data-paragraph-index]"
        );
        const viewportMid = window.innerHeight * 0.45;
        let activeIdx = 0;
        paragraphs.forEach((el) => {
          const rect = el.getBoundingClientRect();
          if (rect.top <= viewportMid) {
            const parsed = Number(el.getAttribute("data-paragraph-index") ?? 0);
            if (!Number.isNaN(parsed)) activeIdx = parsed;
          }
        });
        progressSyncer.recordScroll(node.id, activeIdx);
      }
    }

    function handleWheel(e: WheelEvent) {
      if (gkOpen || checklistOpen) return;
      const y = Math.max(0, window.scrollY);
      setChromeVisible((prevVisible) =>
        evaluatePullToRevealChrome({
          scrollTop: y,
          wheelDeltaY: e.deltaY,
          currentlyVisible: prevVisible,
        })
      );
    }

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("wheel", handleWheel, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("wheel", handleWheel);
    };
  }, [stage, node.id, gkOpen, checklistOpen, progressSyncer]);

  const currentQuestion =
    stage === "questions" ? (questions.at(questionIndex) ?? null) : null;
  const currentQuestionResponse = currentQuestion
    ? (responseByQuestionId.get(currentQuestion.id) ?? null)
    : null;
  const isCurrentQuestionAnswered = Boolean(
    currentQuestionResponse?.isCompleted
  );

  const stageGate = canAdvanceFromCardStage({
    stage,
    scrollRatio,
    maxScrollY,
    isCurrentQuestionAnswered,
  });

  const flashGateHint = useCallback((msg: string) => {
    setGateHint(msg);
    setTimeout(() => setGateHint(null), 2200);
  }, []);

  const handleAdvanceForward = useCallback(() => {
    if (moduleMastered) return;

    if (!stageGate.allowed) {
      if (stageGate.reason) flashGateHint(stageGate.reason);
      return;
    }

    setGateHint(null);
    setChromeVisible(false);
    setBranchMenuOpen(false);

    const transition = computeNextStageTransition({
      currentStage: stage,
      currentQuestionIndex: questionIndex,
      totalQuestions: questions.length,
    });

    if (transition.completesNode) {
      setModuleMastered(true);
      void persistNodeStageState({
        nextStatus: "completed",
        nextStage: transition.nextStage,
        nextQuestionIndex: transition.nextQuestionIndex,
        resetParagraph: true,
      });
      return;
    }

    setStage(transition.nextStage);
    setQuestionIndex(transition.nextQuestionIndex);
    setMaxUnlockedStage((prev) =>
      STAGE_ORDER[transition.nextStage] > STAGE_ORDER[prev]
        ? transition.nextStage
        : prev
    );

    void persistNodeStageState({
      nextStatus: "in_progress",
      nextStage: transition.nextStage,
      nextQuestionIndex: transition.nextQuestionIndex,
      resetParagraph: transition.nextStage === "questions",
    });
  }, [
    moduleMastered,
    stageGate,
    flashGateHint,
    stage,
    questionIndex,
    questions.length,
    persistNodeStageState,
  ]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (gkOpen || checklistOpen) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "TEXTAREA" ||
          target.tagName === "INPUT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === "ArrowRight") {
        handleAdvanceForward();
      } else if (
        e.key === "ArrowLeft" &&
        (stage === "hook" || stage === "content")
      ) {
        setGkOpen(true);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [gkOpen, checklistOpen, stage, handleAdvanceForward]);

  function handleTouchStart(e: React.TouchEvent) {
    if (gkOpen || checklistOpen) return;
    // UC-3: Isolate touches inside interactive visual diagrams / sliders / focus modals
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-no-card-swipe="true"]')) {
      return;
    }
    const t = e.touches.item(0);
    if (!t) return;
    touchStartRef.current = { x: t.clientX, y: t.clientY, time: Date.now() };
    gestureAxisRef.current = "undecided";
  }

  function handleTouchMove(e: React.TouchEvent) {
    const start = touchStartRef.current;
    const t = e.touches.item(0);
    if (!start || !t) return;

    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    const nextAxis = classifyGestureAxis({
      dx,
      dy,
      currentAxis: gestureAxisRef.current,
    });
    gestureAxisRef.current = nextAxis;

    if (nextAxis === "horizontal") {
      const dampened =
        dx < 0 && !stageGate.allowed ? Math.max(-34, dx * 0.22) : dx * 0.65;
      setDragX(Math.max(-140, Math.min(140, dampened)));
    }
  }

  function handleTouchEnd(e: React.TouchEvent) {
    const start = touchStartRef.current;
    const t = e.changedTouches.item(0);
    const axis = gestureAxisRef.current;
    touchStartRef.current = null;
    gestureAxisRef.current = "undecided";
    setDragX(0);

    if (!start || !t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;

    if (axis === "horizontal") {
      const commit = evaluateHorizontalSwipeCommit({
        dx,
        elapsedMs: Date.now() - start.time,
        canSwipeRight: stageGate.allowed,
        canSwipeLeftForGk: stage === "hook" || stage === "content",
      });

      if (commit === "advance") {
        handleAdvanceForward();
      } else if (commit === "open_gk") {
        setGkOpen(true);
      } else if (commit === "blocked_right" && stageGate.reason) {
        flashGateHint(stageGate.reason);
      }
      return;
    }

    const y = Math.max(0, window.scrollY);
    setChromeVisible((prevVisible) =>
      evaluatePullToRevealChrome({
        scrollTop: y,
        pullDeltaY: dy,
        currentlyVisible: prevVisible,
      })
    );
  }

  async function saveQuestionResponse(params: {
    questionId: string;
    questionType: "ab_misconception" | "complex_application";
    selectedOption?: "A" | "B" | null;
    answerText?: string | null;
  }) {
    const now = new Date().toISOString();
    const existing = await db.questionResponses
      .where("[userId+nodeId+questionId]")
      .equals([userId, node.id, params.questionId])
      .first();

    const record: LocalQuestionResponse = {
      id: existing?.id ?? crypto.randomUUID(),
      userId,
      pathId: path.id,
      nodeId: node.id,
      questionId: params.questionId,
      questionType: params.questionType,
      selectedOption: params.selectedOption ?? null,
      answerText: params.answerText ?? null,
      isCompleted: true,
      updatedAt: now,
    };

    await db.questionResponses.put(record);
    await enqueueSyncMutations([
      {
        entityType: "response",
        entityId: record.id,
        action: "upsert",
        payload: record,
        updatedAt: now,
      },
    ]);
  }

  async function handleClearCurrentModule() {
    const now = new Date().toISOString();
    const resetNode: LocalConceptNode = {
      ...node,
      hasContent: false,
      currentStage: "hook",
      currentQuestionIndex: 0,
      lastParagraphIndex: 0,
      status: "unlocked",
      updatedAt: now,
    };
    const existingResponses = await db.questionResponses
      .where("nodeId")
      .equals(node.id)
      .toArray();

    await db.transaction(
      "rw",
      db.episodes,
      db.conceptNodes,
      db.questionResponses,
      async () => {
        await db.episodes.delete(node.id);
        await db.questionResponses.where("nodeId").equals(node.id).delete();
        await db.conceptNodes.put(resetNode);
      }
    );

    await enqueueSyncMutations([
      {
        entityType: "episode",
        entityId: node.id,
        action: "delete",
        updatedAt: now,
      },
      {
        entityType: "node",
        entityId: resetNode.id,
        action: "upsert",
        resetStatus: true,
        payload: resetNode,
        updatedAt: now,
      },
      ...existingResponses.map((r) => ({
        entityType: "response" as const,
        entityId: r.id,
        action: "delete" as const,
        updatedAt: now,
      })),
    ]);

    setChecklistOpen(false);
    onGoToPlanForRefuel();
  }

  const nextUpNode = useMemo(() => {
    const remainingReady = allPathNodes.filter(
      (n) =>
        n.id !== node.id &&
        n.hasContent &&
        (n.status === "unlocked" || n.status === "in_progress")
    );
    return remainingReady.at(0) ?? null;
  }, [allPathNodes, node.id]);

  const [seg1, seg2, seg3] =
    stage === "hook"
      ? [100, 0, 0]
      : stage === "content"
        ? computeThreeSegmentProgress(scrollRatio)
        : [
            100,
            100,
            moduleMastered
              ? 100
              : Math.round(
                  ((questionIndex + 1) / Math.max(1, questions.length)) * 100
                ),
          ];

  const siblingPosition =
    unlockedReadySiblings.findIndex((s) => s.id === node.id) + 1;

  return (
    <div
      className="min-h-dvh card-touch-surface relative overflow-x-clip"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      <div className="fixed top-0 left-0 right-0 z-50 grid grid-cols-3 gap-1 px-0.5 pointer-events-none">
        {[seg1, seg2, seg3].map((pct, idx) => (
          <div
            key={idx}
            className="h-[2.5px] w-full overflow-hidden"
            style={{ backgroundColor: "var(--border-subtle)" }}
          >
            <div
              className="h-full transition-all duration-200"
              style={{
                width: `${pct}%`,
                backgroundColor: moduleMastered
                  ? "var(--accent-mastery)"
                  : "var(--accent-curiosity)",
              }}
            />
          </div>
        ))}
      </div>

      <header
        className={`fixed top-0.5 left-0 right-0 z-40 border-b backdrop-blur-md px-3.5 py-2.5 transition-transform duration-300 ${
          chromeVisible ? "translate-y-0" : "-translate-y-full"
        }`}
        style={{
          backgroundColor:
            "color-mix(in srgb, var(--bg-canvas) 92%, transparent)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-1 text-xs font-bold py-1.5 px-2.5 rounded-xl border cursor-pointer shrink-0"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
              fontFamily: "var(--font-heading), sans-serif",
            }}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Home
          </button>

          <div
            className="flex items-center gap-1 p-1 rounded-xl border overflow-x-auto"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
              fontFamily: "var(--font-heading), sans-serif",
            }}
          >
            {(
              [
                { id: "hook" as const, label: "1. Question" },
                { id: "content" as const, label: "2. Concept" },
                ...(questions.length > 0
                  ? [
                      {
                        id: "questions" as const,
                        label: `3. Practice (${questions.length})`,
                      },
                    ]
                  : []),
              ] as const
            ).map((pill) => {
              const active = stage === pill.id && !moduleMastered;
              const unlocked =
                STAGE_ORDER[pill.id] <= STAGE_ORDER[maxUnlockedStage] ||
                moduleMastered;

              return (
                <button
                  key={pill.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => {
                    if (!unlocked) return;
                    setModuleMastered(false);
                    setStage(pill.id);
                    setChromeVisible(false);
                  }}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-extrabold whitespace-nowrap transition-colors disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  style={{
                    backgroundColor: active
                      ? "var(--bg-canvas)"
                      : "transparent",
                    color: active
                      ? "var(--accent-curiosity)"
                      : "var(--text-muted)",
                  }}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {unlockedReadySiblings.length > 1 && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setBranchMenuOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold py-1.5 px-2 rounded-xl border cursor-pointer"
                  style={{
                    backgroundColor: "var(--bg-card)",
                    borderColor: "var(--accent-curiosity)",
                    color: "var(--accent-curiosity)",
                    fontFamily: "var(--font-heading), sans-serif",
                  }}
                >
                  {siblingPosition || 1}/{unlockedReadySiblings.length}
                  <ChevronDown className="w-3 h-3" />
                </button>

                {branchMenuOpen && (
                  <div
                    className="absolute right-0 mt-2 w-60 rounded-2xl border p-2 shadow-xl z-50 space-y-1"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-subtle)",
                    }}
                  >
                    {unlockedReadySiblings.map((sib) => (
                      <button
                        key={sib.id}
                        type="button"
                        onClick={() => {
                          setBranchMenuOpen(false);
                          onSelectNode(sib.id);
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold cursor-pointer"
                        style={{
                          backgroundColor:
                            sib.id === node.id
                              ? "var(--bg-card)"
                              : "transparent",
                          color:
                            sib.id === node.id
                              ? "var(--accent-curiosity)"
                              : "var(--text-body)",
                          fontFamily: "var(--font-heading), sans-serif",
                        }}
                      >
                        {sib.nodeKey} · {sib.microTitle}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              aria-label="Open Path Checklist Menu"
              onClick={() => setChecklistOpen(true)}
              className="p-1.5 rounded-xl border cursor-pointer"
              style={{
                backgroundColor: "var(--bg-card)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <Menu className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {gateHint && (
        <div
          className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full border text-xs font-extrabold shadow-lg whitespace-nowrap"
          style={{
            backgroundColor: "var(--bg-card)",
            borderColor: "var(--accent-curiosity)",
            color: "var(--accent-curiosity)",
            fontFamily: "var(--font-heading), sans-serif",
          }}
        >
          {gateHint}
        </div>
      )}

      <div
        style={{
          transform:
            dragX !== 0
              ? `translate3d(${dragX}px, 0, 0) rotate(${dragX * 0.015}deg)`
              : "none",
          transition:
            dragX === 0
              ? "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)"
              : "none",
        }}
      >
        {moduleMastered ? (
          <div className="min-h-dvh flex flex-col justify-center px-4 py-8 max-w-xl mx-auto">
            <div
              className="animate-card-deal rounded-3xl border p-8 text-center space-y-6"
              style={{
                backgroundColor: "var(--bg-card)",
                borderColor: "var(--accent-mastery)",
              }}
            >
              <div className="flex justify-center">
                <EmeraldCheckStamp
                  size="lg"
                  label="Module Mastered"
                  sublabel={`${node.nodeKey} · ${node.microTitle}`}
                />
              </div>

              <p
                className="text-sm leading-relaxed"
                style={{ color: "var(--text-muted)" }}
              >
                {nextUpNode
                  ? `Downstream prerequisites updated. Ready for "${nextUpNode.microTitle}"?`
                  : "You completed all hydrated modules currently unlocked in this Path."}
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                {nextUpNode ? (
                  <button
                    type="button"
                    onClick={() => onSelectNode(nextUpNode.id)}
                    className="w-full sm:w-auto px-5 py-3 rounded-xl font-extrabold text-sm text-white inline-flex items-center justify-center gap-2 cursor-pointer"
                    style={{
                      backgroundColor: "var(--accent-mastery)",
                      fontFamily: "var(--font-heading), sans-serif",
                    }}
                  >
                    Next Unlocked Module
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onGoToPlanForRefuel}
                    className="w-full sm:w-auto px-5 py-3 rounded-xl font-extrabold text-sm text-white cursor-pointer"
                    style={{
                      backgroundColor: "var(--accent-curiosity)",
                      fontFamily: "var(--font-heading), sans-serif",
                    }}
                  >
                    Generate Next 2 Visual Modules in Plan &rarr;
                  </button>
                )}

                <button
                  type="button"
                  onClick={onBackToHome}
                  className="w-full sm:w-auto px-5 py-3 rounded-xl border font-bold text-sm cursor-pointer"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-subtle)",
                    fontFamily: "var(--font-heading), sans-serif",
                  }}
                >
                  Back to Home
                </button>
              </div>
            </div>
          </div>
        ) : stage === "hook" ? (
          <div className="min-h-dvh flex flex-col justify-center px-4 py-6 max-w-2xl mx-auto">
            <LikeableBlock
              isLiked={likedBlockKeys.has("hook")}
              onToggleLike={() =>
                toggleLikedBlock({
                  userId,
                  pathId: path.id,
                  nodeId: node.id,
                  blockKey: "hook",
                  targetType: "hook_question",
                  pathTitle: path.title,
                  nodeTitle: node.microTitle,
                  contentText: node.intrigueQuestion,
                })
              }
            >
              <div
                className="animate-card-deal min-h-[78dvh] rounded-3xl border p-6 sm:p-9 flex flex-col justify-between shadow-xs"
                style={{
                  backgroundColor: "var(--bg-card)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider border"
                      style={{
                        backgroundColor: "var(--bg-canvas)",
                        borderColor: "var(--border-subtle)",
                        color: "var(--accent-curiosity)",
                        fontFamily: "var(--font-heading), sans-serif",
                      }}
                    >
                      <Zap className="w-3.5 h-3.5" />
                      {path.title}
                    </span>
                    <span
                      className="text-xs font-bold"
                      style={{
                        color: "var(--text-muted)",
                        fontFamily: "var(--font-heading), sans-serif",
                      }}
                    >
                      {node.nodeKey} · Stage 1/3
                    </span>
                  </div>

                  {/* UC-1: Zero-Token Mini DAG Context Strip */}
                  <MiniDagContextStrip
                    currentNode={node}
                    allPathNodes={allPathNodes}
                  />
                </div>

                <div className="my-8 space-y-4">
                  <h1
                    className="text-2xl sm:text-3xl font-extrabold leading-snug tracking-tight"
                    style={{ fontFamily: "var(--font-heading), sans-serif" }}
                  >
                    {node.intrigueQuestion}
                  </h1>
                  <p
                    className="text-sm sm:text-base font-semibold mb-0"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {node.microTitle}
                  </p>
                </div>

                <div
                  className="pt-4 border-t flex items-center justify-between gap-3"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <button
                    type="button"
                    onClick={() => setGkOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-muted)",
                      fontFamily: "var(--font-heading), sans-serif",
                    }}
                  >
                    GK Points
                    {episode.gkNotes.length > 0 &&
                      ` (${episode.gkNotes.length})`}
                  </button>

                  <button
                    type="button"
                    onClick={handleAdvanceForward}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-extrabold text-xs text-white cursor-pointer"
                    style={{
                      backgroundColor: "var(--accent-curiosity)",
                      fontFamily: "var(--font-heading), sans-serif",
                    }}
                  >
                    Read Deep Dive
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </LikeableBlock>
          </div>
        ) : stage === "content" ? (
          <div className="px-3 sm:px-5 pt-6 pb-20 max-w-2xl mx-auto">
            <article
              ref={contentArticleRef}
              className="animate-card-deal rounded-3xl border py-7 sm:py-9 shadow-xs"
              style={{
                backgroundColor: "var(--bg-card)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div className="story-reader">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <span
                    className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider"
                    style={{
                      color: "var(--accent-curiosity)",
                      fontFamily: "var(--font-heading), sans-serif",
                    }}
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    Stage 2 · Concept Deep Dive
                  </span>

                  <button
                    type="button"
                    onClick={() => setGkOpen(true)}
                    className="text-[11px] font-bold px-2.5 py-1 rounded-lg border cursor-pointer"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-muted)",
                      fontFamily: "var(--font-heading), sans-serif",
                    }}
                  >
                    GK Points
                  </button>
                </div>

                <h1
                  className="text-2xl sm:text-3xl font-extrabold leading-tight mb-6"
                  style={{ fontFamily: "var(--font-heading), sans-serif" }}
                >
                  {node.microTitle}
                </h1>

                {renderItems.map((item, itemIdx) => {
                  const showInsightAfter =
                    Boolean(episode.twistCallout) &&
                    itemIdx === insightAfterItemIndex;

                  return (
                    <React.Fragment key={`item-${itemIdx}`}>
                      {item.kind === "visual" ? (
                        <LikeableBlock
                          isLiked={likedBlockKeys.has(
                            `visual:${item.visualIndex}`
                          )}
                          onToggleLike={() =>
                            toggleLikedBlock({
                              userId,
                              pathId: path.id,
                              nodeId: node.id,
                              blockKey: `visual:${item.visualIndex}`,
                              targetType: "visual_diagram",
                              pathTitle: path.title,
                              nodeTitle: node.microTitle,
                              sectionHeading: item.spec.title,
                              contentText: summarizeVisualSpecForLike(
                                item.spec
                              ),
                            })
                          }
                        >
                          <VisualRenderer spec={item.spec} />
                        </LikeableBlock>
                      ) : (
                        <LikeableBlock
                          isLiked={likedBlockKeys.has(
                            `section:${item.sectionIndex}`
                          )}
                          onToggleLike={() =>
                            toggleLikedBlock({
                              userId,
                              pathId: path.id,
                              nodeId: node.id,
                              blockKey: `section:${item.sectionIndex}`,
                              targetType: "content_section",
                              pathTitle: path.title,
                              nodeTitle: node.microTitle,
                              sectionHeading: item.heading,
                              contentText: [
                                ...(item.heading ? [`### ${item.heading}`] : []),
                                ...item.paragraphs.map((p) => p.text),
                              ].join("\n\n"),
                            })
                          }
                          className="px-2 py-1 -mx-2"
                        >
                          {item.heading && <h3>{item.heading}</h3>}
                          {item.paragraphs.map((p) => (
                            <p
                              key={p.paragraphIndex}
                              data-paragraph-index={p.paragraphIndex}
                            >
                              {renderInlineBold(p.text)}
                            </p>
                          ))}
                        </LikeableBlock>
                      )}

                      {showInsightAfter && episode.twistCallout && (
                        <LikeableBlock
                          isLiked={likedBlockKeys.has("insight")}
                          onToggleLike={() =>
                            toggleLikedBlock({
                              userId,
                              pathId: path.id,
                              nodeId: node.id,
                              blockKey: "insight",
                              targetType: "expert_insight",
                              pathTitle: path.title,
                              nodeTitle: node.microTitle,
                              sectionHeading: (
                                episode.twistType || "Real-World Application"
                              ).replace(/_/g, " "),
                              contentText: episode.twistCallout ?? "",
                            })
                          }
                          className="my-7"
                        >
                          <aside
                            className="p-4 rounded-2xl border-l-4"
                            style={{
                              backgroundColor: "var(--bg-canvas)",
                              borderLeftColor: "var(--accent-curiosity)",
                            }}
                          >
                            <div
                              className="text-xs font-extrabold uppercase tracking-wider mb-1.5 flex items-center gap-1.5"
                              style={{
                                color: "var(--accent-curiosity)",
                                fontFamily: "var(--font-heading), sans-serif",
                              }}
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              {(
                                episode.twistType || "Real-World Application"
                              ).replace(/_/g, " ")}
                            </div>
                            <p className="text-base font-medium mb-0 leading-relaxed">
                              {renderInlineBold(episode.twistCallout)}
                            </p>
                          </aside>
                        </LikeableBlock>
                      )}
                    </React.Fragment>
                  );
                })}

                <div
                  className="mt-10 pt-6 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <div
                    className="text-xs font-extrabold uppercase tracking-wider"
                    style={{
                      color: stageGate.allowed
                        ? "var(--accent-mastery)"
                        : "var(--text-muted)",
                      fontFamily: "var(--font-heading), sans-serif",
                    }}
                  >
                    {stageGate.allowed
                      ? questions.length > 0
                        ? `Ready · Swipe Left ← for ${questions.length} Practice Card${questions.length > 1 ? "s" : ""}`
                        : "Ready · Swipe Left ← to Complete Module"
                      : "Keep reading to unlock Next Card"}
                  </div>

                  <button
                    type="button"
                    disabled={!stageGate.allowed}
                    onClick={handleAdvanceForward}
                    className="px-5 py-3 rounded-xl font-extrabold text-xs text-white inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                    style={{
                      backgroundColor: stageGate.allowed
                        ? "var(--accent-mastery)"
                        : "var(--text-muted)",
                      fontFamily: "var(--font-heading), sans-serif",
                    }}
                  >
                    {questions.length > 0
                      ? `Continue to Practice (${questions.length})`
                      : "Complete Module"}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          </div>
        ) : currentQuestion ? (
          <Stage3QuestionCard
            key={currentQuestion.id}
            question={currentQuestion}
            questionIndex={questionIndex}
            totalQuestions={questions.length}
            pathTitle={path.title}
            nodeTitle={node.microTitle}
            existingResponse={currentQuestionResponse}
            isLiked={likedBlockKeys.has(`question:${currentQuestion.id}`)}
            onToggleLike={() =>
              toggleLikedBlock({
                userId,
                pathId: path.id,
                nodeId: node.id,
                blockKey: `question:${currentQuestion.id}`,
                targetType: "stage3_question",
                pathTitle: path.title,
                nodeTitle: node.microTitle,
                sectionHeading:
                  currentQuestion.type === "ab_misconception"
                    ? "Diagnostic A/B"
                    : "Complex Application",
                contentText:
                  currentQuestion.type === "ab_misconception"
                    ? `${currentQuestion.prompt}\nA: ${currentQuestion.optionA}\nB: ${currentQuestion.optionB}`
                    : currentQuestion.prompt,
              })
            }
            onSaveAbResponse={async (option) => {
              await saveQuestionResponse({
                questionId: currentQuestion.id,
                questionType: "ab_misconception",
                selectedOption: option,
              });
            }}
            onSaveApplicationResponse={async (answerText) => {
              await saveQuestionResponse({
                questionId: currentQuestion.id,
                questionType: "complex_application",
                answerText,
              });
            }}
            onAdvanceNext={handleAdvanceForward}
            isFinalQuestion={questionIndex + 1 >= questions.length}
          />
        ) : null}
      </div>

      <GkSlideCard
        open={gkOpen}
        nodeTitle={node.microTitle}
        gkNotes={episode.gkNotes}
        baselineGk={path.baselineGk}
        onClose={() => setGkOpen(false)}
      />

      {checklistOpen && (
        <div
          onClick={() => setChecklistOpen(false)}
          role="presentation"
          className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs cursor-pointer"
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Path Progress Checklist"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm h-full border-l p-5 overflow-y-auto flex flex-col justify-between gap-6 cursor-default"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2
                    className="text-base font-extrabold"
                    style={{ fontFamily: "var(--font-heading), sans-serif" }}
                  >
                    {path.title}
                  </h2>
                  <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                    Completed vs. Remaining Modules
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setChecklistOpen(false)}
                  className="p-2 rounded-full border cursor-pointer"
                  style={{
                    backgroundColor: "var(--bg-card)",
                    borderColor: "var(--border-subtle)",
                  }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                {allPathNodes.map((item) => {
                  const isDone =
                    item.status === "completed" || item.status === "skipped";
                  const isReadable =
                    item.hasContent &&
                    (item.status === "unlocked" ||
                      item.status === "in_progress" ||
                      isDone);

                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={!isReadable}
                      onClick={() => {
                        if (isReadable) {
                          setChecklistOpen(false);
                          onSelectNode(item.id);
                        }
                      }}
                      className="w-full text-left p-3 rounded-xl border flex items-start gap-2.5 disabled:opacity-55 cursor-pointer disabled:cursor-not-allowed"
                      style={{
                        backgroundColor:
                          item.id === node.id
                            ? "var(--bg-card)"
                            : "transparent",
                        borderColor:
                          item.id === node.id
                            ? "var(--accent-curiosity)"
                            : "var(--border-subtle)",
                      }}
                    >
                      {isDone ? (
                        <CheckCircle2
                          className="w-4 h-4 mt-0.5 shrink-0"
                          style={{ color: "var(--accent-mastery)" }}
                        />
                      ) : item.status === "locked" ? (
                        <Lock
                          className="w-4 h-4 mt-0.5 shrink-0"
                          style={{ color: "var(--text-muted)" }}
                        />
                      ) : (
                        <CircleDot
                          className="w-4 h-4 mt-0.5 shrink-0"
                          style={{ color: "var(--accent-curiosity)" }}
                        />
                      )}

                      <div className="min-w-0 flex-1">
                        <div
                          className="text-xs font-extrabold leading-snug"
                          style={{
                            fontFamily: "var(--font-heading), sans-serif",
                          }}
                        >
                          {item.nodeKey} · {item.microTitle}
                        </div>
                        <div
                          className="text-[11px]"
                          style={{ color: "var(--text-muted)" }}
                        >
                          {isDone
                            ? item.status === "skipped"
                              ? "Skipped (Known)"
                              : "Completed"
                            : item.status === "locked"
                              ? `Needs: ${item.prerequisites.join(", ")}`
                              : item.hasContent
                                ? getNodeStage(item) === "questions"
                                  ? "Practice Questions Pending"
                                  : "Ready to Read"
                                : "Unlocked · Needs Text in Plan"}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleClearCurrentModule()}
              className="w-full py-2.5 px-4 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: "var(--bg-card)",
                borderColor: "var(--border-subtle)",
                color: "var(--accent-curiosity)",
                fontFamily: "var(--font-heading), sans-serif",
              }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Clear &amp; Re-Paste This Module
            </button>
          </aside>
        </div>
      )}
    </div>
  );
}
    </file>

    <file path="components/FeedStream.tsx" lines="995">
"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Zap,
  RotateCw,
  Sparkles,
  ArrowRight,
  BookOpen,
} from "lucide-react";
import type { PublicUser } from "@/lib/auth-service";
import {
  db,
  normalizeEpisodeQuestions,
  recomputePathUnlocks,
  type LocalConceptNode,
  type LocalEpisode,
  type LocalLikedItem,
  type LocalPath,
} from "@/lib/db";
import {
  canAdvanceFromCardStage,
  classifyGestureAxis,
  computeNextStageTransition,
  evaluateHorizontalSwipeCommit,
  evaluatePullToRevealChrome,
  type GestureAxis,
} from "@/lib/card-deck-engine";
import {
  buildInterleavedFeedQueue,
  countPendingPracticeNodesForHome,
  pickNextHookAfterSkip,
  type FeedQueueItem,
} from "@/lib/feed-engine";
import {
  buildStage2RenderItems,
  toggleLikedBlock,
} from "@/lib/likes-engine";
import {
  computeThreeSegmentProgress,
  parseVisualStoryBlocks,
} from "@/lib/reader-engine";
import { summarizeVisualSpecForLike } from "@/lib/visual-schema";
import { computeNextNavVisibility } from "@/lib/preferences";
import { enqueueSyncMutations } from "@/lib/sync-client";
import { EmeraldCheckStamp } from "@/components/EmeraldCheckStamp";
import { GkSlideCard } from "@/components/GkSlideCard";
import { LikeableBlock } from "@/components/LikeableBlock";
import { renderInlineBold } from "@/components/TranceReader";
import { VisualRenderer } from "@/components/visuals/VisualRenderer";
import { MiniDagContextStrip } from "@/components/visuals/MiniDagContextStrip";

interface FeedStreamProps {
  user: PublicUser;
  onOpenPlanStudio: () => void;
  onOpenHomeHub: () => void;
  onChromeVisibilityChange: (visible: boolean) => void;
}

interface FeedCardDeckSurfaceProps {
  userId: string;
  currentItem: FeedQueueItem;
  episode: LocalEpisode;
  pathNodes: LocalConceptNode[];
  onSkipTopic: () => void;
  onCompleteFeedItem: (queuesPracticeInHome: boolean) => Promise<void>;
  onChromeVisibilityChange: (visible: boolean) => void;
  skipToast: string | null;
}

function FeedCardDeckSurface({
  userId,
  currentItem,
  episode,
  pathNodes,
  onSkipTopic,
  onCompleteFeedItem,
  onChromeVisibilityChange,
  skipToast,
}: FeedCardDeckSurfaceProps) {
  const { path, node } = currentItem;
  const [stage, setStage] = useState<"hook" | "content">("hook");
  const [chromeVisible, setChromeVisible] = useState(false);
  const [gkOpen, setGkOpen] = useState(false);
  const [scrollRatio, setScrollRatio] = useState(0);
  const [maxScrollY, setMaxScrollY] = useState(0);
  const [dragX, setDragX] = useState(0);
  const [gateHint, setGateHint] = useState<string | null>(null);
  const [stampBanner, setStampBanner] = useState<{
    label: string;
    sublabel: string;
  } | null>(null);

  const prevScrollYRef = useRef(0);
  const directionAnchorYRef = useRef(0);
  const lastDirectionRef = useRef<"up" | "down" | null>(null);
  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(
    null
  );
  const gestureAxisRef = useRef<GestureAxis>("undecided");
  const completingRef = useRef(false);

  const questions = useMemo(
    () => normalizeEpisodeQuestions(episode),
    [episode]
  );

  const visualStoryBlocks = useMemo(
    () => parseVisualStoryBlocks(episode.bodyMarkdown),
    [episode.bodyMarkdown]
  );

  const renderItems = useMemo(
    () => buildStage2RenderItems(visualStoryBlocks),
    [visualStoryBlocks]
  );

  const insightAfterItemIndex = useMemo(
    () => Math.max(0, Math.floor(renderItems.length * 0.65) - 1),
    [renderItems.length]
  );

  const nodeLikes = useLiveQuery(
    () => db.likedItems.where("nodeId").equals(node.id).toArray(),
    [node.id],
    [] as LocalLikedItem[]
  );

  const likedBlockKeys = useMemo(
    () => new Set(nodeLikes.map((l) => l.blockKey)),
    [nodeLikes]
  );

  useEffect(() => {
    onChromeVisibilityChange(chromeVisible);
  }, [chromeVisible, onChromeVisibilityChange]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    prevScrollYRef.current = 0;
    directionAnchorYRef.current = 0;
    const timer = setTimeout(() => {
      const max = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      setMaxScrollY(max);
      setScrollRatio(max > 0 ? 0 : 1);
    }, 45);
    return () => clearTimeout(timer);
  }, [stage, node.id]);

  useEffect(() => {
    function handleScroll() {
      const y = Math.max(0, window.scrollY);
      const max = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      setMaxScrollY(max);
      setScrollRatio(max > 0 ? Math.min(1, y / max) : 1);

      const frameDelta = y - prevScrollYRef.current;
      if (frameDelta > 0 && lastDirectionRef.current !== "down") {
        lastDirectionRef.current = "down";
        directionAnchorYRef.current = prevScrollYRef.current;
      } else if (frameDelta < 0 && lastDirectionRef.current !== "up") {
        lastDirectionRef.current = "up";
        directionAnchorYRef.current = prevScrollYRef.current;
      }
      prevScrollYRef.current = y;

      if (max > 16) {
        setChromeVisible((prevVisible) =>
          computeNextNavVisibility({
            previousScrollY: directionAnchorYRef.current,
            currentScrollY: y,
            currentlyVisible: prevVisible,
            maxScrollY: max,
          })
        );
      }
    }

    function handleWheel(e: WheelEvent) {
      if (gkOpen) return;
      const y = Math.max(0, window.scrollY);
      setChromeVisible((prevVisible) =>
        evaluatePullToRevealChrome({
          scrollTop: y,
          wheelDeltaY: e.deltaY,
          currentlyVisible: prevVisible,
        })
      );
    }

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("wheel", handleWheel, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("wheel", handleWheel);
    };
  }, [gkOpen]);

  const stageGate = canAdvanceFromCardStage({
    stage,
    scrollRatio,
    maxScrollY,
    isCurrentQuestionAnswered: true,
  });

  const flashGateHint = useCallback((msg: string) => {
    setGateHint(msg);
    setTimeout(() => setGateHint(null), 2200);
  }, []);

  const handleAdvanceForward = useCallback(() => {
    if (completingRef.current) return;

    if (!stageGate.allowed) {
      if (stageGate.reason) flashGateHint(stageGate.reason);
      return;
    }

    setChromeVisible(false);

    if (stage === "hook") {
      setStage("content");
      return;
    }

    completingRef.current = true;
    const transition = computeNextStageTransition({
      currentStage: "content",
      currentQuestionIndex: 0,
      totalQuestions: questions.length,
      skipQuestionsStage: true,
    });

    setStampBanner(
      transition.queuesQuestionsForHome
        ? {
            label: "Concept Read",
            sublabel: `${questions.length} practice card(s) queued in Home`,
          }
        : {
            label: "Module Mastered",
            sublabel: "Loading next topic...",
          }
    );

    setTimeout(() => {
      void onCompleteFeedItem(transition.queuesQuestionsForHome);
    }, 650);
  }, [stageGate, flashGateHint, stage, questions.length, onCompleteFeedItem]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (gkOpen) return;
      if (e.key === "ArrowRight") {
        handleAdvanceForward();
      } else if (e.key === "ArrowLeft") {
        setGkOpen(true);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [gkOpen, handleAdvanceForward]);

  function handleTouchStart(e: React.TouchEvent) {
    if (gkOpen) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-no-card-swipe="true"]')) {
      return;
    }
    const t = e.touches.item(0);
    if (!t) return;
    touchStartRef.current = { x: t.clientX, y: t.clientY, time: Date.now() };
    gestureAxisRef.current = "undecided";
  }

  function handleTouchMove(e: React.TouchEvent) {
    const start = touchStartRef.current;
    const t = e.touches.item(0);
    if (!start || !t) return;

    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    const nextAxis = classifyGestureAxis({
      dx,
      dy,
      currentAxis: gestureAxisRef.current,
    });
    gestureAxisRef.current = nextAxis;

    if (nextAxis === "horizontal") {
      const dampened =
        dx < 0 && !stageGate.allowed ? Math.max(-34, dx * 0.22) : dx * 0.65;
      setDragX(Math.max(-140, Math.min(140, dampened)));
    }
  }

  function handleTouchEnd(e: React.TouchEvent) {
    const start = touchStartRef.current;
    const t = e.changedTouches.item(0);
    const axis = gestureAxisRef.current;
    touchStartRef.current = null;
    gestureAxisRef.current = "undecided";
    setDragX(0);

    if (!start || !t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;

    if (axis === "horizontal") {
      const commit = evaluateHorizontalSwipeCommit({
        dx,
        elapsedMs: Date.now() - start.time,
        canSwipeRight: stageGate.allowed,
        canSwipeLeftForGk: true,
      });

      if (commit === "advance") {
        handleAdvanceForward();
      } else if (commit === "open_gk") {
        setGkOpen(true);
      } else if (commit === "blocked_right" && stageGate.reason) {
        flashGateHint(stageGate.reason);
      }
      return;
    }

    const y = Math.max(0, window.scrollY);
    setChromeVisible((prevVisible) =>
      evaluatePullToRevealChrome({
        scrollTop: y,
        pullDeltaY: dy,
        currentlyVisible: prevVisible,
      })
    );
  }

  const [seg1, seg2, seg3] =
    stage === "hook"
      ? [100, 0, 0]
      : computeThreeSegmentProgress(scrollRatio);

  return (
    <div
      className="min-h-dvh card-touch-surface relative overflow-x-clip"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      <div className="fixed top-0 left-0 right-0 z-50 grid grid-cols-3 gap-1 px-0.5 pointer-events-none">
        {[seg1, seg2, seg3].map((pct, idx) => (
          <div
            key={idx}
            className="h-[2.5px] w-full overflow-hidden"
            style={{ backgroundColor: "var(--border-subtle)" }}
          >
            <div
              className="h-full transition-all duration-150"
              style={{
                width: `${pct}%`,
                backgroundColor: stampBanner
                  ? "var(--accent-mastery)"
                  : "var(--accent-curiosity)",
              }}
            />
          </div>
        ))}
      </div>

      <header
        className={`fixed top-0.5 left-0 right-0 z-40 border-b backdrop-blur-md px-4 py-3 transition-transform duration-300 ${
          chromeVisible ? "translate-y-0" : "-translate-y-full"
        }`}
        style={{
          backgroundColor:
            "color-mix(in srgb, var(--bg-canvas) 92%, transparent)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="text-sm font-extrabold tracking-tight truncate"
              style={{ fontFamily: "var(--font-heading), sans-serif" }}
            >
              Feed · {path.title}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              setChromeVisible(false);
              onSkipTopic();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border text-xs font-extrabold cursor-pointer shrink-0"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--accent-curiosity)",
              color: "var(--accent-curiosity)",
              fontFamily: "var(--font-heading), sans-serif",
            }}
          >
            <RotateCw className="w-3.5 h-3.5" />
            Skip Topic
          </button>
        </div>
      </header>

      {skipToast && (
        <div
          role="status"
          className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full border text-xs font-extrabold shadow-md whitespace-nowrap"
          style={{
            backgroundColor: "var(--bg-card)",
            borderColor: "var(--border-subtle)",
            color: "var(--text-muted)",
            fontFamily: "var(--font-heading), sans-serif",
          }}
        >
          {skipToast}
        </div>
      )}

      {gateHint && (
        <div
          className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full border text-xs font-extrabold shadow-lg whitespace-nowrap"
          style={{
            backgroundColor: "var(--bg-card)",
            borderColor: "var(--accent-curiosity)",
            color: "var(--accent-curiosity)",
            fontFamily: "var(--font-heading), sans-serif",
          }}
        >
          {gateHint}
        </div>
      )}

      {stampBanner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-xs px-4">
          <EmeraldCheckStamp
            size="lg"
            label={stampBanner.label}
            sublabel={stampBanner.sublabel}
          />
        </div>
      )}

      <div
        style={{
          transform:
            dragX !== 0
              ? `translate3d(${dragX}px, 0, 0) rotate(${dragX * 0.015}deg)`
              : "none",
          transition:
            dragX === 0
              ? "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)"
              : "none",
        }}
      >
        {stage === "hook" ? (
          <div className="min-h-dvh flex flex-col justify-center px-4 py-5 max-w-2xl mx-auto">
            <LikeableBlock
              isLiked={likedBlockKeys.has("hook")}
              onToggleLike={() =>
                toggleLikedBlock({
                  userId,
                  pathId: path.id,
                  nodeId: node.id,
                  blockKey: "hook",
                  targetType: "hook_question",
                  pathTitle: path.title,
                  nodeTitle: node.microTitle,
                  contentText: node.intrigueQuestion,
                })
              }
            >
              <div
                className="animate-card-deal min-h-[84dvh] rounded-3xl border p-6 sm:p-10 flex flex-col justify-between shadow-xs"
                style={{
                  backgroundColor: "var(--bg-card)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider border"
                      style={{
                        backgroundColor: "var(--bg-canvas)",
                        borderColor: "var(--border-subtle)",
                        color: "var(--accent-curiosity)",
                        fontFamily: "var(--font-heading), sans-serif",
                      }}
                    >
                      <Zap className="w-3.5 h-3.5" />
                      {path.title}
                    </span>
                    <span
                      className="text-xs font-bold"
                      style={{
                        color: "var(--text-muted)",
                        fontFamily: "var(--font-heading), sans-serif",
                      }}
                    >
                      {node.nodeKey}
                    </span>
                  </div>

                  <MiniDagContextStrip
                    currentNode={node}
                    allPathNodes={pathNodes}
                  />
                </div>

                <div className="my-8 space-y-4">
                  <h1
                    className="text-2xl sm:text-3xl font-extrabold leading-snug tracking-tight"
                    style={{ fontFamily: "var(--font-heading), sans-serif" }}
                  >
                    {node.intrigueQuestion}
                  </h1>
                  <p
                    className="text-sm sm:text-base font-semibold mb-0"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {node.microTitle}
                  </p>
                </div>

                <div
                  className="pt-4 border-t flex items-center justify-between gap-3"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <button
                    type="button"
                    onClick={() => setGkOpen(true)}
                    className="text-xs font-bold cursor-pointer"
                    style={{
                      color: "var(--text-muted)",
                      fontFamily: "var(--font-heading), sans-serif",
                    }}
                  >
                    GK Points
                  </button>

                  <button
                    type="button"
                    onClick={handleAdvanceForward}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-extrabold text-xs text-white cursor-pointer"
                    style={{
                      backgroundColor: "var(--accent-curiosity)",
                      fontFamily: "var(--font-heading), sans-serif",
                    }}
                  >
                    Read Concept
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </LikeableBlock>
          </div>
        ) : (
          <div className="px-3 sm:px-5 pt-6 pb-20 max-w-2xl mx-auto">
            <article
              className="animate-card-deal rounded-3xl border py-7 sm:py-9 shadow-xs"
              style={{
                backgroundColor: "var(--bg-card)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div className="story-reader">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <span
                    className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider"
                    style={{
                      color: "var(--accent-curiosity)",
                      fontFamily: "var(--font-heading), sans-serif",
                    }}
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    {path.title} · Deep Dive
                  </span>

                  <button
                    type="button"
                    onClick={() => setGkOpen(true)}
                    className="text-[11px] font-bold px-2.5 py-1 rounded-lg border cursor-pointer"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-muted)",
                      fontFamily: "var(--font-heading), sans-serif",
                    }}
                  >
                    GK Points
                  </button>
                </div>

                <h1
                  className="text-2xl sm:text-3xl font-extrabold leading-tight mb-6"
                  style={{ fontFamily: "var(--font-heading), sans-serif" }}
                >
                  {node.microTitle}
                </h1>

                {renderItems.map((item, itemIdx) => {
                  const showInsightAfter =
                    Boolean(episode.twistCallout) &&
                    itemIdx === insightAfterItemIndex;

                  return (
                    <React.Fragment key={`fitem-${itemIdx}`}>
                      {item.kind === "visual" ? (
                        <LikeableBlock
                          isLiked={likedBlockKeys.has(
                            `visual:${item.visualIndex}`
                          )}
                          onToggleLike={() =>
                            toggleLikedBlock({
                              userId,
                              pathId: path.id,
                              nodeId: node.id,
                              blockKey: `visual:${item.visualIndex}`,
                              targetType: "visual_diagram",
                              pathTitle: path.title,
                              nodeTitle: node.microTitle,
                              sectionHeading: item.spec.title,
                              contentText: summarizeVisualSpecForLike(
                                item.spec
                              ),
                            })
                          }
                        >
                          <VisualRenderer spec={item.spec} />
                        </LikeableBlock>
                      ) : (
                        <LikeableBlock
                          isLiked={likedBlockKeys.has(
                            `section:${item.sectionIndex}`
                          )}
                          onToggleLike={() =>
                            toggleLikedBlock({
                              userId,
                              pathId: path.id,
                              nodeId: node.id,
                              blockKey: `section:${item.sectionIndex}`,
                              targetType: "content_section",
                              pathTitle: path.title,
                              nodeTitle: node.microTitle,
                              sectionHeading: item.heading,
                              contentText: [
                                ...(item.heading ? [`### ${item.heading}`] : []),
                                ...item.paragraphs.map((p) => p.text),
                              ].join("\n\n"),
                            })
                          }
                          className="px-2 py-1 -mx-2"
                        >
                          {item.heading && <h3>{item.heading}</h3>}
                          {item.paragraphs.map((p) => (
                            <p key={p.paragraphIndex}>
                              {renderInlineBold(p.text)}
                            </p>
                          ))}
                        </LikeableBlock>
                      )}

                      {showInsightAfter && episode.twistCallout && (
                        <LikeableBlock
                          isLiked={likedBlockKeys.has("insight")}
                          onToggleLike={() =>
                            toggleLikedBlock({
                              userId,
                              pathId: path.id,
                              nodeId: node.id,
                              blockKey: "insight",
                              targetType: "expert_insight",
                              pathTitle: path.title,
                              nodeTitle: node.microTitle,
                              sectionHeading: (
                                episode.twistType || "Real-World Application"
                              ).replace(/_/g, " "),
                              contentText: episode.twistCallout ?? "",
                            })
                          }
                          className="my-7"
                        >
                          <aside
                            className="p-4 rounded-2xl border-l-4"
                            style={{
                              backgroundColor: "var(--bg-canvas)",
                              borderLeftColor: "var(--accent-curiosity)",
                            }}
                          >
                            <div
                              className="text-xs font-extrabold uppercase tracking-wider mb-1.5 flex items-center gap-1.5"
                              style={{
                                color: "var(--accent-curiosity)",
                                fontFamily: "var(--font-heading), sans-serif",
                              }}
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              {(
                                episode.twistType || "Real-World Application"
                              ).replace(/_/g, " ")}
                            </div>
                            <p className="text-base font-medium mb-0 leading-relaxed">
                              {renderInlineBold(episode.twistCallout)}
                            </p>
                          </aside>
                        </LikeableBlock>
                      )}
                    </React.Fragment>
                  );
                })}

                <div
                  className="mt-10 pt-6 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <div
                    className="text-xs font-extrabold uppercase tracking-wider"
                    style={{
                      color: stageGate.allowed
                        ? "var(--accent-mastery)"
                        : "var(--text-muted)",
                      fontFamily: "var(--font-heading), sans-serif",
                    }}
                  >
                    {stageGate.allowed
                      ? "Ready · Swipe Left ← for Next Topic"
                      : "Scroll to bottom to unlock Next Topic"}
                  </div>

                  <button
                    type="button"
                    disabled={!stageGate.allowed}
                    onClick={handleAdvanceForward}
                    className="px-5 py-3 rounded-xl font-extrabold text-xs text-white inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                    style={{
                      backgroundColor: stageGate.allowed
                        ? "var(--accent-mastery)"
                        : "var(--text-muted)",
                      fontFamily: "var(--font-heading), sans-serif",
                    }}
                  >
                    Next Topic in Feed
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          </div>
        )}
      </div>

      <GkSlideCard
        open={gkOpen}
        nodeTitle={node.microTitle}
        gkNotes={episode.gkNotes}
        baselineGk={path.baselineGk}
        onClose={() => setGkOpen(false)}
      />
    </div>
  );
}

export function FeedStream({
  user,
  onOpenPlanStudio,
  onOpenHomeHub,
  onChromeVisibilityChange,
}: FeedStreamProps) {
  const [focusedNodeId, setFocusedNodeId] = useState<string | null>(null);
  const [skipToast, setSkipToast] = useState<string | null>(null);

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

  const queue = useMemo(
    () => buildInterleavedFeedQueue(paths, nodes),
    [paths, nodes]
  );

  const pendingPracticeCount = useMemo(
    () => countPendingPracticeNodesForHome(paths, nodes),
    [paths, nodes]
  );

  const currentItem = useMemo(() => {
    if (queue.length === 0) return null;
    if (focusedNodeId) {
      const found = queue.find((item) => item.node.id === focusedNodeId);
      if (found) return found;
    }
    return queue.at(0) ?? null;
  }, [queue, focusedNodeId]);

  const currentPathNodes = useMemo(
    () =>
      currentItem
        ? nodes.filter((n) => n.pathId === currentItem.path.id)
        : [],
    [nodes, currentItem]
  );

  const currentEpisode = useLiveQuery(
    async () =>
      currentItem ? ((await db.episodes.get(currentItem.node.id)) ?? null) : null,
    [currentItem?.node.id],
    null as LocalEpisode | null
  );

  useEffect(() => {
    if (queue.length === 0) {
      onChromeVisibilityChange(true);
    }
  }, [queue.length, onChromeVisibilityChange]);

  function handleSkipTopic() {
    const { next, onlyOneAvailable } = pickNextHookAfterSkip({
      queue,
      currentNodeId: currentItem?.node.id ?? null,
    });

    if (onlyOneAvailable) {
      setSkipToast("Only 1 unread module ready in Feed right now.");
      setTimeout(() => setSkipToast(null), 2200);
      return;
    }

    if (next) {
      setSkipToast(null);
      setFocusedNodeId(next.node.id);
    }
  }

  async function handleCompleteFeedItem(queuesPracticeInHome: boolean) {
    if (!currentItem) return;
    const { path, node } = currentItem;
    const now = new Date().toISOString();

    const updatedNode: LocalConceptNode = {
      ...node,
      status: queuesPracticeInHome ? "in_progress" : "completed",
      currentStage: queuesPracticeInHome ? "questions" : "content",
      currentQuestionIndex: 0,
      lastParagraphIndex: 0,
      updatedAt: now,
    };

    const updatedPath: LocalPath = {
      ...path,
      lastActiveNodeId: queuesPracticeInHome ? node.id : null,
      updatedAt: now,
    };

    await db.conceptNodes.put(updatedNode);
    await db.paths.put(updatedPath);
    const newlyUnlocked = queuesPracticeInHome
      ? []
      : await recomputePathUnlocks(path.id);

    await enqueueSyncMutations([
      {
        entityType: "path",
        entityId: updatedPath.id,
        action: "upsert",
        payload: updatedPath,
        updatedAt: now,
      },
      {
        entityType: "node",
        entityId: updatedNode.id,
        action: "upsert",
        payload: updatedNode,
        updatedAt: now,
      },
      ...newlyUnlocked.map((child) => ({
        entityType: "node" as const,
        entityId: child.id,
        action: "upsert" as const,
        payload: child,
        updatedAt: child.updatedAt,
      })),
    ]);

    const { next } = pickNextHookAfterSkip({
      queue: queue.filter((q) => q.node.id !== node.id),
      currentNodeId: null,
    });
    setFocusedNodeId(next?.node.id ?? null);
  }

  if (queue.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-5 pt-14">
        <div
          className="rounded-3xl border p-8 text-center space-y-5"
          style={{
            backgroundColor: "var(--bg-card)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <Sparkles
            className="w-9 h-9 mx-auto"
            style={{ color: "var(--accent-mastery)" }}
          />
          <h2
            className="text-xl font-extrabold"
            style={{ fontFamily: "var(--font-heading), sans-serif" }}
          >
            All Caught Up in Feed
          </h2>
          <p
            className="text-sm leading-relaxed"
            style={{ color: "var(--text-muted)" }}
          >
            {pendingPracticeCount > 0
              ? `You have ${pendingPracticeCount} module(s) with unanswered practice questions waiting in Home. Complete them to unlock downstream concepts!`
              : "Every hydrated module across your unpaused Paths has been read. Generate your next visual batch in Plan Studio!"}
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            {pendingPracticeCount > 0 && (
              <button
                type="button"
                onClick={onOpenHomeHub}
                className="w-full sm:w-auto px-5 py-3 rounded-xl font-extrabold text-xs text-white cursor-pointer"
                style={{
                  backgroundColor: "var(--accent-mastery)",
                  fontFamily: "var(--font-heading), sans-serif",
                }}
              >
                Answer {pendingPracticeCount} Queued Practice in Home &rarr;
              </button>
            )}

            <button
              type="button"
              onClick={onOpenPlanStudio}
              className="w-full sm:w-auto px-5 py-3 rounded-xl font-extrabold text-xs text-white cursor-pointer"
              style={{
                backgroundColor: "var(--accent-curiosity)",
                fontFamily: "var(--font-heading), sans-serif",
              }}
            >
              Generate Next 2 Visual Modules in Plan &rarr;
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!currentItem || !currentEpisode) {
    return <div className="min-h-dvh" />;
  }

  return (
    <FeedCardDeckSurface
      key={currentItem.node.id}
      userId={user.id}
      currentItem={currentItem}
      episode={currentEpisode}
      pathNodes={currentPathNodes}
      onSkipTopic={handleSkipTopic}
      onCompleteFeedItem={handleCompleteFeedItem}
      onChromeVisibilityChange={onChromeVisibilityChange}
      skipToast={skipToast}
    />
  );
}
    </file>

    <file path="components/PlanStudio.tsx" lines="1685">
"use client";

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Plus,
  Copy,
  Check,
  ArrowLeft,
  Sparkles,
  FilePlus2,
  RotateCcw,
  FastForward,
  Trash2,
  X,
  Star,
  ListTree,
  Network,
  MoreHorizontal,
  BookMarked,
} from "lucide-react";
import type { PublicUser } from "@/lib/auth-service";
import {
  db,
  getNodeStage,
  recomputePathUnlocks,
  type LocalConceptNode,
  type LocalEpisode,
  type LocalLikedItem,
  type LocalPath,
} from "@/lib/db";
import {
  buildStage1BlueprintPrompt,
  buildStage2BatchPrompt,
  parseStage1Blueprint,
  parseStage2Episodes,
  pickNextNodesForBatchPrompt,
} from "@/lib/llm-pipeline";
import {
  buildLikedTastePrompt,
  filterLikesByTimeRange,
} from "@/lib/likes-engine";
import {
  buildEpisodeBatchOutbox,
  buildPathUpsertOutbox,
  enqueueSyncMutations,
} from "@/lib/sync-client";

const DagGraphCanvas = dynamic(() => import("@/components/DagGraphCanvas"), {
  ssr: false,
  loading: () => (
    <div
      className="w-full h-[420px] rounded-2xl border flex items-center justify-center text-sm font-bold"
      style={{
        backgroundColor: "var(--bg-canvas)",
        borderColor: "var(--border-subtle)",
        color: "var(--text-muted)",
      }}
    >
      Loading Prerequisite DAG...
    </div>
  ),
});

type IndexFilter = "all" | "ready" | "needs_prompt" | "done" | "locked";

interface PlanStudioProps {
  user: PublicUser;
}

function getNodeCategory(
  node: LocalConceptNode
): Exclude<IndexFilter, "all"> {
  if (node.status === "completed" || node.status === "skipped") return "done";
  if (!node.hasContent) return "needs_prompt";
  if (node.status === "locked") return "locked";
  return "ready";
}

function getNodeBadge(node: LocalConceptNode): {
  label: string;
  color: string;
  dashed?: boolean;
} {
  if (node.status === "completed") {
    return { label: "Completed", color: "var(--accent-mastery)" };
  }
  if (node.status === "skipped") {
    return { label: "Skipped", color: "var(--accent-mastery)" };
  }
  if (node.status === "locked" && node.hasContent) {
    return { label: "Hydrated · Locked", color: "var(--text-muted)" };
  }
  if (node.status === "locked" && !node.hasContent) {
    return {
      label: "Locked · Needs Prompt",
      color: "var(--text-muted)",
      dashed: true,
    };
  }
  if (node.hasContent) {
    if (getNodeStage(node) === "questions") {
      return { label: "Practice Queued", color: "#F59E0B" };
    }
    return { label: "Ready to Read", color: "var(--accent-mastery)" };
  }
  return {
    label: "Needs Prompt",
    color: "var(--accent-curiosity)",
    dashed: true,
  };
}

export function PlanStudio({ user }: PlanStudioProps) {
  const [activePathId, setActivePathId] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"index" | "dag">("index");
  const [indexFilter, setIndexFilter] = useState<IndexFilter>("all");
  const [openMenuNodeId, setOpenMenuNodeId] = useState<string | null>(null);
  const [expandedNodeId, setExpandedNodeId] = useState<string | null>(null);
  const [includeLikedTaste, setIncludeLikedTaste] = useState(true);
  const [actionToast, setActionToast] = useState<string | null>(null);

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [targetOutcome, setTargetOutcome] = useState("");
  const [baselineGkInput, setBaselineGkInput] = useState("");
  const [blueprintJsonInput, setBlueprintJsonInput] = useState("");
  const [stage1Copied, setStage1Copied] = useState(false);
  const [stage1Error, setStage1Error] = useState<string | null>(null);

  const [pasteDrawerOpen, setPasteDrawerOpen] = useState(false);
  const [stage2RawInput, setStage2RawInput] = useState("");
  const [stage2Copied, setStage2Copied] = useState(false);
  const [singleNodeCopied, setSingleNodeCopied] = useState(false);
  const [stage2Message, setStage2Message] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  const paths = useLiveQuery(
    () =>
      db.paths
        .where("userId")
        .equals(user.id)
        .reverse()
        .sortBy("updatedAt"),
    [user.id],
    [] as LocalPath[]
  );

  const allUserNodes = useLiveQuery(
    () => db.conceptNodes.where("userId").equals(user.id).toArray(),
    [user.id],
    [] as LocalConceptNode[]
  );

  const allUserEpisodes = useLiveQuery(
    () => db.episodes.where("userId").equals(user.id).toArray(),
    [user.id],
    [] as LocalEpisode[]
  );

  const allUserLikes = useLiveQuery(
    () => db.likedItems.where("userId").equals(user.id).toArray(),
    [user.id],
    [] as LocalLikedItem[]
  );

  const episodeByNodeId = useMemo(
    () => new Map(allUserEpisodes.map((ep) => [ep.nodeId, ep])),
    [allUserEpisodes]
  );

  const recentLikes = useMemo(
    () => filterLikesByTimeRange(allUserLikes, { preset: "7d" }).slice(0, 6),
    [allUserLikes]
  );

  const activePath = useMemo(
    () => paths.find((p) => p.id === activePathId) ?? null,
    [paths, activePathId]
  );

  const activePathNodes = useMemo(
    () =>
      allUserNodes
        .filter((n) => n.pathId === activePathId)
        .sort((a, b) =>
          a.nodeKey.localeCompare(b.nodeKey, undefined, { numeric: true })
        ),
    [allUserNodes, activePathId]
  );

  const selectedNode = useMemo(
    () =>
      activePathNodes.find((n) => n.id === selectedNodeId) ??
      activePathNodes.at(0) ??
      null,
    [activePathNodes, selectedNodeId]
  );

  const selectedEpisode = selectedNode
    ? (episodeByNodeId.get(selectedNode.id) ?? null)
    : null;

  const nextBatchNodes = useMemo(
    () => pickNextNodesForBatchPrompt(activePathNodes, 2),
    [activePathNodes]
  );

  const indexCounts = useMemo(() => {
    const c = {
      all: activePathNodes.length,
      ready: 0,
      needs_prompt: 0,
      done: 0,
      locked: 0,
    };
    for (const n of activePathNodes) {
      c[getNodeCategory(n)]++;
    }
    return c;
  }, [activePathNodes]);

  const filteredIndexNodes = useMemo(() => {
    if (indexFilter === "all") return activePathNodes;
    return activePathNodes.filter((n) => getNodeCategory(n) === indexFilter);
  }, [activePathNodes, indexFilter]);

  function showToast(msg: string) {
    setActionToast(msg);
    setTimeout(() => setActionToast(null), 2200);
  }

  function parseGkListInput(raw: string): string[] {
    return raw
      .split(/[,\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  function getOptionalTasteBlock(): string | undefined {
    if (!includeLikedTaste || recentLikes.length === 0) return undefined;
    return buildLikedTastePrompt(recentLikes, "last 7 days");
  }

  function buildPriorCoveredTitles(targetKeys: Set<string>): string[] {
    return activePathNodes
      .filter(
        (n) =>
          !targetKeys.has(n.nodeKey) &&
          (n.status === "completed" || n.status === "skipped" || n.hasContent)
      )
      .map((n) => n.microTitle);
  }

  async function handleCopyStage1Prompt() {
    if (!targetOutcome.trim()) {
      setStage1Error(
        "Enter what you want to learn first so the prompt includes it."
      );
      return;
    }
    setStage1Error(null);
    const prompt = buildStage1BlueprintPrompt({
      targetOutcome,
      baselineGk: parseGkListInput(baselineGkInput),
    });
    await navigator.clipboard.writeText(prompt);
    setStage1Copied(true);
    setTimeout(() => setStage1Copied(false), 2500);
  }

  async function handleCreatePathFromBlueprint(e: React.FormEvent) {
    e.preventDefault();
    setStage1Error(null);

    const parsed = parseStage1Blueprint(blueprintJsonInput);
    if (!parsed.ok) {
      setStage1Error(parsed.error);
      return;
    }

    const now = new Date().toISOString();
    const pathId = crypto.randomUUID();
    const newPath: LocalPath = {
      id: pathId,
      userId: user.id,
      title: parsed.data.pathTitle,
      targetOutcome: targetOutcome.trim() || parsed.data.pathTitle,
      calibratedPersona: parsed.data.calibratedPersona,
      baselineGk: parseGkListInput(baselineGkInput),
      isPaused: false,
      lastActiveNodeId: null,
      updatedAt: now,
    };

    const createdNodes: LocalConceptNode[] = parsed.data.nodes.map((spec) => ({
      id: crypto.randomUUID(),
      nodeKey: spec.nodeKey,
      userId: user.id,
      pathId,
      microTitle: spec.microTitle,
      coreConcept: spec.coreConcept,
      intrigueQuestion: spec.intrigueQuestion,
      prerequisites: spec.prerequisites,
      status: spec.prerequisites.length === 0 ? "unlocked" : "locked",
      hasContent: false,
      currentStage: "hook",
      currentQuestionIndex: 0,
      lastParagraphIndex: 0,
      updatedAt: now,
    }));

    await db.transaction("rw", db.paths, db.conceptNodes, async () => {
      await db.paths.add(newPath);
      await db.conceptNodes.bulkAdd(createdNodes);
    });

    await enqueueSyncMutations(buildPathUpsertOutbox(newPath, createdNodes));

    setTargetOutcome("");
    setBaselineGkInput("");
    setBlueprintJsonInput("");
    setAddModalOpen(false);
    setActivePathId(pathId);
    setSelectedNodeId(createdNodes.at(0)?.id ?? null);
  }

  async function handleCopyNextBatchPrompt() {
    if (!activePath || nextBatchNodes.length === 0) return;

    const targetKeys = new Set(nextBatchNodes.map((n) => n.nodeKey));
    const prompt = buildStage2BatchPrompt({
      pathTitle: activePath.title,
      targetOutcome: activePath.targetOutcome,
      calibratedPersona: activePath.calibratedPersona,
      completedTitles: buildPriorCoveredTitles(targetKeys),
      targetNodes: nextBatchNodes,
      likedExamplesPromptBlock: getOptionalTasteBlock(),
    });

    await navigator.clipboard.writeText(prompt);
    setStage2Copied(true);
    showToast(
      `Copied prompt for ${nextBatchNodes.map((n) => n.nodeKey).join(", ")}`
    );
    setTimeout(() => setStage2Copied(false), 2500);
  }

  async function handleCopySingleNodePrompt(node: LocalConceptNode) {
    if (!activePath) return;
    const prompt = buildStage2BatchPrompt({
      pathTitle: activePath.title,
      targetOutcome: activePath.targetOutcome,
      calibratedPersona: activePath.calibratedPersona,
      completedTitles: buildPriorCoveredTitles(new Set([node.nodeKey])),
      targetNodes: [node],
      likedExamplesPromptBlock: getOptionalTasteBlock(),
    });

    await navigator.clipboard.writeText(prompt);
    setSingleNodeCopied(true);
    setOpenMenuNodeId(null);
    showToast(`Copied prompt for ${node.nodeKey}`);
    setTimeout(() => setSingleNodeCopied(false), 2200);
  }

  async function handlePasteStage2Batch(e: React.FormEvent) {
    e.preventDefault();
    if (!activePath) return;
    setStage2Message(null);

    const validKeys = new Set(activePathNodes.map((n) => n.nodeKey));
    const parsed = parseStage2Episodes(stage2RawInput, validKeys);
    if (!parsed.ok) {
      setStage2Message({ type: "error", text: parsed.error });
      return;
    }

    const now = new Date().toISOString();
    const nodeByKey = new Map(activePathNodes.map((n) => [n.nodeKey, n]));
    const episodesToSave: LocalEpisode[] = [];
    const nodesToUpdate: LocalConceptNode[] = [];
    let totalWords = 0;

    for (const item of parsed.episodes) {
      const targetNode = nodeByKey.get(item.nodeKey);
      if (!targetNode) continue;

      totalWords += item.wordCount;
      episodesToSave.push({
        nodeId: targetNode.id,
        userId: user.id,
        pathId: activePath.id,
        gkNotes: item.gkNotes,
        bodyMarkdown: item.bodyMarkdown,
        twistType: item.twistType,
        twistCallout: item.twistCallout,
        closingCheck: item.closingCheck,
        questions: item.questions,
        wordCount: item.wordCount,
        updatedAt: now,
      });

      nodesToUpdate.push({
        ...targetNode,
        hasContent: true,
        currentStage: targetNode.currentStage ?? "hook",
        currentQuestionIndex: targetNode.currentQuestionIndex ?? 0,
        updatedAt: now,
      });
    }

    const updatedPath: LocalPath = { ...activePath, updatedAt: now };

    await db.transaction(
      "rw",
      db.episodes,
      db.conceptNodes,
      db.paths,
      async () => {
        await db.episodes.bulkPut(episodesToSave);
        await db.conceptNodes.bulkPut(nodesToUpdate);
        await db.paths.put(updatedPath);
      }
    );

    await enqueueSyncMutations(
      buildEpisodeBatchOutbox(updatedPath, nodesToUpdate, episodesToSave)
    );

    setStage2RawInput("");
    setStage2Message({
      type: "success",
      text: `Hydrated ${episodesToSave.length} module(s) (${totalWords.toLocaleString()} words total)!`,
    });
    setTimeout(() => {
      setPasteDrawerOpen(false);
      setStage2Message(null);
    }, 1200);
  }

  async function handleMarkKnownOrSkip(node: LocalConceptNode) {
    if (!activePath) return;
    const now = new Date().toISOString();
    const skippedNode: LocalConceptNode = {
      ...node,
      status: "skipped",
      updatedAt: now,
    };
    await db.conceptNodes.put(skippedNode);
    const unlockedChildren = await recomputePathUnlocks(activePath.id);
    const updatedPath: LocalPath = { ...activePath, updatedAt: now };
    await db.paths.put(updatedPath);

    await enqueueSyncMutations([
      {
        entityType: "path",
        entityId: updatedPath.id,
        action: "upsert",
        payload: updatedPath,
        updatedAt: now,
      },
      {
        entityType: "node",
        entityId: skippedNode.id,
        action: "upsert",
        payload: skippedNode,
        updatedAt: now,
      },
      ...unlockedChildren.map((child) => ({
        entityType: "node" as const,
        entityId: child.id,
        action: "upsert" as const,
        payload: child,
        updatedAt: child.updatedAt,
      })),
    ]);

    setOpenMenuNodeId(null);
    showToast(`Marked ${node.nodeKey} known & unlocked children`);
  }

  async function handleMarkUnread(node: LocalConceptNode) {
    if (!activePath) return;
    const now = new Date().toISOString();
    const unreadNode: LocalConceptNode = {
      ...node,
      status: "unlocked",
      currentStage: "hook",
      currentQuestionIndex: 0,
      lastParagraphIndex: 0,
      updatedAt: now,
    };
    const updatedPath: LocalPath = {
      ...activePath,
      lastActiveNodeId: node.id,
      updatedAt: now,
    };

    const existingResponses = await db.questionResponses
      .where("nodeId")
      .equals(node.id)
      .toArray();

    await db.transaction(
      "rw",
      db.conceptNodes,
      db.paths,
      db.questionResponses,
      async () => {
        await db.questionResponses.where("nodeId").equals(node.id).delete();
        await db.conceptNodes.put(unreadNode);
        await db.paths.put(updatedPath);
      }
    );

    const mutatedChildren = await recomputePathUnlocks(activePath.id);

    await enqueueSyncMutations([
      {
        entityType: "path",
        entityId: updatedPath.id,
        action: "upsert",
        payload: updatedPath,
        updatedAt: now,
      },
      {
        entityType: "node",
        entityId: unreadNode.id,
        action: "upsert",
        resetStatus: true,
        payload: unreadNode,
        updatedAt: now,
      },
      ...mutatedChildren.map((child) => ({
        entityType: "node" as const,
        entityId: child.id,
        action: "upsert" as const,
        resetStatus: true,
        payload: child,
        updatedAt: child.updatedAt,
      })),
      ...existingResponses.map((r) => ({
        entityType: "response" as const,
        entityId: r.id,
        action: "delete" as const,
        updatedAt: now,
      })),
    ]);

    setOpenMenuNodeId(null);
    showToast(`${node.nodeKey} marked Unread — now live in Home & Feed`);
  }

  async function handleClearAndRepaste(node: LocalConceptNode) {
    if (!activePath) return;
    const now = new Date().toISOString();
    const resetNode: LocalConceptNode = {
      ...node,
      hasContent: false,
      currentStage: "hook",
      currentQuestionIndex: 0,
      lastParagraphIndex: 0,
      status: "unlocked",
      updatedAt: now,
    };

    const existingResponses = await db.questionResponses
      .where("nodeId")
      .equals(node.id)
      .toArray();

    await db.transaction(
      "rw",
      db.episodes,
      db.conceptNodes,
      db.questionResponses,
      async () => {
        await db.episodes.delete(node.id);
        await db.questionResponses.where("nodeId").equals(node.id).delete();
        await db.conceptNodes.put(resetNode);
      }
    );
    const unlockedChildren = await recomputePathUnlocks(activePath.id);

    await enqueueSyncMutations([
      {
        entityType: "episode",
        entityId: node.id,
        action: "delete",
        updatedAt: now,
      },
      {
        entityType: "node",
        entityId: resetNode.id,
        action: "upsert",
        resetStatus: true,
        payload: resetNode,
        updatedAt: now,
      },
      ...existingResponses.map((r) => ({
        entityType: "response" as const,
        entityId: r.id,
        action: "delete" as const,
        updatedAt: now,
      })),
      ...unlockedChildren.map((child) => ({
        entityType: "node" as const,
        entityId: child.id,
        action: "upsert" as const,
        payload: child,
        updatedAt: child.updatedAt,
      })),
    ]);

    setOpenMenuNodeId(null);
    showToast(`Cleared content for ${node.nodeKey}`);
  }

  async function handleDeletePath(pathId: string) {
    const now = new Date().toISOString();
    await db.transaction(
      "rw",
      [
        db.paths,
        db.conceptNodes,
        db.episodes,
        db.questionResponses,
        db.likedItems,
      ],
      async () => {
        await db.likedItems.where("pathId").equals(pathId).delete();
        await db.questionResponses.where("pathId").equals(pathId).delete();
        await db.episodes.where("pathId").equals(pathId).delete();
        await db.conceptNodes.where("pathId").equals(pathId).delete();
        await db.paths.delete(pathId);
      }
    );

    await enqueueSyncMutations([
      {
        entityType: "path",
        entityId: pathId,
        action: "delete",
        updatedAt: now,
      },
    ]);

    if (activePathId === pathId) {
      setActivePathId(null);
      setSelectedNodeId(null);
    }
  }

  if (!activePath) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1
              className="text-2xl font-extrabold tracking-tight"
              style={{ fontFamily: "var(--font-heading), sans-serif" }}
            >
              Plan Studio
            </h1>
            <p className="text-sm" style={{ color: "var(--text-muted)" }}>
              Auto-calibrated prerequisite DAGs and visual + prose guides for
              any domain.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setStage1Error(null);
              setAddModalOpen(true);
            }}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl font-bold text-sm text-white flex items-center justify-center gap-2 shrink-0 cursor-pointer"
            style={{
              backgroundColor: "var(--accent-curiosity)",
              fontFamily: "var(--font-heading), sans-serif",
            }}
          >
            <Plus className="w-4 h-4" />
            Add New Path
          </button>
        </div>

        {paths.length === 0 ? (
          <div
            className="rounded-2xl border p-8 text-center space-y-4"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <Sparkles
              className="w-8 h-8 mx-auto"
              style={{ color: "var(--accent-curiosity)" }}
            />
            <div className="max-w-md mx-auto space-y-1.5">
              <h2
                className="text-lg font-extrabold"
                style={{ fontFamily: "var(--font-heading), sans-serif" }}
              >
                Create Your First Learning Path
              </h2>
              <p className="text-sm" style={{ color: "var(--text-muted)" }}>
                Describe your target outcome—prompts automatically calibrate
                depth from broad conceptual intuition to applied career prep or
                deep specialized rigor.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="px-5 py-2.5 rounded-xl font-bold text-sm text-white inline-flex items-center gap-2 cursor-pointer"
              style={{
                backgroundColor: "var(--accent-curiosity)",
                fontFamily: "var(--font-heading), sans-serif",
              }}
            >
              <Plus className="w-4 h-4" />
              Start Stage 1 Blueprint
            </button>
          </div>
        ) : (
          <div className="grid gap-3.5 sm:grid-cols-2">
            {paths.map((p) => {
              const pNodes = allUserNodes.filter((n) => n.pathId === p.id);
              const doneCount = pNodes.filter(
                (n) => n.status === "completed" || n.status === "skipped"
              ).length;
              const readyCount = pNodes.filter(
                (n) =>
                  (n.status === "unlocked" || n.status === "in_progress") &&
                  n.hasContent
              ).length;
              const needsTextCount = pNodes.filter(
                (n) =>
                  n.status !== "completed" &&
                  n.status !== "skipped" &&
                  !n.hasContent
              ).length;

              return (
                <div
                  key={p.id}
                  onClick={() => {
                    setActivePathId(p.id);
                    setSelectedNodeId(pNodes.at(0)?.id ?? null);
                    setIndexFilter("all");
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      setActivePathId(p.id);
                      setSelectedNodeId(pNodes.at(0)?.id ?? null);
                      setIndexFilter("all");
                    }
                  }}
                  className="rounded-2xl border p-5 text-left cursor-pointer transition-all hover:shadow-xs flex flex-col justify-between gap-4"
                  style={{
                    backgroundColor: "var(--bg-card)",
                    borderColor: "var(--border-subtle)",
                  }}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3
                        className="text-base font-extrabold leading-snug"
                        style={{ fontFamily: "var(--font-heading), sans-serif" }}
                      >
                        {p.title}
                      </h3>
                      <button
                        type="button"
                        aria-label={`Delete ${p.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleDeletePath(p.id);
                        }}
                        className="p-1.5 rounded-lg opacity-60 hover:opacity-100 cursor-pointer shrink-0"
                        style={{ color: "var(--text-muted)" }}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <p
                      className="text-xs line-clamp-2"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {p.targetOutcome}
                    </p>

                    {p.calibratedPersona && (
                      <p
                        className="text-[11px] font-semibold line-clamp-1 mb-0"
                        style={{ color: "var(--accent-curiosity)" }}
                      >
                        {p.calibratedPersona}
                      </p>
                    )}
                  </div>

                  <div
                    className="flex flex-wrap items-center gap-2 text-xs font-bold"
                    style={{ fontFamily: "var(--font-heading), sans-serif" }}
                  >
                    <span
                      className="px-2.5 py-1 rounded-lg border"
                      style={{
                        backgroundColor: "var(--bg-canvas)",
                        borderColor: "var(--border-subtle)",
                        color: "var(--accent-mastery)",
                      }}
                    >
                      {doneCount}/{pNodes.length} Done
                    </span>
                    <span
                      className="px-2.5 py-1 rounded-lg border"
                      style={{
                        backgroundColor: "var(--bg-canvas)",
                        borderColor: "var(--border-subtle)",
                        color: "var(--accent-curiosity)",
                      }}
                    >
                      {readyCount} Ready
                    </span>
                    {needsTextCount > 0 && (
                      <span
                        className="px-2.5 py-1 rounded-lg border"
                        style={{
                          backgroundColor: "var(--bg-canvas)",
                          borderColor: "var(--border-subtle)",
                          color: "var(--text-muted)",
                        }}
                      >
                        {needsTextCount} Need Prompt
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {addModalOpen && (
          <div
            onClick={() => setAddModalOpen(false)}
            role="presentation"
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4 cursor-pointer"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Add New Learning Path"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xl rounded-t-3xl sm:rounded-3xl border p-6 shadow-xl max-h-[90dvh] overflow-y-auto cursor-default space-y-4"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div className="flex items-center justify-between">
                <h2
                  className="text-lg font-extrabold"
                  style={{ fontFamily: "var(--font-heading), sans-serif" }}
                >
                  New Learning Path (Stage 1 DAG Blueprint)
                </h2>
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="p-2 rounded-full border cursor-pointer"
                  style={{
                    backgroundColor: "var(--bg-card)",
                    borderColor: "var(--border-subtle)",
                  }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form
                onSubmit={handleCreatePathFromBlueprint}
                className="space-y-4"
              >
                <div>
                  <label
                    className="block text-xs font-bold uppercase tracking-wider mb-1.5"
                    style={{
                      color: "var(--text-muted)",
                      fontFamily: "var(--font-heading), sans-serif",
                    }}
                  >
                    1. Target Learning Outcome (Auto-Calibrates Depth)
                  </label>
                  <input
                    type="text"
                    required
                    value={targetOutcome}
                    onChange={(e) => setTargetOutcome(e.target.value)}
                    placeholder='e.g. "Understanding Biotechnology", "AI Engineer Interview", or "CUDA Kernel Optimization"'
                    className="w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none"
                    style={{
                      backgroundColor: "var(--bg-card)",
                      borderColor: "var(--border-subtle)",
                    }}
                  />
                </div>

                <div>
                  <label
                    className="block text-xs font-bold uppercase tracking-wider mb-1.5"
                    style={{
                      color: "var(--text-muted)",
                      fontFamily: "var(--font-heading), sans-serif",
                    }}
                  >
                    Baseline Concepts You Already Know{" "}
                    <span className="font-normal lowercase">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={baselineGkInput}
                    onChange={(e) => setBaselineGkInput(e.target.value)}
                    placeholder="e.g. High-school biology, basic Python, HTTP"
                    className="w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none"
                    style={{
                      backgroundColor: "var(--bg-card)",
                      borderColor: "var(--border-subtle)",
                    }}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => void handleCopyStage1Prompt()}
                  className="w-full py-2.5 px-4 rounded-xl border font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                  style={{
                    backgroundColor: "var(--bg-card)",
                    borderColor: "var(--accent-curiosity)",
                    color: "var(--accent-curiosity)",
                    fontFamily: "var(--font-heading), sans-serif",
                  }}
                >
                  {stage1Copied ? (
                    <>
                      <Check className="w-4 h-4" />
                      Copied! Paste into ChatGPT / Gemini Web
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      2. Copy Stage 1 Blueprint Prompt
                    </>
                  )}
                </button>

                <div>
                  <label
                    className="block text-xs font-bold uppercase tracking-wider mb-1.5"
                    style={{
                      color: "var(--text-muted)",
                      fontFamily: "var(--font-heading), sans-serif",
                    }}
                  >
                    3. Paste LLM Blueprint JSON Output Here
                  </label>
                  <textarea
                    rows={6}
                    required
                    value={blueprintJsonInput}
                    onChange={(e) => setBlueprintJsonInput(e.target.value)}
                    placeholder='Paste the {"calibratedPersona": "...", "pathTitle": "...", "nodes": [...]} reply here...'
                    className="w-full p-3.5 rounded-xl border text-xs font-mono outline-none"
                    style={{
                      backgroundColor: "var(--bg-card)",
                      borderColor: "var(--border-subtle)",
                    }}
                  />
                </div>

                {stage1Error && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl border text-xs font-semibold"
                    style={{
                      borderColor: "var(--accent-curiosity)",
                      color: "var(--accent-curiosity)",
                    }}
                  >
                    {stage1Error}
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full py-3 px-4 rounded-xl font-bold text-sm text-white cursor-pointer"
                  style={{
                    backgroundColor: "var(--accent-curiosity)",
                    fontFamily: "var(--font-heading), sans-serif",
                  }}
                >
                  Build Prerequisite DAG &rarr;
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <button
              type="button"
              onClick={() => {
                setActivePathId(null);
                setOpenMenuNodeId(null);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer"
              style={{
                color: "var(--text-muted)",
                fontFamily: "var(--font-heading), sans-serif",
              }}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              All Paths
            </button>
            <h1
              className="text-xl font-extrabold tracking-tight leading-snug"
              style={{ fontFamily: "var(--font-heading), sans-serif" }}
            >
              {activePath.title}
            </h1>
            {activePath.calibratedPersona && (
              <p
                className="text-xs font-semibold mb-0"
                style={{ color: "var(--accent-curiosity)" }}
              >
                {activePath.calibratedPersona}
              </p>
            )}
          </div>

          <div
            className="inline-flex p-1 rounded-xl border shrink-0"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
              fontFamily: "var(--font-heading), sans-serif",
            }}
          >
            <button
              type="button"
              onClick={() => setViewMode("index")}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer"
              style={{
                backgroundColor:
                  viewMode === "index" ? "var(--bg-canvas)" : "transparent",
                color:
                  viewMode === "index"
                    ? "var(--accent-curiosity)"
                    : "var(--text-muted)",
              }}
            >
              <ListTree className="w-3.5 h-3.5" />
              Index
            </button>
            <button
              type="button"
              onClick={() => setViewMode("dag")}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer"
              style={{
                backgroundColor:
                  viewMode === "dag" ? "var(--bg-canvas)" : "transparent",
                color:
                  viewMode === "dag"
                    ? "var(--accent-curiosity)"
                    : "var(--text-muted)",
              }}
            >
              <Network className="w-3.5 h-3.5" />
              DAG
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {recentLikes.length > 0 && (
            <label
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer select-none"
              style={{
                backgroundColor: includeLikedTaste
                  ? "rgba(245, 158, 11, 0.12)"
                  : "var(--bg-card)",
                borderColor: includeLikedTaste
                  ? "#F59E0B"
                  : "var(--border-subtle)",
                color: includeLikedTaste ? "#F59E0B" : "var(--text-muted)",
                fontFamily: "var(--font-heading), sans-serif",
              }}
            >
              <input
                type="checkbox"
                checked={includeLikedTaste}
                onChange={(e) => setIncludeLikedTaste(e.target.checked)}
                className="accent-[#F59E0B]"
              />
              <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
              Attach {recentLikes.length} Like
              {recentLikes.length > 1 ? "s" : ""}
            </label>
          )}

          <button
            type="button"
            disabled={nextBatchNodes.length === 0}
            onClick={() => void handleCopyNextBatchPrompt()}
            className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-55 cursor-pointer disabled:cursor-not-allowed"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor:
                nextBatchNodes.length > 0
                  ? "var(--accent-curiosity)"
                  : "var(--accent-mastery)",
              color:
                nextBatchNodes.length > 0
                  ? "var(--accent-curiosity)"
                  : "var(--accent-mastery)",
              fontFamily: "var(--font-heading), sans-serif",
            }}
          >
            {stage2Copied ? (
              <>
                <Check className="w-3.5 h-3.5" />
                Prompt Copied!
              </>
            ) : nextBatchNodes.length > 0 ? (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy Next {nextBatchNodes.length} Prompt (
                {nextBatchNodes.map((n) => n.nodeKey).join(", ")})
              </>
            ) : (
              <>
                <Check className="w-3.5 h-3.5" />
                All Modules Hydrated
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setStage2Message(null);
              setPasteDrawerOpen(true);
            }}
            className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
            style={{
              backgroundColor: "var(--accent-curiosity)",
              fontFamily: "var(--font-heading), sans-serif",
            }}
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            Paste Modules
          </button>
        </div>
      </div>

      {actionToast && (
        <div
          role="status"
          className="px-3.5 py-2 rounded-xl border text-xs font-bold text-center"
          style={{
            backgroundColor: "var(--bg-card)",
            borderColor: "var(--accent-mastery)",
            color: "var(--accent-mastery)",
            fontFamily: "var(--font-heading), sans-serif",
          }}
        >
          {actionToast}
        </div>
      )}

      {viewMode === "index" ? (
        <div className="space-y-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {(
              [
                { id: "all", label: `All (${indexCounts.all})` },
                { id: "ready", label: `Ready to Read (${indexCounts.ready})` },
                {
                  id: "needs_prompt",
                  label: `Needs Prompt (${indexCounts.needs_prompt})`,
                },
                { id: "done", label: `Done (${indexCounts.done})` },
                {
                  id: "locked",
                  label: `Hydrated Locked (${indexCounts.locked})`,
                },
              ] as const
            ).map((pill) => {
              const active = indexFilter === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setIndexFilter(pill.id)}
                  className="px-3 py-1.5 rounded-xl border text-xs font-extrabold whitespace-nowrap cursor-pointer shrink-0"
                  style={{
                    backgroundColor: active
                      ? "var(--accent-curiosity)"
                      : "var(--bg-card)",
                    borderColor: active
                      ? "var(--accent-curiosity)"
                      : "var(--border-subtle)",
                    color: active ? "#FFFFFF" : "var(--text-muted)",
                    fontFamily: "var(--font-heading), sans-serif",
                  }}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>

          {filteredIndexNodes.length === 0 ? (
            <div
              className="rounded-2xl border p-6 text-center text-xs font-bold"
              style={{
                backgroundColor: "var(--bg-card)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-muted)",
              }}
            >
              No episodes match this filter right now.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredIndexNodes.map((node) => {
                const badge = getNodeBadge(node);
                const ep = episodeByNodeId.get(node.id);
                const isExpanded = expandedNodeId === node.id;
                const isMenuOpen = openMenuNodeId === node.id;
                const canMarkUnread =
                  node.status === "completed" ||
                  node.status === "skipped" ||
                  node.status === "in_progress";

                return (
                  <div
                    key={node.id}
                    className="rounded-2xl border p-4 space-y-3 relative"
                    style={{
                      backgroundColor: "var(--bg-card)",
                      borderColor: badge.dashed
                        ? "var(--accent-curiosity)"
                        : "var(--border-subtle)",
                      borderStyle: badge.dashed ? "dashed" : "solid",
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedNodeId((prev) =>
                            prev === node.id ? null : node.id
                          )
                        }
                        className="flex-1 text-left space-y-1 min-w-0 cursor-pointer"
                      >
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider">
                          <span
                            style={{
                              color: "var(--text-muted)",
                              fontFamily: "var(--font-heading), sans-serif",
                            }}
                          >
                            {node.nodeKey}
                          </span>
                          <span
                            className="px-2 py-0.5 rounded-md border"
                            style={{
                              backgroundColor: "var(--bg-canvas)",
                              borderColor: "var(--border-subtle)",
                              color: badge.color,
                              fontFamily: "var(--font-heading), sans-serif",
                            }}
                          >
                            {badge.label}
                          </span>
                          {ep && (
                            <span style={{ color: "var(--text-muted)" }}>
                              {ep.wordCount}w · {ep.questions?.length ?? 0}Q
                            </span>
                          )}
                        </div>

                        <div
                          className="text-sm sm:text-base font-extrabold leading-snug"
                          style={{
                            fontFamily: "var(--font-heading), sans-serif",
                          }}
                        >
                          {node.microTitle}
                        </div>
                      </button>

                      <div className="relative shrink-0">
                        <button
                          type="button"
                          aria-label={`Actions for ${node.nodeKey}`}
                          onClick={() =>
                            setOpenMenuNodeId((prev) =>
                              prev === node.id ? null : node.id
                            )
                          }
                          className="p-2 rounded-xl border cursor-pointer"
                          style={{
                            backgroundColor: "var(--bg-canvas)",
                            borderColor: "var(--border-subtle)",
                          }}
                        >
                          <MoreHorizontal className="w-4 h-4" />
                        </button>

                        {isMenuOpen && (
                          <div
                            className="absolute right-0 mt-1.5 w-56 rounded-2xl border p-1.5 shadow-xl z-40 space-y-1"
                            style={{
                              backgroundColor: "var(--bg-canvas)",
                              borderColor: "var(--border-subtle)",
                              fontFamily: "var(--font-heading), sans-serif",
                            }}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopySingleNodePrompt(node)
                              }
                              className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer"
                              style={{ backgroundColor: "var(--bg-card)" }}
                            >
                              <Copy className="w-3.5 h-3.5" />
                              Copy Prompt ({node.nodeKey})
                            </button>

                            {canMarkUnread && (
                              <button
                                type="button"
                                onClick={() => void handleMarkUnread(node)}
                                className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer"
                                style={{
                                  backgroundColor: "var(--bg-card)",
                                  color: "#F59E0B",
                                }}
                              >
                                <BookMarked className="w-3.5 h-3.5" />
                                Mark Unread (Reappear)
                              </button>
                            )}

                            {node.status !== "completed" &&
                              node.status !== "skipped" && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleMarkKnownOrSkip(node)
                                  }
                                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer"
                                  style={{
                                    backgroundColor: "var(--bg-card)",
                                    color: "var(--accent-mastery)",
                                  }}
                                >
                                  <FastForward className="w-3.5 h-3.5" />
                                  Mark Known / Skip
                                </button>
                              )}

                            {node.hasContent && (
                              <button
                                type="button"
                                onClick={() => void handleClearAndRepaste(node)}
                                className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer"
                                style={{
                                  backgroundColor: "var(--bg-card)",
                                  color: "var(--accent-curiosity)",
                                }}
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                Clear &amp; Re-Paste
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {isExpanded && (
                      <div
                        className="pt-3 border-t space-y-2 text-xs"
                        style={{ borderColor: "var(--border-subtle)" }}
                      >
                        <p
                          className="leading-relaxed mb-0"
                          style={{ color: "var(--text-muted)" }}
                        >
                          {node.coreConcept}
                        </p>
                        <div
                          className="p-2.5 rounded-xl border font-semibold"
                          style={{
                            backgroundColor: "var(--bg-canvas)",
                            borderColor: "var(--border-subtle)",
                          }}
                        >
                          {node.intrigueQuestion}
                        </div>
                        <div style={{ color: "var(--text-muted)" }}>
                          <strong>Prerequisites:</strong>{" "}
                          {node.prerequisites.length > 0
                            ? node.prerequisites.join(", ")
                            : "None (Root)"}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
          <DagGraphCanvas
            nodes={activePathNodes}
            selectedNodeId={selectedNode?.id ?? null}
            onSelectNode={(id) => setSelectedNodeId(id)}
          />

          {selectedNode && (
            <aside
              className="rounded-2xl border p-5 flex flex-col justify-between gap-4"
              style={{
                backgroundColor: "var(--bg-card)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider">
                  <span style={{ color: "var(--text-muted)" }}>
                    {selectedNode.nodeKey}
                  </span>
                  <span style={{ color: getNodeBadge(selectedNode).color }}>
                    {getNodeBadge(selectedNode).label}
                    {selectedEpisode ? ` · ${selectedEpisode.wordCount}w` : ""}
                  </span>
                </div>

                <h2
                  className="text-base font-extrabold leading-snug"
                  style={{ fontFamily: "var(--font-heading), sans-serif" }}
                >
                  {selectedNode.microTitle}
                </h2>

                <p
                  className="text-xs leading-relaxed"
                  style={{ color: "var(--text-muted)" }}
                >
                  {selectedNode.coreConcept}
                </p>

                <div
                  className="p-3 rounded-xl border text-xs"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-subtle)",
                  }}
                >
                  <div
                    className="font-bold uppercase tracking-wider mb-1 text-[10px]"
                    style={{ color: "var(--accent-curiosity)" }}
                  >
                    Curiosity Question
                  </div>
                  <div className="font-semibold">
                    {selectedNode.intrigueQuestion}
                  </div>
                </div>
              </div>

              <div
                className="space-y-2 pt-3 border-t"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <button
                  type="button"
                  onClick={() => void handleCopySingleNodePrompt(selectedNode)}
                  className="w-full py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-subtle)",
                    fontFamily: "var(--font-heading), sans-serif",
                  }}
                >
                  {singleNodeCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Copied Node Prompt
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy Prompt for {selectedNode.nodeKey} Only
                    </>
                  )}
                </button>

                {(selectedNode.status === "completed" ||
                  selectedNode.status === "skipped" ||
                  selectedNode.status === "in_progress") && (
                  <button
                    type="button"
                    onClick={() => void handleMarkUnread(selectedNode)}
                    className="w-full py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "#F59E0B",
                      color: "#F59E0B",
                      fontFamily: "var(--font-heading), sans-serif",
                    }}
                  >
                    <BookMarked className="w-3.5 h-3.5" />
                    Mark Unread (Reappear in Home &amp; Feed)
                  </button>
                )}

                {selectedNode.status !== "completed" &&
                  selectedNode.status !== "skipped" && (
                    <button
                      type="button"
                      onClick={() => void handleMarkKnownOrSkip(selectedNode)}
                      className="w-full py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                      style={{
                        backgroundColor: "var(--bg-canvas)",
                        borderColor: "var(--accent-mastery)",
                        color: "var(--accent-mastery)",
                        fontFamily: "var(--font-heading), sans-serif",
                      }}
                    >
                      <FastForward className="w-3.5 h-3.5" />
                      Mark Known / Skip (Unlock Children)
                    </button>
                  )}

                {selectedNode.hasContent && (
                  <button
                    type="button"
                    onClick={() => void handleClearAndRepaste(selectedNode)}
                    className="w-full py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--accent-curiosity)",
                      fontFamily: "var(--font-heading), sans-serif",
                    }}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Clear &amp; Re-Paste Module
                  </button>
                )}
              </div>
            </aside>
          )}
        </div>
      )}

      {pasteDrawerOpen && (
        <div
          onClick={() => setPasteDrawerOpen(false)}
          role="presentation"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4 cursor-pointer"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Paste Stage 2 Visual + Prose Modules"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-t-3xl sm:rounded-3xl border p-6 shadow-xl max-h-[90dvh] overflow-y-auto cursor-default space-y-4"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="flex items-center justify-between">
              <div>
                <h2
                  className="text-lg font-extrabold"
                  style={{ fontFamily: "var(--font-heading), sans-serif" }}
                >
                  Paste Visual + Deep-Dive Batch (Stage 2)
                </h2>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  Accepts `===NODE: key===` blocks with inline `:::visual`
                  diagrams and dynamic questions.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPasteDrawerOpen(false)}
                className="p-2 rounded-full border cursor-pointer"
                style={{
                  backgroundColor: "var(--bg-card)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handlePasteStage2Batch} className="space-y-4">
              <textarea
                rows={10}
                required
                value={stage2RawInput}
                onChange={(e) => setStage2RawInput(e.target.value)}
                placeholder="===NODE: ep_01===&#10;---GK---&#10;---BODY---&#10;Opening setup...&#10;:::visual&#10;{&quot;type&quot;:&quot;architecture_flow&quot;,...}&#10;:::&#10;### Sub-Heading..."
                className="w-full p-3.5 rounded-xl border text-xs font-mono outline-none"
                style={{
                  backgroundColor: "var(--bg-card)",
                  borderColor: "var(--border-subtle)",
                }}
              />

              {stage2Message && (
                <div
                  role="alert"
                  className="p-3 rounded-xl border text-xs font-bold"
                  style={{
                    borderColor:
                      stage2Message.type === "error"
                        ? "var(--accent-curiosity)"
                        : "var(--accent-mastery)",
                    color:
                      stage2Message.type === "error"
                        ? "var(--accent-curiosity)"
                        : "var(--accent-mastery)",
                  }}
                >
                  {stage2Message.text}
                </div>
              )}

              <button
                type="submit"
                className="w-full py-3 px-4 rounded-xl font-bold text-sm text-white cursor-pointer"
                style={{
                  backgroundColor: "var(--accent-curiosity)",
                  fontFamily: "var(--font-heading), sans-serif",
                }}
              >
                Parse &amp; Hydrate Modules
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
    </file>

    <file path="components/visuals/VisualRenderer.tsx" lines="174">
"use client";

import React, { useEffect, useState } from "react";
import { Maximize2, X, Layers } from "lucide-react";
import type { VisualSpec } from "@/lib/visual-schema";
import { ArchitectureFlowPlayer } from "@/components/visuals/ArchitectureFlowPlayer";
import { BeforeAfterTogglePlayer } from "@/components/visuals/BeforeAfterTogglePlayer";
import { SequenceTimelinePlayer } from "@/components/visuals/SequenceTimelinePlayer";
import { StateCellsInspector } from "@/components/visuals/StateCellsInspector";
import { InteractiveLabCard } from "@/components/visuals/InteractiveLabCard";
import { VisualCheatSheetCard } from "@/components/visuals/VisualCheatSheetCard";

interface VisualRendererProps {
  spec: VisualSpec;
}

function getTypeLabel(type: VisualSpec["type"]): string {
  switch (type) {
    case "architecture_flow":
      return "Animated Flow";
    case "before_after":
      return "Naive vs. Engineered";
    case "sequence_timeline":
      return "Sequence Waterfall";
    case "state_cells":
      return "State Inspector";
    case "interactive_lab":
      return "Interactive Lab";
    case "decision_matrix":
      return "Trade-Off Matrix";
  }
}

function renderVisualBody(spec: VisualSpec, compact: boolean): React.ReactNode {
  switch (spec.type) {
    case "architecture_flow":
      return <ArchitectureFlowPlayer spec={spec} compact={compact} />;
    case "before_after":
      return <BeforeAfterTogglePlayer spec={spec} compact={compact} />;
    case "sequence_timeline":
      return <SequenceTimelinePlayer spec={spec} />;
    case "state_cells":
      return <StateCellsInspector spec={spec} />;
    case "interactive_lab":
      return <InteractiveLabCard spec={spec} />;
    case "decision_matrix":
      return <VisualCheatSheetCard spec={spec} />;
  }
}

/**
 * Unified inline Visual Card with 1-tap `Focus` Fullscreen KodeKloud Modal
 * and strict `data-no-card-swipe="true"` touch isolation.
 */
export function VisualRenderer({ spec }: VisualRendererProps) {
  const [fullscreenOpen, setFullscreenOpen] = useState(false);

  useEffect(() => {
    if (!fullscreenOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setFullscreenOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [fullscreenOpen]);

  return (
    <>
      <section
        data-no-card-swipe="true"
        className="my-7 rounded-2xl border p-4 sm:p-5 space-y-3.5"
        style={{
          backgroundColor: "var(--bg-canvas)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5 min-w-0">
            <div
              className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider"
              style={{
                color: "var(--accent-curiosity)",
                fontFamily: "var(--font-heading), sans-serif",
              }}
            >
              <Layers className="w-3 h-3" />
              {getTypeLabel(spec.type)}
            </div>
            <h4
              className="text-sm sm:text-base font-extrabold leading-snug"
              style={{ fontFamily: "var(--font-heading), sans-serif" }}
            >
              {spec.title}
            </h4>
          </div>

          <button
            type="button"
            onClick={() => setFullscreenOpen(true)}
            aria-label={`Expand ${spec.title} fullscreen`}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold shrink-0 cursor-pointer"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-muted)",
              fontFamily: "var(--font-heading), sans-serif",
            }}
          >
            <Maximize2 className="w-3 h-3" />
            Focus
          </button>
        </div>

        {renderVisualBody(spec, true)}
      </section>

      {fullscreenOpen && (
        <div
          data-no-card-swipe="true"
          onClick={() => setFullscreenOpen(false)}
          role="presentation"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-6 cursor-pointer"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={spec.title}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl max-h-[92dvh] overflow-y-auto rounded-3xl border p-5 sm:p-7 shadow-2xl space-y-4 cursor-default"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div
                  className="text-[11px] font-extrabold uppercase tracking-wider"
                  style={{
                    color: "var(--accent-curiosity)",
                    fontFamily: "var(--font-heading), sans-serif",
                  }}
                >
                  {getTypeLabel(spec.type)} · Focus Mode
                </div>
                <h3
                  className="text-lg sm:text-xl font-extrabold leading-snug mt-0.5"
                  style={{ fontFamily: "var(--font-heading), sans-serif" }}
                >
                  {spec.title}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setFullscreenOpen(false)}
                aria-label="Close fullscreen visual"
                className="p-2 rounded-full border cursor-pointer"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {renderVisualBody(spec, false)}
          </div>
        </div>
      )}
    </>
  );
}
    </file>
  </requested_files>
</execution_report>
