import type { ClosingCheck, LocalConceptNode } from "@/lib/db";

export interface BlueprintNodeSpec {
  nodeKey: string;
  microTitle: string;
  coreConcept: string;
  intrigueQuestion: string;
  prerequisites: string[];
}

export interface ParsedBlueprint {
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
  wordCount: number;
}

export type EpisodeBatchParseResult =
  | { ok: true; episodes: ParsedEpisodeItem[] }
  | { ok: false; error: string };

/**
 * Builds the Stage 1 Master Prompt for ChatGPT Web or Gemini Web to generate
 * a prerequisite Directed Acyclic Graph (DAG) JSON blueprint.
 */
export function buildStage1BlueprintPrompt(params: {
  targetOutcome: string;
  baselineGk: string[];
}): string {
  const gkLine =
    params.baselineGk.length > 0
      ? `The learner ALREADY knows these baseline concepts (do NOT waste chapters repeating them): ${params.baselineGk.join(", ")}.`
      : "Assume intelligent general curiosity with no specialized domain jargon yet.";

  return [
    "Act as a Master Curriculum Architect and Light-Novel Series Showrunner.",
    `TARGET LEARNING OUTCOME: "${params.targetOutcome.trim()}"`,
    gkLine,
    "",
    "Break everything required to truly master the target outcome into a Directed Acyclic Graph (DAG) of 6 to 14 tightly scoped chapters.",
    "STRICT GRANULARITY RULE:",
    "- Every node MUST cover ONE cohesive concept that can be deeply explained in an unbroken 800 to 1,100 word (4–5 minute) light-novel style story.",
    "- If a prerequisite topic takes more than 1,000 words to explain without rushing, split it into two sequential nodes (e.g., Intuition first, Edge Cases second).",
    "- `prerequisites` must list the exact `nodeKey` IDs of earlier chapters in this graph that MUST be understood before reading this node (use `[]` for starting root chapters). Never create circular loops.",
    "- `intrigueQuestion` must be a punchy, curiosity-gap mystery question shown BEFORE the chapter to hook a tired, bored mind.",
    "",
    "Output ONLY raw valid JSON matching this exact schema (no extra commentary):",
    "{",
    '  "pathTitle": "Short compelling title for this Learning Path",',
    '  "nodes": [',
    "    {",
    '      "nodeKey": "ep_01",',
    '      "microTitle": "Compelling light-novel style chapter title",',
    '      "coreConcept": "1-sentence strict boundary of what this chapter teaches",',
    '      "intrigueQuestion": "Why does X fail at the exact moment you expect Y?",',
    '      "prerequisites": []',
    "    }",
    "  ]",
    "}",
  ].join("\n");
}

/**
 * Extracts the outermost balanced `{ ... }` JSON object from raw LLM text
 * (handling markdown code fences or polite intro/outro text) and validates
 * topological acyclicity via Kahn's Algorithm.
 */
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

  // Validate prerequisite references & run Kahn's cycle-detection algorithm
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
    data: { pathTitle, nodes },
  };
}

/**
 * Counts how many total downstream nodes depend (directly or transitively) on each nodeKey.
 */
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

/**
 * Selects up to `limit` (default 3) unlocked nodes that still need content,
 * prioritized by highest downstream child count so bottleneck concepts hydrate first.
 */
export function pickNextNodesForBatchPrompt(
  nodes: LocalConceptNode[],
  limit = 3
): LocalConceptNode[] {
  const downstream = computeDownstreamCounts(nodes);
  return nodes
    .filter(
      (n) =>
        (n.status === "unlocked" || n.status === "in_progress") && !n.hasContent
    )
    .sort((a, b) => {
      const diff =
        (downstream.get(b.nodeKey) ?? 0) - (downstream.get(a.nodeKey) ?? 0);
      if (diff !== 0) return diff;
      return a.nodeKey.localeCompare(b.nodeKey);
    })
    .slice(0, limit);
}

