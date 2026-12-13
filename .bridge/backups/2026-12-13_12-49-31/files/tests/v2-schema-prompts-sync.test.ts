import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import {
  db,
  normalizeEpisodeQuestions,
  type LocalConceptNode,
  type LocalLikedItem,
  type LocalQuestionResponse,
} from "@/lib/db";
import {
  buildStage1BlueprintPrompt,
  buildStage2BatchPrompt,
  parseStage2Episodes,
} from "@/lib/llm-pipeline";
import { mergeConceptNodeRecord } from "@/lib/sync-merge";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth";
import { handleSyncPull, handleSyncPush } from "@/app/api/sync/route";
import { createMemorySyncStore } from "@/tests/sync-engine.test";

describe("Milestone 7 — Dexie v4 Indexes & Legacy Episode Normalization (UC-1, EC-1)", () => {
  beforeEach(async () => {
    await db.questionResponses.clear();
    await db.likedItems.clear();
  });

  it("indexes questionResponses by [userId+nodeId+questionId] and likedItems by [userId+likedAt]", async () => {
    const resp: LocalQuestionResponse = {
      id: "resp-1",
      userId: "u1",
      pathId: "p1",
      nodeId: "n1",
      questionId: "q2",
      questionType: "complex_application",
      answerText: "Use double-buffering with async WAL fsync batching.",
      isCompleted: true,
      updatedAt: "2026-12-13T10:00:00.000Z",
    };
    await db.questionResponses.put(resp);

    const fetchedResp = await db.questionResponses
      .where("[userId+nodeId+questionId]")
      .equals(["u1", "n1", "q2"])
      .first();
    expect(fetchedResp?.answerText).toContain("WAL fsync");

    const like1: LocalLikedItem = {
      id: "like-1",
      userId: "u1",
      pathId: "p1",
      nodeId: "n1",
      blockKey: "hook",
      targetType: "hook_question",
      pathTitle: "Storage Engines",
      nodeTitle: "Write-Ahead Logging",
      contentText: "Why does sequential append beat random in-place page writes by 100x?",
      likedAt: "2026-12-12T08:00:00.000Z",
      updatedAt: "2026-12-12T08:00:00.000Z",
    };
    const like2: LocalLikedItem = {
      ...like1,
      id: "like-2",
      blockKey: "section:0",
      targetType: "content_section",
      likedAt: "2026-12-13T09:00:00.000Z",
      updatedAt: "2026-12-13T09:00:00.000Z",
    };
    await db.likedItems.bulkPut([like1, like2]);

    const windowed = await db.likedItems
      .where("[userId+likedAt]")
      .between(
        ["u1", "2026-12-13T00:00:00.000Z"],
        ["u1", "2026-12-13T23:59:59.000Z"]
      )
      .toArray();
    expect(windowed).toHaveLength(1);
    expect(windowed.at(0)?.id).toBe("like-2");

    // Legacy closingCheck normalization
    const normalized = normalizeEpisodeQuestions({
      questions: undefined,
      closingCheck: {
        question: "Which structure minimizes random disk seeks on writes?",
        options: ["B+Tree in-place update", "Append-only WAL + MemTable"],
        correctIndex: 1,
      },
    });
    expect(normalized).toHaveLength(1);
    expect(normalized.at(0)?.type).toBe("ab_misconception");
  });
});

