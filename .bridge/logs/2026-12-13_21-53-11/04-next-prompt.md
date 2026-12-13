<execution_report run_id="2026-12-13_21-53-11" repo_name="scroll-novel-learn" repo_id="ec7cfdd4">
  <applied_files>
    (none)
  </applied_files>

  <requested_files>
    <file path="lib/db.ts" lines="299">
import Dexie, { type EntityTable } from "dexie";

export type LocalNodeStatus =
  | "locked"
  | "unlocked"
  | "in_progress"
  | "completed"
  | "skipped";

export type CardStage = "hook" | "content" | "questions";

export interface LocalPath {
  id: string;
  userId: string;
  title: string;
  targetOutcome: string;
  calibratedPersona?: string | null;
  baselineGk: string[];
  isPaused: boolean;
  lastActiveNodeId?: string | null;
  updatedAt: string;
}

export interface LocalConceptNode {
  id: string;
  nodeKey: string;
  userId: string;
  pathId: string;
  microTitle: string;
  coreConcept: string;
  intrigueQuestion: string;
  prerequisites: string[];
  status: LocalNodeStatus;
  hasContent: boolean;
  currentStage?: CardStage;
  currentQuestionIndex?: number;
  lastParagraphIndex: number;
  updatedAt: string;
}

export interface ClosingCheck {
  question: string;
  options: string[];
  correctIndex: number;
}

export interface AbMisconceptionQuestion {
  id: string;
  type: "ab_misconception";
  prompt: string;
  optionA: string;
  rationaleA: string;
  optionB: string;
  rationaleB: string;
  correctOption: "A" | "B";
}

export interface ComplexApplicationQuestion {
  id: string;
  type: "complex_application";
  prompt: string;
  keyConsiderations?: string | null;
}

export type Stage3Question =
  | AbMisconceptionQuestion
  | ComplexApplicationQuestion;

export interface LocalEpisode {
  nodeId: string;
  userId: string;
  pathId: string;
  gkNotes: string[];
  bodyMarkdown: string;
  twistType?: string | null;
  twistCallout?: string | null;
  closingCheck?: ClosingCheck | null;
  questions?: Stage3Question[];
  wordCount: number;
  updatedAt: string;
}

export interface LocalQuestionResponse {
  id: string;
  userId: string;
  pathId: string;
  nodeId: string;
  questionId: string;
  questionType: "ab_misconception" | "complex_application";
  selectedOption?: "A" | "B" | null;
  answerText?: string | null;
  isCompleted: boolean;
  updatedAt: string;
}

export type LikedTargetType =
  | "hook_question"
  | "content_section"
  | "expert_insight"
  | "stage3_question"
  | "visual_diagram";

export interface LocalLikedItem {
  id: string;
  userId: string;
  pathId: string;
  nodeId: string;
  blockKey: string;
  targetType: LikedTargetType;
  pathTitle: string;
  nodeTitle: string;
  sectionHeading?: string | null;
  contentText: string;
  likedAt: string;
  updatedAt: string;
}

export interface ReaderSettings {
  id: string;
  theme: "system" | "parchment" | "midnight";
  fontFamily: "literata" | "merriweather" | "inter" | "atkinson";
  enableClosingQA: boolean;
  lastTab: "plan" | "home" | "feed";
  lastSyncAt?: string | null;
}

export type SyncEntityType = "path" | "node" | "episode" | "response" | "like";

export interface SyncOutboxItem {
  id: string;
  entityType: SyncEntityType;
  entityId: string;
  action: "upsert" | "delete";
  resetStatus?: boolean;
  payload?:
    | LocalPath
    | LocalConceptNode
    | LocalEpisode
    | LocalQuestionResponse
    | LocalLikedItem;
  updatedAt: string;
}

class ScrollLearnDB extends Dexie {
  paths!: EntityTable<LocalPath, "id">;
  conceptNodes!: EntityTable<LocalConceptNode, "id">;
  episodes!: EntityTable<LocalEpisode, "nodeId">;
  questionResponses!: EntityTable<LocalQuestionResponse, "id">;
  likedItems!: EntityTable<LocalLikedItem, "id">;
  settings!: EntityTable<ReaderSettings, "id">;
  outbox!: EntityTable<SyncOutboxItem, "id">;

  constructor() {
    super("ScrollLearnDB");
    this.version(1).stores({
      paths: "id, userId, isPaused, updatedAt",
      conceptNodes:
        "id, &[pathId+nodeKey], pathId, status, hasContent, [pathId+status]",
      episodes: "nodeId, pathId, updatedAt",
      settings: "id",
    });
    this.version(2).stores({
      paths: "id, userId, isPaused, updatedAt",
      conceptNodes:
        "id, &[pathId+nodeKey], pathId, status, hasContent, [pathId+status]",
      episodes: "nodeId, pathId, updatedAt",
      settings: "id",
      outbox: "id, entityType, entityId, updatedAt",
    });
    this.version(3).stores({
      paths: "id, userId, isPaused, updatedAt",
      conceptNodes:
        "id, &[pathId+nodeKey], userId, pathId, status, hasContent, [pathId+status]",
      episodes: "nodeId, userId, pathId, updatedAt",
      settings: "id",
      outbox: "id, entityType, entityId, updatedAt",
    });
    this.version(4).stores({
      paths: "id, userId, isPaused, updatedAt",
      conceptNodes:
        "id, &[pathId+nodeKey], userId, pathId, status, currentStage, hasContent, [pathId+status]",
      episodes: "nodeId, userId, pathId, updatedAt",
      questionResponses:
        "id, &[userId+nodeId+questionId], userId, nodeId, pathId, updatedAt",
      likedItems:
        "id, &[userId+nodeId+blockKey], userId, pathId, nodeId, likedAt, [userId+likedAt]",
      settings: "id",
      outbox: "id, entityType, entityId, updatedAt",
    });
  }
}

export const db = new ScrollLearnDB();

export function getNodeStage(
  node: Pick<LocalConceptNode, "currentStage">
): CardStage {
  return node.currentStage ?? "hook";
}

export function getNodeQuestionIndex(
  node: Pick<LocalConceptNode, "currentQuestionIndex">
): number {
  return typeof node.currentQuestionIndex === "number" &&
    node.currentQuestionIndex >= 0
    ? node.currentQuestionIndex
    : 0;
}

