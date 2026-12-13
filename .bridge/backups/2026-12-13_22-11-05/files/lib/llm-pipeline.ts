import type {
  ClosingCheck,
  LocalConceptNode,
  Stage3Question,
} from "@/lib/db";
import { STAGE2_GK_PLACEHOLDER } from "@/prompt/stage2-episode";

export { buildStage1BlueprintPrompt } from "@/prompt/stage1-blueprint";
export { buildStage2BatchPrompt } from "@/prompt/stage2-episode";

export interface BlueprintNodeSpec {
  nodeKey: string;
  microTitle: string;
  coreConcept: string;
  intrigueQuestion: string;
  prerequisites: string[];
}

export interface ParsedBlueprint {
  calibratedPersona: string | null;
  pathTitle: string;
  nodes: BlueprintNodeSpec[];
}

export type BlueprintParseResult =
  | { ok: true; data: ParsedBlueprint }
  | { ok: false; error: string };

export interface ParsedEpisodeItem {
  nodeKey: string;
  gkNotes: string[];
  bodyMarkdown: string;
  twistType: string;
  twistCallout: string;
  closingCheck: ClosingCheck | null;
  questions: Stage3Question[];
  wordCount: number;
}

export type EpisodeBatchParseResult =
  | { ok: true; episodes: ParsedEpisodeItem[] }
  | { ok: false; error: string };

function firstGroup(match: RegExpMatchArray | null): string {
  if (!match) return "";
  const [, group] = match;
  return group ? group.trim() : "";
}

>>>>>>> REPLACE

