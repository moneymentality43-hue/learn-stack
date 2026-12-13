# Plan 11: KodeKloud-Style 60fps Animated SVG Players, Simulators & Fullscreen Focus Modal

## Goal
**Execution Order: Milestone 11 (Depends On: Plan 10).**
Build the responsive, theme-aware visual component suite (`components/visuals/*`) rendering animated KodeKloud-Shorts-style architecture flows, Naive-vs-Engineered toggles, sequence waterfalls, memory cell inspectors, interactive "What-If" sliders, decision matrices, `⤢ Focus` Fullscreen Modal, and Stage 1 Mini-DAG Context Strip.

## Use Cases
- [x] UC-1: `ArchitectureFlowPlayer` auto-computes responsive node/zone coordinates via `@dagrejs/dagre` (`TB` on `<640px` mobile portrait, `LR` on desktop), animates glowing signal packets along SVG edges, highlights `healthy` / `bottleneck` / `failed` / `active` node states + metric badges, and provides `▶ Auto-Play` (`3.2s`/step) + manual `◀ Step k/N ▶` scrubbing.
- [x] UC-2: `BeforeAfterTogglePlayer` provides a 1-tap top toggle switching between `🔴 Naive Approach (Why It Fails)` and `🟢 Engineered Solution (How It Works)` animated flows.
- [x] UC-3: `SequenceTimelinePlayer`, `StateCellsInspector`, `InteractiveLabCard` (`lib/visual-lab-math.ts`), and `VisualCheatSheetCard` render crisply across both Warm Parchment and Midnight Ink themes.
- [x] UC-4: `VisualRenderer` wraps every visual card with a 1-tap **`⤢ Focus`** button opening a `100dvh` Fullscreen KodeKloud Modal (returning to exact scroll position on close), plus `MiniDagContextStrip` for Stage 1 prerequisite/unlock context.

## Edge Cases
- [x] EC-1: Every interactive control (`▶ Play`, step scrubbers, sliders, `⤢ Focus`) sets `data-no-card-swipe="true"` so interacting with a diagram inside Stage 2 never triggers a horizontal card swipe.
- [x] EC-2: `InteractiveLabCard` guards asymptotes / division-by-zero (`rho -> 0.99` in queueing latency, `N >= 1` in quorums) so outputs never render `NaN` or `Infinity`.
- [x] EC-3: Wide sequence diagrams or 6+ state cells wrap or scroll cleanly within an isolated inner frame without breaking `360px` mobile viewport width.

## Verification Tests (Required Before Checking Off)
- [x] TEST-1: `npm test` passes unit tests for `Dagre` responsive visual layout computation, `lib/visual-lab-math.ts` parametric formulas & asymptote guards, and `MiniDagContextStrip` neighbor resolution.
- [x] TEST-2: `npx tsc --noEmit`, `npm run lint`, and `npm run build` succeed with zero errors.

## Status
- Verified Live: [x]