"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Zap,
  RotateCw,
  ChevronDown,
  Sparkles,
  CheckCircle2,
  ArrowDown,
} from "lucide-react";
import type { PublicUser } from "@/lib/auth-service";
import {
  db,
  recomputePathUnlocks,
  type LocalConceptNode,
  type LocalEpisode,
  type LocalPath,
} from "@/lib/db";
import {
  buildInterleavedFeedQueue,
  pickNextHookAfterSkip,
  type FeedQueueItem,
} from "@/lib/feed-engine";
import {
  computeThreeSegmentProgress,
  evaluateImplicitScrollCompletion,
  parseStoryBlocks,
} from "@/lib/reader-engine";
import { enqueueSyncMutations } from "@/lib/sync-client";
import { renderInlineBold } from "@/components/TranceReader";

interface FeedStreamProps {
  user: PublicUser;
  onOpenPlanStudio: () => void;
}

interface FeedChapterSurfaceProps {
  currentItem: FeedQueueItem;
  episode: LocalEpisode;
  nextCandidate: FeedQueueItem | null;
  feedQAEnabled: boolean;
  onToggleFeedQA: () => void;
  onSkipHook: () => void;
  skipToast: string | null;
  onAdvanceToNode: (nodeId: string) => void;
  onOpenPlanStudio: () => void;
}