export function normalizeEpisodeQuestions(
  episode: Pick<LocalEpisode, "questions" | "closingCheck">
): Stage3Question[] {
  if (Array.isArray(episode.questions) && episode.questions.length > 0) {
    return episode.questions.slice(0, 4);
  }

  if (episode.closingCheck && episode.closingCheck.options.length >= 2) {
    const cc = episode.closingCheck;
    const correctIdx =
      cc.correctIndex >= 0 && cc.correctIndex < cc.options.length
        ? cc.correctIndex
        : 0;
    const wrongIdx = correctIdx === 0 ? 1 : 0;
    const isACorrect = correctIdx === 0;
    const optA = isACorrect
      ? (cc.options.at(correctIdx) ?? "")
      : (cc.options.at(wrongIdx) ?? "");
    const optB = isACorrect
      ? (cc.options.at(wrongIdx) ?? "")
      : (cc.options.at(correctIdx) ?? "");

    return [
      {
        id: "q1",
        type: "ab_misconception",
        prompt: cc.question,
        optionA: optA,
        rationaleA: isACorrect
          ? "Correct — this directly reflects the core mechanism explained in the module."
          : "Common misconception — review how the underlying constraint operates in practice.",
        optionB: optB,
        rationaleB: !isACorrect
          ? "Correct — this directly reflects the core mechanism explained in the module."
          : "Common misconception — review how the underlying constraint operates in practice.",
        correctOption: isACorrect ? "A" : "B",
      },
    ];
  }

  return [];
}

export async function recomputePathUnlocks(
  pathId: string
): Promise<LocalConceptNode[]> {
  const nodes = await db.conceptNodes.where("pathId").equals(pathId).toArray();
  const doneKeys = new Set(
    nodes
      .filter((n) => n.status === "completed" || n.status === "skipped")
      .map((n) => n.nodeKey)
  );

  const now = new Date().toISOString();
  const mutatedNodes: LocalConceptNode[] = [];

  for (const node of nodes) {
    const allPrereqsMet = node.prerequisites.every((reqKey) =>
      doneKeys.has(reqKey)
    );

    if (node.status === "locked" && allPrereqsMet) {
      mutatedNodes.push({
        ...node,
        status: "unlocked",
        currentStage: node.currentStage ?? "hook",
        currentQuestionIndex: node.currentQuestionIndex ?? 0,
        updatedAt: now,
      });
    } else if (
      node.status === "unlocked" &&
      node.prerequisites.length > 0 &&
      !allPrereqsMet &&
      (node.currentStage ?? "hook") === "hook" &&
      node.lastParagraphIndex === 0
    ) {
      mutatedNodes.push({
        ...node,
        status: "locked",
        updatedAt: now,
      });
    }
  }

  if (mutatedNodes.length > 0) {
    await db.conceptNodes.bulkPut(mutatedNodes);
  }

  return mutatedNodes;
}
    </file>

    <file path="lib/llm-pipeline.ts" lines="792">
import type {
  ClosingCheck,
  LocalConceptNode,
  Stage3Question,
} from "@/lib/db";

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

/**
 * Domain-general Stage 1 Blueprint Prompt that auto-calibrates depth, topic scope,
 * and notation directly from `TARGET LEARNING OUTCOME`.
 */
