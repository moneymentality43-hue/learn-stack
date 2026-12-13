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

function firstGroup(match: RegExpMatchArray | null): string {
  if (!match) return "";
  const [, group] = match;
  return group ? group.trim() : "";
}

/**
 * Builds the Stage 1 Master Prompt for ChatGPT Web or Gemini Web to generate
 * a neutral, concept-accurate Prerequisite Directed Acyclic Graph (DAG) JSON blueprint
 * designed by a seasoned Principal Engineer / Industry Expert.
 */
export function buildStage1BlueprintPrompt(params: {
  targetOutcome: string;
  baselineGk: string[];
}): string {
  const gkLine =
    params.baselineGk.length > 0
      ? `The learner ALREADY knows these baseline concepts (do NOT create redundant nodes for them): ${params.baselineGk.join(", ")}.`
      : "Assume a smart, analytical learner who wants rigorous first-principles clarity from the ground up.";

  return [
    "Act as a Principal Engineer and Experienced Industry Expert designing a rigorous, first-principles technical mastery roadmap.",
    `TARGET LEARNING OUTCOME: "${params.targetOutcome.trim()}"`,
    gkLine,
    "",
    "Decompose everything required to genuinely master the target outcome into a Prerequisite Directed Acyclic Graph (DAG) of 6 to 14 tightly scoped technical modules.",
    "STRICT SYLLABUS & GRANULARITY RULES:",
    "1. NEUTRAL, CONCEPT-FIRST TITLES: Keep `pathTitle` and every `microTitle` clear, neutral, and concept-accurate (e.g., 'Write-Ahead Logging & Crash Recovery', 'B-Tree Page Splits & Write Amplification'). Do NOT use fictional, dramatic, or story-style titles.",
    "2. SINGLE-CONCEPT SCOPE: Every node MUST cover ONE cohesive technical concept or mechanism that can be thoroughly explained in an unbroken 800 to 1,100 word (4–5 minute) deep dive. If a topic is too broad, split it into sequential prerequisite nodes (e.g., Core Mechanism first, Concurrency/Scale Trade-offs second).",
    "3. STRICT PREREQUISITE DAG: `prerequisites` must list the exact `nodeKey` IDs of earlier modules in this graph that are true conceptual prerequisites (`[]` for foundational root modules). Never create circular loops.",
    "4. LOGICAL CURIOSITY HOOK (`intrigueQuestion`): Write a sharp, logical 'Why' or 'How' engineering/analytical question that exposes a real technical tension, bottleneck, or counterintuitive design constraint (no fictional drama or roleplay).",
    "",
    "Output ONLY raw valid JSON matching this exact schema (no extra commentary):",
    "{",
    '  "pathTitle": "Clear, concise technical title for this Learning Path",',
    '  "nodes": [',
    "    {",
    '      "nodeKey": "ep_01",',
    '      "microTitle": "Clear, neutral concept title",',
    '      "coreConcept": "1-sentence exact technical scope of what this module explains",',
    '      "intrigueQuestion": "Sharp logical/engineering question highlighting why this mechanism exists or what naive approach fails?",',
    '      "prerequisites": []',
    "    }",
    "  ]",
    "}",
  ].join("\n");
}

