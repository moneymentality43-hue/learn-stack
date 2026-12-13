# ScrollNovel — Architecture & Current Capabilities (V3 Visual Learning Complete)

## 1. Product Vision
ScrollNovel is a **Mobile-First Progressive Web App (PWA)** that replaces mindless short-form scrolling with **curiosity-driven scientific & engineering questions**, **KodeKloud-Shorts-style animated visual diagrams embedded inline inside expert deep dives**, and **tactile horizontal card mechanics**. Users generate unlimited structured curricula + visual animations at **$0 API cost** using ChatGPT Web or Gemini Web (pure structured JSON/DSL, zero image/video generation) synced via PostgreSQL (Supabase) + Prisma + Dexie `IndexedDB`.

---

## 2. Current Live Capabilities (V1 + V2 + V3 Complete)
- **Custom JWT Auth & Offline Sync:** `jose` HS256 + `bcryptjs` auth (`username`/`email` + `password`), PgBouncer-safe Prisma v6 client (`pgbouncer=true&statement_cache_size=0`), and `Dexie v4 <-> /api/sync` delta engine with monotonic stage merging.
- **Plan Studio (`Index | DAG` + Topological Batch Lookahead):** Neutral Principal Engineer & Applied Scientist prompts, mobile-friendly `Index` filter view + lazy-loaded React Flow `DAG`, topological lookahead batch picker (optimized to `2` rich visual modules per batch), and per-episode `Mark Unread` / `Mark Known` / `Clear & Re-Paste`.
- **Zero-Chrome 3-Stage Tactile Card Deck (`Home` & `Feed`):** Auto-hidden Top/Bottom bars with pull-down/scroll-up reveal, natural book-turn swipes (`Swipe Left ←` forward, `Swipe Right →` GK Prerequisite Card), Stage 1 **Mini-DAG Context Strip**, `85%` Stage 2 scroll gate, dynamic `0–4` gated Stage 3 Question Cards (`ab_misconception` + `complex_application` Answer Recorder), Slack-style circular Emerald check stamps (`✓`), and `Feed` Stage-3 bypass handoff to `Home`.
- **Inline KodeKloud-Style Visual Engine (`components/visuals/*`):**
  - 6 fault-isolated Visual DSL archetypes (`architecture_flow`, `before_after`, `sequence_timeline`, `state_cells`, `interactive_lab`, `decision_matrix`) embedded via `:::visual ... :::` blocks directly inside Stage 2 prose.
  - Responsive `@dagrejs/dagre` auto-layout (`TB` mobile portrait, `LR` desktop), animated SVG signal packets, `▶ Auto-Play` + manual step scrubbing, asymptote-safe parametric sliders (`queue_latency`, `quorum`, `roofline`, `amdahl`, `linear_ratio`), 1-tap **`⤢ Focus` Fullscreen Modal**, and strict `data-no-card-swipe="true"` touch isolation.
- **Granular Amber Likes & `Home`-Only Time-Range Vault:** Double-tap/double-click any Question, `###` sub-section, Application Callout, or Visual Diagram (`targetType = "visual_diagram"`) for an **Amber (`#F59E0B`)** burst, filter by `24h / 7d / 30d / All / Custom`, and export a 1-click **LLM Taste & Framing Prompt**.

---

## 3. V3 Visual Learning Milestones (All 3 Complete)
- [x] **Milestone 10 (`plans/10-visual-dsl-schema-prompts-and-parser.md`):** Visual DSL schemas & fault-isolated validators (`lib/visual-schema.ts`), `parseVisualStoryBlocks`, and 2-module visual Stage 2 prompts.
- [x] **Milestone 11 (`plans/11-kodekloud-svg-animation-and-simulators.md`):** 60fps `ArchitectureFlowPlayer`, `BeforeAfterTogglePlayer`, `SequenceTimelinePlayer`, `StateCellsInspector`, `InteractiveLabCard`, `VisualCheatSheetCard`, `MiniDagContextStrip`, and `⤢ Focus` Modal.
- [x] **Milestone 12 (`plans/12-visual-card-deck-feed-and-likes.md`):** Inline Stage 2 visual rendering + Stage 1 Mini-DAG in `Home` & `Feed`, gesture isolation, and Double-Tap Amber Visual Likes.