export function buildStage1BlueprintPrompt(params: {
  targetOutcome: string;
  baselineGk: string[];
}): string {
  const gkBlock =
    params.baselineGk.length > 0
      ? [
          "",
          `BASELINE KNOWLEDGE ALREADY KNOWN (Do NOT create redundant modules for these): ${params.baselineGk.join(", ")}.`,
        ].join("\n")
      : "";

  return [
    "Act as a Master Curriculum Architect and Experienced Domain Practitioner.",
    "",
    `TARGET LEARNING OUTCOME: "${params.targetOutcome.trim()}"`,
    gkBlock,
    "",
    "CALIBRATION RULES (READ FIRST):",
    "Infer the learner's goal directly from TARGET LEARNING OUTCOME and calibrate depth accordingly:",
    '- Broad/Conceptual (e.g., "understanding biotechnology"): Teach foundational intuition, core mechanisms, and how pieces connect—avoid dense academic jargon or heavy equations.',
    '- Career/Interview/Applied (e.g., "AI engineer interview"): Prioritize standard industry syllabus topics, practical workflows, when-to-use-what trade-offs, and debugging pitfalls.',
    '- Deep/Specialized (e.g., "CUDA kernel optimization"): Apply low-level rigor and exact mathematical formulations.',
    "",
    "Decompose everything required to master the outcome into a Prerequisite Directed Acyclic Graph (DAG).",
    "",
    "STRICT SYLLABUS RULES:",
    "1. CLEAR, RECOGNIZABLE TITLES: Keep `pathTitle` and `microTitle` direct, standard, and domain-accurate (e.g., 'DNA Replication & Transcription', 'Bias-Variance & Regularization', 'HTTP Caching & CDNs'). No obscure jargon, clickbait, or story titles.",
    "2. SINGLE-CONCEPT GRANULARITY: Each node covers ONE cohesive concept explainable in an 800–1,100 word (4–5 min) visual + prose guide. Split broad areas into sequential nodes.",
    "3. STRICT PREREQUISITE DAG: `prerequisites` must list exact earlier `nodeKey` IDs that are true dependencies (`[]` for root nodes). No circular loops.",
    '4. REAL-WORLD CURIOSITY (`intrigueQuestion`): Spark curiosity with a sharp "why/how" question about a real-world application, trade-off, or counterintuitive failure mode (no fictional stories).',
    "5. CLEAN NOTATION: Include math/chemical/code notation ONLY when genuinely standard for the calibrated depth, formatted cleanly in LaTeX.",
    "",
    "Output ONLY raw valid JSON matching this schema:",
    "{",
    '  "calibratedPersona": "1-line role & depth chosen for this specific outcome",',
    '  "pathTitle": "Clear, standard title for this Learning Path",',
    '  "nodes": [',
    "    {",
    '      "nodeKey": "ep_01",',
    '      "microTitle": "Clear, standard concept title",',
    '      "coreConcept": "1-sentence clear boundary of what this module explains",',
    '      "intrigueQuestion": "Sharp real-world application, trade-off, or debugging question?",',
    '      "prerequisites": []',
    "    }",
    "  ]",
    "}",
  ]
    .filter((line) => line !== "")
    .join("\n");
}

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
    "CALIBRATION RULES (READ FIRST):",
    "Infer the exact depth and tone directly from TARGET LEARNING OUTCOME:",
    '- Broad/Conceptual (e.g., "understanding biotechnology"): Prioritize clear intuition, plain-English mental models, concrete analogies, and how pieces connect—avoid dense academic jargon or heavy equations.',
    '- Career/Interview/Applied (e.g., "AI engineer interview"): Prioritize practical workflows, standard domain patterns, when-to-use-what trade-offs, and common real-world pitfalls.',
    '- Deep/Specialized (e.g., "CUDA kernel optimization"): Apply low-level rigor, exact mechanisms, and precise mathematical formulations.',
    "",
    `Write complete, engaging visual + prose guides for the ${params.targetNodes.length} module(s) listed below.`,
    "",
    "STRICT CONTENT, VISUAL & QUESTION RULES:",
    "1. DIRECT, ENGAGING EXPLANATION (NO FICTIONAL STORIES): Open immediately by answering the Curiosity Question with a concrete real-world example, trade-off, or mechanism. Never write fictional characters or story drama.",
    "2. DIGESTIBLE PROSE (`---BODY---`): Write 800 to 1,100 words divided into 3 to 5 clear `### Sub-Heading` sections (<=200 words per sub-section, crisp 2–4 sentence paragraphs, sparse `**bolding**` on key terms, ZERO half-word Bionic bolding).",
    "3. CLEAN NOTATION: Include math, chemical, or code notation ONLY when genuinely standard for the calibrated depth (use `` `inline code` `` for identifiers and clean `$...$` LaTeX for equations/symbols, explaining every term clearly).",
    "4. INLINE INTERACTIVE VISUALS (`:::visual ... :::`):",
    "   Embed **2** (or 1–3) clean, uncluttered `:::visual` JSON blocks directly inside `---BODY---` where visuals clarify the concept fastest (keep node labels short—2 to 4 words max, edge labels <=14 chars, and 3–5 nodes per flow so diagrams stay clean without crossing edges):",
    "   - **Visual #1 (After the opening setup):** Use `before_after` (comparing Naive/Broken vs. Proper Mechanism) OR `architecture_flow` (3–5 animated step frames with moving packets, icons from `client|server|db|cache|queue|cpu|gpu|disk|lock|network|cloud`, and `nodeStates` from `healthy|bottleneck|failed|active`).",
    "   - **Visual #2 (Inside a core `###` sub-section):** Choose whichever fits the domain best:",
    '     * `sequence_timeline`: `{"type":"sequence_timeline","title":"...","actors":[{"id":"a","label":"Step A"},{"id":"b","label":"Step B"}],"steps":[{"from":"a","to":"b","label":"Signal","kind":"request|response|error|timeout","note":"Clear explanation"}]}`',
    '     * `state_cells`: `{"type":"state_cells","title":"...","frames":[{"title":"Stage 1","caption":"...","cells":[{"label":"Item 1","value":"State","state":"idle|active|dirty|evicted|mastery","pointer":"focus"}]}]}`',
    '     * `decision_matrix`: `{"type":"decision_matrix","title":"...","columns":["Option A","Option B"],"rows":[{"criterion":"Best For","values":["Case X","Case Y"],"winnerIndex":1}],"takeaway":"1-line practical takeaway"}`',
    "   Wrap each visual on its own lines using exact `:::visual` and `:::` fences containing valid single-object JSON:",
    "   :::visual",
    '   {"type":"architecture_flow","title":"...","nodes":[{"id":"n1","label":"Input","icon":"client"},{"id":"n2","label":"Core Process","icon":"cpu"}],"edges":[{"from":"n1","to":"n2","label":"Trigger"}],"frames":[{"title":"Step 1","caption":"Clear step caption","activeNodes":["n1","n2"],"nodeStates":{"n2":"healthy"},"nodeBadges":{"n2":"Active"},"packets":[{"from":"n1","to":"n2","label":"Flow","color":"mastery"}]}]}',
    "   :::",
    "5. ---GK--- SECTION: Leave completely EMPTY unless 1–3 concise plain-English prerequisite definitions are genuinely needed.",
    "6. ---TWIST--- SECTION: Share a high-value Real-World Application, Counterintuitive Edge Case, or Practical Pitfall (`TYPE: real_world_application | production_pitfall | experimental_anomaly`).",
    "7. STAGE 3 QUESTIONS (1 to 3 MAX PER MODULE, CALIBRATED TO OUTCOME): Include `---QUESTION_1---` up to `---QUESTION_3---` choosing from:",
    "   - `TYPE: ab_misconception` — Binary Option A vs. Option B testing a common intuitive misconception vs. how it actually works (`OPTION_A`, `RATIONALE_A`, `OPTION_B`, `RATIONALE_B`, `CORRECT: A|B`).",
    "   - `TYPE: complex_application` — Open-ended real-world scenario, synthesis, or debugging question (`PROMPT` + `KEY_CONSIDERATIONS`).",
    "",
    "MODULES TO WRITE NOW:",
    nodeSpecsText,
    "",
    "STRICT OUTPUT FORMAT (Use these exact delimiter tags for EVERY module; do NOT wrap the whole reply in JSON):",
    "",
    "===NODE: <exact nodeKey>===",
    "---GK---",
    "(leave blank unless 1–3 short prerequisite definitions are genuinely helpful)",
    "---BODY---",
    "(Opening setup, followed by inline :::visual ... ::: blocks and ### Sub-Headings totaling 800–1,100 words)",
    "---TWIST---",
    "TYPE: real_world_application",
    "TEXT: (2–3 clear sentences sharing a real-world application, insight, or pitfall)",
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
    </file>

    <file path="lib/card-deck-engine.ts" lines="182">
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
    </file>

    <file path="lib/reader-engine.ts" lines="256">
import type { LocalConceptNode, LocalPath } from "@/lib/db";
import { getNodeStage } from "@/lib/db";
import { computeDownstreamCounts } from "@/lib/llm-pipeline";
import {
  parseAndValidateVisualSpec,
  type VisualSpec,
} from "@/lib/visual-schema";

export type StoryBlock =
  | { type: "heading"; text: string }
  | { type: "paragraph"; text: string; paragraphIndex: number };

export type VisualStoryBlock =
  | StoryBlock
  | { type: "visual"; spec: VisualSpec; visualIndex: number };

export interface NextLessonSelection {
  primary: LocalConceptNode | null;
  unlockedReadySiblings: LocalConceptNode[];
  unlockedNeedsContentCount: number;
}

export function pickNextLessonForPath(
  nodes: LocalConceptNode[],
  preferredNodeId?: string | null
): NextLessonSelection {
  const downstream = computeDownstreamCounts(nodes);

  const unlockedAll = nodes.filter(
    (n) => n.status === "unlocked" || n.status === "in_progress"
  );
  const unlockedNeedsContentCount = unlockedAll.filter(
    (n) => !n.hasContent
  ).length;

  const unlockedReadySiblings = unlockedAll
    .filter((n) => n.hasContent)
    .sort((a, b) => {
      const aPendingQ = getNodeStage(a) === "questions" ? 1 : 0;
      const bPendingQ = getNodeStage(b) === "questions" ? 1 : 0;
      if (aPendingQ !== bPendingQ) return bPendingQ - aPendingQ;

      const aInProg = a.status === "in_progress" ? 1 : 0;
      const bInProg = b.status === "in_progress" ? 1 : 0;
      if (aInProg !== bInProg) return bInProg - aInProg;

      if (aInProg && bInProg && a.updatedAt !== b.updatedAt) {
        return b.updatedAt.localeCompare(a.updatedAt);
      }

      const downDiff =
        (downstream.get(b.nodeKey) ?? 0) - (downstream.get(a.nodeKey) ?? 0);
      if (downDiff !== 0) return downDiff;

      return a.nodeKey.localeCompare(b.nodeKey);
    });

  const explicit = preferredNodeId
    ? unlockedReadySiblings.find((n) => n.id === preferredNodeId)
    : undefined;

  return {
    primary: explicit ?? unlockedReadySiblings.at(0) ?? null,
    unlockedReadySiblings,
    unlockedNeedsContentCount,
  };
}

