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