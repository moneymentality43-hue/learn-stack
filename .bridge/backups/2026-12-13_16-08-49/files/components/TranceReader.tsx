"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Menu,
  X,
  ChevronDown,
  Sparkles,
  CheckCircle2,
  CircleDot,
  Lock,
  RotateCcw,
  ArrowRight,
  Zap,
} from "lucide-react";
import {
  db,
  recomputePathUnlocks,
  type LocalConceptNode,
  type LocalEpisode,
  type LocalPath,
} from "@/lib/db";
import {
  computeThreeSegmentProgress,
  evaluateImplicitScrollCompletion,
  parseStoryBlocks,
} from "@/lib/reader-engine";
import { computeNextNavVisibility } from "@/lib/preferences";
import {
  createScrollProgressSyncer,
  enqueueSyncMutations,
} from "@/lib/sync-client";

interface TranceReaderProps {
  path: LocalPath;
  node: LocalConceptNode;
  episode: LocalEpisode;
  allPathNodes: LocalConceptNode[];
  unlockedReadySiblings: LocalConceptNode[];
  enableClosingQA: boolean;
  onToggleClosingQA: (enabled: boolean) => void;
  onSelectNode: (nodeId: string) => void;
  onBackToHome: () => void;
  onGoToPlanForRefuel: () => void;
}

