import type { CardStage } from "@/lib/db";

export type GestureAxis = "undecided" | "vertical" | "horizontal";

export type HorizontalSwipeCommit =
  | "advance"
  | "open_gk"
  | "blocked_right"
  | "none";

export function classifyGestureAxis(params: {
  dx: number;
  dy: number;
  currentAxis: GestureAxis;
}): GestureAxis {
  const { dx, dy, currentAxis } = params;
  if (currentAxis !== "undecided") {
    return currentAxis;
  }

  const absX = Math.abs(dx);
  const absY = Math.abs(dy);

  if (absY >= 12 && absY >= absX) {
    return "vertical";
  }

  if (absX >= 20 && absX > absY * 1.8) {
    return "horizontal";
  }

  return "undecided";
}

/**
 * Natural book-turn / carousel touch physics:
 * - Swiping finger LEFT (dx <= -80px) advances forward to the next card stage.
 * - Swiping finger RIGHT (dx >= +80px) pulls open the GK Prerequisite Points card.
 */
export function evaluateHorizontalSwipeCommit(params: {
  dx: number;
  elapsedMs: number;
  canSwipeRight: boolean;
  canSwipeLeftForGk: boolean;
}): HorizontalSwipeCommit {
  const { dx, elapsedMs, canSwipeRight, canSwipeLeftForGk } = params;
  const velocity = elapsedMs > 0 ? Math.abs(dx) / elapsedMs : 0;

  if (dx <= -80 || (dx <= -45 && velocity >= 0.45)) {
    return canSwipeRight ? "advance" : "blocked_right";
  }

  if (dx >= 80 || (dx >= 45 && velocity >= 0.45)) {
    return canSwipeLeftForGk ? "open_gk" : "none";
  }

  return "none";
}

export function canAdvanceFromCardStage(params: {
  stage: CardStage;
  scrollRatio: number;
  maxScrollY: number;
  isCurrentQuestionAnswered: boolean;
}): { allowed: boolean; reason: string | null } {
  const { stage, scrollRatio, maxScrollY, isCurrentQuestionAnswered } = params;

  if (stage === "hook") {
    return { allowed: true, reason: null };
  }

  if (stage === "content") {
    if (maxScrollY <= 8 || scrollRatio >= 0.85) {
      return { allowed: true, reason: null };
    }
    return {
      allowed: false,
      reason: "Scroll to the bottom of the concept to unlock Next Card",
    };
  }

  if (!isCurrentQuestionAnswered) {
    return {
      allowed: false,
      reason: "Complete this question first to unlock Next Card",
    };
  }

  return { allowed: true, reason: null };
}

export function computeNextStageTransition(params: {
  currentStage: CardStage;
  currentQuestionIndex: number;
  totalQuestions: number;
  skipQuestionsStage?: boolean;
}): {
  nextStage: CardStage;
  nextQuestionIndex: number;
  completesNode: boolean;
  queuesQuestionsForHome: boolean;
} {
  const {
    currentStage,
    currentQuestionIndex,
    totalQuestions,
    skipQuestionsStage = false,
  } = params;

  if (currentStage === "hook") {
    return {
      nextStage: "content",
      nextQuestionIndex: 0,
      completesNode: false,
      queuesQuestionsForHome: false,
    };
  }

  if (currentStage === "content") {
    if (totalQuestions <= 0) {
      return {
        nextStage: "content",
        nextQuestionIndex: 0,
        completesNode: true,
        queuesQuestionsForHome: false,
      };
    }

    if (skipQuestionsStage) {
      return {
        nextStage: "questions",
        nextQuestionIndex: 0,
        completesNode: false,
        queuesQuestionsForHome: true,
      };
    }

    return {
      nextStage: "questions",
      nextQuestionIndex: 0,
      completesNode: false,
      queuesQuestionsForHome: false,
    };
  }

  if (currentQuestionIndex + 1 < totalQuestions) {
    return {
      nextStage: "questions",
      nextQuestionIndex: currentQuestionIndex + 1,
      completesNode: false,
      queuesQuestionsForHome: false,
    };
  }

  return {
    nextStage: "questions",
    nextQuestionIndex: currentQuestionIndex,
    completesNode: true,
    queuesQuestionsForHome: false,
  };
}

export function evaluatePullToRevealChrome(params: {
  scrollTop: number;
  pullDeltaY?: number;
  wheelDeltaY?: number;
  currentlyVisible: boolean;
}): boolean {
  const { scrollTop, pullDeltaY = 0, wheelDeltaY = 0, currentlyVisible } =
    params;

  if (scrollTop <= 2) {
    if (pullDeltaY >= 40 || wheelDeltaY <= -18) {
      return true;
    }
    if (pullDeltaY <= -25 || wheelDeltaY >= 18) {
      return false;
    }
  }

  return currentlyVisible;
}