/**
 * Extracts the outermost balanced `{ ... }` JSON object from raw LLM text
 * and validates topological acyclicity via Kahn's Algorithm.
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
 * Builds the Stage 2 Batch Deep-Dive Prompt (1 to 3 nodes, 800–1,100 words each)
 * written from the perspective of a highly technical, experienced industry expert
 * using logical curiosity hooks rather than fictional stories.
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
      ? `Prerequisite modules already mastered in this Path: ${params.completedTitles.join("; ")}.`
      : "These are foundational modules in this Path.";

  const nodeSpecsText = params.targetNodes
    .map(
      (n, idx) =>
        `${idx + 1}. NODE KEY: ${n.nodeKey}\n   CONCEPT TITLE: ${n.microTitle}\n   SCOPE: ${n.coreConcept}\n   LOGICAL CURIOSITY QUESTION: ${n.intrigueQuestion}`
    )
    .join("\n\n");

  return [
    `Act as a battle-tested Principal Engineer and Experienced Industry Expert teaching "${params.pathTitle}" (Goal: ${params.targetOutcome}).`,
    knownContext,
    "",
    `Write complete, rigorous, high-clarity technical deep dives for the ${params.targetNodes.length} module(s) listed below.`,
    "",
    "MANDATORY TECHNICAL EXPERTISE & COGNITIVE PACING RULES (DO NOT SUMMARIZE OR SHORTEN):",
    "1. TONE & PERSONA: Neutral, direct, lucid, and technically authoritative—like a Principal Engineer explaining how systems actually work in production. Do NOT write fictional stories, imaginary characters, or light-novel drama.",
    "2. LOGICAL CURIOSITY OPENING: Start directly by examining the core technical tension behind the Logical Curiosity Question—why a naive approach fails, what fundamental trade-off or physical/logical constraint exists, and how that motivates the concept.",
    "3. DEPTH & WORD COUNT: Each module MUST be 800 to 1,100 words (4–5 minutes of focused reading). Explain exact mechanisms, internal invariants, step-by-step execution flow, and concrete technical examples rather than hand-waving.",
    "4. DIGESTIBLE SUB-SECTIONS: Divide each 800–1,100 word module naturally into 3 to 5 logical sub-topics using `### Clear Technical Sub-Heading` (3–7 words). Keep each sub-section under ~200 words, written in crisp 2–4 sentence paragraphs for effortless reading.",
    "5. SPARSE TECHNICAL EMPHASIS: Use `**bolding**` sparingly on key technical terms, invariants, or critical trade-offs (at most 1–2 per sub-section). NEVER bold half-words (no Bionic Reading).",
    "6. ---GK--- SECTION: Leave completely EMPTY unless an unavoidable prerequisite term/acronym needs a 1-sentence technical definition (max 1–3 lines formatted as `Term: concise technical definition`).",
    "7. ---TWIST--- SECTION: Share a high-value Industry / Production Insight—a subtle failure mode, scale bottleneck, hidden latency cliff, or counterintuitive engineering trade-off experienced practitioners encounter in real systems.",
    "",
    "MODULES TO WRITE NOW:",
    nodeSpecsText,
    "",
    "STRICT OUTPUT FORMAT (Use these exact delimiter tags for EVERY module; do NOT wrap inside JSON):",
    "",
    "===NODE: <exact nodeKey>===",
    "---GK---",
    "(leave blank unless 1–3 concise prerequisite definitions are genuinely needed)",
    "---BODY---",
    "(800 to 1,100 words of clear, rigorous industry-expert explanation with ### Technical Sub-Headings and 2–4 sentence paragraphs)",
    "---TWIST---",
    "TYPE: production_pitfall | counterintuitive_tradeoff | edge_case_reality",
    "TEXT: (2–4 concise sentences detailing a real-world production pitfall, edge case, or non-obvious architectural trade-off)",
    "---CHECK---",
    "QUESTION: (1-sentence analytical question testing genuine understanding of the core mechanism or trade-off)",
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
    "(leave blank unless 1–3 concise prerequisite definitions are genuinely needed)",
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
    return { twistType: "production_pitfall", twistCallout: "" };
  }

  const parsedType = firstGroup(trimmed.match(/^TYPE:\s*(.+)$/im));
  const parsedText = firstGroup(trimmed.match(/^TEXT:\s*([\s\S]+)$/im));

  const twistType = parsedType || "production_pitfall";
  const twistCallout =
    parsedText || trimmed.replace(/^TYPE:\s*.+$/im, "").trim();

  return { twistType, twistCallout };
}

function parseCheckSection(rawCheck: string): ClosingCheck | null {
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

/**
 * Crash-proof Stage 2 multi-module delimiter parser (`===NODE: key===`).
 */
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
        /---GK---([\s\S]*?)(?=---BODY---|---TWIST---|---CHECK---|$)/i
      )
    );
    const bodyMarkdown = firstGroup(
      content.match(/---BODY---([\s\S]*?)(?=---TWIST---|---CHECK---|$)/i)
    );
    const twistRaw = firstGroup(
      content.match(/---TWIST---([\s\S]*?)(?=---CHECK---|$)/i)
    );
    const checkRaw = firstGroup(content.match(/---CHECK---([\s\S]*?)$/i));

    if (!bodyMarkdown || countWords(bodyMarkdown) < 20) {
      return {
        ok: false,
        error: `Node "${nodeKey}" is missing a valid ---BODY--- section.`,
      };
    }

    const gkNotes = gkRaw ? parseGkSection(gkRaw) : [];
    const { twistType, twistCallout } = twistRaw
      ? parseTwistSection(twistRaw)
      : { twistType: "production_pitfall", twistCallout: "" };
    const closingCheck = checkRaw ? parseCheckSection(checkRaw) : null;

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