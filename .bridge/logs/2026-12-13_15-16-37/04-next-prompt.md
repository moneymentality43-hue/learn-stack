<execution_report run_id="2026-12-13_15-16-37" repo_name="scroll-novel-learn" repo_id="ec7cfdd4">
  <applied_files>
    - UPDATED: lib/db.ts
    - CREATED: lib/visual-schema.ts
    - UPDATED: lib/reader-engine.ts
    - UPDATED: lib/likes-engine.ts
    - UPDATED: lib/llm-pipeline.ts
    - UPDATED: components/CardDeckReader.tsx
    - UPDATED: components/FeedStream.tsx
    - UPDATED: tests/visual-dsl-and-parser.test.ts
    - CREATED: tests/visual-integration-and-likes.test.ts
  </applied_files>

  <command_results>
    <command cmd="npm test &amp;&amp; npx tsc --noEmit &amp;&amp; npm run lint &amp;&amp; npm run build" cwd="." status="executed" exit_code="1" duration_ms="1832">
      
      > scroll-novel-learn@0.1.0 test
      > vitest run
      
      
       RUN  v3.2.7 C:/personal/scroll-novel-learn
      
       ✓ tests/batch-picker-topological.test.ts (1 test) 2ms
       ❯ tests/visual-dsl-and-parser.test.ts (3 tests | 1 failed) 9ms
         ✓ Milestone 10 — KodeKloud Visual DSL Validators & Fault Isolation (Plan 10 TEST-1) > UC-1 & EC-2: validates all 6 visual specs, tolerates code fences & trailing commas, and summarizes for Likes 2ms
         × Milestone 10 — KodeKloud Visual DSL Validators & Fault Isolation (Plan 10 TEST-1) > UC-2 & EC-1: extracts inline :::visual blocks while fault-isolating broken JSON and preserving sequential paragraphIndex 5ms
           → expected [ +0, 1, 2 ] to deeply equal undefined
         ✓ Milestone 10 — KodeKloud Visual DSL Validators & Fault Isolation (Plan 10 TEST-1) > UC-3: includes inline :::visual KodeKloud instructions in Stage 2 batch prompt 0ms
       ✓ tests/visual-integration-and-likes.test.ts (1 test) 16ms
       ✓ tests/visual-players-and-math.test.ts (3 tests) 11ms
      
      ⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
      
       FAIL  tests/visual-dsl-and-parser.test.ts > Milestone 10 — KodeKloud Visual DSL Validators & Fault Isolation (Plan 10 TEST-1) > UC-2 & EC-1: extracts inline :::visual blocks while fault-isolating broken JSON and preserving sequential paragraphIndex
      AssertionError: expected [ +0, 1, 2 ] to deeply equal undefined
      
      - Expected: 
      undefined
      
      + Received: 
      [
        0,
        1,
        2,
      ]
      
       ❯ tests/visual-dsl-and-parser.test.ts:217:53
          215| 
          216|     const paragraphs = blocks.filter((b) => b.type === "paragraph");
          217|     expect(paragraphs.map((p) => p.paragraphIndex)).toEqual();
             |                                                     ^
          218|   });
          219| 
      
      
      ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯
      
       Test Files  1 failed | 3 passed (4)
            Tests  1 failed | 7 passed (8)
         Start at  15:16:40
         Duration  563ms (transform 357ms, setup 0ms, collect 656ms, tests 38ms, environment 1ms, prepare 321ms)
    </command>
  </command_results>

  <directory_tree>
  ├── app/
  │   ├── api/
  │   │   ├── auth/
  │   │   │   ├── login/
  │   │   │   │   └── route.ts
  │   │   │   ├── logout/
  │   │   │   │   └── route.ts
  │   │   │   ├── me/
  │   │   │   │   └── route.ts
  │   │   │   └── signup/
  │   │   │       └── route.ts
  │   │   └── sync/
  │   │       └── route.ts
  │   ├── favicon.ico
  │   ├── globals.css
  │   ├── layout.tsx
  │   ├── manifest.ts
  │   └── page.tsx
  ├── components/
  │   ├── visuals/
  │   │   ├── ArchitectureFlowPlayer.tsx
  │   │   ├── BeforeAfterTogglePlayer.tsx
  │   │   ├── InteractiveLabCard.tsx
  │   │   ├── MiniDagContextStrip.tsx
  │   │   ├── SequenceTimelinePlayer.tsx
  │   │   ├── StateCellsInspector.tsx
  │   │   ├── VisualCheatSheetCard.tsx
  │   │   └── VisualRenderer.tsx
  │   ├── AppShell.tsx
  │   ├── BottomNavBar.tsx
  │   ├── CardDeckReader.tsx
  │   ├── DagGraphCanvas.tsx
  │   ├── EmeraldCheckStamp.tsx
  │   ├── FeedStream.tsx
  │   ├── GkSlideCard.tsx
  │   ├── HomeHub.tsx
  │   ├── IntroAuthScreen.tsx
  │   ├── LikeableBlock.tsx
  │   ├── LikedVaultDrawer.tsx
  │   ├── PlanStudio.tsx
  │   ├── PreferencesDrawer.tsx
  │   ├── Stage3QuestionCard.tsx
  │   └── TranceReader.tsx
  ├── lib/
  │   ├── auth-service.ts
  │   ├── auth.ts
  │   ├── card-deck-engine.ts
  │   ├── db.ts
  │   ├── feed-engine.ts
  │   ├── likes-engine.ts
  │   ├── llm-pipeline.ts
  │   ├── preferences.ts
  │   ├── prisma-sync-store.ts
  │   ├── prisma-user-store.ts
  │   ├── prisma.ts
  │   ├── reader-engine.ts
  │   ├── sync-client.ts
  │   ├── sync-merge.ts
  │   ├── visual-lab-math.ts
  │   ├── visual-layout.ts
  │   └── visual-schema.ts
  ├── plans/
  │   ├── 10-visual-dsl-schema-prompts-and-parser.md
  │   ├── 11-kodekloud-svg-animation-and-simulators.md
  │   └── 12-visual-card-deck-feed-and-likes.md
  ├── prisma/
  │   └── schema.prisma
  ├── public/
  │   ├── file.svg
  │   ├── globe.svg
  │   ├── icon.svg
  │   ├── next.svg
  │   ├── vercel.svg
  │   └── window.svg
  ├── tests/
  │   ├── batch-picker-topological.test.ts
  │   ├── visual-dsl-and-parser.test.ts
  │   ├── visual-integration-and-likes.test.ts
  │   └── visual-players-and-math.test.ts
  ├── .gitignore
  ├── AGENTS.md
  ├── description.md
  ├── eslint.config.mjs
  ├── next.config.ts
  ├── package.json
  ├── README.md
  ├── tsconfig.json
  └── vitest.config.ts
  </directory_tree>

  <requested_files>
    <file path="plans/10-visual-dsl-schema-prompts-and-parser.md" lines="47">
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
    </file>

    <file path="plans/11-kodekloud-svg-animation-and-simulators.md" lines="44">
