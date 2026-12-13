# Plan 10: Visual DSL Schema (Prisma + Dexie v5), KodeKloud Visual Prompts & Fault-Isolated Parser

## Goal
**Execution Order: Milestone 10 (Execute FIRST in V3 Visual Learning).**
Extend Prisma PostgreSQL and Dexie `ScrollLearnDB` (`version(5)`) to store structured Pre-Concept and Post-Concept Visual Cards plus inline `:::visual` blocks; define defensive TypeScript schemas & validators for all 5 KodeKloud-style visual archetypes; upgrade Stage 2 prompts (optimized to `2` ultra-rich visual modules per batch); and extend `/api/sync`.

## Complete Feature & Implementation Blueprint
1. **Database & Sync Schema Upgrade (`prisma/schema.prisma`, `lib/db.ts` `version(5)`, `lib/prisma-sync-store.ts`, `lib/sync-merge.ts`):**
   - Extend `CardStage` enum in Prisma and TypeScript: `"hook" | "visual_intro" | "content" | "visual_summary" | "questions"` (monotonic stage rank: `0 -> 1 -> 2 -> 3 -> 4`).
   - Extend `Episode` in Prisma & `LocalEpisode` in Dexie (`version(5)`):
     - `preVisual Json? @map("pre_visual")` (`PreConceptVisualSpec | null`)
     - `postVisual Json? @map("post_visual")` (`VisualDecisionMatrixSpec | null`)
   - Extend `LikedTargetType` to include `"visual_diagram"` so liked diagrams sync seamlessly.
2. **Visual DSL Types & Fault-Isolated Validators (`lib/visual-schema.ts`):**
   - Define clean, LLM-friendly JSON schemas with zero raw pixel coordinates:
     1. **`architecture_flow`:** `title`, `zones?: { id, label }[]`, `nodes: { id, label, icon, zoneId? }[]`, `edges: { from, to, label? }[]`, `frames: { title, caption, activeNodes: string[], nodeStates?: Record<string, "healthy" | "bottleneck" | "failed" | "active">, nodeBadges?: Record<string, string>, packets?: { from, to, label?, color?: "curiosity" | "mastery" | "danger" }[] }[]`.
     2. **`before_after`:** `title`, `naive: ArchitectureFlowSpec` (red failure mode), `engineered: ArchitectureFlowSpec` (emerald fix mode).
     3. **`sequence_timeline`:** `title`, `actors: { id, label }[]`, `steps: { from, to, label, kind: "request" | "response" | "error" | "timeout", note }[]`.
     4. **`state_cells`:** `title`, `frames: { title, caption, cells: { label, value, state: "idle" | "active" | "dirty" | "evicted" | "mastery", pointer?: string }[] }[]`.
     5. **`interactive_lab`:** `title`, `caption`, `model: "roofline" | "amdahl" | "quorum" | "queue_latency" | "linear_ratio"`, `sliders: { id, label, min, max, step, defaultValue, unit }[]`.
     6. **`decision_matrix` (for `postVisual`):** `title`, `columns: string[]`, `rows: { criterion, values: string[], winnerIndex?: number }[]`, `takeaway: string`.
   - Write `parseAndValidateVisualSpec(rawJsonText)`: strips optional markdown fences, parses JSON safely, validates required fields, and returns `VisualSpec | null` (never throwing so a malformed visual block never breaks episode text hydration!).
3. **Rich Visual Stage 2 Batch Prompt & Parser (`lib/llm-pipeline.ts`):**
   - Default batch limit to **`2` modules per prompt** (`pickNextNodesForBatchPrompt(nodes, 2)`) so Web LLMs have ~2,500 output tokens per module for multi-frame animations + 900w prose + inline visuals + questions without truncating.
   - Update `buildStage2BatchPrompt` to instruct the LLM to include:
     - `---PRE_VISUAL---`: A 4–6 frame `before_after` or `architecture_flow` JSON spec building the spatial intuition *before* the prose.
     - `1 to 2` inline `:::visual ... :::` blocks inside `---BODY---` (`sequence_timeline`, `state_cells`, or `interactive_lab`) placed right where a protocol, memory layout, or quantitative trade-off is explained.
     - Optional `---POST_VISUAL---`: A crisp `decision_matrix` JSON cheat sheet summarizing architectural trade-offs.
   - Update `parseStage2Episodes` to extract `---PRE_VISUAL---` and `---POST_VISUAL---` via `parseAndValidateVisualSpec` while preserving inline `:::visual ... :::` blocks inside `bodyMarkdown` for `parseStoryBlocks`.

## Use Cases
- [ ] UC-1: Prisma (`npx prisma db push`) and Dexie `version(5)` add `preVisual`, `postVisual`, and `visual_intro` / `visual_summary` card stages, synced cleanly via `/api/sync`.
- [ ] UC-2: `lib/visual-schema.ts` validates all 6 structured visual specs (`architecture_flow`, `before_after`, `sequence_timeline`, `state_cells`, `interactive_lab`, `decision_matrix`) without `eval` or raw pixel coordinates.
- [ ] UC-3: `buildStage2BatchPrompt` instructs ChatGPT/Gemini Web to emit KodeKloud-grade `---PRE_VISUAL---`, inline `:::visual`, and `---POST_VISUAL---` specs (defaulting to 2 ultra-rich modules per batch with topological lookahead).
- [ ] UC-4: `parseStage2Episodes` parses `preVisual` and `postVisual` cleanly and isolates malformed visual JSON (`null` fallback) so episode prose and questions still hydrate without error.

## Edge Cases
- [ ] EC-1: Existing episodes without `preVisual` or `postVisual` (`null`) remain 100% compatible across DB, sync, and readers.
- [ ] EC-2: LLM wraps `---PRE_VISUAL---` JSON in code fences or includes trailing commas/prose -> extractor strips fences and recovers or falls back gracefully without failing the batch paste.
- [ ] EC-3: Monotonic stage rank (`hook < visual_intro < content < visual_summary < questions`) prevents sync regressions.

## Verification Tests (Required Before Checking Off)
- [ ] TEST-1: `npm test` passes unit tests for all 6 visual schema validators, fault-isolated broken-JSON fallback, Stage 2 visual delimiter parsing, and `/api/sync` round-trip of `preVisual` & `postVisual`.
- [ ] TEST-2: `npx prisma db push`, `npx tsc --noEmit`, `npm run lint`, and `npm run build` pass with zero errors.

## Status
- Verified Live: [ ]