<<<<<<< SEARCH
/**
 * Domain-general Stage 2 Episode Batch Prompt that auto-calibrates depth,
 * explanation style, notation, visuals, and questions directly from `TARGET LEARNING OUTCOME`
 * (and optional `calibratedPersona` saved from Stage 1).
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
    "STRICT CONTENT, STRUCTURE & VISUAL RULES:",
    "1. THE INTRIGUE HOOK (DO NOT ANSWER IMMEDIATELY):",
    "   Open `---BODY---` with a crisp 2–3 sentence hook centred on the `CURIOSITY QUESTION` to spark interest and highlight why a seemingly simple behavior is surprising in real systems. **DO NOT answer or explain the Curiosity Question in the opening.** Explicitly transition into building the foundational concepts from scratch first, and save the full answer for the final sub-section once the reader has all the facts needed to understand it effortlessly. Never write fictional characters or story drama.",
    "2. MANDATORY BOTTOM-UP PROGRESSION (`---BODY---`):",
    "   Write 850 to 1,150 words divided into **4 structured `### Sub-Heading` sections** (<=250 words per sub-section, crisp 2–4 sentence paragraphs, sparse `**bolding**` on key terms, ZERO half-word Bionic bolding, ZERO circular filler or vague generalizations):",
    "   - **Sub-Heading 1 — Core Definitions & Foundational Facts:** Define the topic from zero. Explicitly define every core term in `SCOPE` and present concrete, digestible facts (e.g., exact purpose, structure, bit/byte sizes, standard ranges, or formulas) so the learner has solid building blocks before moving forward.",
    "   - **Sub-Heading 2 — How It Works Step-by-Step (Core Mechanics):** Trace the exact mechanism linearly from start to finish (e.g., how data moves, how components interact, or how calculations are computed step-by-step). Every sentence must advance cause-and-effect understanding.",
    "   - **Sub-Heading 3 — Real-World Application & Engineering Trade-offs:** Apply those basics to practical scenarios, calculations, architectural trade-offs, and common interview/real-world questions.",
    '   - **Sub-Heading 4 — Answering the Opening Question:** Use the exact definitions and mechanics just taught to deliver a crystal-clear, "aha!" resolution to the opening `CURIOSITY QUESTION`.',
    "3. ZERO FLUFF RULE:",
    "   Every sentence must do one of four jobs: (a) define a term clearly, (b) state a concrete technical fact or formula, (c) trace a step-by-step mechanism, or (d) show a concrete application/trade-off. Never talk in circles around a concept without explaining what it actually is.",
    "4. CLEAN NOTATION:",
    "   Include math, chemical, or code notation ONLY when genuinely standard for the calibrated depth (use `` `inline code` `` for identifiers/IPs/headers and clean `$...$` LaTeX for equations/symbols, defining every variable immediately).",
    "5. INLINE INTERACTIVE VISUALS (`:::visual ... :::`):",
    "   Embed **2** (or 1–3) clean, uncluttered `:::visual` JSON blocks directly inside `---BODY---` AFTER the terms shown in the visual have been defined (keep node labels short—2 to 4 words max, edge labels <=14 chars, and 3–5 nodes per flow so diagrams stay clean without crossing edges):",
    "   - **Visual #1 (Place at the end of Sub-Heading 1 or inside Sub-Heading 2 to illustrate the core structure/flow):** Use `architecture_flow` (3–5 animated step frames with moving packets, icons from `client|server|db|cache|queue|cpu|gpu|disk|lock|network|cloud`, and `nodeStates` from `healthy|bottleneck|failed|active`) OR `before_after` (comparing Naive/Broken vs. Proper Mechanism).",
    "   - **Visual #2 (Place inside Sub-Heading 2 or Sub-Heading 3 to reinforce mechanics, state changes, or trade-offs):** Choose whichever fits the concept best:",
    '     * `sequence_timeline`: `{"type":"sequence_timeline","title":"...","actors":[{"id":"a","label":"Step A"},{"id":"b","label":"Step B"}],"steps":[{"from":"a","to":"b","label":"Signal","kind":"request|response|error|timeout","note":"Clear explanation"}]}`',
    '     * `state_cells`: `{"type":"state_cells","title":"...","frames":[{"title":"Stage 1","caption":"...","cells":[{"label":"Item 1","value":"State","state":"idle|active|dirty|evicted|mastery","pointer":"focus"}]}]}`',
    '     * `decision_matrix`: `{"type":"decision_matrix","title":"...","columns":["Option A","Option B"],"rows":[{"criterion":"Best For","values":["Case X","Case Y"],"winnerIndex":1}],"takeaway":"1-line practical takeaway"}`',
    "   Wrap each visual on its own lines using exact `:::visual` and `:::` fences containing valid single-object JSON:",
    "   :::visual",
    '   {"type":"architecture_flow","title":"...","nodes":[{"id":"n1","label":"Input","icon":"client"},{"id":"n2","label":"Core Process","icon":"cpu"}],"edges":[{"from":"n1","to":"n2","label":"Trigger"}],"frames":[{"title":"Step 1","caption":"Clear step caption","activeNodes":["n1","n2"],"nodeStates":{"n2":"healthy"},"nodeBadges":{"n2":"Active"},"packets":[{"from":"n1","to":"n2","label":"Flow","color":"mastery"}]}]}',
    "   :::",
    "6. `---GK---` SECTION (PREREQUISITE BUILDING BLOCKS):",
    "   Provide 2–3 ultra-concise, plain-English prerequisite definitions (1 sentence each, formatted as `- **Term:** Definition`) covering raw background primitives a learner needs *before* reading Sub-Heading 1 (only leave empty if zero prerequisite terms exist).",
    "7. `---TWIST---` SECTION:",
    "   Share a high-value Real-World Application, Counterintuitive Edge Case, or Production Pitfall (`TYPE: real_world_application | production_pitfall | experimental_anomaly`) that extends beyond the Curiosity Question without repeating it.",
    "8. STAGE 3 QUESTIONS (1 to 3 MAX PER MODULE, CALIBRATED TO OUTCOME):",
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
    "(2–3 concise 1-sentence prerequisite definitions, or leave blank only if zero prerequisites apply)",
    "---BODY---",
    "(2–3 sentence Curiosity Hook WITHOUT answering it yet, followed by the 4 bottom-up ### Sub-Headings and inline :::visual ... ::: blocks totaling 850–1,150 words)",
    "---TWIST---",
    "TYPE: real_world_application",
    "TEXT: (2–3 clear sentences sharing a distinct real-world application, insight, or production pitfall)",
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
    "KEY_CONSIDERATIONS: (2–3 clear points to check after answering)",
    "===END_NODE===",
  ]
    .filter((line) => line !== "")
    .join("\n");
}
=======

export function parseStage1Blueprint(rawInput: string): BlueprintParseResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: "Please paste the JSON output from your LLM." };
  }

  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    return {
      ok: false,
      error:
        "No JSON object `{ ... }` found. Make sure you copied the full Stage 1 Blueprint output.",
    };
  }

  const jsonCandidate = trimmed.slice(firstBrace, lastBrace + 1);
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonCandidate);
  } catch {
    return {
      ok: false,
      error:
        "Invalid JSON syntax in pasted output. Check that the LLM reply finished generating completely.",
    };
  }

  if (typeof parsed !== "object" || parsed === null) {
    return { ok: false, error: "Blueprint root must be a JSON object." };
  }

  const record = parsed as Record<string, unknown>;
  const pathTitle =
    typeof record.pathTitle === "string" ? record.pathTitle.trim() : "";
  if (!pathTitle) {
    return {
      ok: false,
      error: 'Blueprint JSON is missing a non-empty `"pathTitle"` field.',
    };
  }

  const calibratedPersona =
    typeof record.calibratedPersona === "string" &&
    record.calibratedPersona.trim().length > 0
      ? record.calibratedPersona.trim()
      : null;

  if (!Array.isArray(record.nodes) || record.nodes.length === 0) {
    return {
      ok: false,
      error: 'Blueprint JSON must contain a non-empty `"nodes"` array.',
    };
  }

  const nodes: BlueprintNodeSpec[] = [];
  const keySet = new Set<string>();

  for (let i = 0; i < record.nodes.length; i++) {
    const item = record.nodes[i] as Record<string, unknown> | null;
    if (!item || typeof item !== "object") {
      return { ok: false, error: `Node at index ${i} is not a valid object.` };
    }

    const nodeKey =
      typeof item.nodeKey === "string" ? item.nodeKey.trim() : "";
    const microTitle =
      typeof item.microTitle === "string" ? item.microTitle.trim() : "";
    const coreConcept =
      typeof item.coreConcept === "string" ? item.coreConcept.trim() : "";
    const intrigueQuestion =
      typeof item.intrigueQuestion === "string"
        ? item.intrigueQuestion.trim()
        : "";

    if (!nodeKey || !microTitle || !coreConcept || !intrigueQuestion) {
      return {
        ok: false,
        error: `Node "${nodeKey || `#${i + 1}`}" is missing nodeKey, microTitle, coreConcept, or intrigueQuestion.`,
      };
    }

    if (keySet.has(nodeKey)) {
      return {
        ok: false,
        error: `Duplicate nodeKey "${nodeKey}" found in blueprint.`,
      };
    }

    const rawPrereqs = Array.isArray(item.prerequisites)
      ? item.prerequisites
      : [];
    const prerequisites = Array.from(
      new Set(
        rawPrereqs
          .filter((p): p is string => typeof p === "string")
          .map((p) => p.trim())
          .filter(Boolean)
      )
    );

    keySet.add(nodeKey);
    nodes.push({
      nodeKey,
      microTitle,
      coreConcept,
      intrigueQuestion,
      prerequisites,
    });
  }

  const inDegree = new Map<string, number>();
  const dependents = new Map<string, string[]>();

  for (const node of nodes) {
    inDegree.set(node.nodeKey, 0);
    dependents.set(node.nodeKey, []);
  }

  for (const node of nodes) {
    for (const reqKey of node.prerequisites) {
      if (reqKey === node.nodeKey) {
        return {
          ok: false,
          error: `Node "${node.nodeKey}" lists itself as its own prerequisite.`,
        };
      }
      if (!keySet.has(reqKey)) {
        return {
          ok: false,
          error: `Node "${node.nodeKey}" references unknown prerequisite "${reqKey}".`,
        };
      }
      inDegree.set(node.nodeKey, (inDegree.get(node.nodeKey) ?? 0) + 1);
      dependents.get(reqKey)?.push(node.nodeKey);
    }
  }

  const queue: string[] = [];
  for (const [key, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(key);
  }

  let visitedCount = 0;
  while (queue.length > 0) {
    const current = queue.shift()!;
    visitedCount++;
    for (const childKey of dependents.get(current) ?? []) {
      const nextDeg = (inDegree.get(childKey) ?? 1) - 1;
      inDegree.set(childKey, nextDeg);
      if (nextDeg === 0) {
        queue.push(childKey);
      }
    }
  }

  if (visitedCount !== nodes.length) {
    return {
      ok: false,
      error:
        "Circular prerequisite dependency detected in DAG. Ask your LLM to ensure prerequisites strictly point to earlier concepts.",
    };
  }

  return {
    ok: true,
    data: { calibratedPersona, pathTitle, nodes },
  };
}

export function computeDownstreamCounts(
  nodes: Pick<LocalConceptNode, "nodeKey" | "prerequisites">[]
): Map<string, number> {
  const childrenMap = new Map<string, string[]>();
  for (const n of nodes) {
    childrenMap.set(n.nodeKey, []);
  }
  for (const n of nodes) {
    for (const req of n.prerequisites) {
      childrenMap.get(req)?.push(n.nodeKey);
    }
  }

  const counts = new Map<string, number>();
  for (const n of nodes) {
    const visited = new Set<string>();
    const stack = [...(childrenMap.get(n.nodeKey) ?? [])];
    while (stack.length > 0) {
      const curr = stack.pop()!;
      if (!visited.has(curr)) {
        visited.add(curr);
        for (const next of childrenMap.get(curr) ?? []) {
          stack.push(next);
        }
      }
    }
    counts.set(n.nodeKey, visited.size);
  }
  return counts;
}

export function computeTopologicalDepths(
  nodes: Pick<LocalConceptNode, "nodeKey" | "prerequisites">[]
): Map<string, number> {
  const byKey = new Map(nodes.map((n) => [n.nodeKey, n]));
  const memo = new Map<string, number>();
  const visiting = new Set<string>();

  function dfs(key: string): number {
    if (memo.has(key)) return memo.get(key)!;
    if (visiting.has(key)) return 0;
    visiting.add(key);

    const node = byKey.get(key);
    let maxParent = -1;
    if (node) {
      for (const req of node.prerequisites) {
        if (byKey.has(req)) {
          maxParent = Math.max(maxParent, dfs(req));
        }
      }
    }

    visiting.delete(key);
    const depth = maxParent + 1;
    memo.set(key, depth);
    return depth;
  }

  for (const n of nodes) {
    dfs(n.nodeKey);
  }
  return memo;
}

export function pickNextNodesForBatchPrompt(
  nodes: LocalConceptNode[],
  limit = 2
): LocalConceptNode[] {
  const downstream = computeDownstreamCounts(nodes);
  const depths = computeTopologicalDepths(nodes);

  return nodes
    .filter(
      (n) =>
        n.status !== "completed" && n.status !== "skipped" && !n.hasContent
    )
    .sort((a, b) => {
      const aUnlocked =
        a.status === "unlocked" || a.status === "in_progress" ? 0 : 1;
      const bUnlocked =
        b.status === "unlocked" || b.status === "in_progress" ? 0 : 1;
      if (aUnlocked !== bUnlocked) return aUnlocked - bUnlocked;

      const depthDiff =
        (depths.get(a.nodeKey) ?? 0) - (depths.get(b.nodeKey) ?? 0);
      if (depthDiff !== 0) return depthDiff;

      const downDiff =
        (downstream.get(b.nodeKey) ?? 0) - (downstream.get(a.nodeKey) ?? 0);
      if (downDiff !== 0) return downDiff;

      return a.nodeKey.localeCompare(b.nodeKey, undefined, { numeric: true });
    })
    .slice(0, limit);
}

/**
 * Domain-general Stage 2 Episode Batch Prompt that auto-calibrates depth,
 * explanation style, notation, visuals, and questions directly from `TARGET LEARNING OUTCOME`
 * (and optional `calibratedPersona` saved from Stage 1).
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
    "STRICT CONTENT, STRUCTURE & VISUAL RULES:",
    "1. THE INTRIGUE HOOK (DO NOT ANSWER IMMEDIATELY):",
    "   Open `---BODY---` with a crisp 2–3 sentence hook centred on the `CURIOSITY QUESTION` to spark interest and highlight why a seemingly simple behavior is surprising in real systems. **DO NOT answer or explain the Curiosity Question in the opening.** Explicitly transition into building the foundational concepts from scratch first, and save the full answer for the final sub-section once the reader has all the facts needed to understand it effortlessly. Never write fictional characters or story drama.",
    "2. MANDATORY BOTTOM-UP PROGRESSION (`---BODY---`):",
    "   Write 850 to 1,150 words divided into **4 structured `### Sub-Heading` sections** (<=250 words per sub-section, crisp 2–4 sentence paragraphs, sparse `**bolding**` on key terms, ZERO half-word Bionic bolding, ZERO circular filler or vague generalizations):",
    "   - **Sub-Heading 1 — Core Definitions & Foundational Facts:** Define the topic from zero. Explicitly define every core term in `SCOPE` and present concrete, digestible facts (e.g., exact purpose, structure, bit/byte sizes, standard ranges, or formulas) so the learner has solid building blocks before moving forward.",
    "   - **Sub-Heading 2 — How It Works Step-by-Step (Core Mechanics):** Trace the exact mechanism linearly from start to finish (e.g., how data moves, how components interact, or how calculations are computed step-by-step). Every sentence must advance cause-and-effect understanding.",
    "   - **Sub-Heading 3 — Real-World Application & Engineering Trade-offs:** Apply those basics to practical scenarios, calculations, architectural trade-offs, and common interview/real-world questions.",
    '   - **Sub-Heading 4 — Answering the Opening Question:** Use the exact definitions and mechanics just taught to deliver a crystal-clear, "aha!" resolution to the opening `CURIOSITY QUESTION`.',
    "3. ZERO FLUFF RULE:",
    "   Every sentence must do one of four jobs: (a) define a term clearly, (b) state a concrete technical fact or formula, (c) trace a step-by-step mechanism, or (d) show a concrete application/trade-off. Never talk in circles around a concept without explaining what it actually is.",
    "4. CLEAN NOTATION:",
    "   Include math, chemical, or code notation ONLY when genuinely standard for the calibrated depth (use `` `inline code` `` for identifiers/IPs/headers and clean `$...$` LaTeX for equations/symbols, defining every variable immediately).",
    "5. INLINE INTERACTIVE VISUALS (`:::visual ... :::`):",
    "   Embed **2** (or 1–3) clean, uncluttered `:::visual` JSON blocks directly inside `---BODY---` AFTER the terms shown in the visual have been defined (keep node labels short—2 to 4 words max, edge labels <=14 chars, and 3–5 nodes per flow so diagrams stay clean without crossing edges):",
    "   - **Visual #1 (Place at the end of Sub-Heading 1 or inside Sub-Heading 2 to illustrate the core structure/flow):** Use `architecture_flow` (3–5 animated step frames with moving packets, icons from `client|server|db|cache|queue|cpu|gpu|disk|lock|network|cloud`, and `nodeStates` from `healthy|bottleneck|failed|active`) OR `before_after` (comparing Naive/Broken vs. Proper Mechanism).",
    "   - **Visual #2 (Place inside Sub-Heading 2 or Sub-Heading 3 to reinforce mechanics, state changes, or trade-offs):** Choose whichever fits the concept best:",
    '     * `sequence_timeline`: `{"type":"sequence_timeline","title":"...","actors":[{"id":"a","label":"Step A"},{"id":"b","label":"Step B"}],"steps":[{"from":"a","to":"b","label":"Signal","kind":"request|response|error|timeout","note":"Clear explanation"}]}`',
    '     * `state_cells`: `{"type":"state_cells","title":"...","frames":[{"title":"Stage 1","caption":"...","cells":[{"label":"Item 1","value":"State","state":"idle|active|dirty|evicted|mastery","pointer":"focus"}]}]}`',
    '     * `decision_matrix`: `{"type":"decision_matrix","title":"...","columns":["Option A","Option B"],"rows":[{"criterion":"Best For","values":["Case X","Case Y"],"winnerIndex":1}],"takeaway":"1-line practical takeaway"}`',
    "   Wrap each visual on its own lines using exact `:::visual` and `:::` fences containing valid single-object JSON:",
    "   :::visual",
    '   {"type":"architecture_flow","title":"...","nodes":[{"id":"n1","label":"Input","icon":"client"},{"id":"n2","label":"Core Process","icon":"cpu"}],"edges":[{"from":"n1","to":"n2","label":"Trigger"}],"frames":[{"title":"Step 1","caption":"Clear step caption","activeNodes":["n1","n2"],"nodeStates":{"n2":"healthy"},"nodeBadges":{"n2":"Active"},"packets":[{"from":"n1","to":"n2","label":"Flow","color":"mastery"}]}]}',
    "   :::",
    "6. `---GK---` SECTION (PREREQUISITE BUILDING BLOCKS):",
    "   Provide 2–3 ultra-concise, plain-English prerequisite definitions (1 sentence each, formatted as `- **Term:** Definition`) covering raw background primitives a learner needs *before* reading Sub-Heading 1 (only leave empty if zero prerequisite terms exist).",
    "7. `---TWIST---` SECTION:",
    "   Share a high-value Real-World Application, Counterintuitive Edge Case, or Production Pitfall (`TYPE: real_world_application | production_pitfall | experimental_anomaly`) that extends beyond the Curiosity Question without repeating it.",
    "8. STAGE 3 QUESTIONS (1 to 3 MAX PER MODULE, CALIBRATED TO OUTCOME):",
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
    "(2–3 concise 1-sentence prerequisite definitions, or leave blank only if zero prerequisites apply)",
    "---BODY---",
    "(2–3 sentence Curiosity Hook WITHOUT answering it yet, followed by the 4 bottom-up ### Sub-Headings and inline :::visual ... ::: blocks totaling 850–1,150 words)",
    "---TWIST---",
    "TYPE: real_world_application",
    "TEXT: (2–3 clear sentences sharing a distinct real-world application, insight, or production pitfall)",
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
    "KEY_CONSIDERATIONS: (2–3 clear points to check after answering)",
    "===END_NODE===",
  ]
    .filter((line) => line !== "")
    .join("\n");
}

function stripInlineVisualBlocksForWordCount(markdown: string): string {
  return markdown.replace(/:::visual\b[^\n]*\n[\s\S]*?:::/gi, " ");
}

function countWords(text: string): number {
  const cleaned = stripInlineVisualBlocksForWordCount(text).trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

function parseGkSection(rawGk: string): string[] {
  const trimmed = rawGk.trim();
  if (!trimmed) return [];

  const ignoredTokens = new Set([
    "none",
    "none.",
    "empty",
    "n/a",
    "(leave blank if no hard terms, or write 1 line per term)",
    "(leave blank unless 1–3 concise prerequisite definitions are genuinely needed)",
    "(leave blank unless 1–3 short prerequisite definitions are genuinely helpful)",
    STAGE2_GK_PLACEHOLDER.toLowerCase(),
    "(empty)",
    "nil",
  ]);
  if (ignoredTokens.has(trimmed.toLowerCase())) {
    return [];
  }

  return trimmed
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*•]\s*/, "").trim())
    .filter((line) => line.length > 0 && !ignoredTokens.has(line.toLowerCase()));
}