# Plan 11: KodeKloud-Style 60fps Animated SVG Players, Sequence/Memory Inspectors & Interactive Lab

## Goal
**Execution Order: Milestone 11 (Depends On: Plan 10).**
Build the responsive, theme-aware visual learning component suite (`components/visuals/*`) that turns structured Visual DSL specs into animated KodeKloud-Shorts-style diagrams, Naive-vs-Engineered toggles, sequence waterfalls, memory cell inspectors, interactive "What-If" sliders, and Stage 1 Mini-DAG strips.

## Complete Feature & Implementation Blueprint
1. **`components/visuals/ArchitectureFlowPlayer.tsx` (`architecture_flow`):**
   - Uses `@dagrejs/dagre` to auto-compute node & zone coordinates (`rankdir: "TB"` on `<640px` mobile portrait so labels never squish horizontally; `rankdir: "LR"` on desktop!).
   - Maps semantic `icon` strings (`client`, `server`, `db`, `cache`, `queue`, `cpu`, `gpu`, `disk`, `lock`, `network`, `cloud`) to crisp `lucide-react` icons.
   - Renders SVG edges with **animated glowing signal packet orbs** (`<circle>` / `<animateMotion>` or CSS offset-path / interpolated SVG coordinates) moving smoothly from `from` -> `to` on each active frame!
   - Color-codes active frame node states: `healthy` (Emerald `#10B981`/`#2E7D5B`), `bottleneck` (Amber `#F59E0B`), `failed` (Red `#EF4444` pulse), `active` (Curiosity `#D95D39`/`#F59E0B`), with live metric pills (e.g. `p99: 140ms -> 3ms`).
   - **Playback Bar:** **`▶ Auto-Play` / `⏸ Pause`** (`3.2s` per step, looping or stopping cleanly) + **`◀` | `Step k / N` dots | `▶`** + synchronized 2-line frame caption box.
