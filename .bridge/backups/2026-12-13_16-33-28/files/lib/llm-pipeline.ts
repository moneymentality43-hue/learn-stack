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
      : "Assume an analytical learner who wants rigorous first-principles clarity from the ground up.";

  return [
    "Act as a Principal Engineer and Experienced Applied Scientist designing a rigorous, first-principles mastery curriculum.",
    `TARGET LEARNING OUTCOME: "${params.targetOutcome.trim()}"`,
    gkLine,
    "",
    "Decompose everything required to genuinely master the target outcome into a Prerequisite Directed Acyclic Graph (DAG) of 6 to 14 tightly scoped technical/scientific modules.",
    "STRICT SYLLABUS & CURIOSITY RULES:",
    "1. NEUTRAL, CONCEPT-ACCURATE TITLES: Keep `pathTitle` and every `microTitle` neutral, direct, and technically precise (e.g., 'Write-Ahead Logging & Crash Recovery', 'Transformer KV-Cache Memory Bandwidth'). Do NOT use fictional, dramatic, or story-style titles.",
    "2. SINGLE-CONCEPT GRANULARITY: Every node MUST cover ONE cohesive mechanism or principle explainable in an unbroken 800 to 1,100 word (4–5 minute) visual + prose deep dive. Split broad topics into sequential prerequisite nodes.",
    "3. STRICT PREREQUISITE DAG: `prerequisites` must list the exact `nodeKey` IDs of earlier modules in this graph that are true conceptual dependencies (`[]` for foundational root modules). Never create circular loops.",
    "4. SCIENTIFIC & ENGINEERING CURIOSITY (`intrigueQuestion`): Spark genuine intellectual curiosity using a sharp logical question rooted in a real-world application, controlled experiment, benchmark anomaly, or physical/architectural trade-off (zero fictional stories or roleplay).",
    "",
    "Output ONLY raw valid JSON matching this exact schema (no extra commentary):",
    "{",
    '  "pathTitle": "Clear, neutral technical title for this Learning Path",',
    '  "nodes": [',
    "    {",
    '      "nodeKey": "ep_01",',
    '      "microTitle": "Neutral, concept-accurate module title",',
    '      "coreConcept": "1-sentence exact technical boundary of what this module explains",',
    '      "intrigueQuestion": "Genuine scientific/engineering question highlighting a real application, experimental observation, or counterintuitive constraint?",',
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
    `Act as a Principal Engineer, Applied Scientist, and KodeKloud-Shorts Visual Systems Educator teaching "${params.pathTitle}" (Goal: ${params.targetOutcome}).`,
    knownContext,
    tasteCalibrationSection,
    "",
    `Write complete, high-clarity visual + prose technical deep dives for the ${params.targetNodes.length} module(s) listed below.`,
    "",
    "MANDATORY EXPERT CONTENT, INLINE ANIMATED VISUALS & QUESTION RULES:",
    "1. NEUTRAL EXPERT VOICE: Direct, lucid, and technically authoritative. Do NOT write fictional stories, imaginary characters, or light-novel drama.",
    "2. APPLICATIONS & EXPERIMENTS FOR CURIOSITY: Open directly by addressing the logical tension in the Curiosity Question using real-world engineering applications, controlled experiments, hardware/physical limits, or benchmark measurements.",
    "3. DEPTH & SUB-SECTIONS: Each `---BODY---` MUST contain 800 to 1,100 words of prose divided into 3 to 5 `### Clear Technical Sub-Heading` sections (<=200 words per sub-section, crisp 2–4 sentence paragraphs, sparse `**bolding**` on key terms, ZERO half-word Bionic bolding).",
    "4. INLINE KODEKLOUD-STYLE INTERACTIVE VISUALS (`:::visual ... :::`):",
    "   Embed **2** (or 1–3) interactive `:::visual` JSON blocks directly inside `---BODY---` right where visuals build intuition fastest (NEVER output raw SVG coordinates; our engine auto-layouts & animates these JSON specs):",
    "   - **Visual #1 (Place right after the opening 3–4 sentence setup):** Use `before_after` (comparing Naive Failure vs Engineered Fix) OR `architecture_flow` (3–5 animated step frames with moving packets, icons from `client|server|db|cache|queue|cpu|gpu|disk|lock|network|cloud`, and `nodeStates` from `healthy|bottleneck|failed|active`).",
    "   - **Visual #2 (Place inside a core mechanism `###` sub-section):** Choose whichever best fits the mechanism:",
    '     * `sequence_timeline`: `{"type":"sequence_timeline","title":"...","actors":[{"id":"c","label":"Client"},{"id":"l","label":"Leader"}],"steps":[{"from":"c","to":"l","label":"Write(x)","kind":"request|response|error|timeout","note":"..."}]}`',
    '     * `state_cells`: `{"type":"state_cells","title":"...","frames":[{"title":"Step 1","caption":"...","cells":[{"label":"Slot 0","value":"0x4F","state":"idle|active|dirty|evicted|mastery","pointer":"head"}]}]}`',
    '     * `decision_matrix`: `{"type":"decision_matrix","title":"...","columns":["Approach A","Approach B"],"rows":[{"criterion":"Write Latency","values":["12ms","0.4ms"],"winnerIndex":1}],"takeaway":"..."}`',
    "   Wrap each visual on its own lines using exact `:::visual` and `:::` fences containing valid single-object JSON:",
    "   :::visual",
    '   {"type":"architecture_flow","title":"...","nodes":[{"id":"n1","label":"Client","icon":"client"},{"id":"n2","label":"WAL Disk","icon":"disk"}],"edges":[{"from":"n1","to":"n2","label":"Append"}],"frames":[{"title":"Step 1","caption":"Sequential log append","activeNodes":["n1","n2"],"nodeStates":{"n2":"healthy"},"nodeBadges":{"n2":"0.2ms"},"packets":[{"from":"n1","to":"n2","label":"LogEntry","color":"mastery"}]}]}',
    "   :::",
    "5. ---GK--- SECTION: Leave completely EMPTY unless 1–3 concise prerequisite definitions are genuinely needed.",
    "6. ---TWIST--- SECTION: Share a high-impact Real-World Application, Experimental Anomaly, or Production Pitfall (`TYPE: real_world_application | production_pitfall | experimental_anomaly`).",
    "7. DYNAMIC STAGE 3 QUESTIONS (1 to 4 MAX PER MODULE): Include `---QUESTION_1---` up to `---QUESTION_4---` choosing from `TYPE: ab_misconception` (with `OPTION_A`, `RATIONALE_A`, `OPTION_B`, `RATIONALE_B`, `CORRECT: A|B`) and/or `TYPE: complex_application` (with `PROMPT` and `KEY_CONSIDERATIONS`).",
    "",
    "MODULES TO WRITE NOW:",
    nodeSpecsText,
    "",
    "STRICT OUTPUT FORMAT (Use these exact delimiter tags for EVERY module; do NOT wrap the whole reply in JSON):",
    "",
    "===NODE: <exact nodeKey>===",
    "---GK---",
    "(leave blank unless 1–3 concise prerequisite definitions are genuinely needed)",
    "---BODY---",
    "(Opening setup paragraphs, followed by inline :::visual ... ::: blocks and ### Technical Sub-Headings totaling 800–1,100 words of prose)",
    "---TWIST---",
    "TYPE: real_world_application",
    "TEXT: (2–4 concise sentences detailing a concrete real-world application, experimental result, or production pitfall)",
    "---QUESTION_1---",
    "TYPE: ab_misconception",
    "PROMPT: (Sharp scenario testing a common intuitive misconception vs. the actual mechanism)",
    "OPTION_A: (First plausible option)",
    "RATIONALE_A: (Why a learner chooses Option A, and why it is either the misconception trap or the verified mechanism)",
    "OPTION_B: (Second plausible option)",
    "RATIONALE_B: (Why a learner chooses Option B, and why it is either the misconception trap or the verified mechanism)",
    "CORRECT: B",
    "---QUESTION_2---",
    "TYPE: complex_application",
    "PROMPT: (Open-ended real-world engineering or scientific synthesis challenge)",
    "KEY_CONSIDERATIONS: (2–3 concise expert trade-offs to compare against after recording an answer)",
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
        ? "Correct — aligns directly with the underlying mechanism."
        : "Tempting misconception — overlooks the core system constraint."),
    optionB,
    rationaleB:
      rationaleB ||
      (correctOption === "B"
        ? "Correct — aligns directly with the underlying mechanism."
        : "Tempting misconception — overlooks the core system constraint."),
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
        ? "Correct — reflects the verified mechanism covered in this module."
        : "Common misconception — re-examine the core constraint in this module.",
      optionB: optB,
      rationaleB: !isACorrect
        ? "Correct — reflects the verified mechanism covered in this module."
        : "Common misconception — re-examine the core constraint in this module.",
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