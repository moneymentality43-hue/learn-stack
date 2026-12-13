# Plan 03: Plan Tab — 2-Stage Web-LLM Prompt Studio, Parsers & Interactive DAG

## Goal
**Execution Order: Milestone 3 of 6 (Depends On: Plan 02).**
Implement the `Plan` tab where users create Learning Paths, copy/paste Stage 1 JSON DAG Blueprints and Stage 2 3-Chapter Light-Novel Batches (~3,000 words) from ChatGPT/Gemini Web, and inspect/manage their prerequisite graph via a lazy-loaded React Flow + Dagre canvas.

## Use Cases
- [ ] UC-1: `+ Add New Path` modal captures `Target Outcome` + optional `Baseline GK`, generates the **Stage 1 Blueprint Master Prompt** (1-click copy), validates pasted JSON, computes initial root unlocks, and creates the Path + DAG nodes.
- [ ] UC-2: Clicking a Path in `Plan` lazy-loads **React Flow + Dagre** (`ssr: false`), rendering a clean top-to-bottom prerequisite DAG color-coded by `Completed` (sage/emerald), `Unlocked Ready` (terracotta/amber solid), `Unlocked Needs Text` (dashed outline), and `Locked` (muted).
- [ ] UC-3: `Copy Next 3 Nodes Prompt` compiles up to 3 unlocked `hasContent = false` nodes into one **Stage 2 Light-Novel Batch Prompt** enforcing 800–1,100 words/node, organic `<=200w` beats with `### Sub-Topic Headings`, optional `gkNotes` (empty if none), `---TWIST---`, and `---CHECK---`.
- [ ] UC-4: Pasting the LLM's multi-node delimiter response (`===NODE: key===`) parses 1 to 3 chapters atomically, updates `hasContent = true`, computes word counts, and unlocks nodes for reading; tapping any node in the DAG allows `Mark Known / Skip` or `Clear & Re-Paste`.

## Edge Cases
- [ ] EC-1: LLM wraps Stage 1 JSON inside markdown code fences or trailing prose -> parser extracts the outer `{ ... }` JSON block cleanly; circular prerequisites (`A -> B -> A`) are caught by Kahn's cycle-detection algorithm and rejected with a clear message.
- [ ] EC-2: Stage 2 prose contains unescaped double quotes (`"Wait," she said`), markdown bolding, `###` headings, or empty `---GK---` blocks -> delimiter parser handles all without crashing, leaving `gkNotes = []` when blank.
- [ ] EC-3: Graph library (`@xyflow/react` + `@dagrejs/dagre`) is dynamically imported strictly inside `Plan` so `Home` and `Feed` initial bundles include `0 KB` of graph code.

## Verification Tests (Required Before Checking Off)
- [ ] TEST-1: `npm test` passes comprehensive parser & graph tests: Stage 1 JSON extraction, DAG cycle rejection, root auto-unlocking, and Stage 2 3-chapter delimiter parsing with dialogue quotes, `###` headings, and empty/non-empty `gkNotes`.
- [ ] TEST-2: `npx tsc --noEmit` and `npm run build` succeed cleanly.
- [ ] TEST-3: Live check: create a Path in `Plan`, paste a multi-node DAG blueprint, inspect the rendered React Flow graph, and paste a 3-chapter delimiter batch to turn nodes `Ready`.

## Status
- Verified Live: [ ]