2. **`components/visuals/BeforeAfterTogglePlayer.tsx` (`before_after`):**
   - Renders a tactile 2-tab pill toggle at top: **`🔴 Naive Approach (Fails)`** vs. **`🟢 Engineered Solution (Wins)`**, swapping seamlessly between the two `ArchitectureFlowPlayer` specs!
3. **`components/visuals/SequenceTimelinePlayer.tsx` (`sequence_timeline`):**
   - Renders vertical actor lifelines with step-by-step animated horizontal message arrows (`request` solid, `response` dashed emerald, `error`/`timeout` red with `✗` collision badge) + step scrubber & note panel.
4. **`components/visuals/StateCellsInspector.tsx` (`state_cells`):**
   - Renders responsive memory/array/page/cache cells with animated highlight states (`idle`, `active`, `dirty`, `evicted`, `mastery`), pointer tags (`↑ head`, `↑ write_ptr`), and frame stepper.
5. **`components/visuals/InteractiveLabCard.tsx` (`interactive_lab`):**
   - Renders `1–2` touch-friendly `<input type="range" />` sliders (`touch-action: pan-y` safe so dragging sliders never triggers card horizontal swipe!) wired to deterministic pure math models in `lib/visual-lab-math.ts` (`roofline`, `amdahl`, `quorum`, `queue_latency`, `linear_ratio`), updating proportional output bars and threshold warnings at 60fps!
6. **`components/visuals/VisualCheatSheetCard.tsx` (`decision_matrix`) & `MiniDagContextStrip.tsx`:**
   - `VisualCheatSheetCard`: Clean responsive comparison matrix highlighting winning trade-offs + bold production takeaway.
   - `MiniDagContextStrip`: Zero-LLM-token visual strip on Stage 1 showing `[Prereq Nodes] ──▶ [Current Concept] ──▶ [Unlocked Children]`.
7. **`components/visuals/VisualRenderer.tsx`:**
   - Unified dispatcher component that routes any `VisualSpec` to the exact player above with error-boundary safety.

## Use Cases
- [ ] UC-1: `ArchitectureFlowPlayer` auto-layouts nodes/zones responsively (`TB` mobile, `LR` desktop), animates glowing packets along edges, highlights `healthy`/`bottleneck`/`failed` states, and supports `▶ Auto-Play` + manual step scrubbing.
- [ ] UC-2: `BeforeAfterTogglePlayer` switches cleanly between `🔴 Naive Fails` and `🟢 Engineered Wins` animated flows.
- [ ] UC-3: `SequenceTimelinePlayer`, `StateCellsInspector`, `InteractiveLabCard`, and `VisualCheatSheetCard` render cleanly across both Parchment and Midnight Ink themes.
- [ ] UC-4: `MiniDagContextStrip` visually maps incoming prerequisites and outgoing dependent concepts on Stage 1 with zero extra LLM tokens.

## Edge Cases
- [ ] EC-1: Touch-dragging a slider or tapping playback buttons inside any visual player stops touch propagation (`data-no-card-swipe`) so horizontal card-deck swiping never misfires while interacting with a diagram.
- [ ] EC-2: Large node labels or 6+ actors wrap or scroll horizontally inside an isolated inner container without overflowing `360px` mobile screens.
- [ ] EC-3: `InteractiveLabCard` clamps divide-by-zero / asymptote inputs safely (e.g., utilization `rho -> 0.99` in queueing latency) without producing `NaN` or `Infinity`.

## Verification Tests (Required Before Checking Off)
- [ ] TEST-1: `npm test` passes unit tests for `Dagre` visual coordinate layout helper (`TB` vs `LR`), `lib/visual-lab-math.ts` parametric formulas & asymptote guards, and `MiniDagContextStrip` neighbor resolution.
- [ ] TEST-2: `npx tsc --noEmit`, `npm run lint`, and `npm run build` succeed with zero errors.

## Status
- Verified Live: [ ]
    </file>

    <file path="plans/12-visual-card-deck-feed-and-likes.md" lines="42">
# Plan 12: Visual-First Card Deck Integration, Inline Body Visuals, Feed Visual Shorts & Amber Likes

## Goal
**Execution Order: Milestone 12 (Depends On: Plan 11).**
Wire the KodeKloud-style visual players into the **5-Stage Card Deck (`Home`)**, **Inline Stage 3 Deep-Dive Prose (`:::visual`)**, **Zero-Chrome `Feed` Visual Shorts Stream**, and **Granular Double-Tap Amber Likes (`#F59E0B`)**.

