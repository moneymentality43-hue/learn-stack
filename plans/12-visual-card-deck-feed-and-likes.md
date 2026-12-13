# Plan 12: Stage 2 Inline Visual Integration (`Home` & `Feed`), Gesture Isolation & Amber Visual Likes

## Goal
**Execution Order: Milestone 12 (Depends On: Plan 11).**
Integrate `VisualRenderer` inline inside Stage 2 Deep-Dive Cards and `MiniDagContextStrip` on Stage 1 Question Cards across both `CardDeckReader` (`Home`) and `FeedStream` (`Feed`), enforce touch gesture isolation for interactive diagrams, and wire Double-Tap **Amber (`#F59E0B`)** Visual Likes into the `Home` Time-Range Vault.

## Use Cases
- [x] UC-1: Stage 1 Question Cards in `Home` and `Feed` display the zero-token `MiniDagContextStrip` (`[Prerequisites] ──▶ [Current Module] ──▶ [Unlocks]`) when DAG neighbors exist.
- [x] UC-2: Stage 2 Deep-Dive Content Cards in `Home` and `Feed` render inline `:::visual` blocks seamlessly alongside `###` sub-sections using `VisualRenderer` (with `⤢ Focus` fullscreen support and intact `lastParagraphIndex` scroll resumption).
- [x] UC-3: Card horizontal swipe handlers in `CardDeckReader` and `FeedStream` ignore touches originating inside `[data-no-card-swipe="true"]` so scrubbing steps or dragging lab sliders is 100% conflict-free.
- [x] UC-4: Double-tapping/clicking any inline visual card triggers the **Amber (`#F59E0B`)** star burst, saves `targetType = "visual_diagram"` (`blockKey = "visual:<idx>"`) to `LikedVaultDrawer`, and exports liked diagram patterns in `buildLikedTastePrompt()`.

## Edge Cases
- [x] EC-1: Modules without any `:::visual` blocks render identically to V2 with zero extra spacing or empty containers.
- [x] EC-2: Opening `⤢ Focus` fullscreen modal inside Stage 2 locks background card swiping until closed via `Esc`, backdrop click, or `Close`.
- [x] EC-3: Exporting liked items in `LikedVaultDrawer` groups `visual_diagram` items under `### Visual Diagrams & Mental Models I Liked` so ChatGPT/Gemini Web learns which diagram types resonate best.

## Verification Tests (Required Before Checking Off)
- [x] TEST-1: `npm test` passes unit tests for section + inline visual grouping (`buildStage2RenderItems`), `visual_diagram` toggling & `buildLikedTastePrompt` formatting, and gesture isolation.
- [x] TEST-2: `npx tsc --noEmit`, `npm run lint`, and `npm run build` pass with zero errors across the completed V3 application.

## Status
- Verified Live: [x]