function FeedChapterSurface({
  currentItem,
  episode,
  nextCandidate,
  feedQAEnabled,
  onToggleFeedQA,
  onSkipHook,
  skipToast,
  onAdvanceToNode,
  onOpenPlanStudio,
}: FeedChapterSurfaceProps) {
  const { path, node } = currentItem;
  const [gkOpen, setGkOpen] = useState(false);
  const [scrollRatio, setScrollRatio] = useState(0);
  const [dwellSeconds, setDwellSeconds] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [completedNow, setCompletedNow] = useState(false);

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const completingRef = useRef(false);

  const blocks = useMemo(
    () => parseStoryBlocks(episode.bodyMarkdown),
    [episode.bodyMarkdown]
  );

  const totalParagraphs = useMemo(
    () => blocks.filter((b) => b.type === "paragraph").length,
    [blocks]
  );

  const twistInsertParagraphIdx = useMemo(
    () => Math.max(1, Math.floor(totalParagraphs * 0.65)),
    [totalParagraphs]
  );

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && !document.hidden) {
        setDwellSeconds((prev) => prev + 1);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    function handleScroll() {
      const y = window.scrollY;
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      const ratio = docHeight > 0 ? Math.min(1, Math.max(0, y / docHeight)) : 1;
      setScrollRatio(ratio);
    }

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const markCompletedInFeed = useCallback(async () => {
    if (completingRef.current || completedNow) return;
    completingRef.current = true;

    const now = new Date().toISOString();
    const completedNode: LocalConceptNode = {
      ...node,
      status: "completed",
      lastParagraphIndex: 0,
      updatedAt: now,
    };

    await db.conceptNodes.put(completedNode);
    const newlyUnlocked = await recomputePathUnlocks(path.id);
    const updatedPath: LocalPath = {
      ...path,
      lastActiveNodeId: null,
      updatedAt: now,
    };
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
        entityId: completedNode.id,
        action: "upsert",
        payload: completedNode,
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

    setCompletedNow(true);
  }, [completedNow, node, path]);

  const hasValidCheck =
    Boolean(episode.closingCheck) &&
    (episode.closingCheck?.options.length ?? 0) >= 2;
  const effectiveQA = feedQAEnabled && hasValidCheck;

  const implicitState = evaluateImplicitScrollCompletion({
    enableClosingQA: effectiveQA,
    scrollProgressRatio: scrollRatio,
    dwellSeconds,
    alreadyCompleted: completedNow,
  });

  useEffect(() => {
    if (implicitState.shouldAutoComplete) {
      void markCompletedInFeed();
    }
  }, [implicitState.shouldAutoComplete, markCompletedInFeed]);

  // UC-2: Horizontal touch swipe on the Intrigue Header swaps hooks in <0.5s
  function handleTouchStart(e: React.TouchEvent) {
    const touch = e.touches.item(0);
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  }

  function handleTouchEnd(e: React.TouchEvent) {
    const start = touchStartRef.current;
    const touch = e.changedTouches.item(0);
    touchStartRef.current = null;
    if (!start || !touch) return;

    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (Math.abs(deltaX) > 55 && Math.abs(deltaX) > Math.abs(deltaY) * 1.4) {
      onSkipHook();
    }
  }

  const [seg1, seg2, seg3] = computeThreeSegmentProgress(scrollRatio);

  return (
    <div className="min-h-dvh pb-28">
      {/* 3-Segment 2px Top Progress Thread */}
      <div className="fixed top-0 left-0 right-0 z-50 grid grid-cols-3 gap-1 px-0.5 bg-transparent pointer-events-none">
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
                backgroundColor: completedNow
                  ? "var(--accent-mastery)"
                  : "var(--accent-curiosity)",
              }}
            />
          </div>
        ))}
      </div>

      {/* UC-4 & UC-2: Minimal Floating Control Strip (Skip Hook + Q&A Pill) */}
      <div className="story-reader pt-4">
        <div className="flex items-center justify-between gap-2 mb-4">
          <button
            type="button"
            onClick={onSkipHook}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-bold cursor-pointer transition-transform active:scale-95"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
              fontFamily: "var(--font-heading), sans-serif",
            }}
          >
            <RotateCw
              className="w-3.5 h-3.5"
              style={{ color: "var(--accent-curiosity)" }}
            />
            Skip Hook
          </button>

          <button
            type="button"
            onClick={onToggleFeedQA}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-bold cursor-pointer"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: feedQAEnabled
                ? "var(--accent-mastery)"
                : "var(--border-subtle)",
              color: feedQAEnabled
                ? "var(--accent-mastery)"
                : "var(--text-muted)",
              fontFamily: "var(--font-heading), sans-serif",
            }}
          >
            Closing Q&amp;A: {feedQAEnabled ? "ON" : "OFF"}
          </button>
        </div>

        {skipToast && (
          <div
            role="status"
            className="mb-4 px-3.5 py-2 rounded-xl border text-xs font-bold text-center"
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

        {/* UC-1 & UC-2: Full-Attention Pre-Read Intrigue Doorway Card (Swipe Left/Right Enabled) */}
        <div
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="min-h-[62dvh] flex flex-col justify-between rounded-3xl border p-6 sm:p-8 mb-10"
          style={{
            backgroundColor: "var(--bg-card)",
            borderColor: "var(--border-subtle)",
          }}
        >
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

          <div className="my-8 space-y-4">
            <p
              className="text-2xl sm:text-3xl font-extrabold leading-snug mb-0"
              style={{ fontFamily: "var(--font-heading), sans-serif" }}
            >
              {node.intrigueQuestion}
            </p>
            <p
              className="text-sm font-semibold mb-0"
              style={{ color: "var(--text-muted)" }}
            >
              {node.microTitle}
            </p>

            {/* Optional gkNotes Pills */}
            {episode.gkNotes.length > 0 && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setGkOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-bold cursor-pointer"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-subtle)",
                    fontFamily: "var(--font-heading), sans-serif",
                  }}
                >
                  <Sparkles
                    className="w-3.5 h-3.5"
                    style={{ color: "var(--accent-curiosity)" }}
                  />
                  {episode.gkNotes.length} Quick Prerequisite
                  {episode.gkNotes.length > 1 ? "s" : ""}
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${
                      gkOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {gkOpen && (
                  <ul
                    className="mt-2.5 p-3.5 rounded-xl border space-y-2 text-sm"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-subtle)",
                    }}
                  >
                    {episode.gkNotes.map((note, idx) => (
                      <li key={idx} className="leading-snug">
                        {renderInlineBold(note)}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <div
            className="flex items-center justify-between text-xs font-bold pt-4 border-t"
            style={{
              borderColor: "var(--border-subtle)",
              color: "var(--text-muted)",
              fontFamily: "var(--font-heading), sans-serif",
            }}
          >
            <span>Scroll down to enter story</span>
            <span>Swipe left/right to skip hook</span>
          </div>
        </div>

        {/* UC-3: Seamless Melt-In Light-Novel Prose + Twist */}
        {blocks.map((block, idx) => {
          if (block.type === "heading") {
            return <h3 key={`fh-${idx}`}>{block.text}</h3>;
          }

          const showTwistAfter =
            Boolean(episode.twistCallout) &&
            block.paragraphIndex === twistInsertParagraphIdx;

          return (
            <React.Fragment key={`fp-${block.paragraphIndex}`}>
              <p>{renderInlineBold(block.text)}</p>

              {showTwistAfter && episode.twistCallout && (
                <aside
                  className="my-7 p-4 rounded-2xl border-l-4"
                  style={{
                    backgroundColor: "var(--bg-card)",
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
                    {(episode.twistType || "Plot Twist").replace(/_/g, " ")}
                  </div>
                  <p className="text-base font-medium mb-0 leading-relaxed">
                    {renderInlineBold(episode.twistCallout)}
                  </p>
                </aside>
              )}
            </React.Fragment>
          );
        })}

        {/* Bottom Chaining / Inline Next Intrigue Hook */}
        <section
          className="mt-12 pt-8 border-t space-y-5"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          {effectiveQA && episode.closingCheck && (
            <div
              className="rounded-2xl border p-5 space-y-3.5"
              style={{
                backgroundColor: "var(--bg-card)",
                borderColor: completedNow
                  ? "var(--accent-mastery)"
                  : "var(--border-subtle)",
              }}
            >
              <div
                className="text-xs font-extrabold uppercase tracking-wider"
                style={{
                  color: completedNow
                    ? "var(--accent-mastery)"
                    : "var(--accent-curiosity)",
                  fontFamily: "var(--font-heading), sans-serif",
                }}
              >
                Quick Recall Check
              </div>
              <p className="text-base font-bold mb-2 leading-snug">
                {episode.closingCheck.question}
              </p>

              <div className="space-y-2">
                {episode.closingCheck.options.map((opt, idx) => {
                  const isPicked = selectedOption === idx;
                  const isCorrect = idx === episode.closingCheck?.correctIndex;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setSelectedOption(idx);
                        if (isCorrect) {
                          void markCompletedInFeed();
                        }
                      }}
                      className="w-full text-left px-4 py-3 rounded-xl border text-sm font-semibold cursor-pointer"
                      style={{
                        backgroundColor: "var(--bg-canvas)",
                        borderColor:
                          isPicked && isCorrect
                            ? "var(--accent-mastery)"
                            : isPicked
                              ? "var(--accent-curiosity)"
                              : "var(--border-subtle)",
                      }}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {!effectiveQA &&
            !completedNow &&
            implicitState.showManualFastSkimPrompt && (
              <div
                className="rounded-2xl border p-4 text-center space-y-2.5"
                style={{
                  backgroundColor: "var(--bg-card)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <p
                  className="text-xs mb-0"
                  style={{ color: "var(--text-muted)" }}
                >
                  Scrolled fast—confirm mastery to unlock downstream topics:
                </p>
                <button
                  type="button"
                  onClick={() => void markCompletedInFeed()}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer"
                  style={{
                    backgroundColor: "var(--accent-mastery)",
                    fontFamily: "var(--font-heading), sans-serif",
                  }}
                >
                  Complete &amp; Unlock Children
                </button>
              </div>
            )}

          {/* Inline Next Shuffled Mystery Card */}
          {nextCandidate ? (
            <div
              onClick={() => {
                if (completedNow || !effectiveQA) {
                  onAdvanceToNode(nextCandidate.node.id);
                }
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (completedNow || !effectiveQA)) {
                  onAdvanceToNode(nextCandidate.node.id);
                }
              }}
              className="rounded-3xl border p-6 space-y-3 cursor-pointer transition-all hover:shadow-sm"
              style={{
                backgroundColor: "var(--bg-card)",
                borderColor: completedNow
                  ? "var(--accent-mastery)"
                  : "var(--accent-curiosity)",
              }}
            >
              <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-wider">
                <span
                  className="inline-flex items-center gap-1.5"
                  style={{
                    color: completedNow
                      ? "var(--accent-mastery)"
                      : "var(--accent-curiosity)",
                    fontFamily: "var(--font-heading), sans-serif",
                  }}
                >
                  {completedNow && <CheckCircle2 className="w-4 h-4" />}
                  Next Up · {nextCandidate.path.title}
                </span>
                <ArrowDown
                  className="w-4 h-4"
                  style={{ color: "var(--accent-curiosity)" }}
                />
              </div>

              <p
                className="text-lg font-extrabold mb-0 leading-snug"
                style={{ fontFamily: "var(--font-heading), sans-serif" }}
              >
                {nextCandidate.node.intrigueQuestion}
              </p>

              <div
                className="text-xs font-bold"
                style={{
                  color: "var(--accent-curiosity)",
                  fontFamily: "var(--font-heading), sans-serif",
                }}
              >
                Tap to flow straight into {nextCandidate.node.microTitle} &rarr;
              </div>
            </div>
          ) : completedNow ? (
            <div
              className="rounded-2xl border p-6 text-center space-y-3"
              style={{
                backgroundColor: "var(--bg-card)",
                borderColor: "var(--accent-mastery)",
              }}
            >
              <CheckCircle2
                className="w-7 h-7 mx-auto"
                style={{ color: "var(--accent-mastery)" }}
              />
              <div
                className="text-base font-extrabold"
                style={{ fontFamily: "var(--font-heading), sans-serif" }}
              >
                Stream Complete!
              </div>
              <button
                type="button"
                onClick={onOpenPlanStudio}
                className="px-5 py-2.5 rounded-xl font-bold text-xs text-white cursor-pointer"
                style={{
                  backgroundColor: "var(--accent-curiosity)",
                  fontFamily: "var(--font-heading), sans-serif",
                }}
              >
                Refuel Next 3 Chapters in Plan &rarr;
              </button>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}

export function FeedStream({ user, onOpenPlanStudio }: FeedStreamProps) {
  // UC-3 & UC-4: Closing Q&A defaults to OFF inside Feed for unbroken scrolling
  const [feedQAEnabled, setFeedQAEnabled] = useState(false);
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

  const currentItem = useMemo(() => {
    if (queue.length === 0) return null;
    if (focusedNodeId) {
      const found = queue.find((item) => item.node.id === focusedNodeId);
      if (found) return found;
    }
    return queue.at(0) ?? null;
  }, [queue, focusedNodeId]);

  const currentEpisode = useLiveQuery(
    async () =>
      currentItem ? ((await db.episodes.get(currentItem.node.id)) ?? null) : null,
    [currentItem?.node.id],
    null as LocalEpisode | null
  );

  const nextCandidate = useMemo(() => {
    if (!currentItem || queue.length <= 1) return null;
    const { next } = pickNextHookAfterSkip({
      queue,
      currentNodeId: currentItem.node.id,
    });
    return next && next.node.id !== currentItem.node.id ? next : null;
  }, [queue, currentItem]);

  function handleSkipHook() {
    const { next, onlyOneAvailable } = pickNextHookAfterSkip({
      queue,
      currentNodeId: currentItem?.node.id ?? null,
    });

    if (onlyOneAvailable) {
      setSkipToast("Only 1 unlocked chapter ready right now.");
      setTimeout(() => setSkipToast(null), 2200);
      return;
    }

    if (next) {
      setSkipToast(null);
      setFocusedNodeId(next.node.id);
    }
  }

  // EC-3: Rewarding "All Caught Up" card when 0 Ready chapters exist across unpaused Paths
  if (queue.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-5 pt-10">
        <div
          className="rounded-3xl border p-8 text-center space-y-4"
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
            All Caught Up Across Active Paths
          </h2>
          <p className="text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
            Every hydrated chapter in your unpaused Learning Paths has been
            completed (or no chapters have been pasted yet). Generate your next
            3-chapter Light-Novel batch in Plan Studio!
          </p>
          <button
            type="button"
            onClick={onOpenPlanStudio}
            className="px-5 py-3 rounded-xl font-bold text-sm text-white cursor-pointer"
            style={{
              backgroundColor: "var(--accent-curiosity)",
              fontFamily: "var(--font-heading), sans-serif",
            }}
          >
            All Caught Up — Refuel Next 3 Chapters in Plan &rarr;
          </button>
        </div>
      </div>
    );
  }

  if (!currentItem || !currentEpisode) {
    return <div className="min-h-dvh" />;
  }

  return (
    <FeedChapterSurface
      key={currentItem.node.id}
      currentItem={currentItem}
      episode={currentEpisode}
      nextCandidate={nextCandidate}
      feedQAEnabled={feedQAEnabled}
      onToggleFeedQA={() => setFeedQAEnabled((prev) => !prev)}
      onSkipHook={handleSkipHook}
      skipToast={skipToast}
      onAdvanceToNode={(nextId) => setFocusedNodeId(nextId)}
      onOpenPlanStudio={onOpenPlanStudio}
    />
  );
}