## Complete Feature & Implementation Blueprint
1. **Inline `:::visual` Block Parsing in `lib/reader-engine.ts`:**
   - Extend `StoryBlock` union with `{ type: "visual"; spec: VisualSpec; visualIndex: number }`.
   - Update `parseStoryBlocks(bodyMarkdown)` to extract `:::visual ... :::` blocks, validate via `parseAndValidateVisualSpec` (silently skipping invalid JSON blocks), and preserve exact `paragraphIndex` numbering on surrounding text paragraphs so scroll resumption remains 100% accurate.
2. **Dynamic Visual Card Stages in `lib/card-deck-engine.ts` & `components/CardDeckReader.tsx`:**
   - Compute active stage list dynamically per episode:
     - `hook` (with `MiniDagContextStrip`!)
     - `visual_intro` (included automatically whenever `episode.preVisual` is non-null! Full-screen `100dvh` animated KodeKloud Short before prose)
     - `content` (`800–1,100w` prose rendering inline `:::visual` cards right inside `###` sub-sections!)
     - `visual_summary` (included automatically whenever `episode.postVisual` is non-null! Full-screen `100dvh` Decision Matrix Cheat Sheet)
     - `questions` (`0–4` sequential gated Question Cards)
   - Older episodes without `preVisual` / `postVisual` seamlessly skip those stages with zero dead screens!
   - Update the pull-down Top Bar Stage Switcher pills to reflect active stages (`Question · Visual · Concept · Summary · Practice`).
3. **Upgrade `FeedStream.tsx` Into a Visual-First Technical Stream:**
   - `Feed` plays **`Stage 1 (Question + Mini-DAG) -> Stage 2 (Pre-Concept Animated Visual Short, if present) -> Stage 3 (Deep Dive + Inline Visuals)`** (and `Stage 4 Visual Cheat Sheet` if present), still cutting out `questions` and queueing them cleanly for `Home`!
4. **Double-Tap Amber Liking (`#F59E0B`) for Visual Diagrams (`LikeableBlock` + `LikedVaultDrawer`):**
   - Wrap `visual_intro`, inline `:::visual` blocks, and `visual_summary` in `<LikeableBlock />` (`blockKey = "visual:pre" | "visual:inline:<idx>" | "visual:post"`, `targetType = "visual_diagram"`), storing a human-readable summary of the diagram's title, type, and frame captions.
   - Update `buildLikedTastePrompt` (`lib/likes-engine.ts`) to include a dedicated `### Visual Diagrams & Mental Models I Liked` section when exporting to ChatGPT/Gemini Web!

## Use Cases
- [ ] UC-1: Modules with `preVisual` open a dedicated full-screen **Pre-Concept Visual Short Card** right between the Question Card and the Deep Dive in both `Home` and `Feed`.
- [ ] UC-2: Inline `:::visual ... :::` blocks inside `---BODY---` render interactive `SequenceTimelinePlayer`, `StateCellsInspector`, or `InteractiveLabCard` components smoothly inside the scrollable Content Card.
- [ ] UC-3: Modules with `postVisual` present a crisp **Post-Concept Visual Cheat Sheet Card** after the Deep Dive before entering Stage 5 Practice Questions.
- [ ] UC-4: Double-tapping any visual card triggers the **Amber (`#F59E0B`)** burst, saves it to the `Home` Liked Vault (`targetType = "visual_diagram"`), and includes liked diagram styles in the 1-click **LLM Taste & Framing Prompt**.

## Edge Cases
- [ ] EC-1: Episodes without `preVisual` or `postVisual` bypass `visual_intro` / `visual_summary` automatically in `computeNextStageTransition` with zero blank cards.
- [ ] EC-2: Swiping/dragging sliders or clicking `▶ Play` / `Next Step` inside any visual card (`[data-no-card-swipe="true"]`) never triggers a horizontal card-stage transition.
- [ ] EC-3: Inline `:::visual` blocks do not shift or break `data-paragraph-index` scroll restoration on Stage 3 Content Cards.

## Verification Tests (Required Before Checking Off)
- [ ] TEST-1: `npm test` passes unit tests for dynamic stage transitions (with & without `preVisual`/`postVisual`), inline `:::visual` extraction in `parseStoryBlocks` preserving `paragraphIndex`, and `visual_diagram` export in `buildLikedTastePrompt`.
- [ ] TEST-2: `npx tsc --noEmit`, `npm run lint`, and `npm run build` pass with zero errors across the entire V3 codebase.

## Status
- Verified Live: [ ]
    </file>
  </requested_files>
</execution_report>
