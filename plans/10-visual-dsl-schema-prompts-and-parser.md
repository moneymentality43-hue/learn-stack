# Plan 10: Visual DSL Validators, Inline `:::visual` Block Parser & KodeKloud Stage 2 Prompts

## Goal
**Execution Order: Milestone 10 (Execute FIRST in V3 Visual Learning).**
Define defensive TypeScript schemas and fault-isolated validators for all 6 KodeKloud-style visual archetypes (`lib/visual-schema.ts`), extract inline `:::visual ... :::` blocks inside Stage 2 `bodyMarkdown` without shifting `paragraphIndex` (`lib/reader-engine.ts`), and upgrade Stage 2 batch prompts (optimized to `2` rich visual modules per paste) in `lib/llm-pipeline.ts` and `components/PlanStudio.tsx`.

## Use Cases
- [x] UC-1: `lib/visual-schema.ts` defines and validates all 6 structured visual specs (`architecture_flow`, `before_after`, `sequence_timeline`, `state_cells`, `interactive_lab`, `decision_matrix`) with zero raw pixel coordinates or unsafe `eval`, plus `summarizeVisualSpecForLike()`.
- [x] UC-2: `parseVisualStoryBlocks()` in `lib/reader-engine.ts` extracts inline `:::visual ... :::` blocks into `{ type: "visual", spec, visualIndex }` items while keeping `paragraphIndex` (`0, 1, 2...`) strictly sequential on text paragraphs so `lastParagraphIndex` scroll restoration stays 100% accurate.
- [x] UC-3: `buildStage2BatchPrompt()` instructs ChatGPT / Gemini Web to embed `1 to 3` rich `:::visual ... :::` JSON diagrams directly inside `---BODY---` between `###` sub-sections, defaulting to `2` modules per batch.
- [x] UC-4: `lib/db.ts` extends `LikedTargetType` with `"visual_diagram"` so liked diagrams persist in Dexie and sync cleanly through `/api/sync`.

## Edge Cases
- [x] EC-1: If an LLM emits malformed JSON or unknown type inside one `:::visual ... :::` block, `parseVisualStoryBlocks` silently skips only that broken visual block without crashing module hydration or rendering raw JSON junk.
- [x] EC-2: LLM wraps JSON inside code fences within `:::visual ... :::` -> `parseAndValidateVisualSpec` strips fences and extracts the outermost `{ ... }` object cleanly.
- [x] EC-3: Existing modules without any `:::visual` blocks continue parsing identically with zero regressions.

## Verification Tests (Required Before Checking Off)
- [x] TEST-1: `npm test` passes unit tests in `tests/visual-dsl-and-parser.test.ts` covering all 6 visual validators, code-fence tolerance, fault-isolated broken-JSON skipping, sequential `paragraphIndex` preservation, and Stage 2 visual prompt rules.
- [x] TEST-2: `npx tsc --noEmit`, `npm run lint`, and `npm run build` succeed with zero errors.

## Status
- Verified Live: [x]