function parseTwistSection(rawTwist: string): {
  twistType: string;
  twistCallout: string;
} {
  const trimmed = rawTwist.trim();
  if (!trimmed) {
    return { twistType: "real_world_application", twistCallout: "" };
  }

  const parsedType = firstGroup(trimmed.match(/^TYPE:\s*(.+)$/im));
  const parsedText = firstGroup(trimmed.match(/^TEXT:\s*([\s\S]+)$/im));

  const twistType = parsedType || "real_world_application";
  const twistCallout =
    parsedText || trimmed.replace(/^TYPE:\s*.+$/im, "").trim();

  return { twistType, twistCallout };
}

function parseLegacyCheckSection(rawCheck: string): ClosingCheck | null {
  const trimmed = rawCheck.trim();
  if (!trimmed) return null;

  const question = firstGroup(trimmed.match(/^QUESTION:\s*(.+)$/im));
  const optA = firstGroup(trimmed.match(/^OPTION_A:\s*(.+)$/im));
  const optB = firstGroup(trimmed.match(/^OPTION_B:\s*(.+)$/im));
  const optC = firstGroup(trimmed.match(/^OPTION_C:\s*(.+)$/im));
  const optD = firstGroup(trimmed.match(/^OPTION_D:\s*(.+)$/im));
  const ansLetter = firstGroup(trimmed.match(/^ANSWER:\s*([A-D])/im));

  if (question && optA && optB) {
    const options = [
      optA,
      optB,
      ...(optC ? [optC] : []),
      ...(optD ? [optD] : []),
    ];
    const letter = ansLetter ? ansLetter.toUpperCase() : "A";
    const letterIndex = ["A", "B", "C", "D"].indexOf(letter);
    const correctIndex =
      letterIndex >= 0 && letterIndex < options.length ? letterIndex : 0;

    return {
      question,
      options,
      correctIndex,
    };
  }

  return null;
}