export function findResumeCandidate(
  paths: LocalPath[],
  nodes: LocalConceptNode[]
): { path: LocalPath; node: LocalConceptNode; stageLabel: string } | null {
  const activePathMap = new Map(
    paths.filter((p) => !p.isPaused).map((p) => [p.id, p])
  );

  const candidates = nodes
    .filter((n) => {
      if (!activePathMap.has(n.pathId) || !n.hasContent) return false;
      const stage = getNodeStage(n);
      return (
        n.status === "in_progress" ||
        stage === "questions" ||
        stage === "content" ||
        (n.status === "unlocked" && n.lastParagraphIndex > 0)
      );
    })
    .sort((a, b) => {
      const aQ = getNodeStage(a) === "questions" ? 1 : 0;
      const bQ = getNodeStage(b) === "questions" ? 1 : 0;
      if (aQ !== bQ) return bQ - aQ;
      return b.updatedAt.localeCompare(a.updatedAt);
    });

  const topNode = candidates.at(0);
  if (!topNode) return null;
  const parentPath = activePathMap.get(topNode.pathId);
  if (!parentPath) return null;

  const stage = getNodeStage(topNode);
  const stageLabel =
    stage === "questions"
      ? `Pending Practice · Q${(topNode.currentQuestionIndex ?? 0) + 1}`
      : stage === "content"
        ? `Concept · Paragraph ${topNode.lastParagraphIndex + 1}`
        : "Curiosity Question";

  return { path: parentPath, node: topNode, stageLabel };
}

export function sanitizeAntiBionicBold(markdown: string): string {
  return markdown
    .replace(/\*\*([A-Za-z]+)\*\*([A-Za-z]+)/g, "$1$2")
    .replace(/([A-Za-z]+)\*\*([A-Za-z]+)\*\*/g, "$1$2");
}

function appendProseChunkBlocks(
  proseChunk: string,
  target: VisualStoryBlock[],
  counters: { paragraphIndex: number }
): void {
  const sanitized = sanitizeAntiBionicBold(proseChunk).trim();
  if (!sanitized) return;

  const rawBlocks = sanitized.split(/\n\s*\n/);

  for (const rawBlock of rawBlocks) {
    const lines = rawBlock
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) continue;

    let paragraphBuffer: string[] = [];
    const flushBuffer = () => {
      if (paragraphBuffer.length > 0) {
        target.push({
          type: "paragraph",
          text: paragraphBuffer.join(" "),
          paragraphIndex: counters.paragraphIndex++,
        });
        paragraphBuffer = [];
      }
    };

    for (const line of lines) {
      const headingMatch = line.match(/^#{2,4}\s+(.+)$/);
      if (headingMatch) {
        flushBuffer();
        const [, headingText] = headingMatch;
        if (headingText) {
          target.push({ type: "heading", text: headingText.trim() });
        }
      } else {
        paragraphBuffer.push(line);
      }
    }

    flushBuffer();
  }
}

export function parseVisualStoryBlocks(
  bodyMarkdown: string
): VisualStoryBlock[] {
  if (!bodyMarkdown || !bodyMarkdown.trim()) return [];

  const result: VisualStoryBlock[] = [];
  const counters = { paragraphIndex: 0 };
  let visualCounter = 0;

  const visualRegex = /:::visual\b[^\n]*\n([\s\S]*?):::/gi;
  let cursor = 0;
  let match: RegExpExecArray | null;

  while ((match = visualRegex.exec(bodyMarkdown)) !== null) {
    const precedingProse = bodyMarkdown.slice(cursor, match.index);
    appendProseChunkBlocks(precedingProse, result, counters);

    const [, rawVisualJson] = match;
    if (rawVisualJson) {
      const spec = parseAndValidateVisualSpec(rawVisualJson);
      if (spec) {
        result.push({
          type: "visual",
          spec,
          visualIndex: visualCounter++,
        });
      }
    }

    cursor = match.index + match[0].length;
  }

  const trailingProse = bodyMarkdown.slice(cursor);
  appendProseChunkBlocks(trailingProse, result, counters);

  return result;
}

export function parseStoryBlocks(bodyMarkdown: string): StoryBlock[] {
  return parseVisualStoryBlocks(bodyMarkdown).filter(
    (b): b is StoryBlock => b.type !== "visual"
  );
}

export function evaluateImplicitScrollCompletion(params: {
  enableClosingQA: boolean;
  scrollProgressRatio: number;
  dwellSeconds: number;
  alreadyCompleted: boolean;
  minDwellSeconds?: number;
  minScrollRatio?: number;
}): {
  shouldAutoComplete: boolean;
  showManualFastSkimPrompt: boolean;
} {
  const {
    enableClosingQA,
    scrollProgressRatio,
    dwellSeconds,
    alreadyCompleted,
    minDwellSeconds = 45,
    minScrollRatio = 0.9,
  } = params;

  if (alreadyCompleted || enableClosingQA) {
    return { shouldAutoComplete: false, showManualFastSkimPrompt: false };
  }

  if (scrollProgressRatio >= minScrollRatio) {
    if (dwellSeconds >= minDwellSeconds) {
      return { shouldAutoComplete: true, showManualFastSkimPrompt: false };
    }
    return { shouldAutoComplete: false, showManualFastSkimPrompt: true };
  }

  return { shouldAutoComplete: false, showManualFastSkimPrompt: false };
}

export function computeThreeSegmentProgress(
  scrollRatio: number
): [number, number, number] {
  const clamped = Math.max(0, Math.min(1, scrollRatio));
  const seg1 = Math.min(100, Math.round((clamped / (1 / 3)) * 100));
  const seg2 =
    clamped <= 1 / 3
      ? 0
      : Math.min(100, Math.round(((clamped - 1 / 3) / (1 / 3)) * 100));
  const seg3 =
    clamped <= 2 / 3
      ? 0
      : Math.min(100, Math.round(((clamped - 2 / 3) / (1 / 3)) * 100));
  return [seg1, seg2, seg3];
}
    </file>

    <file path="lib/feed-engine.ts" lines="117">
