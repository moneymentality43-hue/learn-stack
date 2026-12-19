<execution_report run_id="2026-12-19_23-20-07" repo_name="scroll-novel-learn" repo_id="ec7cfdd4" rolled_back="true">
  <rollback_notice>
    One or more file operations failed. ALL file changes from this turn were atomically rolled back and all terminal commands were skipped.
    Reverted items:
    - RESTORED: components/TranceReader.tsx
    - RESTORED: lib/reader-engine.ts
    - RESTORED: app/globals.css
    Please inspect the errors below and send a corrected patch.
  </rollback_notice>

  <applied_files>
    - FAILED (Patch block #1 failed: SEARCH snippet not found in file.): prompt/stage2-episode.ts
    - PATCHED -> ROLLED BACK: components/TranceReader.tsx
    - PATCHED -> ROLLED BACK: lib/reader-engine.ts
    - PATCHED -> ROLLED BACK: app/globals.css
  </applied_files>

  <command_results>
    <command cmd="npm test &amp;&amp; npx tsc --noEmit &amp;&amp; npm run lint" cwd="." status="skipped" exit_code="skipped" duration_ms="0">
      (skipped because file changes failed and were rolled back)
    </command>
  </command_results>

  <requested_files>
    <file path="prompt/stage2-episode.ts" lines="129">
import type { LocalConceptNode } from "@/lib/db";

export const STAGE2_GK_PLACEHOLDER =
  "(2–3 concise 1-sentence prerequisite definitions, or leave blank only if zero prerequisites apply)";

/**
 * Stage 2 Episode Batch Prompt (First-Principles + Dynamic Format-by-Function).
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
    "   Open `---BODY---` with a crisp 2–3 sentence hook centred on the `CURIOSITY QUESTION` to spark interest and highlight why a seemingly simple behavior is surprising in real systems. **DO NOT answer or explain the Curiosity Question in the opening.** Explicitly transition into building the foundational concepts from scratch first, and save the full answer for the final sub-section once the reader has all the facts needed to understand it effortlessly.",
    "2. DYNAMIC FORMAT-BY-FUNCTION (DO NOT RESTRICT TO PROSE PARAGRAPHS):",
    "   For every Bold text(heading, title, important word) add this  `### Section Heading` (highlighted in orange in the reader) and format the text into clear, sensible structures based on what makes each part easiest to read and understand—use short paragraphs for core intuition, bullet points for properties or key facts, numbered lists for step-by-step mechanics, and compact tables for comparisons use what ever is necessary if it increase readability and understanding also space things out for easy reading donot cluter paragraphs if some text is too long space it by starting in the next line or use points to make it more digestible.",
    "3. ZERO FLUFF & STRICT RELEVANCE:",
    "   Include zero fluff and no unrelated or tangential details. Never talk in circles—every sentence must directly build the reader's understanding of the topic.",
    "4. CLEAN NOTATION:",
    "   Include math, chemical, or code notation where it genuinely increases understanding (use `` `inline code` `` for identifiers/IPs/headers/syscalls and clean `$...$` or `$$...$$` LaTeX for equations/symbols, defining every variable immediately).",
    "5. INLINE INTERACTIVE VISUALS (`:::visual ... :::`):",
    "   Since visuals render interactively and do not add text bloat, embed as many clean, uncluttered `:::visual` JSON blocks inside `---BODY---` as needed whenever they deepen the reader's understanding. Always place a visual AFTER the terms shown in it have been defined, and make visuals complement the text (highlighting spatial movement, protocol sequences, state mutations, or decision criteria) rather than copying adjacent text verbatim. Keep node labels short (2–4 words max), edge labels <=14 chars, and 3–5 nodes per flow.",
    "   Available visual types (use whichever fit best and as often as helpful):",
    "   - `architecture_flow`: Animated step frames (3–5 frames) with moving packets, icons from `client|server|db|cache|queue|cpu|gpu|disk|lock|network|cloud`, and `nodeStates` from `healthy|bottleneck|failed|active`:",
    '     `{"type":"architecture_flow","title":"...","nodes":[{"id":"n1","label":"Input","icon":"client"},{"id":"n2","label":"Core Process","icon":"cpu"}],"edges":[{"from":"n1","to":"n2","label":"Trigger"}],"frames":[{"title":"Step 1","caption":"Clear step caption","activeNodes":["n1","n2"],"nodeStates":{"n2":"healthy"},"nodeBadges":{"n2":"Active"},"packets":[{"from":"n1","to":"n2","label":"Flow","color":"mastery"}]}]}`',
    "   - `before_after`: Side-by-side comparison contrasting a Naive/Broken approach vs. the Proper Mechanism.",
    "   - `sequence_timeline`: Step-by-step interactions between actors:",
    '     `{"type":"sequence_timeline","title":"...","actors":[{"id":"a","label":"Step A"},{"id":"b","label":"Step B"}],"steps":[{"from":"a","to":"b","label":"Signal","kind":"request|response|error|timeout","note":"Clear explanation"}]}`',
    "   - `state_cells`: Frame-by-frame header, buffer, or state changes:",
    '     `{"type":"state_cells","title":"...","frames":[{"title":"Stage 1","caption":"...","cells":[{"label":"Item 1","value":"State","state":"idle|active|dirty|evicted|mastery","pointer":"focus"}]}]}`',
    "   - `decision_matrix`: Structured trade-off and \"when-to-use-what\" comparison:",
    '     `{"type":"decision_matrix","title":"...","columns":["Option A","Option B"],"rows":[{"criterion":"Best For","values":["Case X","Case Y"],"winnerIndex":1}],"takeaway":"1-line practical takeaway"}`',
    "   Wrap each visual on its own lines using exact `:::visual` and `:::` fences containing valid single-object JSON:",
    "   :::visual",
    '   {"type":"architecture_flow","title":"...","nodes":[{"id":"n1","label":"Input","icon":"client"},{"id":"n2","label":"Core Process","icon":"cpu"}],"edges":[{"from":"n1","to":"n2","label":"Trigger"}],"frames":[{"title":"Step 1","caption":"Clear step caption","activeNodes":["n1","n2"],"nodeStates":{"n2":"healthy"},"nodeBadges":{"n2":"Active"},"packets":[{"from":"n1","to":"n2","label":"Flow","color":"mastery"}]}]}',
    "   :::",
    "6. `---GK---` SECTION (PREREQUISITE BUILDING BLOCKS):",
    "   Provide ultra-concise, plain-English prerequisite definitions (1 sentence each, formatted as `- **Term:** Definition`) covering raw background primitives a learner needs *before* reading `---BODY---` (only leave empty if zero prerequisite terms exist).",
    "7. PRACTICE QUESTIONS (1 to 3 MAX PER MODULE, CALIBRATED TO OUTCOME):",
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
    "(2–3 sentence Curiosity Hook WITHOUT answering it yet, followed by clear, well-structured content with ### Section Headings and visuals that make the reader thoroughly understand the topic, ending with the full answer to the Curiosity Question)",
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
    </file>
  </requested_files>
</execution_report>
