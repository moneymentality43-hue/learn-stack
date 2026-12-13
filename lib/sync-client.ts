import {
  db,
  type LocalConceptNode,
  type LocalEpisode,
  type LocalPath,
  type SyncOutboxItem,
} from "@/lib/db";
import {
  mergeConceptNodeRecord,
  mergeEpisodeRecord,
  mergeLikedItemRecord,
  mergePathRecord,
  mergeQuestionResponseRecord,
} from "@/lib/sync-merge";
import {
  loadOrCreateReaderSettings,
  saveReaderSettings,
} from "@/lib/preferences";
import type {
  SyncDeltaResult,
  SyncSnapshotIds,
} from "@/lib/prisma-sync-store";

let activeFlushPromise: Promise<boolean> | null = null;

/**
 * Purges any queued child upserts belonging to a deleted Path from `db.outbox`
 * before enqueueing the Path delete so orphaned child mutations never clog the queue.
 */
export async function purgeOutboxForPath(pathId: string): Promise<void> {
  const allPending = await db.outbox.toArray();
  const idsToPurge = allPending
    .filter((item) => {
      if (item.entityType === "path" && item.entityId === pathId) return true;
      if (item.payload && "pathId" in item.payload) {
        return item.payload.pathId === pathId;
      }
      return false;
    })
    .map((item) => item.id);

  if (idsToPurge.length > 0) {
    await db.outbox.bulkDelete(idsToPurge);
  }
}

export async function enqueueSyncMutations(
  items: Omit<SyncOutboxItem, "id">[],
  autoFlush = true
): Promise<void> {
  for (const item of items) {
    if (item.entityType === "path" && item.action === "delete") {
      await purgeOutboxForPath(item.entityId);
    }
  }

  const records: SyncOutboxItem[] = items.map((item) => ({
    ...item,
    id: `${item.entityType}:${item.entityId}`,
  }));

  await db.outbox.bulkPut(records);

  if (
    autoFlush &&
    typeof navigator !== "undefined" &&
    navigator.onLine !== false
  ) {
    void flushSyncOutbox();
  }
}

export async function flushSyncOutbox(): Promise<boolean> {
  if (activeFlushPromise) {
    return activeFlushPromise;
  }

  activeFlushPromise = (async () => {
    try {
      const pending = await db.outbox.toArray();
      if (pending.length === 0) return true;

      const res = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mutations: pending }),
      });

      if (!res.ok) {
        return false;
      }

      const currentOutbox = await db.outbox.toArray();
      const currentMap = new Map(currentOutbox.map((o) => [o.id, o]));
      const idsToDelete: string[] = [];

      for (const sent of pending) {
        const latest = currentMap.get(sent.id);
        if (latest && latest.updatedAt === sent.updatedAt) {
          idsToDelete.push(sent.id);
        }
      }

      if (idsToDelete.length > 0) {
        await db.outbox.bulkDelete(idsToDelete);
      }

      return true;
    } catch {
      return false;
    } finally {
      activeFlushPromise = null;
    }
  })();

  return activeFlushPromise;
}

/**
 * Applies a server delta AND reconciles remote deletions (`snapshotIds`) and
 * authoritative server resets (`Mark Unread` / `Clear & Re-Paste`) into Dexie.
 */
export async function applyPulledDeltaToLocalDB(
  delta: SyncDeltaResult,
  snapshotIds?: SyncSnapshotIds
): Promise<void> {
  const pendingOutbox = await db.outbox.toArray();
  const pendingOutboxIds = new Set(pendingOutbox.map((o) => o.id));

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
      for (const incomingPath of delta.paths) {
        const existing = await db.paths.get(incomingPath.id);
        await db.paths.put(mergePathRecord(existing, incomingPath));
      }

      for (const incomingNode of delta.nodes) {
        const existing = await db.conceptNodes.get(incomingNode.id);
        const hasPendingLocalMutation = pendingOutboxIds.has(
          `node:${incomingNode.id}`
        );
        // When there is no pending local mutation, trust authoritative server state
        // (so Mark Unread / Clear & Re-Paste from another device applies cleanly!)
        await db.conceptNodes.put(
          mergeConceptNodeRecord(existing, incomingNode, {
            resetStatus: !hasPendingLocalMutation,
          })
        );
      }

      for (const incomingEp of delta.episodes) {
        const existing = await db.episodes.get(incomingEp.nodeId);
        await db.episodes.put(mergeEpisodeRecord(existing, incomingEp));
      }

      for (const incomingResp of delta.responses ?? []) {
        const existing = await db.questionResponses
          .where("[userId+nodeId+questionId]")
          .equals([
            incomingResp.userId,
            incomingResp.nodeId,
            incomingResp.questionId,
          ])
          .first();
        await db.questionResponses.put(
          mergeQuestionResponseRecord(existing, incomingResp)
        );
      }

      for (const incomingLike of delta.likes ?? []) {
        const existing = await db.likedItems
          .where("[userId+nodeId+blockKey]")
          .equals([
            incomingLike.userId,
            incomingLike.nodeId,
            incomingLike.blockKey,
          ])
          .first();
        await db.likedItems.put(mergeLikedItemRecord(existing, incomingLike));
      }

      // Prune zombie records deleted on another device (unless awaiting local upsert)
      if (snapshotIds) {
        const validPaths = new Set(snapshotIds.pathIds);
        const localPaths = await db.paths.toArray();
        for (const lp of localPaths) {
          if (!validPaths.has(lp.id) && !pendingOutboxIds.has(`path:${lp.id}`)) {
            await db.likedItems.where("pathId").equals(lp.id).delete();
            await db.questionResponses.where("pathId").equals(lp.id).delete();
            await db.episodes.where("pathId").equals(lp.id).delete();
            await db.conceptNodes.where("pathId").equals(lp.id).delete();
            await db.paths.delete(lp.id);
          }
        }

        const validEpisodes = new Set(snapshotIds.episodeNodeIds);
        const localEps = await db.episodes.toArray();
        for (const ep of localEps) {
          if (
            !validEpisodes.has(ep.nodeId) &&
            !pendingOutboxIds.has(`episode:${ep.nodeId}`)
          ) {
            await db.episodes.delete(ep.nodeId);
          }
        }

        const validResponses = new Set(snapshotIds.responseIds);
        const localResps = await db.questionResponses.toArray();
        for (const r of localResps) {
          if (
            !validResponses.has(r.id) &&
            !pendingOutboxIds.has(`response:${r.id}`)
          ) {
            await db.questionResponses.delete(r.id);
          }
        }

        const validLikes = new Set(snapshotIds.likeIds);
        const localLikes = await db.likedItems.toArray();
        for (const l of localLikes) {
          if (!validLikes.has(l.id) && !pendingOutboxIds.has(`like:${l.id}`)) {
            await db.likedItems.delete(l.id);
          }
        }
      }
    }
  );
}