/**
 * Builds the Stage 2 Batch Content Prompt (1 to 3 nodes, ~800–1,100 words each)
 * enforcing organic <=200w narrative beats, bold ### sub-headings, and crash-proof delimiter tags.
 */
export function buildStage2BatchPrompt(params: {
  pathTitle: string;
  targetOutcome: string;
  completedTitles: string[];
  targetNodes: Pick<
    LocalConceptNode,
    "nodeKey" | "microTitle" | "coreConcept" | "intrigueQuestion"
  >[];
}): string {
  const knownContext =
    params.completedTitles.length > 0
      ? `Concepts already mastered earlier in this Path: ${params.completedTitles.join("; ")}.`
      : "These are foundational chapters in this Path.";

  const nodeSpecsText = params.targetNodes
    .map(
      (n, idx) =>
        `${idx + 1}. NODE KEY: ${n.nodeKey}\n   TITLE: ${n.microTitle}\n   CORE CONCEPT: ${n.coreConcept}\n   OPENING INTRIGUE QUESTION: ${n.intrigueQuestion}`
    )
    .join("\n\n");

  return [
    `Act as an elite Light-Novel Science & Engineering Author writing for the Path "${params.pathTitle}" (Goal: ${params.targetOutcome}).`,
    knownContext,
    "",
    `Write FULL, UNBROKEN chapters for the ${params.targetNodes.length} chapter(s) listed below.`,
    "",
    "MANDATORY LIGHT-NOVEL WRITING & PACING RULES (DO NOT SHORTEN OR SUMMARIZE):",
    "1. WORD COUNT: Each chapter MUST be 800 to 1,100 words (a deeply engaging 4–5 minute unbroken read).",
    "2. OPENING: Start immediately inside a concrete failure, mystery, vivid scenario, or conflict that connects to the Opening Intrigue Question. Never open with dry textbook definitions.",
    "3. ORGANIC SUB-TOPIC GROUPING: Divide each 800–1,100 word chapter naturally into 3 to 5 sub-topic sections using `### Clear Curiosity Sub-Heading` (3–7 words). Keep each sub-section under ~200 words, written in airy 2–3 sentence paragraphs.",
    "4. BOLD SIGNALING: Use sparse full-phrase `**bolding**` (at most 1 key phrase every 2–3 paragraphs). NEVER bold half-words (no Bionic Reading).",
    "5. ---GK--- SECTION: Leave completely EMPTY unless a genuinely obscure prerequisite term appears. If needed, list max 1–3 lines formatted as `Term: plain 1-sentence meaning`.",
    "",
    "CHAPTERS TO WRITE NOW:",
    nodeSpecsText,
    "",
    "STRICT OUTPUT FORMAT (Use these exact delimiter tags for EVERY chapter; do NOT wrap inside JSON):",
    "",
    "===NODE: <exact nodeKey>===",
    "---GK---",
    "(leave blank if no hard terms, or write 1 line per term)",
    "---BODY---",
    "(800 to 1,100 words of light-novel prose with ### Sub-Topic Headings and 2–3 sentence paragraphs)",
    "---TWIST---",
    "TYPE: counterintuitive_fact",
    "TEXT: (2–4 punchy sentences revealing a surprising twist, edge-case disaster, or counterintuitive insight)",
    "---CHECK---",
    "QUESTION: (1-sentence question testing the chapter's core insight)",
    "OPTION_A: First choice",
    "OPTION_B: Second choice",
    "OPTION_C: Third choice",
    "OPTION_D: Fourth choice",
    "ANSWER: B",
    "===END_NODE===",
  ].join("\n");
}

function countWords(text: string): number {
  const cleaned = text.trim();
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
    return { twistType: "counterintuitive_fact", twistCallout: "" };
  }

  const typeMatch = trimmed.match(/^TYPE:\s*(.+)$/im);
  const textMatch = trimmed.match(/^TEXT:\s*([\s\S]+)$/im);

  const twistType = typeMatch ? typeMatch.trim() : "counterintuitive_fact";
  let twistCallout = "";
  if (textMatch) {
    twistCallout = textMatch.trim();
  } else {
    twistCallout = trimmed.replace(/^TYPE:\s*.+$/im, "").trim();
  }

  return { twistType, twistCallout };
}