import {
  getNodeStage,
  type LocalConceptNode,
  type LocalPath,
} from "@/lib/db";
import { pickNextLessonForPath } from "@/lib/reader-engine";

export interface FeedQueueItem {
  path: LocalPath;
  node: LocalConceptNode;
}

/**
 * UC-3 & UC-4: Builds a round-robin interleaved stream of unlocked `Ready` chapters
 * strictly across UNPAUSED Active Paths (`isPaused === false`), EXCLUDING nodes
 * whose Stage 1 & Stage 2 have already been read (`currentStage === "questions"`),
 * so Feed never repeats read concepts and defers Stage 3 cleanly to Home.
 */
export function buildInterleavedFeedQueue(
  paths: LocalPath[],
  nodes: LocalConceptNode[]
): FeedQueueItem[] {
  const activePaths = paths
    .filter((p) => !p.isPaused)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  if (activePaths.length === 0) return [];

  const buckets: FeedQueueItem[][] = [];

  for (const path of activePaths) {
    const pathNodes = nodes.filter(
      (n) => n.pathId === path.id && getNodeStage(n) !== "questions"
    );
    const { unlockedReadySiblings } = pickNextLessonForPath(pathNodes);
    if (unlockedReadySiblings.length > 0) {
      buckets.push(
        unlockedReadySiblings.map((node) => ({
          path,
          node,
        }))
      );
    }
  }

  const interleaved: FeedQueueItem[] = [];
  let depth = 0;
  let addedAtDepth = true;

  while (addedAtDepth) {
    addedAtDepth = false;
    for (const bucket of buckets) {
      const candidate = bucket.at(depth);
      if (candidate) {
        interleaved.push(candidate);
        addedAtDepth = true;
      }
    }
    depth++;
  }

  return interleaved;
}

/**
 * Counts how many nodes across unpaused Active Paths are waiting at Stage 3
 * (`currentStage === "questions"`) for practice in Home.
 */
export function countPendingPracticeNodesForHome(
  paths: LocalPath[],
  nodes: LocalConceptNode[]
): number {
  const activePathIds = new Set(
    paths.filter((p) => !p.isPaused).map((p) => p.id)
  );
  return nodes.filter(
    (n) =>
      activePathIds.has(n.pathId) &&
      n.hasContent &&
      n.status === "in_progress" &&
      getNodeStage(n) === "questions"
  ).length;
}

export function pickNextHookAfterSkip(params: {
  queue: FeedQueueItem[];
  currentNodeId: string | null;
}): {
  next: FeedQueueItem | null;
  onlyOneAvailable: boolean;
} {
  const { queue, currentNodeId } = params;
  if (queue.length === 0) {
    return { next: null, onlyOneAvailable: false };
  }

  if (queue.length === 1) {
    return { next: queue.at(0) ?? null, onlyOneAvailable: true };
  }

  const currentIdx = queue.findIndex((item) => item.node.id === currentNodeId);
  if (currentIdx === -1) {
    return { next: queue.at(0) ?? null, onlyOneAvailable: false };
  }

  const currentItem = queue.at(currentIdx)!;

  for (let offset = 1; offset < queue.length; offset++) {
    const candidate = queue.at((currentIdx + offset) % queue.length)!;
    if (candidate.path.id !== currentItem.path.id) {
      return { next: candidate, onlyOneAvailable: false };
    }
  }

  const sibling = queue.at((currentIdx + 1) % queue.length) ?? null;
  return { next: sibling, onlyOneAvailable: false };
}
    </file>

    <file path="lib/likes-engine.ts" lines="304">
import {
  db,
  type LikedTargetType,
  type LocalLikedItem,
} from "@/lib/db";
import type { StoryBlock, VisualStoryBlock } from "@/lib/reader-engine";
import type { VisualSpec } from "@/lib/visual-schema";
import { enqueueSyncMutations } from "@/lib/sync-client";

export type LikeTimePreset = "24h" | "7d" | "30d" | "all" | "custom";

export interface StorySectionGroup {
  sectionIndex: number;
  heading: string | null;
  paragraphs: Array<{ text: string; paragraphIndex: number }>;
}

export type Stage2RenderItem =
  | ({ kind: "section" } & StorySectionGroup)
  | { kind: "visual"; visualIndex: number; spec: VisualSpec };

export function groupStoryBlocksIntoSections(
  blocks: StoryBlock[]
): StorySectionGroup[] {
  const sections: StorySectionGroup[] = [];
  let current: StorySectionGroup | null = null;

  for (const block of blocks) {
    if (block.type === "heading") {
      if (current) {
        sections.push(current);
      }
      current = {
        sectionIndex: sections.length,
        heading: block.text,
        paragraphs: [],
      };
    } else {
      if (!current) {
        current = {
          sectionIndex: sections.length,
          heading: null,
          paragraphs: [],
        };
      }
      current.paragraphs.push({
        text: block.text,
        paragraphIndex: block.paragraphIndex,
      });
    }
  }

  if (current) {
    sections.push(current);
  }

  return sections;
}

export function buildStage2RenderItems(
  blocks: VisualStoryBlock[]
): Stage2RenderItem[] {
  const items: Stage2RenderItem[] = [];
  let sectionCounter = 0;
  let currentSection: StorySectionGroup | null = null;

  const flushSection = () => {
    if (currentSection) {
      items.push({ kind: "section", ...currentSection });
      currentSection = null;
    }
  };

  for (const block of blocks) {
    if (block.type === "visual") {
      flushSection();
      items.push({
        kind: "visual",
        visualIndex: block.visualIndex,
        spec: block.spec,
      });
    } else if (block.type === "heading") {
      flushSection();
      currentSection = {
        sectionIndex: sectionCounter++,
        heading: block.text,
        paragraphs: [],
      };
    } else {
      if (!currentSection) {
        currentSection = {
          sectionIndex: sectionCounter++,
          heading: null,
          paragraphs: [],
        };
      }
      currentSection.paragraphs.push({
        text: block.text,
        paragraphIndex: block.paragraphIndex,
      });
    }
  }

  flushSection();
  return items;
}

