import "fake-indexeddb/auto";
import { describe, it, expect, vi } from "vitest";
import { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth";
import type {
  LocalConceptNode,
  LocalEpisode,
  LocalLikedItem,
  LocalPath,
  LocalQuestionResponse,
  SyncOutboxItem,
} from "@/lib/db";
import { mergeConceptNodeRecord } from "@/lib/sync-merge";
import type { SyncStore } from "@/lib/prisma-sync-store";
import { handleSyncPull, handleSyncPush } from "@/app/api/sync/route";
import { createScrollProgressSyncer } from "@/lib/sync-client";

export function createMemorySyncStore(): SyncStore {
  const paths = new Map<string, LocalPath>();
  const nodes = new Map<string, LocalConceptNode>();
  const episodes = new Map<string, LocalEpisode>();
  const responses = new Map<string, LocalQuestionResponse>();
  const likes = new Map<string, LocalLikedItem>();

  return {
    async pullDelta(userId, sinceIso) {
      const sinceMs = sinceIso ? Date.parse(sinceIso) : 0;
      return {
        serverTime: new Date().toISOString(),
        paths: Array.from(paths.values()).filter(
          (p) => p.userId === userId && Date.parse(p.updatedAt) > sinceMs
        ),
        nodes: Array.from(nodes.values()).filter(
          (n) => n.userId === userId && Date.parse(n.updatedAt) > sinceMs
        ),
        episodes: Array.from(episodes.values()).filter(
          (e) => e.userId === userId && Date.parse(e.updatedAt) > sinceMs
        ),
        responses: Array.from(responses.values()).filter(
          (r) => r.userId === userId && Date.parse(r.updatedAt) > sinceMs
        ),
        likes: Array.from(likes.values()).filter(
          (l) => l.userId === userId && Date.parse(l.updatedAt) > sinceMs
        ),
      };
    },
    async applyMutations(userId, mutations) {
      for (const m of mutations) {
        if (m.entityType === "path") {
          if (m.action === "delete") {
            const existing = paths.get(m.entityId);
            if (existing?.userId === userId) paths.delete(m.entityId);
          } else if (m.payload) {
            const incoming = m.payload as LocalPath;
            const existing = paths.get(incoming.id);
            if (existing && existing.userId !== userId) continue;
            paths.set(incoming.id, { ...incoming, userId });
          }
        } else if (m.entityType === "node") {
          if (m.action === "delete") {
            const existing = nodes.get(m.entityId);
            if (existing?.userId === userId) nodes.delete(m.entityId);
          } else if (m.payload) {
            const incoming = m.payload as LocalConceptNode;
            const existing = nodes.get(incoming.id);
            if (existing && existing.userId !== userId) continue;
            nodes.set(
              incoming.id,
              mergeConceptNodeRecord(
                existing,
                { ...incoming, userId },
                { resetStatus: m.resetStatus }
              )
            );
          }
        } else if (m.entityType === "episode") {
          if (m.action === "delete") {
            const existing = episodes.get(m.entityId);
            if (existing?.userId === userId) episodes.delete(m.entityId);
          } else if (m.payload) {
            const incoming = m.payload as LocalEpisode;
            const existing = episodes.get(incoming.nodeId);
            if (existing && existing.userId !== userId) continue;
            episodes.set(incoming.nodeId, { ...incoming, userId });
          }
        } else if (m.entityType === "response") {
          if (m.action === "delete") {
            const existing = responses.get(m.entityId);
            if (existing?.userId === userId) responses.delete(m.entityId);
          } else if (m.payload) {
            const incoming = m.payload as LocalQuestionResponse;
            const existing = responses.get(incoming.id);
            if (existing && existing.userId !== userId) continue;
            responses.set(incoming.id, { ...incoming, userId });
          }
        } else if (m.entityType === "like") {
          if (m.action === "delete") {
            const existing = likes.get(m.entityId);
            if (existing?.userId === userId) likes.delete(m.entityId);
          } else if (m.payload) {
            const incoming = m.payload as LocalLikedItem;
            const existing = likes.get(incoming.id);
            if (existing && existing.userId !== userId) continue;
            likes.set(incoming.id, { ...incoming, userId });
          }
        }
      }
    },
  };
}

describe("Milestone 4 — Conflict Resolution, User Isolation & Sync Routes (Plan 04 TEST-1)", () => {
  it("EC-2: prevents completed status from downgrading to in_progress unless resetStatus is true", () => {
    const completedDesktop: LocalConceptNode = {
      id: "n1",
      nodeKey: "ep_01",
      userId: "u1",
      pathId: "p1",
      microTitle: "Chapter 1",
      coreConcept: "Core",
      intrigueQuestion: "Hook?",
      prerequisites: [],
      status: "completed",
      hasContent: true,
      lastParagraphIndex: 12,
      updatedAt: "2026-12-12T10:00:00.000Z",
    };

    const lateStalePhoneScroll: LocalConceptNode = {
      ...completedDesktop,
      status: "in_progress",
      lastParagraphIndex: 4,
      updatedAt: "2026-12-12T10:05:00.000Z",
    };

    const mergedNormal = mergeConceptNodeRecord(
      completedDesktop,
      lateStalePhoneScroll
    );
    expect(mergedNormal.status).toBe("completed");

    const explicitReset: LocalConceptNode = {
      ...completedDesktop,
      status: "unlocked",
      hasContent: false,
      lastParagraphIndex: 0,
      updatedAt: "2026-12-12T10:10:00.000Z",
    };
    const mergedReset = mergeConceptNodeRecord(
      completedDesktop,
      explicitReset,
      { resetStatus: true }
    );
    expect(mergedReset.status).toBe("unlocked");
    expect(mergedReset.hasContent).toBe(false);
  });

  it("UC-1, UC-2 & Security: syncs desktop mutations to mobile delta pull while enforcing strict userId isolation", async () => {
    const store = createMemorySyncStore();
    const tokenUserA = await signSessionToken({
      userId: "user-A",
      username: "alice",
    });
    const tokenUserB = await signSessionToken({
      userId: "user-B",
      username: "bob",
    });

    const pathA: LocalPath = {
      id: "path-a1",
      userId: "user-A",
      title: "Quantum Computing",
      targetOutcome: "Grover Search",
      baselineGk: [],
      isPaused: false,
      updatedAt: "2026-12-12T12:00:00.000Z",
    };

    const mutations: SyncOutboxItem[] = [
      {
        id: "path:path-a1",
        entityType: "path",
        entityId: "path-a1",
        action: "upsert",
        payload: pathA,
        updatedAt: pathA.updatedAt,
      },
    ];

    const pushRes = await handleSyncPush(
      new NextRequest("http://localhost:3000/api/sync", {
        method: "POST",
        headers: { cookie: `${SESSION_COOKIE_NAME}=${tokenUserA}` },
        body: JSON.stringify({ mutations }),
      }),
      store
    );
    expect(pushRes.status).toBe(200);

    const pullUserB = await handleSyncPull(
      new NextRequest("http://localhost:3000/api/sync", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=${tokenUserB}` },
      }),
      store
    );
    const dataB = (await pullUserB.json()) as { paths: LocalPath[] };
    expect(dataB.paths).toHaveLength(0);

    await handleSyncPush(
      new NextRequest("http://localhost:3000/api/sync", {
        method: "POST",
        headers: { cookie: `${SESSION_COOKIE_NAME}=${tokenUserB}` },
        body: JSON.stringify({
          mutations: [
            {
              id: "path:path-a1",
              entityType: "path",
              entityId: "path-a1",
              action: "delete",
              updatedAt: "2026-12-12T12:05:00.000Z",
            },
          ],
        }),
      }),
      store
    );

    const pullUserA = await handleSyncPull(
      new NextRequest("http://localhost:3000/api/sync", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=${tokenUserA}` },
      }),
      store
    );
    const dataA = (await pullUserA.json()) as { paths: LocalPath[] };
    expect(dataA.paths).toHaveLength(1);
    expect(dataA.paths.at(0)?.title).toBe("Quantum Computing");
  });

  it("UC-3: debounces local scroll writes to 500ms and batches cloud flushes to 12s", async () => {
    vi.useFakeTimers();
    const localCalls: Array<[string, number]> = [];
    const cloudCalls: Array<[string, number]> = [];

    const syncer = createScrollProgressSyncer({
      onLocalPersist: async (id, idx) => {
        localCalls.push([id, idx]);
      },
      onCloudFlush: async (id, idx) => {
        cloudCalls.push([id, idx]);
      },
    });

    syncer.recordScroll("node-1", 1);
    vi.advanceTimersByTime(100);
    syncer.recordScroll("node-1", 3);
    vi.advanceTimersByTime(100);
    syncer.recordScroll("node-1", 6);

    expect(localCalls).toHaveLength(0);
    expect(cloudCalls).toHaveLength(0);

    vi.advanceTimersByTime(500);
    expect(localCalls).toEqual([["node-1", 6]]);
    expect(cloudCalls).toHaveLength(0);

    vi.advanceTimersByTime(12_000);
    expect(cloudCalls).toEqual([["node-1", 6]]);

    vi.useRealTimers();
  });
});