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
import {
  renderInlineBold,
  RichMarkdownBlocks,
  StoryParagraphBlock,
} from "@/components/TranceReader";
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
          <div className="px-3 sm:px-5 pt-6 pb-20 max-w-3xl mx-auto">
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
                          {item.heading && (
                            <h3>{renderInlineBold(item.heading)}</h3>
                          )}
                          {item.paragraphs.map((p) => (
                            <StoryParagraphBlock
                              key={p.paragraphIndex}
                              text={p.text}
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