function parseSingleQuestionBlock(
  rawBlock: string,
  indexOneBased: number
): Stage3Question | null {
  const trimmed = rawBlock.trim();
  if (!trimmed) return null;

  const rawType = firstGroup(trimmed.match(/^TYPE:\s*(.+)$/im)).toLowerCase();
  const id = `q${indexOneBased}`;

  if (
    rawType.includes("complex") ||
    rawType.includes("application") ||
    (!rawType.includes("ab") && !/OPTION_A:/i.test(trimmed))
  ) {
    const prompt = firstGroup(
      trimmed.match(/^PROMPT:\s*([\s\S]*?)(?=^KEY_CONSIDERATIONS:|$)/im)
    );
    const keyConsiderations = firstGroup(
      trimmed.match(/^KEY_CONSIDERATIONS:\s*([\s\S]+)$/im)
    );
    if (!prompt) return null;

    return {
      id,
      type: "complex_application",
      prompt,
      keyConsiderations: keyConsiderations || null,
    };
  }

  const prompt = firstGroup(
    trimmed.match(/^PROMPT:\s*([\s\S]*?)(?=^OPTION_A:)/im)
  );
  const optionA = firstGroup(
    trimmed.match(/^OPTION_A:\s*([\s\S]*?)(?=^RATIONALE_A:|^OPTION_B:)/im)
  );
  const rationaleA = firstGroup(
    trimmed.match(/^RATIONALE_A:\s*([\s\S]*?)(?=^OPTION_B:)/im)
  );
  const optionB = firstGroup(
    trimmed.match(
      /^OPTION_B:\s*([\s\S]*?)(?=^RATIONALE_B:|^CORRECT:|^ANSWER:|$)/im
    )
  );
  const rationaleB = firstGroup(
    trimmed.match(/^RATIONALE_B:\s*([\s\S]*?)(?=^CORRECT:|^ANSWER:|$)/im)
  );
  const correctLetter = firstGroup(
    trimmed.match(/^(?:CORRECT|ANSWER):\s*([AB])/im)
  ).toUpperCase();

  if (!prompt || !optionA || !optionB) {
    return null;
  }

  const correctOption: "A" | "B" = correctLetter === "B" ? "B" : "A";

  return {
    id,
    type: "ab_misconception",
    prompt,
    optionA,
    rationaleA:
      rationaleA ||
      (correctOption === "A"
        ? "Correct — aligns directly with the core mechanism."
        : "Common misconception — overlooks a key constraint."),
    optionB,
    rationaleB:
      rationaleB ||
      (correctOption === "B"
        ? "Correct — aligns directly with the core mechanism."
        : "Common misconception — overlooks a key constraint."),
    correctOption,
  };
}

