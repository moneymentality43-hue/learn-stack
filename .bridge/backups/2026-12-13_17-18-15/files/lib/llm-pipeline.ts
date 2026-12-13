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

export function buildStage1BlueprintPrompt(params: {
  targetOutcome: string;
  baselineGk: string[];
}): string {
  const gkLine =
    params.baselineGk.length > 0
      ? `The learner ALREADY knows these baseline concepts (do NOT create redundant modules for them): ${params.baselineGk.join(", ")}.`
      : "Assume a practical builder preparing for real engineering coding screens, debugging rounds, and system trade-off interviews.";

  return [
    "Act as a Senior Engineer and Technical Hiring Manager designing a practical, intuition-first mastery curriculum.",
    "",
    `TARGET LEARNING OUTCOME: "${params.targetOutcome.trim()}"`,
    "",
    "TARGET LEARNER & SCOPE:",
    `- ${gkLine}`,
    "- Prioritize clear intuition, clean code/system mechanics, when-to-use-what decisions, and real-world failure modes—NO heavy mathematical proofs, PhD-level derivations, esoteric academic edge cases, or obscure research jargon.",
    "- Cover the full practical progression naturally required by the target outcome (from everyday building blocks and core mechanics up to real-world evaluation, latency/cost trade-offs, and production usage).",
    "",
    "Decompose everything required to master this target outcome into a Prerequisite Directed Acyclic Graph (DAG) of 8 to 20 tightly scoped, bite-sized practical modules.",
    "",
    "STRICT SYLLABUS & CURIOSITY RULES:",
    "1. CLEAN, STANDARD SYLLABUS TITLES: Keep `pathTitle` and every `microTitle` clear, recognizable, and interview-relevant (e.g., 'Async Python & Concurrent API Calls', 'Bias-Variance Tradeoff & Regularization', 'Chunking Strategies & Hybrid Search'). Avoid overly academic paper-style jargon, obscure math terms, or fictional story titles.",
    "2. SINGLE-CONCEPT GRANULARITY: Every node MUST cover ONE cohesive, practical topic explainable in an unbroken 800 to 1,100 word (4–5 minute) visual + plain-English guide. Split broad subjects into sequential, bite-sized prerequisite nodes.",
    "3. STRICT PREREQUISITE DAG: `prerequisites` must list the exact `nodeKey` IDs of earlier modules in this graph that are true conceptual dependencies (`[]` for foundational root modules). Never create circular loops.",
    "4. PRACTICAL INTERVIEW CURIOSITY (`intrigueQuestion`): Spark curiosity using a realistic interview debugging scenario, everyday engineering trade-off, or common production pitfall (e.g., 'Why can a fraud model hit 99% accuracy in testing yet miss every single fraud case in production?' or 'Why does calling 20 API requests inside a standard loop take 40 seconds while concurrent async calls finish in 2 seconds?'). Zero fictional stories or roleplay.",
    "5. LIGHT NOTATION ONLY: Avoid heavy math notation in titles or scopes; keep `coreConcept` in plain, direct English.",
    "",
    "Output ONLY raw valid JSON matching this exact schema (no extra commentary):",
    "{",
    '  "pathTitle": "Clear, practical title for this Learning Path",',
    '  "nodes": [',
    "    {",
    '      "nodeKey": "ep_01",',
    '      "microTitle": "Clean, standard syllabus topic title",',
    '      "coreConcept": "1-sentence plain-English boundary of what practical concept and trade-offs this module explains",',
    '      "intrigueQuestion": "Realistic engineering or interview debugging question highlighting a practical trade-off or failure mode?",',
    '      "prerequisites": []',
    "    }",
    "  ]",
    "}",
  ].join("\n");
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

export function buildStage2BatchPrompt(params: {
  pathTitle: string;
  targetOutcome: string;
  completedTitles: string[];
  targetNodes: Pick<
    LocalConceptNode,
    "nodeKey" | "microTitle" | "coreConcept" | "intrigueQuestion"
  >[];
  likedExamplesPromptBlock?: string;
}): string {
  const knownContext =
    params.completedTitles.length > 0
      ? `Earlier prerequisite modules already covered in this Path: ${params.completedTitles.join("; ")}.`
      : "These are foundational modules in this Path.";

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
    `Act as a Senior Engineer, Technical Hiring Manager, and KodeKloud-Shorts Visual Educator teaching "${params.pathTitle}" (Goal: ${params.targetOutcome}).`,
    knownContext,
    tasteCalibrationSection,
    "",
    `Write clear, engaging, intuition-first visual + plain-English guides for the ${params.targetNodes.length} module(s) listed below.`,
    "",
    "MANDATORY READABILITY, INTUITION-FIRST TONE, VISUALS & QUESTION RULES:",
    "1. INTUITION-FIRST, CONVERSATIONAL-EXPERT VOICE (NO ACADEMIC DENSITY):",
    "   - Explain concepts the way a great Senior Engineer mentors a teammate at a whiteboard: simple mental model first, concrete everyday code/system example second, and practical when-to-use-what trade-offs third.",
    "   - STRICTLY FORBIDDEN: PhD-level math proofs, heavy symbol walls, obscure research paper jargon, dense textbook prose, or fictional stories/roleplay.",
    "   - LIGHT NOTATION ONLY: Only mention a formula or notation if it is genuinely standard in real interviews (e.g., Big-O, cosine similarity, or Q/K/V), and explain every piece in plain English immediately.",
    "2. ANSWER THE CURIOSITY QUESTION IMMEDIATELY: Open right away by resolving the Curiosity Question with a concrete, relatable debugging scenario or practical engineering example that makes the reader go 'Aha, that makes total sense!'",
    "3. SCANNABLE, EFFORTLESS PROSE (`---BODY---`):",
    "   - Write 750 to 1,000 words of crisp, easy-to-read prose divided into 3 to 4 `### Clear, Practical Sub-Heading` sections (<=180 words per sub-section).",
    "   - Keep paragraphs short (2–3 clear sentences), use everyday analogies where helpful, use inline `` `code` `` for real functions/flags/metrics, and use sparse `**bolding**` on key takeaways (ZERO half-word Bionic bolding).",
    "4. INLINE KODEKLOUD-STYLE INTERACTIVE VISUALS (`:::visual ... :::`):",
    "   Embed **2** (or 1–3) clean, uncluttered `:::visual` JSON blocks directly inside `---BODY---` (keep node labels short—2 to 4 words max, edge labels <=14 chars, and 3–5 nodes per flow so diagrams stay crystal-clear without messy skip-edge tangles):",
    "   - **Visual #1 (Place right after the opening 2–3 sentence setup):** Use `before_after` (comparing Naive Approach vs Practical Fix) OR `architecture_flow` (3–5 animated step frames with moving packets, icons from `client|server|db|cache|queue|cpu|gpu|disk|lock|network|cloud`, and `nodeStates` from `healthy|bottleneck|failed|active`).",
    "   - **Visual #2 (Place inside a core `###` sub-section):** Choose whichever makes the concept easiest to picture:",
    '     * `sequence_timeline`: `{"type":"sequence_timeline","title":"...","actors":[{"id":"a","label":"App"},{"id":"b","label":"API"}],"steps":[{"from":"a","to":"b","label":"POST /query","kind":"request|response|error|timeout","note":"Plain-English step explanation"}]}`',
    '     * `state_cells`: `{"type":"state_cells","title":"...","frames":[{"title":"Step 1","caption":"...","cells":[{"label":"Chunk 0","value":"256 tok","state":"idle|active|dirty|evicted|mastery","pointer":"top_k"}]}]}`',
    '     * `decision_matrix`: `{"type":"decision_matrix","title":"...","columns":["Option A","Option B"],"rows":[{"criterion":"Best When","values":["Small dataset","10M+ rows"],"winnerIndex":1}],"takeaway":"One-line practical rule of thumb"}`',
    "   Wrap each visual on its own lines using exact `:::visual` and `:::` fences containing valid single-object JSON:",
    "   :::visual",
    '   {"type":"architecture_flow","title":"...","nodes":[{"id":"n1","label":"FastAPI App","icon":"server"},{"id":"n2","label":"Vector Index","icon":"db"}],"edges":[{"from":"n1","to":"n2","label":"Embed Query"}],"frames":[{"title":"Step 1","caption":"Plain-English step caption","activeNodes":["n1","n2"],"nodeStates":{"n2":"healthy"},"nodeBadges":{"n2":"12ms"},"packets":[{"from":"n1","to":"n2","label":"Query","color":"mastery"}]}]}',
    "   :::",
    "5. ---GK--- SECTION: Leave completely EMPTY unless 1–3 short, plain-English definitions of prerequisite terms are genuinely helpful.",
    "6. ---TWIST--- SECTION: Share a practical Interview Tip, Production Gotcha, or Real-World Rule of Thumb (`TYPE: real_world_application | production_pitfall`).",
    "7. PRACTICAL INTERVIEW QUESTIONS (1 to 3 MAX PER MODULE): Include `---QUESTION_1---` up to `---QUESTION_3---` testing real-world intuition and practical debugging—NOT trick trivia—choosing from `TYPE: ab_misconception` (with `OPTION_A`, `RATIONALE_A`, `OPTION_B`, `RATIONALE_B`, `CORRECT: A|B`) and/or `TYPE: complex_application` (a realistic, approachable interview scenario with `PROMPT` and `KEY_CONSIDERATIONS`).",
    "",
    "MODULES TO WRITE NOW:",
    nodeSpecsText,
    "",
    "STRICT OUTPUT FORMAT (Use these exact delimiter tags for EVERY module; do NOT wrap the whole reply in JSON):",
    "",
    "===NODE: <exact nodeKey>===",
    "---GK---",
    "(leave blank unless 1–3 short plain-English term definitions are helpful)",
    "---BODY---",
    "(Short, engaging opening paragraph, followed by inline :::visual ... ::: blocks and ### Practical Sub-Headings totaling 750–1,000 words of clear, intuition-first prose)",
    "---TWIST---",
    "TYPE: real_world_application",
    "TEXT: (2–3 clear sentences sharing a practical interview tip, rule of thumb, or common production gotcha)",
    "---QUESTION_1---",
    "TYPE: ab_misconception",
    "PROMPT: (Realistic, easy-to-follow engineering or interview scenario testing a common pitfall vs. the right approach)",
    "OPTION_A: (First clear option)",
    "RATIONALE_A: (Plain-English explanation of why Option A works or fails in practice)",
    "OPTION_B: (Second clear option)",
    "RATIONALE_B: (Plain-English explanation of why Option B works or fails in practice)",
    "CORRECT: B",
    "---QUESTION_2---",
    "TYPE: complex_application",
    "PROMPT: (Practical, interview-style design or debugging question you might get asked by a hiring manager)",
    "KEY_CONSIDERATIONS: (2–3 clear bullet-like points to check in a strong practical answer)",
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
    "(leave blank unless 1–3 short plain-English term definitions are helpful)",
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
        ? "Correct — aligns directly with how this works in practice."
        : "Common trap — overlooks the practical trade-off."),
    optionB,
    rationaleB:
      rationaleB ||
      (correctOption === "B"
        ? "Correct — aligns directly with how this works in practice."
        : "Common trap — overlooks the practical trade-off."),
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
        ? "Correct — reflects the practical mechanism covered in this module."
        : "Common misconception — review the trade-off in this module.",
      optionB: optB,
      rationaleB: !isACorrect
        ? "Correct — reflects the practical mechanism covered in this module."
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