describe("Milestone 7 — Applied Science / Expert Prompts & Dynamic 0–4 Question Parser (UC-2, UC-3, EC-2)", () => {
  it("enforces neutral scientific/engineering prompts and injects optional liked calibration examples", () => {
    const s1 = buildStage1BlueprintPrompt({
      targetOutcome: "GPU FlashAttention Kernel Optimization",
      baselineGk: ["CUDA warps"],
    });
    expect(s1).toContain("Applied Scientist");
    expect(s1).toContain("Do NOT use fictional, dramatic, or story-style titles");
    expect(s1).toContain("real-world application, controlled experiment");

    const s2 = buildStage2BatchPrompt({
      pathTitle: "GPU Kernel Optimization",
      targetOutcome: "FlashAttention",
      completedTitles: [],
      targetNodes: [
        {
          nodeKey: "ep_01",
          microTitle: "SRAM Tiling & Online Softmax",
          coreConcept: "Avoiding HBM round-trips",
          intrigueQuestion:
            "Why is standard attention bottlenecked by memory bandwidth rather than FLOPs?",
        },
      ],
      likedExamplesPromptBlock:
        "- Liked Question: How does SRAM bandwidth compare quantitatively to HBM3?",
    });
    expect(s2).toContain("ab_misconception");
    expect(s2).toContain("complex_application");
    expect(s2).toContain("SRAM bandwidth compare quantitatively");
  });

  it("parses 0 questions cleanly, parses mixed ab_misconception + complex_application, and caps >4 questions at 4", () => {
    const raw = [
      "===NODE: ep_zero===",
      "---BODY---",
      "### Memory Hierarchy Fundamentals",
      "Modern GPUs feature gigabytes of High Bandwidth Memory paired with tiny, ultra-fast on-chip SRAM buffers next to each streaming multiprocessor.",
      "===END_NODE===",
      "",
      "===NODE: ep_mixed===",
      "---GK---",
      "- HBM: Off-chip High Bandwidth Memory with high capacity but higher access latency than SRAM.",
      "---BODY---",
      "### Online Softmax Without Full Matrix Materialization",
      "Standard self-attention materializes an `N x N` score matrix in HBM, consuming quadratic memory traffic before computing row-wise exponentials.",
      "---TWIST---",
      "TYPE: real_world_application",
      "TEXT: FlashAttention-2 achieves 2–4x wall-clock speedup despite executing slightly MORE FLOPs for rescaling, proving HBM I/O dominates runtime.",
      "---QUESTION_1---",
      "TYPE: ab_misconception",
      "PROMPT: Increasing floating-point compute (TFLOPs) by 2x on a memory-bound attention kernel will cut latency in half.",
      "OPTION_A: True — faster ALUs finish matrix multiplications twice as fast.",
      "RATIONALE_A: Misconception — compute units stall idle waiting on HBM reads/writes when arithmetic intensity is low.",
      "OPTION_B: False — latency barely moves unless HBM memory traffic is reduced via SRAM tiling.",
      "RATIONALE_B: Correct — Roofline analysis shows memory-bound kernels scale with bytes transferred, not peak TFLOPs.",
      "CORRECT: B",
      "---QUESTION_2---",
      "TYPE: complex_application",
      "PROMPT: Suppose sequence length grows to 128k tokens on an inference server with strict tail-latency SLAs. How would you partition KV-cache blocks across SRAM and HBM?",
      "KEY_CONSIDERATIONS: Compare PagedAttention block tables, warp occupancy, and online rescaling overhead.",
      "---QUESTION_3---",
      "TYPE: complex_application",
      "PROMPT: Third synthesis question.",
      "---QUESTION_4---",
      "TYPE: complex_application",
      "PROMPT: Fourth synthesis question.",
      "---QUESTION_5---",
      "TYPE: complex_application",
      "PROMPT: Fifth question should be capped cleanly.",
      "===END_NODE===",
    ].join("\n");

    const parsed = parseStage2Episodes(
      raw,
      new Set(["ep_zero", "ep_mixed"])
    );
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      const zeroEp = parsed.episodes.at(0)!;
      expect(zeroEp.questions).toEqual([]);

      const mixedEp = parsed.episodes.at(1)!;
      // Capped at 4 even though 5 blocks were present
      expect(mixedEp.questions).toHaveLength(4);

      const q1 = mixedEp.questions.at(0)!;
      expect(q1.type).toBe("ab_misconception");
      if (q1.type === "ab_misconception") {
        expect(q1.correctOption).toBe("B");
        expect(q1.rationaleA).toContain("Misconception");
        expect(q1.rationaleB).toContain("Roofline");
      }

      const q2 = mixedEp.questions.at(1)!;
      expect(q2.type).toBe("complex_application");
      if (q2.type === "complex_application") {
        expect(q2.prompt).toContain("128k tokens");
        expect(q2.keyConsiderations).toContain("PagedAttention");
      }
    }
  });
});