function convertLegacyCheckToQuestions(
  check: ClosingCheck | null
): Stage3Question[] {
  if (!check || check.options.length < 2) return [];
  const correctIdx =
    check.correctIndex >= 0 && check.correctIndex < check.options.length
      ? check.correctIndex
      : 0;
  const wrongIdx = correctIdx === 0 ? 1 : 0;
  const isACorrect = correctIdx === 0;
  const optA = isACorrect
    ? (check.options.at(correctIdx) ?? "")
    : (check.options.at(wrongIdx) ?? "");
  const optB = isACorrect
    ? (check.options.at(wrongIdx) ?? "")
    : (check.options.at(correctIdx) ?? "");

  return [
    {
      id: "q1",
      type: "ab_misconception",
      prompt: check.question,
      optionA: optA,
      rationaleA: isACorrect
        ? "Correct — reflects the core mechanism covered in this module."
        : "Common misconception — review the trade-off in this module.",
      optionB: optB,
      rationaleB: !isACorrect
        ? "Correct — reflects the core mechanism covered in this module."
        : "Common misconception — review the trade-off in this module.",
      correctOption: isACorrect ? "A" : "B",
    },
  ];
}

export function parseStage2Episodes(
  rawInput: string,
  validNodeKeys: Set<string>
): EpisodeBatchParseResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      ok: false,
      error: "Please paste the Stage 2 module output from your LLM.",
    };
  }

  const blockRegex =
    /===NODE:\s*([^\n=]+?)\s*===([\s\S]*?)(?====NODE:|===END_NODE===|$)/gi;
  const episodes: ParsedEpisodeItem[] = [];
  const seenKeys = new Set<string>();

  let match: RegExpExecArray | null;
  while ((match = blockRegex.exec(trimmed)) !== null) {
    const [, rawKey, rawContent] = match;
    const nodeKey = (rawKey ?? "").trim();
    const content = rawContent ?? "";

    if (!validNodeKeys.has(nodeKey)) {
      return {
        ok: false,
        error: `Module block "===NODE: ${nodeKey}===" does not match any nodeKey in this Path.`,
      };
    }

    if (seenKeys.has(nodeKey)) {
      return {
        ok: false,
        error: `Duplicate module block found for nodeKey "${nodeKey}".`,
      };
    }

    const gkRaw = firstGroup(
      content.match(
        /---GK---([\s\S]*?)(?=---BODY---|---TWIST---|---QUESTION(?:_\d+)?---|---CHECK---|$)/i
      )
    );
    const bodyMarkdown = firstGroup(
      content.match(
        /---BODY---([\s\S]*?)(?=---TWIST---|---QUESTION(?:_\d+)?---|---CHECK---|$)/i
      )
    );
    const twistRaw = firstGroup(
      content.match(
        /---TWIST---([\s\S]*?)(?=---QUESTION(?:_\d+)?---|---CHECK---|$)/i
      )
    );
    const checkRaw = firstGroup(
      content.match(/---CHECK---([\s\S]*?)(?=---QUESTION(?:_\d+)?---|$)/i)
    );

    if (!bodyMarkdown || countWords(bodyMarkdown) < 15) {
      return {
        ok: false,
        error: `Node "${nodeKey}" is missing a valid ---BODY--- section.`,
      };
    }

    const questionRegex =
      /---QUESTION(?:_\d+)?---([\s\S]*?)(?=---QUESTION(?:_\d+)?---|---CHECK---|$)/gi;
    const parsedQuestions: Stage3Question[] = [];
    let qMatch: RegExpExecArray | null;
    while (
      (qMatch = questionRegex.exec(content)) !== null &&
      parsedQuestions.length < 4
    ) {
      const [, rawQBlock] = qMatch;
      if (rawQBlock) {
        const qItem = parseSingleQuestionBlock(
          rawQBlock,
          parsedQuestions.length + 1
        );
        if (qItem) {
          parsedQuestions.push(qItem);
        }
      }
    }

    const gkNotes = gkRaw ? parseGkSection(gkRaw) : [];
    const { twistType, twistCallout } = twistRaw
      ? parseTwistSection(twistRaw)
      : { twistType: "real_world_application", twistCallout: "" };
    const closingCheck = checkRaw ? parseLegacyCheckSection(checkRaw) : null;

    const finalQuestions =
      parsedQuestions.length > 0
        ? parsedQuestions
        : convertLegacyCheckToQuestions(closingCheck);

    seenKeys.add(nodeKey);
    episodes.push({
      nodeKey,
      gkNotes,
      bodyMarkdown,
      twistType,
      twistCallout,
      closingCheck,
      questions: finalQuestions,
      wordCount: countWords(bodyMarkdown),
    });
  }

  if (episodes.length === 0) {
    return {
      ok: false,
      error:
        'No "===NODE: <key>===" blocks found. Make sure you used the Stage 2 Batch Prompt.',
    };
  }

  return { ok: true, episodes };
}