function parseCheckSection(rawCheck: string): ClosingCheck | null {
  const trimmed = rawCheck.trim();
  if (!trimmed) return null;

  const qMatch = trimmed.match(/^QUESTION:\s*(.+)$/im);
  const optA = trimmed.match(/^OPTION_A:\s*(.+)$/im);
  const optB = trimmed.match(/^OPTION_B:\s*(.+)$/im);
  const optC = trimmed.match(/^OPTION_C:\s*(.+)$/im);
  const optD = trimmed.match(/^OPTION_D:\s*(.+)$/im);
  const ansMatch = trimmed.match(/^ANSWER:\s*([A-D])/im);

  if (qMatch && optA && optB) {
    const options = [
      optA.trim(),
      optB.trim(),
      ...(optC ? [optC.trim()] : []),
      ...(optD ? [optD.trim()] : []),
    ];
    const letter = ansMatch ? ansMatch.toUpperCase() : "A";
    const letterIndex = ["A", "B", "C", "D"].indexOf(letter);
    const correctIndex =
      letterIndex >= 0 && letterIndex < options.length ? letterIndex : 0;

    return {
      question: qMatch.trim(),
      options,
      correctIndex,
    };
  }

  return null;
}

/**
 * Crash-proof Stage 2 multi-chapter delimiter parser (`===NODE: key===`).
 * Handles unescaped quotes, dialogue, markdown bolding, ### headings, and empty GK blocks.
 */
export function parseStage2Episodes(
  rawInput: string,
  validNodeKeys: Set<string>
): EpisodeBatchParseResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      ok: false,
      error: "Please paste the Stage 2 chapter output from your LLM.",
    };
  }

  const blockRegex = /===NODE:\s*([^\n=]+?)\s*===([\s\S]*?)(?====NODE:|===END_NODE===|$)/gi;
  const episodes: ParsedEpisodeItem[] = [];
  const seenKeys = new Set<string>();

  let match: RegExpExecArray | null;
  while ((match = blockRegex.exec(trimmed)) !== null) {
    const nodeKey = match.trim();
    const content = match[2];

    if (!validNodeKeys.has(nodeKey)) {
      return {
        ok: false,
        error: `Chapter block "===NODE: ${nodeKey}===" does not match any nodeKey in this Path.`,
      };
    }

    if (seenKeys.has(nodeKey)) {
      return {
        ok: false,
        error: `Duplicate chapter block found for nodeKey "${nodeKey}".`,
      };
    }

    const gkMatch = content.match(
      /---GK---([\s\S]*?)(?=---BODY---|---TWIST---|---CHECK---|$)/i
    );
    const bodyMatch = content.match(
      /---BODY---([\s\S]*?)(?=---TWIST---|---CHECK---|$)/i
    );
    const twistMatch = content.match(
      /---TWIST---([\s\S]*?)(?=---CHECK---|$)/i
    );
    const checkMatch = content.match(/---CHECK---([\s\S]*?)$/i);

    const bodyMarkdown = bodyMatch ? bodyMatch.trim() : "";
    if (!bodyMarkdown || countWords(bodyMarkdown) < 20) {
      return {
        ok: false,
        error: `Node "${nodeKey}" is missing a valid ---BODY--- story section.`,
      };
    }

    const gkNotes = gkMatch ? parseGkSection(gkMatch) : [];
    const { twistType, twistCallout } = twistMatch
      ? parseTwistSection(twistMatch)
      : { twistType: "counterintuitive_fact", twistCallout: "" };
    const closingCheck = checkMatch ? parseCheckSection(checkMatch) : null;

    seenKeys.add(nodeKey);
    episodes.push({
      nodeKey,
      gkNotes,
      bodyMarkdown,
      twistType,
      twistCallout,
      closingCheck,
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