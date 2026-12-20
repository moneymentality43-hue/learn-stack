/**
 * Stage 1 Blueprint (Master Planning / Prerequisite DAG) Prompt.
 *
 * Dynamic placeholders:
 * - params.targetOutcome: Learner's goal statement
 * - params.baselineGk: Already-known baseline topics to skip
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
    "6. You can write as many nodes as needed to ensure the outcome is achievable after completing the syllabus.",
    "7. Before generation ask user any doubts for full clarity on depth and concepts to cover and verify that what you are going to generate is what the user want even for minute doubt ask user as the result should match with what the user has in mind.",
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