export async function toggleLikedBlock(params: {
  userId: string;
  pathId: string;
  nodeId: string;
  blockKey: string;
  targetType: LikedTargetType;
  pathTitle: string;
  nodeTitle: string;
  sectionHeading?: string | null;
  contentText: string;
}): Promise<{ liked: boolean; item?: LocalLikedItem }> {
  const now = new Date().toISOString();
  const existing = await db.likedItems
    .where("[userId+nodeId+blockKey]")
    .equals([params.userId, params.nodeId, params.blockKey])
    .first();

  if (existing) {
    await db.likedItems.delete(existing.id);
    await enqueueSyncMutations([
      {
        entityType: "like",
        entityId: existing.id,
        action: "delete",
        updatedAt: now,
      },
    ]);
    return { liked: false };
  }

  const created: LocalLikedItem = {
    id: crypto.randomUUID(),
    userId: params.userId,
    pathId: params.pathId,
    nodeId: params.nodeId,
    blockKey: params.blockKey,
    targetType: params.targetType,
    pathTitle: params.pathTitle,
    nodeTitle: params.nodeTitle,
    sectionHeading: params.sectionHeading ?? null,
    contentText: params.contentText.trim(),
    likedAt: now,
    updatedAt: now,
  };

  await db.likedItems.put(created);
  await enqueueSyncMutations([
    {
      entityType: "like",
      entityId: created.id,
      action: "upsert",
      payload: created,
      updatedAt: now,
    },
  ]);

  return { liked: true, item: created };
}

export async function removeLikedItemById(id: string): Promise<void> {
  const now = new Date().toISOString();
  await db.likedItems.delete(id);
  await enqueueSyncMutations([
    {
      entityType: "like",
      entityId: id,
      action: "delete",
      updatedAt: now,
    },
  ]);
}

export function filterLikesByTimeRange(
  likes: LocalLikedItem[],
  params: {
    preset: LikeTimePreset;
    customStartIso?: string;
    customEndIso?: string;
    nowMs?: number;
  }
): LocalLikedItem[] {
  const nowMs = params.nowMs ?? Date.now();
  const sorted = [...likes].sort((a, b) => b.likedAt.localeCompare(a.likedAt));

  if (params.preset === "all") {
    return sorted;
  }

  if (params.preset === "custom") {
    const startMs =
      params.customStartIso && !Number.isNaN(Date.parse(params.customStartIso))
        ? Date.parse(params.customStartIso)
        : null;
    const endMs =
      params.customEndIso && !Number.isNaN(Date.parse(params.customEndIso))
        ? Date.parse(params.customEndIso)
        : null;

    return sorted.filter((item) => {
      const ts = Date.parse(item.likedAt);
      if (Number.isNaN(ts)) return false;
      if (startMs !== null && ts < startMs) return false;
      if (endMs !== null && ts > endMs) return false;
      return true;
    });
  }

  const windowHours =
    params.preset === "24h" ? 24 : params.preset === "7d" ? 24 * 7 : 24 * 30;
  const cutoffMs = nowMs - windowHours * 60 * 60 * 1000;

  return sorted.filter((item) => {
    const ts = Date.parse(item.likedAt);
    return !Number.isNaN(ts) && ts >= cutoffMs;
  });
}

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

export function buildLikedRawMarkdown(likes: LocalLikedItem[]): string {
  return likes
    .map((item) => {
      const heading = item.sectionHeading ? ` — ${item.sectionHeading}` : "";
      return `## ${item.pathTitle} · ${item.nodeTitle}${heading}\n*Liked: ${new Date(item.likedAt).toLocaleString()}*\n\n${item.contentText}`;
    })
    .join("\n\n---\n\n");
}
    </file>

    <file path="lib/visual-schema.ts" lines="606">
export type VisualIconKind =
  | "client"
  | "server"
  | "db"
  | "cache"
  | "queue"
  | "cpu"
  | "gpu"
  | "disk"
  | "lock"
  | "network"
  | "cloud";

export type VisualNodeState =
  | "idle"
  | "active"
  | "healthy"
  | "bottleneck"
  | "failed";

export interface VisualZone {
  id: string;
  label: string;
}

export interface VisualFlowNode {
  id: string;
  label: string;
  icon?: VisualIconKind;
  zoneId?: string;
}

export interface VisualFlowEdge {
  from: string;
  to: string;
  label?: string;
}

export interface VisualPacket {
  from: string;
  to: string;
  label?: string;
  color?: "curiosity" | "mastery" | "danger";
}

export interface VisualFlowFrame {
  title: string;
  caption: string;
  activeNodes: string[];
  nodeStates?: Record<string, VisualNodeState>;
  nodeBadges?: Record<string, string>;
  packets?: VisualPacket[];
}

export interface ArchitectureFlowSpec {
  type: "architecture_flow";
  title: string;
  zones?: VisualZone[];
  nodes: VisualFlowNode[];
  edges: VisualFlowEdge[];
  frames: VisualFlowFrame[];
}

export interface BeforeAfterSpec {
  type: "before_after";
  title: string;
  naiveLabel?: string;
  engineeredLabel?: string;
  naive: Omit<ArchitectureFlowSpec, "type">;
  engineered: Omit<ArchitectureFlowSpec, "type">;
}

export interface SequenceActor {
  id: string;
  label: string;
}

export interface SequenceStep {
  from: string;
  to: string;
  label: string;
  kind: "request" | "response" | "error" | "timeout";
  note: string;
}

export interface SequenceTimelineSpec {
  type: "sequence_timeline";
  title: string;
  actors: SequenceActor[];
  steps: SequenceStep[];
}

export type CellVisualState =
  | "idle"
  | "active"
  | "dirty"
  | "evicted"
  | "mastery";

export interface StateCellItem {
  label: string;
  value: string;
  state: CellVisualState;
  pointer?: string;
}

export interface StateCellsFrame {
  title: string;
  caption: string;
  cells: StateCellItem[];
}

export interface StateCellsSpec {
  type: "state_cells";
  title: string;
  frames: StateCellsFrame[];
}

export type LabModelId =
  | "roofline"
  | "amdahl"
  | "quorum"
  | "queue_latency"
  | "linear_ratio";

export interface LabSliderSpec {
  id: string;
  label: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  unit?: string;
}

export interface InteractiveLabSpec {
  type: "interactive_lab";
  title: string;
  caption: string;
  model: LabModelId;
  sliders: LabSliderSpec[];
}

export interface DecisionMatrixRow {
  criterion: string;
  values: string[];
  winnerIndex?: number;
}

export interface DecisionMatrixSpec {
  type: "decision_matrix";
  title: string;
  columns: string[];
  rows: DecisionMatrixRow[];
  takeaway: string;
}

export type VisualSpec =
  | ArchitectureFlowSpec
  | BeforeAfterSpec
  | SequenceTimelineSpec
  | StateCellsSpec
  | InteractiveLabSpec
  | DecisionMatrixSpec;

const VALID_ICONS = new Set<VisualIconKind>([
  "client",
  "server",
  "db",
  "cache",
  "queue",
  "cpu",
  "gpu",
  "disk",
  "lock",
  "network",
  "cloud",
]);

const VALID_NODE_STATES = new Set<VisualNodeState>([
  "idle",
  "active",
  "healthy",
  "bottleneck",
  "failed",
]);

