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
import { resolvePastedStage2Input } from "@/lib/clipboard-markdown";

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
  const [richPasteConverted, setRichPasteConverted] = useState(false);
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
                onChange={(e) => {
                  setStage2RawInput(e.target.value);
                  if (!e.target.value) setRichPasteConverted(false);
                }}
                onPaste={(e) => {
                  const html = e.clipboardData?.getData("text/html") ?? "";
                  const plainText =
                    e.clipboardData?.getData("text/plain") ?? "";
                  const resolved = resolvePastedStage2Input({
                    html,
                    plainText,
                  });
                  if (resolved.usedRichHtml) {
                    e.preventDefault();
                    const el = e.currentTarget;
                    const start = el.selectionStart ?? stage2RawInput.length;
                    const end = el.selectionEnd ?? stage2RawInput.length;
                    const nextVal =
                      stage2RawInput.slice(0, start) +
                      resolved.text +
                      stage2RawInput.slice(end);
                    setStage2RawInput(nextVal);
                    setRichPasteConverted(true);
                  }
                }}
                placeholder="===NODE: ep_01===&#10;---GK---&#10;---BODY---&#10;Paste directly from Gemini Enterprise, ChatGPT, or raw Markdown..."
                className="w-full p-3.5 rounded-xl border text-xs font-mono outline-none"
                style={{
                  backgroundColor: "var(--bg-card)",
                  borderColor: "var(--border-subtle)",
                }}
              />

              {richPasteConverted && (
                <div
                  className="px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2"
                  style={{
                    backgroundColor: "var(--bg-card)",
                    borderColor: "var(--accent-mastery)",
                    color: "var(--accent-mastery)",
                  }}
                >
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  Preserved rich formatting from clipboard (headings, orange
                  bolding, spaced lists, tables &amp; equations).
                </div>
              )}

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