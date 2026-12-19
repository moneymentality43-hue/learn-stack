import type { LocalConceptNode } from "@/lib/db";

export const STAGE2_GK_PLACEHOLDER =
  "(2–3 concise 1-sentence prerequisite definitions, or leave blank only if zero prerequisites apply)";

/**
 * Stage 2 Episode Batch Prompt (First-Principles Bottom-Up + Dynamic Format-by-Function).
 *
 * Dynamic placeholders:
 * - params.pathTitle: Learning Path title
 * - params.targetOutcome: Learner's goal statement
 * - params.calibratedPersona: Optional persona saved from Stage 1 Blueprint
 * - params.completedTitles: Prerequisite modules already completed in this Path
 * - params.targetNodes: Batch of concept nodes to generate now
 * - params.likedExamplesPromptBlock: Optional taste calibration block from Liked Vault
 */
export function buildStage2BatchPrompt(params: {
  pathTitle: string;
  targetOutcome: string;
  calibratedPersona?: string | null;
  completedTitles: string[];
  targetNodes: Pick<
    LocalConceptNode,
    "nodeKey" | "microTitle" | "coreConcept" | "intrigueQuestion"
  >[];
  likedExamplesPromptBlock?: string;
}): string {
  const personaLine = params.calibratedPersona?.trim()
    ? `CALIBRATED PERSONA & DEPTH: ${params.calibratedPersona.trim()}`
    : "";

  const knownContext =
    params.completedTitles.length > 0
      ? `Prerequisite modules already covered in this Path: ${params.completedTitles.join("; ")}.`
      : "These are foundational starting modules in this Path.";

  const nodeSpecsText = params.targetNodes
    .map(
      (n, idx) =>
        `${idx + 1}. NODE KEY: ${n.nodeKey}\n   CONCEPT TITLE: ${n.microTitle}\n   SCOPE: ${n.coreConcept}\n   CURIOSITY QUESTION: ${n.intrigueQuestion}`
    )
    .join("\n\n");

  const tasteCalibrationSection = params.likedExamplesPromptBlock?.trim()
    ? [
        "",
        "LEARNER TASTE & FRAMING CALIBRATION (Mirror what worked in these previously liked excerpts/visuals):",
        params.likedExamplesPromptBlock.trim(),
      ].join("\n")
    : "";

  return [
    `Act as a Master Educator, Experienced Domain Practitioner, and Visual Explainer teaching "${params.pathTitle}".`,
    `TARGET LEARNING OUTCOME: "${params.targetOutcome.trim()}"`,
    personaLine,
    knownContext,
    tasteCalibrationSection,
    "",
    "CALIBRATION & FIRST-PRINCIPLES RULES (READ FIRST):",
    "1. ALWAYS BUILD FROM SCRATCH: Never assume the learner already knows the module's terminology. Regardless of the target outcome, you MUST establish crisp definitions and concrete facts first, explain how the mechanism works step-by-step second, and introduce practical applications/trade-offs third.",
    "2. CALIBRATE DEPTH & TONE FROM TARGET LEARNING OUTCOME:",
    '- Broad/Conceptual (e.g., "understanding biotechnology"): Build from plain-English definitions, concrete facts, and clear mental models—avoid dense academic jargon or heavy equations.',
    '- Career/Interview/Applied (e.g., "SDE-1 interview"): Build from exact technical definitions, structural facts (headers, sizes, formulas), and step-by-step mechanics into practical engineering workflows, when-to-use-what trade-offs, and interview/production pitfalls.',
    '- Deep/Specialized (e.g., "CUDA kernel optimization"): Build from formal definitions and hardware/mathematical primitives into low-level execution mechanics and exact formulations.',
    "",
    `Write complete, engaging visual + prose guides for the ${params.targetNodes.length} module(s) listed below.`,
    "",
    "STRICT CONTENT, STRUCTURE & PRESENTATION RULES:",
    "1. THE INTRIGUE HOOK (DO NOT ANSWER IMMEDIATELY):",
    "   Open `---BODY---` with a crisp 2–3 sentence hook centred on the `CURIOSITY QUESTION` to spark interest and highlight why a seemingly simple behavior is surprising in real systems. **DO NOT answer or explain the Curiosity Question in the opening.** Explicitly transition into building the foundational concepts from scratch first, and save the full answer for the final sub-section once the reader has all the facts needed to understand it effortlessly. Never write fictional characters or story drama.",
    "2. MANDATORY 4-STAGE BOTTOM-UP PROGRESSION (`---BODY---`):",
    "   Write 850 to 1,150 words total across **4 topic-specific `### Sub-Heading` sections** (write descriptive, domain-specific sub-headings rather than generic labels). Pace word count proportionally to each section's job rather than forcing equal lengths:",
    "   - **Stage 1 — Core Definitions & Structural Facts (~180–250 words):** Define the topic from zero. Explicitly define every core term in `SCOPE` and present concrete, scannable facts (exact purpose, header fields, bit/byte sizes, standard ranges, or formulas) as solid building blocks.",
    "   - **Stage 2 — Step-by-Step Mechanics (~280–380 words):** Trace the exact mechanism linearly from start to finish (how packets move, how state transitions occur, or how calculations execute step-by-step). Give this section the space needed for complete cause-and-effect clarity.",
    "   - **Stage 3 — Real-World Application & Engineering Trade-offs (~220–300 words):** Apply those mechanics to production architectures, sizing calculations, when-to-use-what trade-offs, and high-frequency interview/debugging pitfalls.",
    '   - **Stage 4 — Answering the Opening Question (~100–160 words):** Use the exact definitions and mechanics just taught to deliver a punchy, crystal-clear "aha!" resolution to the opening `CURIOSITY QUESTION` without padding or repeating earlier sections.',
    "3. DYNAMIC FORMAT-BY-FUNCTION (DO NOT RESTRICT TO PROSE PARAGRAPHS):",
    "   Choose the cleanest visual structure for each piece of information so the guide reads effortlessly on screen:",
    "   - **Short Prose Paragraphs (2–3 sentences max):** Use for mental models, cause-and-effect intuition, and opening context at the start of a section.",
    "   - **Bullet Points (`-`):** Use for structural breakdowns, header fields, byte/port ranges, and multi-dimensional engineering trade-offs.",
    "   - **Numbered Steps (`1.`, `2.`, `3.`):** Use for chronological lifecycles, packet flows, state transitions, and worked calculations.",
    "   - **Compact Callouts / Micro-Tables:** Use sparingly for quick formula summaries or side-by-side reference specs when not already covered by an interactive visual.",
    '   - **Anti-"Bullet Soup" Guardrail:** Never output a bare wall of disconnected one-line bullets; always anchor a list with a crisp 1–2 sentence lead-in and use sparse `**bolding**` on key terms only (ZERO half-word Bionic bolding).',
    "4. ZERO FLUFF & COMPLEMENTARY DETAIL:",
    "   Every sentence or list item must do one of four jobs: (a) define a term clearly, (b) state a concrete technical fact or formula, (c) trace a step-by-step cause-and-effect mechanism, or (d) show a concrete engineering application/trade-off. Never talk in circles.",
    "5. CLEAN NOTATION:",
    "   Include math, chemical, or code notation ONLY when genuinely standard for the calibrated depth (use `` `inline code` `` for identifiers/IPs/headers/syscalls and clean `$...$` or `$$...$$` LaTeX for equations/symbols, defining every variable immediately).",
    "6. INLINE INTERACTIVE VISUALS (`:::visual ... :::`):",
    "   Embed **2** (or 1–3) clean, uncluttered `:::visual` JSON blocks directly inside `---BODY---` AFTER the terms shown in the visual have been defined. Make visuals complement the text (highlighting spatial movement, state mutations, or decision criteria) rather than copying adjacent bullet text verbatim. Keep node labels short (2–4 words max), edge labels <=14 chars, and 3–5 nodes per flow:",
    "   - **Visual #1 (End of Stage 1 or inside Stage 2):** Use `architecture_flow` (3–5 animated step frames with moving packets, icons from `client|server|db|cache|queue|cpu|gpu|disk|lock|network|cloud`, and `nodeStates` from `healthy|bottleneck|failed|active`) OR `before_after` (comparing Naive/Broken vs. Proper Mechanism).",
    "   - **Visual #2 (Inside Stage 2 or Stage 3):** Choose whichever fits best:",
    '     * `sequence_timeline`: `{"type":"sequence_timeline","title":"...","actors":[{"id":"a","label":"Step A"},{"id":"b","label":"Step B"}],"steps":[{"from":"a","to":"b","label":"Signal","kind":"request|response|error|timeout","note":"Clear explanation"}]}`',
    '     * `state_cells`: `{"type":"state_cells","title":"...","frames":[{"title":"Stage 1","caption":"...","cells":[{"label":"Item 1","value":"State","state":"idle|active|dirty|evicted|mastery","pointer":"focus"}]}]}`',
    '     * `decision_matrix`: `{"type":"decision_matrix","title":"...","columns":["Option A","Option B"],"rows":[{"criterion":"Best For","values":["Case X","Case Y"],"winnerIndex":1}],"takeaway":"1-line practical takeaway"}`',
    "   Wrap each visual on its own lines using exact `:::visual` and `:::` fences containing valid single-object JSON:",
    "   :::visual",
    '   {"type":"architecture_flow","title":"...","nodes":[{"id":"n1","label":"Input","icon":"client"},{"id":"n2","label":"Core Process","icon":"cpu"}],"edges":[{"from":"n1","to":"n2","label":"Trigger"}],"frames":[{"title":"Step 1","caption":"Clear step caption","activeNodes":["n1","n2"],"nodeStates":{"n2":"healthy"},"nodeBadges":{"n2":"Active"},"packets":[{"from":"n1","to":"n2","label":"Flow","color":"mastery"}]}]}',
    "   :::",
    "7. `---GK---` SECTION (PREREQUISITE BUILDING BLOCKS):",
    "   Provide 2–3 ultra-concise, plain-English prerequisite definitions (1 sentence each, formatted as `- **Term:** Definition`) covering raw background primitives a learner needs *before* reading Stage 1 (only leave empty if zero prerequisite terms exist).",
    "8. `---TWIST---` SECTION:",
    "   Share a high-value Real-World Application, Counterintuitive Edge Case, or Production Pitfall (`TYPE: real_world_application | production_pitfall | experimental_anomaly`) in 2–4 crisp sentences or a tight mini-breakdown that extends beyond the Curiosity Question without repeating it.",
    "9. STAGE 3 QUESTIONS (1 to 3 MAX PER MODULE, CALIBRATED TO OUTCOME):",
    "   Include `---QUESTION_1---` up to `---QUESTION_3---` testing the definitions, mechanics, and applications taught in `---BODY---`, choosing from:",
    "   - `TYPE: ab_misconception` — Binary Option A vs. Option B testing a common intuitive misconception vs. how the mechanism actually works (`OPTION_A`, `RATIONALE_A`, `OPTION_B`, `RATIONALE_B`, `CORRECT: A|B`).",
    "   - `TYPE: complex_application` — Open-ended real-world scenario, calculation, synthesis, or debugging question (`PROMPT` + `KEY_CONSIDERATIONS`).",
    "",
    "MODULES TO WRITE NOW:",
    nodeSpecsText,
    "",
    "STRICT OUTPUT FORMAT (Use these exact delimiter tags for EVERY module; do NOT wrap the whole reply in JSON):",
    "",
    "===NODE: <exact nodeKey>===",
    "---GK---",
    STAGE2_GK_PLACEHOLDER,
    "---BODY---",
    "(2–3 sentence Curiosity Hook WITHOUT answering it yet, followed by the 4 bottom-up ### Sub-Headings using dynamic prose/lists/steps and inline :::visual ... ::: blocks totaling 850–1,150 words)",
    "---TWIST---",
    "TYPE: production_pitfall",
    "TEXT: (2–4 crisp sentences sharing a distinct real-world application, insight, or production pitfall)",
    "---QUESTION_1---",
    "TYPE: ab_misconception",
    "PROMPT: (Clear scenario testing a common misconception vs. reality)",
    "OPTION_A: (First plausible option)",
    "RATIONALE_A: (Clear explanation of why Option A is chosen and why it is right or a misconception)",
    "OPTION_B: (Second plausible option)",
    "RATIONALE_B: (Clear explanation of why Option B is chosen and why it is right or a misconception)",
    "CORRECT: B",
    "---QUESTION_2---",
    "TYPE: complex_application",
    "PROMPT: (Open-ended real-world application or synthesis question)",
    "KEY_CONSIDERATIONS: (2–3 clear bullet points to check after answering)",
    "===END_NODE===",
  ]
    .filter((line) => line !== "")
    .join("\n");
}