export function renderInlineBold(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-bold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function TranceReader({
  path,
  node,
  episode,
  allPathNodes,
  unlockedReadySiblings,
  enableClosingQA,
  onToggleClosingQA,
  onSelectNode,
  onBackToHome,
  onGoToPlanForRefuel,
}: TranceReaderProps) {
  const [headerVisible, setHeaderVisible] = useState(true);
  const [gkOpen, setGkOpen] = useState(false);
  const [branchMenuOpen, setBranchMenuOpen] = useState(false);
  const [checklistOpen, setChecklistOpen] = useState(false);
  const [scrollRatio, setScrollRatio] = useState(0);
  const [dwellSeconds, setDwellSeconds] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [completedNow, setCompletedNow] = useState(
    () => node.status === "completed" || node.status === "skipped"
  );

  const articleRef = useRef<HTMLElement | null>(null);
  const initialRestoreDoneRef = useRef<string | null>(null);
  const directionAnchorYRef = useRef(0);
  const prevScrollYRef = useRef(0);
  const lastDirectionRef = useRef<"up" | "down" | null>(null);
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

  // CRITICAL: Restore saved scroll position STRICTLY ONCE when opening a nodeId.
  // Subsequent Dexie updates to `node.lastParagraphIndex` every 500ms MUST NEVER
  // re-run scrollIntoView while the user is actively reading!
  useEffect(() => {
    if (initialRestoreDoneRef.current === node.id) {
      return;
    }
    initialRestoreDoneRef.current = node.id;

    if (node.status === "unlocked") {
      const now = new Date().toISOString();
      const updatedNode: LocalConceptNode = {
        ...node,
        status: "in_progress",
        updatedAt: now,
      };
      const updatedPath: LocalPath = {
        ...path,
        lastActiveNodeId: node.id,
        updatedAt: now,
      };
      void db.conceptNodes.put(updatedNode);
      void db.paths.put(updatedPath);
      void enqueueSyncMutations([
        {
          entityType: "node",
          entityId: updatedNode.id,
          action: "upsert",
          payload: updatedNode,
          updatedAt: now,
        },
        {
          entityType: "path",
          entityId: updatedPath.id,
          action: "upsert",
          payload: updatedPath,
          updatedAt: now,
        },
      ]);
    }

    const savedParagraphIdx = node.lastParagraphIndex;
    const timer = setTimeout(() => {
      if (savedParagraphIdx > 0 && articleRef.current) {
        const targetEl = articleRef.current.querySelector(
          `[data-paragraph-index="${savedParagraphIdx}"]`
        );
        if (targetEl && "scrollIntoView" in targetEl) {
          targetEl.scrollIntoView({
            behavior: "instant" as ScrollBehavior,
            block: "start",
          });
          const settledY = window.scrollY;
          prevScrollYRef.current = settledY;
          directionAnchorYRef.current = settledY;
          return;
        }
      }
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      prevScrollYRef.current = 0;
      directionAnchorYRef.current = 0;
    }, 50);

    return () => clearTimeout(timer);
  }, [node, path]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && !document.hidden) {
        setDwellSeconds((prev) => prev + 1);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, []);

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

  // Cumulative anchor-based scroll tracking (prevents finger-lift micro-jitter popups)
  useEffect(() => {
    function handleScroll() {
      const y = Math.max(0, window.scrollY);
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const ratio = maxScroll > 0 ? Math.min(1, Math.max(0, y / maxScroll)) : 1;
      setScrollRatio(ratio);

      const frameDelta = y - prevScrollYRef.current;
      if (frameDelta > 0 && lastDirectionRef.current !== "down") {
        lastDirectionRef.current = "down";
        directionAnchorYRef.current = prevScrollYRef.current;
      } else if (frameDelta < 0 && lastDirectionRef.current !== "up") {
        lastDirectionRef.current = "up";
        directionAnchorYRef.current = prevScrollYRef.current;
      }
      prevScrollYRef.current = y;

      setHeaderVisible((prevVisible) => {
        const nextVisible = computeNextNavVisibility({
          previousScrollY: directionAnchorYRef.current,
          currentScrollY: y,
          currentlyVisible: prevVisible,
          maxScrollY: maxScroll,
        });
        if (!nextVisible && prevVisible) {
          setBranchMenuOpen(false);
        }
        return nextVisible;
      });

      if (articleRef.current) {
        const paragraphs = articleRef.current.querySelectorAll(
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

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [node.id, progressSyncer]);

  const markLessonCompleted = useCallback(async () => {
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
  const effectiveQAEnabled = enableClosingQA && hasValidCheck;

  const implicitState = evaluateImplicitScrollCompletion({
    enableClosingQA: effectiveQAEnabled,
    scrollProgressRatio: scrollRatio,
    dwellSeconds,
    alreadyCompleted: completedNow,
  });

  useEffect(() => {
    if (implicitState.shouldAutoComplete) {
      void markLessonCompleted();
    }
  }, [implicitState.shouldAutoComplete, markLessonCompleted]);

  async function handleClearCurrentChapter() {
    const now = new Date().toISOString();
    const resetNode: LocalConceptNode = {
      ...node,
      hasContent: false,
      lastParagraphIndex: 0,
      status: "unlocked",
      updatedAt: now,
    };
    await db.transaction("rw", db.episodes, db.conceptNodes, async () => {
      await db.episodes.delete(node.id);
      await db.conceptNodes.put(resetNode);
    });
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

  const [seg1, seg2, seg3] = computeThreeSegmentProgress(scrollRatio);
  const siblingPosition =
    unlockedReadySiblings.findIndex((s) => s.id === node.id) + 1;

  return (
    <div className="min-h-dvh pb-28">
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

      <header
        className={`sticky top-0.5 z-40 border-b backdrop-blur-md px-4 py-3 transition-transform duration-300 ${
          headerVisible ? "translate-y-0" : "-translate-y-full"
        }`}
        style={{
          backgroundColor:
            "color-mix(in srgb, var(--bg-canvas) 90%, transparent)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-1.5 text-xs font-bold py-1.5 px-2.5 rounded-xl border cursor-pointer"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
              fontFamily: "var(--font-heading), sans-serif",
            }}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Home
          </button>

          {unlockedReadySiblings.length > 1 ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setBranchMenuOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-bold py-1.5 px-3 rounded-xl border cursor-pointer"
                style={{
                  backgroundColor: "var(--bg-card)",
                  borderColor: "var(--accent-curiosity)",
                  color: "var(--accent-curiosity)",
                  fontFamily: "var(--font-heading), sans-serif",
                }}
              >
                {siblingPosition || 1} of {unlockedReadySiblings.length} Unlocked
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {branchMenuOpen && (
                <div
                  className="absolute left-1/2 -translate-x-1/2 mt-2 w-64 rounded-2xl border p-2 shadow-xl z-50 space-y-1"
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
                          sib.id === node.id ? "var(--bg-card)" : "transparent",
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
          ) : (
            <span
              className="text-xs font-bold truncate max-w-[180px]"
              style={{
                color: "var(--text-muted)",
                fontFamily: "var(--font-heading), sans-serif",
              }}
            >
              {path.title}
            </span>
          )}

          <button
            type="button"
            aria-label="Open Path Checklist Menu"
            onClick={() => setChecklistOpen(true)}
            className="inline-flex items-center gap-1.5 text-xs font-bold py-1.5 px-2.5 rounded-xl border cursor-pointer"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
              fontFamily: "var(--font-heading), sans-serif",
            }}
          >
            <Menu className="w-4 h-4" />
          </button>
        </div>
      </header>

      <article ref={articleRef} className="story-reader pt-7">
        <div
          className="rounded-2xl border p-5 mb-8 space-y-3"
          style={{
            backgroundColor: "var(--bg-card)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div
            className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider"
            style={{ fontFamily: "var(--font-heading), sans-serif" }}
          >
            <span style={{ color: "var(--accent-curiosity)" }}>
              {path.title} · {node.nodeKey}
            </span>
            {completedNow && (
              <span style={{ color: "var(--accent-mastery)" }}>Mastered</span>
            )}
          </div>

          <h1
            className="text-2xl font-extrabold leading-tight"
            style={{ fontFamily: "var(--font-heading), sans-serif" }}
          >
            {node.microTitle}
          </h1>

          <div
            className="pt-2 border-t"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <div
              className="text-[11px] font-bold uppercase tracking-wider mb-1 flex items-center gap-1"
              style={{
                color: "var(--accent-curiosity)",
                fontFamily: "var(--font-heading), sans-serif",
              }}
            >
              <Zap className="w-3.5 h-3.5" />
              Core Question
            </div>
            <p className="text-base font-bold mb-0 leading-snug">
              {node.intrigueQuestion}
            </p>
          </div>

          {episode.gkNotes.length > 0 && (
            <div className="pt-1">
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
                {episode.gkNotes.length} Prerequisite Note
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

        {blocks.map((block, idx) => {
          if (block.type === "heading") {
            return <h3 key={`h-${idx}`}>{block.text}</h3>;
          }

          const showTwistAfterThis =
            Boolean(episode.twistCallout) &&
            block.paragraphIndex === twistInsertParagraphIdx;

          return (
            <React.Fragment key={`p-${block.paragraphIndex}`}>
              <p data-paragraph-index={block.paragraphIndex}>
                {renderInlineBold(block.text)}
              </p>

              {showTwistAfterThis && episode.twistCallout && (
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
                    {(episode.twistType || "Expert Insight").replace(/_/g, " ")}
                  </div>
                  <p className="text-base font-medium mb-0 leading-relaxed">
                    {renderInlineBold(episode.twistCallout)}
                  </p>
                </aside>
              )}
            </React.Fragment>
          );
        })}

        <section
          className="mt-10 pt-6 border-t space-y-4"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          {effectiveQAEnabled && episode.closingCheck && (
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
                Concept Verification Check
              </div>
              <p className="text-base font-bold mb-2 leading-snug">
                {episode.closingCheck.question}
              </p>

              <div className="space-y-2">
                {episode.closingCheck.options.map((opt, idx) => {
                  const isPicked = selectedOption === idx;
                  const isCorrect = idx === episode.closingCheck?.correctIndex;

                  let borderCol = "var(--border-subtle)";
                  if (isPicked && isCorrect) {
                    borderCol = "var(--accent-mastery)";
                  } else if (isPicked && !isCorrect) {
                    borderCol = "var(--accent-curiosity)";
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setSelectedOption(idx);
                        if (isCorrect) {
                          void markLessonCompleted();
                        }
                      }}
                      className="w-full text-left px-4 py-3 rounded-xl border text-sm font-semibold cursor-pointer transition-all"
                      style={{
                        backgroundColor: "var(--bg-canvas)",
                        borderColor: borderCol,
                      }}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {selectedOption !== null &&
                selectedOption !== episode.closingCheck.correctIndex && (
                  <p
                    className="text-xs font-bold mb-0"
                    style={{ color: "var(--accent-curiosity)" }}
                  >
                    Not quite—re-check the mechanism and try another option!
                  </p>
                )}
            </div>
          )}

          {!effectiveQAEnabled &&
            !completedNow &&
            implicitState.showManualFastSkimPrompt && (
              <div
                className="rounded-2xl border p-5 text-center space-y-3"
                style={{
                  backgroundColor: "var(--bg-card)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <p
                  className="text-xs mb-0"
                  style={{ color: "var(--text-muted)" }}
                >
                  Reached the end quickly—ready to mark this module mastered and
                  unlock dependent concepts?
                </p>
                <button
                  type="button"
                  onClick={() => void markLessonCompleted()}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer"
                  style={{
                    backgroundColor: "var(--accent-mastery)",
                    fontFamily: "var(--font-heading), sans-serif",
                  }}
                >
                  Mark Completed &amp; Unlock Children
                </button>
              </div>
            )}

          {completedNow && (
            <div
              className="rounded-2xl border p-5 flex flex-col sm:flex-row items-center justify-between gap-4"
              style={{
                backgroundColor: "var(--bg-card)",
                borderColor: "var(--accent-mastery)",
              }}
            >
              <div className="flex items-center gap-2.5">
                <CheckCircle2
                  className="w-5 h-5 shrink-0"
                  style={{ color: "var(--accent-mastery)" }}
                />
                <div>
                  <div
                    className="text-sm font-extrabold"
                    style={{ fontFamily: "var(--font-heading), sans-serif" }}
                  >
                    Module Mastered!
                  </div>
                  <div
                    className="text-xs"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {nextUpNode
                      ? `Up next: ${nextUpNode.microTitle}`
                      : "All hydrated modules in this Path completed."}
                  </div>
                </div>
              </div>

              {nextUpNode ? (
                <button
                  type="button"
                  onClick={() => onSelectNode(nextUpNode.id)}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl font-bold text-xs text-white flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{
                    backgroundColor: "var(--accent-curiosity)",
                    fontFamily: "var(--font-heading), sans-serif",
                  }}
                >
                  Next Unlocked Module
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onGoToPlanForRefuel}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl font-bold text-xs text-white cursor-pointer"
                  style={{
                    backgroundColor: "var(--accent-curiosity)",
                    fontFamily: "var(--font-heading), sans-serif",
                  }}
                >
                  Generate Next Batch in Plan &rarr;
                </button>
              )}
            </div>
          )}
        </section>
      </article>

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

              <div
                className="flex items-center justify-between p-3.5 rounded-xl border"
                style={{
                  backgroundColor: "var(--bg-card)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <span
                  className="text-xs font-bold"
                  style={{ fontFamily: "var(--font-heading), sans-serif" }}
                >
                  Closing Q&amp;A Check
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enableClosingQA}
                  onClick={() => onToggleClosingQA(!enableClosingQA)}
                  className="w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer"
                  style={{
                    backgroundColor: enableClosingQA
                      ? "var(--accent-mastery)"
                      : "var(--border-subtle)",
                  }}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white transition-transform ${
                      enableClosingQA ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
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
                                ? "Ready to Read"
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
              onClick={() => void handleClearCurrentChapter()}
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