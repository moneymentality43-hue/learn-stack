<execution_report run_id="2026-12-20_12-23-04" repo_name="scroll-novel-learn" repo_id="ec7cfdd4" rolled_back="true">
  <rollback_notice>
    One or more file operations failed. ALL file changes from this turn were atomically rolled back and all terminal commands were skipped.
    Reverted items:
    - RESTORED: components/AppShell.tsx
    - RESTORED: lib/clipboard-markdown.ts
    - RESTORED: lib/reader-engine.ts
    - RESTORED: components/TranceReader.tsx
    - RESTORED: app/globals.css
    - RESTORED: tests/visual-dsl-and-parser.test.ts
    Please inspect the errors below and send a corrected patch.
  </rollback_notice>

  <applied_files>
    - PATCHED -> ROLLED BACK: components/AppShell.tsx
    - UPDATED -> ROLLED BACK: lib/clipboard-markdown.ts
    - FAILED (Patch block #2 failed: SEARCH snippet not found in file.): lib/llm-pipeline.ts
    - UPDATED -> ROLLED BACK: lib/reader-engine.ts
    - UPDATED -> ROLLED BACK: components/TranceReader.tsx
    - PATCHED -> ROLLED BACK: app/globals.css
    - UPDATED -> ROLLED BACK: tests/visual-dsl-and-parser.test.ts
  </applied_files>

  <command_results>
    <command cmd="npm install katex @types/katex &amp;&amp; npm test &amp;&amp; npx tsc --noEmit &amp;&amp; npm run lint" cwd="." status="skipped" exit_code="skipped" duration_ms="0">
      (skipped because file changes failed and were rolled back)
    </command>
  </command_results>

  <requested_files>
    <file path="lib/llm-pipeline.ts" lines="638">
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
  const trimmed = rawInput
    .trim()
    .replace(
      /^[ \t]*(?:—|–|--+)\s*(GK|BODY|TWIST|CHECK|QUESTION(?:_\d+)?)\s*(?:—|–|--+)[ \t]*$/gim,
      "---$1---"
    );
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
  </requested_files>
</execution_report>
