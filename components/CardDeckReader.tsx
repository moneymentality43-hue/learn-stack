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
import {
  renderInlineBold,
  RichMarkdownBlocks,
  StoryParagraphBlock,
} from "@/components/TranceReader";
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
  const [stampBanner, setStampBanner] = useState<{
    label: string;
    sublabel: string;
  } | null>(null);

  const advancingRef = useRef(false);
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
    if (moduleMastered || advancingRef.current) return;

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

    const commitTransition = () => {
      advancingRef.current = false;
      setStampBanner(null);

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
    };

    if (stage === "content") {
      advancingRef.current = true;
      setStampBanner(
        transition.completesNode
          ? {
              label: "Module Mastered",
              sublabel: `${node.nodeKey} · ${node.microTitle}`,
            }
          : {
              label: "Concept Read",
              sublabel: `${questions.length} practice card${
                questions.length > 1 ? "s" : ""
              } unlocked`,
            }
      );
      setTimeout(commitTransition, 650);
      return;
    }

    commitTransition();
  }, [
    moduleMastered,
    stageGate,
    flashGateHint,
    stage,
    questionIndex,
    questions.length,
    node.nodeKey,
    node.microTitle,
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
                backgroundColor:
                  moduleMastered || Boolean(stampBanner)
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
              const completedPill =
                moduleMastered ||
                STAGE_ORDER[pill.id] < STAGE_ORDER[maxUnlockedStage];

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
                  className="px-2.5 py-1 rounded-lg text-[11px] font-extrabold whitespace-nowrap inline-flex items-center gap-1 transition-colors disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  style={{
                    backgroundColor: active
                      ? "var(--bg-canvas)"
                      : "transparent",
                    color: active
                      ? "var(--accent-curiosity)"
                      : completedPill
                        ? "var(--accent-mastery)"
                        : "var(--text-muted)",
                  }}
                >
                  {completedPill && (
                    <CheckCircle2
                      className="w-3 h-3 shrink-0"
                      style={{ color: "var(--accent-mastery)" }}
                    />
                  )}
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
          <div className="px-3 sm:px-5 pt-6 pb-20 max-w-3xl mx-auto">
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
                                ...(item.heading
                                  ? [`### ${item.heading}`]
                                  : []),
                                ...item.paragraphs.map((p) => p.text),
                              ].join("\n\n"),
                            })
                          }
                          className="px-2 py-1 -mx-2"
                        >
                          {item.heading && (
                            <h3>{renderInlineBold(item.heading)}</h3>
                          )}
                          {item.paragraphs.map((p) => (
                            <StoryParagraphBlock
                              key={p.paragraphIndex}
                              text={p.text}
                              paragraphIndex={p.paragraphIndex}
                            />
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
                            <div className="text-base font-medium leading-relaxed">
                              <RichMarkdownBlocks text={episode.twistCallout} />
                            </div>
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
                  const isConceptRead =
                    !isDone &&
                    item.hasContent &&
                    item.status === "in_progress" &&
                    getNodeStage(item) === "questions";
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
                      {isDone || isConceptRead ? (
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
                          style={{
                            color: isConceptRead
                              ? "var(--accent-mastery)"
                              : "var(--text-muted)",
                          }}
                        >
                          {isDone
                            ? item.status === "skipped"
                              ? "Skipped (Known)"
                              : "Completed"
                            : item.status === "locked"
                              ? `Needs: ${item.prerequisites.join(", ")}`
                              : item.hasContent
                                ? isConceptRead
                                  ? "Concept Read · Practice Pending"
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