export async function pullDeltaFromServer(): Promise<boolean> {
  try {
    const settings = await loadOrCreateReaderSettings();
    const localPathCount = await db.paths.count();
    const sinceParam =
      localPathCount > 0 && settings.lastSyncAt
        ? `?since=${encodeURIComponent(settings.lastSyncAt)}`
        : "";

    const res = await fetch(`/api/sync${sinceParam}`, { method: "GET" });
    if (!res.ok) return false;

    const delta = (await res.json()) as SyncDeltaResult;
    await applyPulledDeltaToLocalDB(delta, delta.snapshotIds);
    await saveReaderSettings({ lastSyncAt: delta.serverTime });
    return true;
  } catch {
    return false;
  }
}

export async function syncWorkspaceNow(): Promise<boolean> {
  const pushed = await flushSyncOutbox();
  const pulled = await pullDeltaFromServer();
  return pushed && pulled;
}

export function createScrollProgressSyncer(options: {
  onLocalPersist: (nodeId: string, paragraphIndex: number) => Promise<void>;
  onCloudFlush: (nodeId: string, paragraphIndex: number) => Promise<void>;
  localDebounceMs?: number;
  cloudFlushMs?: number;
}) {
  const localMs = options.localDebounceMs ?? 500;
  const cloudMs = options.cloudFlushMs ?? 12_000;

  let latestNodeId: string | null = null;
  let latestParagraphIndex = 0;
  let hasUnpersistedLocal = false;
  let hasUnflushedCloud = false;

  let localTimer: ReturnType<typeof setTimeout> | null = null;
  let cloudTimer: ReturnType<typeof setTimeout> | null = null;

  function recordScroll(nodeId: string, paragraphIndex: number) {
    latestNodeId = nodeId;
    latestParagraphIndex = paragraphIndex;
    hasUnpersistedLocal = true;
    hasUnflushedCloud = true;

    if (localTimer) clearTimeout(localTimer);
    localTimer = setTimeout(() => {
      localTimer = null;
      if (latestNodeId !== null && hasUnpersistedLocal) {
        hasUnpersistedLocal = false;
        void options.onLocalPersist(latestNodeId, latestParagraphIndex);
      }
    }, localMs);

    if (!cloudTimer) {
      cloudTimer = setTimeout(() => {
        cloudTimer = null;
        if (latestNodeId !== null && hasUnflushedCloud) {
          hasUnflushedCloud = false;
          void options.onCloudFlush(latestNodeId, latestParagraphIndex);
        }
      }, cloudMs);
    }
  }

  async function flushImmediately() {
    if (localTimer) {
      clearTimeout(localTimer);
      localTimer = null;
    }
    if (cloudTimer) {
      clearTimeout(cloudTimer);
      cloudTimer = null;
    }

    if (latestNodeId !== null && hasUnpersistedLocal) {
      hasUnpersistedLocal = false;
      await options.onLocalPersist(latestNodeId, latestParagraphIndex);
    }
    if (latestNodeId !== null && hasUnflushedCloud) {
      hasUnflushedCloud = false;
      await options.onCloudFlush(latestNodeId, latestParagraphIndex);
    }
  }

  return {
    recordScroll,
    flushImmediately,
  };
}

export function buildPathUpsertOutbox(
  path: LocalPath,
  nodes: LocalConceptNode[]
): Omit<SyncOutboxItem, "id">[] {
  return [
    {
      entityType: "path",
      entityId: path.id,
      action: "upsert",
      payload: path,
      updatedAt: path.updatedAt,
    },
    ...nodes.map((n) => ({
      entityType: "node" as const,
      entityId: n.id,
      action: "upsert" as const,
      payload: n,
      updatedAt: n.updatedAt,
    })),
  ];
}

export function buildEpisodeBatchOutbox(
  path: LocalPath,
  nodes: LocalConceptNode[],
  episodes: LocalEpisode[]
): Omit<SyncOutboxItem, "id">[] {
  return [
    {
      entityType: "path",
      entityId: path.id,
      action: "upsert",
      payload: path,
      updatedAt: path.updatedAt,
    },
    ...nodes.map((n) => ({
      entityType: "node" as const,
      entityId: n.id,
      action: "upsert" as const,
      payload: n,
      updatedAt: n.updatedAt,
    })),
    ...episodes.map((ep) => ({
      entityType: "episode" as const,
      entityId: ep.nodeId,
      action: "upsert" as const,
      payload: ep,
      updatedAt: ep.updatedAt,
    })),
  ];
}