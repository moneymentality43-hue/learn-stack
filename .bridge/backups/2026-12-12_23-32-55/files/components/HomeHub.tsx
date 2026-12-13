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
  type LocalConceptNode,
  type LocalEpisode,
  type LocalPath,
} from "@/lib/db";
import {
  findResumeCandidate,
  pickNextLessonForPath,
} from "@/lib/reader-engine";
import { enqueueSyncMutations } from "@/lib/sync-client";
import { TranceReader } from "@/components/TranceReader";

interface HomeHubProps {
  user: PublicUser;
  enableClosingQA: boolean;
  onToggleClosingQA: (enabled: boolean) => void;
  onOpenPlanStudio: () => void;
  onReaderOpenChange: (isOpen: boolean) => void;
}

export function HomeHub({
  user,
  enableClosingQA,
  onToggleClosingQA,
  onOpenPlanStudio,
  onReaderOpenChange,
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

  // ============================================================================
  // READER MODE (When user clicked a Path or "Resume Last Read")
  // ============================================================================
  if (openedPath && lessonSelection) {
    // EC-2: Unlocked nodes exist, or Path is completed, with 0 Ready chapters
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
                : `${lessonSelection.unlockedNeedsContentCount} Unlocked Chapter(s) Need Text`}
            </h2>
            <p className="text-sm" style={{ color: "var(--text-muted)" }}>
              {allDone
                ? "Every node in this prerequisite DAG has been completed."
                : "Copy the next 3-Chapter Batch Prompt in Plan Studio and paste your Web LLM's Light-Novel reply to continue reading."}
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
                Refuel Next 3 Chapters in Plan &rarr;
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
      <TranceReader
        path={openedPath}
        node={lessonSelection.primary}
        episode={activeEpisode}
        allPathNodes={openedPathNodes}
        unlockedReadySiblings={lessonSelection.unlockedReadySiblings}
        enableClosingQA={enableClosingQA}
        onToggleClosingQA={onToggleClosingQA}
        onSelectNode={(nextId) => setExplicitNodeId(nextId)}
        onBackToHome={closePathReader}
        onGoToPlanForRefuel={() => {
          closePathReader();
          onOpenPlanStudio();
        }}
      />
    );
  }

  // ============================================================================
  // HOME HUB MODE (Resume Pill + Active Paths on Top + Paused Paths at Bottom)
  // ============================================================================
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
            to the bottom. Architect your first Path in Plan Studio!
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

        {/* Progress Bar */}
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
                    readyCount > 0
                      ? "var(--accent-mastery)"
                      : "var(--accent-curiosity)",
                }}
              >
                {readyCount > 0
                  ? `${readyCount} Ready to Read`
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
      {/* UC-1: Instant "Resume Last Read" Shortcut Pill */}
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
                Resume Last Read · Paragraph{" "}
                {resumeCandidate.node.lastParagraphIndex + 1}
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

      {/* Active Paths Section (Top) */}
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

      {/* Paused Paths Section (Sunk to Bottom) */}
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