describe("Milestone 7 — Monotonic Stage Sync & Response/Like Cloud Isolation (UC-4, EC-3)", () => {
  it("never regresses currentStage='questions' back to 'hook' unless resetStatus is true, and syncs responses & likes per user", async () => {
    const feedReadNode: LocalConceptNode = {
      id: "n-feed",
      nodeKey: "ep_01",
      userId: "user-A",
      pathId: "p1",
      microTitle: "WAL Internals",
      coreConcept: "Crash recovery",
      intrigueQuestion: "Why append first?",
      prerequisites: [],
      status: "in_progress",
      hasContent: true,
      currentStage: "questions",
      currentQuestionIndex: 1,
      lastParagraphIndex: 0,
      updatedAt: "2026-12-13T10:00:00.000Z",
    };

    const staleHookPayload: LocalConceptNode = {
      ...feedReadNode,
      currentStage: "hook",
      currentQuestionIndex: 0,
      updatedAt: "2026-12-13T10:02:00.000Z",
    };

    const merged = mergeConceptNodeRecord(feedReadNode, staleHookPayload);
    expect(merged.currentStage).toBe("questions");
    expect(merged.currentQuestionIndex).toBe(1);

    // Sync route check for responses & likes
    const store = createMemorySyncStore();
    const tokenA = await signSessionToken({ userId: "user-A", username: "alice" });
    const tokenB = await signSessionToken({ userId: "user-B", username: "bob" });

    const respA: LocalQuestionResponse = {
      id: "r-a1",
      userId: "user-A",
      pathId: "p1",
      nodeId: "n-feed",
      questionId: "q1",
      questionType: "ab_misconception",
      selectedOption: "B",
      isCompleted: true,
      updatedAt: "2026-12-13T10:05:00.000Z",
    };

    const likeA: LocalLikedItem = {
      id: "l-a1",
      userId: "user-A",
      pathId: "p1",
      nodeId: "n-feed",
      blockKey: "section:0",
      targetType: "content_section",
      pathTitle: "Databases",
      nodeTitle: "WAL Internals",
      sectionHeading: "Group Commit Throughput",
      contentText: "Batching fsync across concurrent transactions amortizes rotational/NVMe flush latency.",
      likedAt: "2026-12-13T10:06:00.000Z",
      updatedAt: "2026-12-13T10:06:00.000Z",
    };

    const pushRes = await handleSyncPush(
      new NextRequest("http://localhost:3000/api/sync", {
        method: "POST",
        headers: { cookie: `${SESSION_COOKIE_NAME}=${tokenA}` },
        body: JSON.stringify({
          mutations: [
            {
              id: "response:r-a1",
              entityType: "response",
              entityId: "r-a1",
              action: "upsert",
              payload: respA,
              updatedAt: respA.updatedAt,
            },
            {
              id: "like:l-a1",
              entityType: "like",
              entityId: "l-a1",
              action: "upsert",
              payload: likeA,
              updatedAt: likeA.updatedAt,
            },
          ],
        }),
      }),
      store
    );
    expect(pushRes.status).toBe(200);

    // User B cannot see User A's responses or likes
    const pullB = await handleSyncPull(
      new NextRequest("http://localhost:3000/api/sync", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=${tokenB}` },
      }),
      store
    );
    const dataB = (await pullB.json()) as {
      responses: LocalQuestionResponse[];
      likes: LocalLikedItem[];
    };
    expect(dataB.responses).toHaveLength(0);
    expect(dataB.likes).toHaveLength(0);

    // User A pulls back both intact
    const pullA = await handleSyncPull(
      new NextRequest("http://localhost:3000/api/sync", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=${tokenA}` },
      }),
      store
    );
    const dataA = (await pullA.json()) as {
      responses: LocalQuestionResponse[];
      likes: LocalLikedItem[];
    };
    expect(dataA.responses).toHaveLength(1);
    expect(dataA.likes).toHaveLength(1);
    expect(dataA.likes.at(0)?.sectionHeading).toBe("Group Commit Throughput");
  });
});