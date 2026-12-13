import { describe, it, expect } from "vitest";
import type { LocalConceptNode } from "@/lib/db";
import {
  canAdvanceFromCardStage,
  classifyGestureAxis,
  computeNextStageTransition,
  evaluateHorizontalSwipeCommit,
  evaluatePullToRevealChrome,
} from "@/lib/card-deck-engine";
import { pickNextLessonForPath } from "@/lib/reader-engine";

describe("Milestone 8 — Axis-Locked Swipe Physics & Stage 2/3 Gates (Plan 08 TEST-1)", () => {
  it("EC-1: locks vertical scrolling at 12px and requires >=20px with >1.8x ratio for horizontal swipe", () => {
    // Vertical scroll with slight diagonal thumb drift -> locked vertical
    expect(
      classifyGestureAxis({ dx: 9, dy: 14, currentAxis: "undecided" })
    ).toBe("vertical");

    // Once locked vertical, stays vertical even if finger drifts sideways later
    expect(
      classifyGestureAxis({ dx: 95, dy: 20, currentAxis: "vertical" })
    ).toBe("vertical");

    // Deliberate crisp horizontal swipe -> horizontal
    expect(
      classifyGestureAxis({ dx: 28, dy: 8, currentAxis: "undecided" })
    ).toBe("horizontal");

    // Swipe right commits advance when allowed, or blocked_right when gated
    expect(
      evaluateHorizontalSwipeCommit({
        dx: 92,
        elapsedMs: 250,
        canSwipeRight: true,
        canSwipeLeftForGk: true,
      })
    ).toBe("advance");

    expect(
      evaluateHorizontalSwipeCommit({
        dx: 92,
        elapsedMs: 250,
        canSwipeRight: false,
        canSwipeLeftForGk: true,
      })
    ).toBe("blocked_right");

    // Swipe left opens GK card
    expect(
      evaluateHorizontalSwipeCommit({
        dx: -90,
        elapsedMs: 240,
        canSwipeRight: true,
        canSwipeLeftForGk: true,
      })
    ).toBe("open_gk");
  });

  it("UC-3 & UC-4: enforces 85% scroll gate on Stage 2 and strict answer lock on Stage 3", () => {
    // Stage 1 always allows advancing
    expect(
      canAdvanceFromCardStage({
        stage: "hook",
        scrollRatio: 0,
        maxScrollY: 0,
        isCurrentQuestionAnswered: false,
      }).allowed
    ).toBe(true);

    // Stage 2 blocked mid-read (50%), unlocked at bottom 15% (>=85%) or short non-scrolling cards
    expect(
      canAdvanceFromCardStage({
        stage: "content",
        scrollRatio: 0.5,
        maxScrollY: 1200,
        isCurrentQuestionAnswered: false,
      }).allowed
    ).toBe(false);

    expect(
      canAdvanceFromCardStage({
        stage: "content",
        scrollRatio: 0.86,
        maxScrollY: 1200,
        isCurrentQuestionAnswered: false,
      }).allowed
    ).toBe(true);

    // Stage 3 blocked until answered, unlocked immediately after answering
    expect(
      canAdvanceFromCardStage({
        stage: "questions",
        scrollRatio: 0,
        maxScrollY: 0,
        isCurrentQuestionAnswered: false,
      }).allowed
    ).toBe(false);

    expect(
      canAdvanceFromCardStage({
        stage: "questions",
        scrollRatio: 0,
        maxScrollY: 0,
        isCurrentQuestionAnswered: true,
      }).allowed
    ).toBe(true);
  });

  it("UC-4 & EC-2: steps sequentially through 0..4 dynamic questions and completes immediately when 0 questions exist", () => {
    // 0 questions -> Stage 2 swipe completes node immediately
    const zeroQ = computeNextStageTransition({
      currentStage: "content",
      currentQuestionIndex: 0,
      totalQuestions: 0,
    });
    expect(zeroQ.completesNode).toBe(true);

    // 2 questions -> content -> q0 -> q1 -> completesNode
    const enterQ = computeNextStageTransition({
      currentStage: "content",
      currentQuestionIndex: 0,
      totalQuestions: 2,
    });
    expect(enterQ).toEqual({
      nextStage: "questions",
      nextQuestionIndex: 0,
      completesNode: false,
      queuesQuestionsForHome: false,
    });

    const nextQ = computeNextStageTransition({
      currentStage: "questions",
      currentQuestionIndex: 0,
      totalQuestions: 2,
    });
    expect(nextQ).toEqual({
      nextStage: "questions",
      nextQuestionIndex: 1,
      completesNode: false,
      queuesQuestionsForHome: false,
    });

    const finalQ = computeNextStageTransition({
      currentStage: "questions",
      currentQuestionIndex: 1,
      totalQuestions: 2,
    });
    expect(finalQ.completesNode).toBe(true);
  });

  it("UC-1 & UC-2: prioritizes pending Stage 3 questions in Home and reveals Zero-Chrome bars on pull-down/wheel-up", () => {
    const now = "2026-12-13T11:00:00.000Z";
    const nodes: LocalConceptNode[] = [
      {
        id: "n-fresh",
        nodeKey: "ep_01",
        userId: "u1",
        pathId: "p1",
        microTitle: "Fresh Root",
        coreConcept: "C1",
        intrigueQuestion: "Q1?",
        prerequisites: [],
        status: "unlocked",
        hasContent: true,
        currentStage: "hook",
        lastParagraphIndex: 0,
        updatedAt: now,
      },
      {
        id: "n-from-feed",
        nodeKey: "ep_02",
        userId: "u1",
        pathId: "p1",
        microTitle: "Read in Feed (Pending Practice)",
        coreConcept: "C2",
        intrigueQuestion: "Q2?",
        prerequisites: [],
        status: "in_progress",
        hasContent: true,
        currentStage: "questions",
        currentQuestionIndex: 0,
        lastParagraphIndex: 0,
        updatedAt: now,
      },
    ];

    const pick = pickNextLessonForPath(nodes);
    expect(pick.primary?.id).toBe("n-from-feed");

    // Zero-Chrome pull-down & wheel-up reveal at top of card
    expect(
      evaluatePullToRevealChrome({
        scrollTop: 0,
        pullDeltaY: 48,
        currentlyVisible: false,
      })
    ).toBe(true);

    expect(
      evaluatePullToRevealChrome({
        scrollTop: 0,
        wheelDeltaY: -24,
        currentlyVisible: false,
      })
    ).toBe(true);

    expect(
      evaluatePullToRevealChrome({
        scrollTop: 0,
        pullDeltaY: -30,
        currentlyVisible: true,
      })
    ).toBe(false);
  });
});