const VALID_CELL_STATES = new Set<CellVisualState>([
  "idle",
  "active",
  "dirty",
  "evicted",
  "mastery",
]);

const VALID_LAB_MODELS = new Set<LabModelId>([
  "roofline",
  "amdahl",
  "quorum",
  "queue_latency",
  "linear_ratio",
]);

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function asNonEmptyString(v: unknown): string | null {
  return typeof v === "string" && v.trim().length > 0 ? v.trim() : null;
}

function parseFlowGraphCore(
  raw: unknown
): Omit<ArchitectureFlowSpec, "type"> | null {
  if (!isRecord(raw)) return null;
  const title = asNonEmptyString(raw.title) ?? "System Flow";

  if (!Array.isArray(raw.nodes) || raw.nodes.length === 0) return null;
  const nodes: VisualFlowNode[] = [];
  const nodeIds = new Set<string>();

  for (const item of raw.nodes) {
    if (!isRecord(item)) continue;
    const id = asNonEmptyString(item.id);
    const label = asNonEmptyString(item.label);
    if (!id || !label || nodeIds.has(id)) continue;
    nodeIds.add(id);

    const rawIcon = asNonEmptyString(item.icon)?.toLowerCase() as
      | VisualIconKind
      | undefined;
    const icon = rawIcon && VALID_ICONS.has(rawIcon) ? rawIcon : undefined;
    const zoneId = asNonEmptyString(item.zoneId) ?? undefined;
    nodes.push({ id, label, icon, zoneId });
  }

  if (nodes.length === 0) return null;

  const zones: VisualZone[] = [];
  if (Array.isArray(raw.zones)) {
    for (const z of raw.zones) {
      if (!isRecord(z)) continue;
      const id = asNonEmptyString(z.id);
      const label = asNonEmptyString(z.label);
      if (id && label) zones.push({ id, label });
    }
  }

  const edges: VisualFlowEdge[] = [];
  if (Array.isArray(raw.edges)) {
    for (const e of raw.edges) {
      if (!isRecord(e)) continue;
      const from = asNonEmptyString(e.from);
      const to = asNonEmptyString(e.to);
      if (!from || !to || !nodeIds.has(from) || !nodeIds.has(to)) continue;
      edges.push({
        from,
        to,
        label: asNonEmptyString(e.label) ?? undefined,
      });
    }
  }

  const frames: VisualFlowFrame[] = [];
  if (Array.isArray(raw.frames)) {
    for (let i = 0; i < raw.frames.length; i++) {
      const f = raw.frames[i];
      if (!isRecord(f)) continue;
      const fTitle = asNonEmptyString(f.title) ?? `Step ${i + 1}`;
      const caption = asNonEmptyString(f.caption) ?? "";
      const activeNodes = Array.isArray(f.activeNodes)
        ? f.activeNodes
            .map((n) => asNonEmptyString(n))
            .filter((n): n is string => Boolean(n && nodeIds.has(n)))
        : [];

      let nodeStates: Record<string, VisualNodeState> | undefined;
      if (isRecord(f.nodeStates)) {
        nodeStates = {};
        for (const [k, st] of Object.entries(f.nodeStates)) {
          const s = asNonEmptyString(st)?.toLowerCase() as
            | VisualNodeState
            | undefined;
          if (nodeIds.has(k) && s && VALID_NODE_STATES.has(s)) {
            nodeStates[k] = s;
          }
        }
      }

      let nodeBadges: Record<string, string> | undefined;
      if (isRecord(f.nodeBadges)) {
        nodeBadges = {};
        for (const [k, b] of Object.entries(f.nodeBadges)) {
          const badge = asNonEmptyString(b);
          if (nodeIds.has(k) && badge) {
            nodeBadges[k] = badge;
          }
        }
      }

      let packets: VisualPacket[] | undefined;
      if (Array.isArray(f.packets)) {
        packets = [];
        for (const p of f.packets) {
          if (!isRecord(p)) continue;
          const from = asNonEmptyString(p.from);
          const to = asNonEmptyString(p.to);
          if (!from || !to || !nodeIds.has(from) || !nodeIds.has(to)) continue;
          const rawColor = asNonEmptyString(p.color);
          const color =
            rawColor === "mastery" || rawColor === "danger"
              ? rawColor
              : "curiosity";
          packets.push({
            from,
            to,
            label: asNonEmptyString(p.label) ?? undefined,
            color,
          });
        }
      }

      frames.push({
        title: fTitle,
        caption,
        activeNodes,
        nodeStates,
        nodeBadges,
        packets,
      });
    }
  }

  if (frames.length === 0) {
    frames.push({
      title: "Architecture Overview",
      caption: title,
      activeNodes: nodes.map((n) => n.id),
    });
  }

  return {
    title,
    zones: zones.length > 0 ? zones : undefined,
    nodes,
    edges,
    frames: frames.slice(0, 8),
  };
}

