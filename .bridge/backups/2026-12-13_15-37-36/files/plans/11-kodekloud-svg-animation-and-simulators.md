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