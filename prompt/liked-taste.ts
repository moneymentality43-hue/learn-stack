import type { LocalLikedItem } from "@/lib/db";

/**
 * Taste & Framing Calibration Prompt exported from LikedVaultDrawer
 * and optionally injected into Stage 2 Episode Batch Prompts.
 */
export function buildLikedTastePrompt(
  likes: LocalLikedItem[],
  rangeLabel: string
): string {
  if (likes.length === 0) return "";

  const hooks = likes.filter((l) => l.targetType === "hook_question");
  const visuals = likes.filter((l) => l.targetType === "visual_diagram");
  const sections = likes.filter((l) => l.targetType === "content_section");
  const insights = likes.filter((l) => l.targetType === "expert_insight");
  const practiceQs = likes.filter((l) => l.targetType === "stage3_question");

  const lines: string[] = [
    `Below are ${likes.length} excerpt(s) and visual diagram(s) I explicitly LIKED (${rangeLabel}) while studying.`,
    "Analyze WHY these exact curiosity questions, visual mental models, explanations, and real-world examples clicked immediately for me.",
    "For my upcoming learning modules, mirror this exact clarity, calibrated depth, visual simplicity, and question design (no fictional stories or unnecessary jargon).",
    "",
  ];

  if (hooks.length > 0) {
    lines.push("### 1. Curiosity Questions I Liked:");
    hooks.forEach((h, i) => {
      lines.push(
        `${i + 1}. [${h.pathTitle} — ${h.nodeTitle}] ${h.contentText}`
      );
    });
    lines.push("");
  }

  if (visuals.length > 0) {
    lines.push("### 2. Visual Diagrams & Mental Models I Liked:");
    visuals.forEach((v, i) => {
      lines.push(
        `${i + 1}. [${v.pathTitle} — ${v.nodeTitle}] ${v.contentText}`
      );
    });
    lines.push("");
  }

  if (sections.length > 0) {
    lines.push("### 3. Explanations & Sub-Sections I Liked:");
    sections.forEach((s, i) => {
      const heading = s.sectionHeading ? ` — "${s.sectionHeading}"` : "";
      lines.push(`${i + 1}. [${s.pathTitle} / ${s.nodeTitle}${heading}]`);
      lines.push(s.contentText);
      lines.push("");
    });
  }

  if (insights.length > 0) {
    lines.push("### 4. Real-World Applications & Insights I Liked:");
    insights.forEach((ins, i) => {
      lines.push(
        `${i + 1}. [${ins.pathTitle} — ${ins.nodeTitle}] ${ins.contentText}`
      );
    });
    lines.push("");
  }

  if (practiceQs.length > 0) {
    lines.push("### 5. Diagnostic & Application Questions I Liked:");
    practiceQs.forEach((q, i) => {
      lines.push(
        `${i + 1}. [${q.pathTitle} — ${q.nodeTitle}] ${q.contentText}`
      );
    });
    lines.push("");
  }

  return lines.join("\n").trim();
}