export function parseAndValidateVisualSpec(rawInput: string): VisualSpec | null {
  if (!rawInput || typeof rawInput !== "string") return null;

  const trimmed = rawInput.trim();
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    return null;
  }

  const jsonCandidate = trimmed
    .slice(firstBrace, lastBrace + 1)
    .replace(/,\s*([}\]])/g, "$1");

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonCandidate);
  } catch {
    return null;
  }

  if (!isRecord(parsed)) return null;
  const specType = asNonEmptyString(parsed.type)?.toLowerCase();
  if (!specType) return null;

  if (specType === "architecture_flow") {
    const core = parseFlowGraphCore(parsed);
    if (!core) return null;
    return { type: "architecture_flow", ...core };
  }

  if (specType === "before_after") {
    const title = asNonEmptyString(parsed.title);
    const naive = parseFlowGraphCore(parsed.naive);
    const engineered = parseFlowGraphCore(parsed.engineered);
    if (!title || !naive || !engineered) return null;

    return {
      type: "before_after",
      title,
      naiveLabel: asNonEmptyString(parsed.naiveLabel) ?? undefined,
      engineeredLabel: asNonEmptyString(parsed.engineeredLabel) ?? undefined,
      naive,
      engineered,
    };
  }

  if (specType === "sequence_timeline") {
    const title = asNonEmptyString(parsed.title);
    if (!title || !Array.isArray(parsed.actors) || !Array.isArray(parsed.steps)) {
      return null;
    }

    const actors: SequenceActor[] = [];
    const actorIds = new Set<string>();
    for (const a of parsed.actors) {
      if (!isRecord(a)) continue;
      const id = asNonEmptyString(a.id);
      const label = asNonEmptyString(a.label);
      if (id && label && !actorIds.has(id)) {
        actorIds.add(id);
        actors.push({ id, label });
      }
    }
    if (actors.length < 2) return null;

    const steps: SequenceStep[] = [];
    for (const s of parsed.steps) {
      if (!isRecord(s)) continue;
      const from = asNonEmptyString(s.from);
      const to = asNonEmptyString(s.to);
      const label = asNonEmptyString(s.label);
      const note = asNonEmptyString(s.note) ?? "";
      if (!from || !to || !label || !actorIds.has(from) || !actorIds.has(to)) {
        continue;
      }
      const rawKind = asNonEmptyString(s.kind)?.toLowerCase();
      const kind: SequenceStep["kind"] =
        rawKind === "response" || rawKind === "error" || rawKind === "timeout"
          ? rawKind
          : "request";
      steps.push({ from, to, label, kind, note });
    }
    if (steps.length === 0) return null;

    return {
      type: "sequence_timeline",
      title,
      actors: actors.slice(0, 6),
      steps: steps.slice(0, 10),
    };
  }

  if (specType === "state_cells") {
    const title = asNonEmptyString(parsed.title);
    if (!title || !Array.isArray(parsed.frames) || parsed.frames.length === 0) {
      return null;
    }

    const frames: StateCellsFrame[] = [];
    for (let i = 0; i < parsed.frames.length; i++) {
      const f = parsed.frames[i];
      if (!isRecord(f) || !Array.isArray(f.cells) || f.cells.length === 0) {
        continue;
      }
      const cells: StateCellItem[] = [];
      for (const c of f.cells) {
        if (!isRecord(c)) continue;
        const label = asNonEmptyString(c.label);
        const value =
          typeof c.value === "number"
            ? String(c.value)
            : (asNonEmptyString(c.value) ?? "");
        if (!label) continue;
        const rawState = asNonEmptyString(c.state)?.toLowerCase() as
          | CellVisualState
          | undefined;
        const state: CellVisualState =
          rawState && VALID_CELL_STATES.has(rawState) ? rawState : "idle";
        cells.push({
          label,
          value,
          state,
          pointer: asNonEmptyString(c.pointer) ?? undefined,
        });
      }
      if (cells.length > 0) {
        frames.push({
          title: asNonEmptyString(f.title) ?? `State ${i + 1}`,
          caption: asNonEmptyString(f.caption) ?? "",
          cells: cells.slice(0, 12),
        });
      }
    }
    if (frames.length === 0) return null;

    return {
      type: "state_cells",
      title,
      frames: frames.slice(0, 8),
    };
  }

  if (specType === "interactive_lab") {
    const title = asNonEmptyString(parsed.title);
    const caption = asNonEmptyString(parsed.caption) ?? "";
    const rawModel = asNonEmptyString(parsed.model)?.toLowerCase() as
      | LabModelId
      | undefined;

    if (
      !title ||
      !rawModel ||
      !VALID_LAB_MODELS.has(rawModel) ||
      !Array.isArray(parsed.sliders) ||
      parsed.sliders.length === 0
    ) {
      return null;
    }

    const sliders: LabSliderSpec[] = [];
    for (const sl of parsed.sliders) {
      if (!isRecord(sl)) continue;
      const id = asNonEmptyString(sl.id);
      const label = asNonEmptyString(sl.label);
      const min = typeof sl.min === "number" ? sl.min : NaN;
      const max = typeof sl.max === "number" ? sl.max : NaN;
      const step = typeof sl.step === "number" && sl.step > 0 ? sl.step : 1;
      const def =
        typeof sl.defaultValue === "number" ? sl.defaultValue : min;
      if (!id || !label || Number.isNaN(min) || Number.isNaN(max) || max <= min) {
        continue;
      }
      sliders.push({
        id,
        label,
        min,
        max,
        step,
        defaultValue: Math.min(max, Math.max(min, def)),
        unit: asNonEmptyString(sl.unit) ?? undefined,
      });
    }
    if (sliders.length === 0) return null;

    return {
      type: "interactive_lab",
      title,
      caption,
      model: rawModel,
      sliders: sliders.slice(0, 3),
    };
  }

  if (specType === "decision_matrix") {
    const title = asNonEmptyString(parsed.title);
    const takeaway = asNonEmptyString(parsed.takeaway) ?? "";
    if (
      !title ||
      !Array.isArray(parsed.columns) ||
      parsed.columns.length < 2 ||
      !Array.isArray(parsed.rows) ||
      parsed.rows.length === 0
    ) {
      return null;
    }

    const columns = parsed.columns
      .map((c) => asNonEmptyString(c))
      .filter((c): c is string => Boolean(c));
    if (columns.length < 2) return null;

    const rows: DecisionMatrixRow[] = [];
    for (const r of parsed.rows) {
      if (!isRecord(r) || !Array.isArray(r.values)) continue;
      const criterion = asNonEmptyString(r.criterion);
      const values = r.values.map((v) => String(v ?? "").trim());
      if (!criterion || values.length === 0) continue;
      const winnerIndex =
        typeof r.winnerIndex === "number" &&
        r.winnerIndex >= 0 &&
        r.winnerIndex < columns.length
          ? r.winnerIndex
          : undefined;
      rows.push({ criterion, values, winnerIndex });
    }
    if (rows.length === 0) return null;

    return {
      type: "decision_matrix",
      title,
      columns,
      rows,
      takeaway,
    };
  }

  return null;
}

export function summarizeVisualSpecForLike(spec: VisualSpec): string {
  switch (spec.type) {
    case "architecture_flow":
      return `[Animated Architecture Flow: "${spec.title}"] Nodes: ${spec.nodes.map((n) => n.label).join(" -> ")}. Steps: ${spec.frames.map((f) => f.caption || f.title).join(" | ")}`;
    case "before_after":
      return `[Naive vs. Engineered Visual: "${spec.title}"] Naive Failure (${spec.naive.frames.at(0)?.caption ?? spec.naive.title}) vs. Engineered Fix (${spec.engineered.frames.at(0)?.caption ?? spec.engineered.title})`;
    case "sequence_timeline":
      return `[Sequence Waterfall: "${spec.title}"] Actors: ${spec.actors.map((a) => a.label).join(", ")}. Flow: ${spec.steps.map((s) => `${s.from}->${s.to}: ${s.label}`).join(" | ")}`;
    case "state_cells":
      return `[Memory/State Inspector: "${spec.title}"] ${spec.frames.map((f) => `${f.title}: ${f.caption}`).join(" | ")}`;
    case "interactive_lab":
      return `[Interactive Simulator (${spec.model}): "${spec.title}"] ${spec.caption}`;
    case "decision_matrix":
      return `[Trade-Off Matrix: "${spec.title}"] Comparing ${spec.columns.join(" vs. ")}. Takeaway: ${spec.takeaway}`;
  }
}
    </file>
  </requested_files>
</execution_report>
