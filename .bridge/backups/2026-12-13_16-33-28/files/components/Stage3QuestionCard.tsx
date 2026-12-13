"use client";

import React, { useState } from "react";
import { Check, Copy, Lightbulb, Lock, ArrowRight } from "lucide-react";
import type { LocalQuestionResponse, Stage3Question } from "@/lib/db";
import { EmeraldCheckStamp } from "@/components/EmeraldCheckStamp";
import { LikeableBlock } from "@/components/LikeableBlock";
import { renderInlineBold } from "@/components/TranceReader";

interface Stage3QuestionCardProps {
  question: Stage3Question;
  questionIndex: number;
  totalQuestions: number;
  pathTitle: string;
  nodeTitle: string;
  existingResponse: LocalQuestionResponse | null;
  isLiked: boolean;
  onToggleLike: () => Promise<{ liked: boolean }>;
  onSaveAbResponse: (option: "A" | "B") => Promise<void>;
  onSaveApplicationResponse: (answerText: string) => Promise<void>;
  onAdvanceNext: () => void;
  isFinalQuestion: boolean;
}

export function Stage3QuestionCard({
  question,
  questionIndex,
  totalQuestions,
  pathTitle,
  nodeTitle,
  existingResponse,
  isLiked,
  onToggleLike,
  onSaveAbResponse,
  onSaveApplicationResponse,
  onAdvanceNext,
  isFinalQuestion,
}: Stage3QuestionCardProps) {
  const [draftAnswer, setDraftAnswer] = useState(
    () => existingResponse?.answerText ?? ""
  );
  const [saving, setSaving] = useState(false);
  const [copiedForCritique, setCopiedForCritique] = useState(false);

  const isAnswered = Boolean(existingResponse?.isCompleted);
  const nextLabel = isFinalQuestion
    ? "Finish Module →"
    : `Next Question (${questionIndex + 2}/${totalQuestions}) →`;

  async function handleCopyForLlmCritique() {
    if (question.type !== "complex_application") return;
    const text = [
      `Act as a Principal Engineer / Applied Scientist reviewing my technical solution for "${nodeTitle}" (${pathTitle}).`,
      "",
      `PROBLEM: ${question.prompt}`,
      "",
      `MY RECORDED SOLUTION:\n${draftAnswer.trim()}`,
      "",
      "Critique my reasoning directly: highlight what is strong, expose any blind spots or edge-case failures, and suggest how to tighten the architecture.",
    ].join("\n");

    await navigator.clipboard.writeText(text);
    setCopiedForCritique(true);
    setTimeout(() => setCopiedForCritique(false), 2400);
  }

  if (question.type === "ab_misconception") {
    const picked = existingResponse?.selectedOption ?? null;

    return (
      <div className="min-h-dvh flex flex-col justify-center px-4 py-6 max-w-2xl mx-auto">
        <LikeableBlock isLiked={isLiked} onToggleLike={onToggleLike}>
          <div
            className="animate-card-deal rounded-3xl border p-6 sm:p-8 space-y-5 shadow-xs"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: isAnswered
                ? "var(--accent-mastery)"
                : "var(--border-subtle)",
            }}
          >
            <div className="flex items-center justify-between gap-2 text-xs font-extrabold uppercase tracking-wider">
              <span
                style={{
                  color: "var(--accent-curiosity)",
                  fontFamily: "var(--font-heading), sans-serif",
                }}
              >
                Diagnostic A/B · {questionIndex + 1} of {totalQuestions}
              </span>
              <span
                style={{
                  color: "var(--text-muted)",
                  fontFamily: "var(--font-heading), sans-serif",
                }}
              >
                {nodeTitle}
              </span>
            </div>

            <h2
              className="text-xl sm:text-2xl font-extrabold leading-snug"
              style={{ fontFamily: "var(--font-heading), sans-serif" }}
            >
              {renderInlineBold(question.prompt)}
            </h2>

            <div className="space-y-3">
              {(
                [
                  {
                    key: "A" as const,
                    text: question.optionA,
                    rationale: question.rationaleA,
                  },
                  {
                    key: "B" as const,
                    text: question.optionB,
                    rationale: question.rationaleB,
                  },
                ] as const
              ).map((opt) => {
                const isSelected = picked === opt.key;
                const isCorrect = question.correctOption === opt.key;

                let borderColor = "var(--border-subtle)";
                if (picked) {
                  if (isCorrect) {
                    borderColor = "var(--accent-mastery)";
                  } else if (isSelected) {
                    borderColor = "var(--accent-curiosity)";
                  }
                }

                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => void onSaveAbResponse(opt.key)}
                    className="w-full text-left rounded-2xl border p-4 transition-all cursor-pointer space-y-2.5"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor,
                      borderWidth:
                        picked && (isSelected || isCorrect) ? "2px" : "1px",
                    }}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className="w-7 h-7 rounded-full border flex items-center justify-center text-xs font-extrabold shrink-0"
                        style={{
                          borderColor,
                          backgroundColor:
                            picked && isCorrect
                              ? "var(--accent-mastery)"
                              : isSelected
                                ? "var(--accent-curiosity)"
                                : "var(--bg-card)",
                          color:
                            picked && (isCorrect || isSelected)
                              ? "#FFFFFF"
                              : "var(--text-body)",
                          fontFamily: "var(--font-heading), sans-serif",
                        }}
                      >
                        {opt.key}
                      </span>
                      <span className="text-sm sm:text-base font-bold leading-snug pt-0.5">
                        {renderInlineBold(opt.text)}
                      </span>
                    </div>

                    {picked && (
                      <div
                        className="ml-10 pt-2 border-t text-xs sm:text-sm leading-relaxed"
                        style={{
                          borderColor: "var(--border-subtle)",
                          color: isCorrect
                            ? "var(--accent-mastery)"
                            : "var(--text-body)",
                        }}
                      >
                        <span
                          className="font-extrabold uppercase tracking-wider text-[10px] mr-1.5"
                          style={{
                            fontFamily: "var(--font-heading), sans-serif",
                          }}
                        >
                          {isCorrect
                            ? "Verified Mechanism:"
                            : isSelected
                              ? "Why This Trap Happens:"
                              : "Common Misconception:"}
                        </span>
                        {renderInlineBold(opt.rationale)}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            <div
              className="pt-3 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              {isAnswered ? (
                <>
                  <EmeraldCheckStamp
                    label="Diagnostic Complete"
                    sublabel="Swipe Left ← for next card"
                  />
                  <button
                    type="button"
                    onClick={onAdvanceNext}
                    className="px-4 py-2.5 rounded-xl text-xs font-extrabold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    style={{
                      backgroundColor: "var(--accent-mastery)",
                      fontFamily: "var(--font-heading), sans-serif",
                    }}
                  >
                    {nextLabel}
                  </button>
                </>
              ) : (
                <div
                  className="inline-flex items-center gap-1.5 text-xs font-bold"
                  style={{
                    color: "var(--text-muted)",
                    fontFamily: "var(--font-heading), sans-serif",
                  }}
                >
                  <Lock className="w-3.5 h-3.5" />
                  Pick Option A or B to unlock Swipe Left &larr;
                </div>
              )}
            </div>
          </div>
        </LikeableBlock>
      </div>
    );
  }

  return (
    <div className="min-h-dvh px-4 py-8 pb-28 max-w-2xl mx-auto">
      <LikeableBlock isLiked={isLiked} onToggleLike={onToggleLike}>
        <div
          className="animate-card-deal rounded-3xl border p-6 sm:p-8 space-y-5 shadow-xs"
          style={{
            backgroundColor: "var(--bg-card)",
            borderColor: isAnswered
              ? "var(--accent-mastery)"
              : "var(--border-subtle)",
          }}
        >
          <div className="flex items-center justify-between gap-2 text-xs font-extrabold uppercase tracking-wider">
            <span
              style={{
                color: "var(--accent-curiosity)",
                fontFamily: "var(--font-heading), sans-serif",
              }}
            >
              Complex Application · {questionIndex + 1} of {totalQuestions}
            </span>
            <span
              style={{
                color: "var(--text-muted)",
                fontFamily: "var(--font-heading), sans-serif",
              }}
            >
              Open Synthesis
            </span>
          </div>

          <h2
            className="text-xl sm:text-2xl font-extrabold leading-snug"
            style={{ fontFamily: "var(--font-heading), sans-serif" }}
          >
            {nodeTitle}
          </h2>

          <div className="text-base leading-relaxed whitespace-pre-line">
            {renderInlineBold(question.prompt)}
          </div>

          <div className="space-y-3 pt-2">
            <label
              htmlFor={`app-answer-${question.id}`}
              className="block text-xs font-extrabold uppercase tracking-wider"
              style={{
                color: "var(--text-muted)",
                fontFamily: "var(--font-heading), sans-serif",
              }}
            >
              Record Your Reasoning / Architecture Solution
            </label>
            <textarea
              id={`app-answer-${question.id}`}
              rows={6}
              value={draftAnswer}
              onChange={(e) => setDraftAnswer(e.target.value)}
              placeholder="Think through the physical/logical constraints, trade-offs, and your proposed design..."
              className="w-full p-4 rounded-2xl border text-sm leading-relaxed outline-none focus:ring-2"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-body)",
              }}
            />

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={saving || draftAnswer.trim().length === 0}
                onClick={async () => {
                  setSaving(true);
                  try {
                    await onSaveApplicationResponse(draftAnswer.trim());
                  } finally {
                    setSaving(false);
                  }
                }}
                className="px-5 py-2.5 rounded-xl font-extrabold text-xs text-white disabled:opacity-45 cursor-pointer"
                style={{
                  backgroundColor: "var(--accent-mastery)",
                  fontFamily: "var(--font-heading), sans-serif",
                }}
              >
                {saving
                  ? "Recording..."
                  : isAnswered
                    ? "Update Recorded Solution"
                    : "Record Solution"}
              </button>

              {isAnswered && (
                <button
                  type="button"
                  onClick={() => void handleCopyForLlmCritique()}
                  className="px-3.5 py-2.5 rounded-xl border font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-subtle)",
                    fontFamily: "var(--font-heading), sans-serif",
                  }}
                >
                  {copiedForCritique ? (
                    <>
                      <Check
                        className="w-3.5 h-3.5"
                        style={{ color: "var(--accent-mastery)" }}
                      />
                      Copied for LLM Critique!
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy for LLM Critique
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {isAnswered && question.keyConsiderations && (
            <div
              className="rounded-2xl border p-4 space-y-1.5"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div
                className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider"
                style={{
                  color: "var(--accent-curiosity)",
                  fontFamily: "var(--font-heading), sans-serif",
                }}
              >
                <Lightbulb className="w-3.5 h-3.5" />
                Expert Lens to Compare Against
              </div>
              <p className="text-xs sm:text-sm leading-relaxed mb-0">
                {renderInlineBold(question.keyConsiderations)}
              </p>
            </div>
          )}

          <div
            className="pt-3 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            {isAnswered ? (
              <>
                <EmeraldCheckStamp
                  label="Solution Recorded"
                  sublabel="Swipe Left ← to continue"
                />
                <button
                  type="button"
                  onClick={onAdvanceNext}
                  className="px-4 py-2.5 rounded-xl text-xs font-extrabold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{
                    backgroundColor: "var(--accent-mastery)",
                    fontFamily: "var(--font-heading), sans-serif",
                  }}
                >
                  {nextLabel}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <div
                className="inline-flex items-center gap-1.5 text-xs font-bold"
                style={{
                  color: "var(--text-muted)",
                  fontFamily: "var(--font-heading), sans-serif",
                }}
              >
                <Lock className="w-3.5 h-3.5" />
                Record your solution to unlock Swipe Left &larr;
              </div>
            )}
          </div>
        </div>
      </LikeableBlock>
    </div>
  );
}