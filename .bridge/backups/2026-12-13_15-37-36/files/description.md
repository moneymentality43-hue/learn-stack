# ScrollNovel — Architecture, Current Capabilities & V3 Visual Learning Roadmap

## 1. Product Vision
ScrollNovel is a **Mobile-First Progressive Web App (PWA)** that replaces mindless short-form scrolling with **curiosity-driven scientific & engineering questions**, **KodeKloud-Shorts-style animated visual architecture & state cards**, **rigorous 800–1,100 word industry-expert deep dives**, and **tactile horizontal card physics**. Users generate unlimited structured curricula + visual animations at **$0 API cost** using ChatGPT Web or Gemini Web (pure structured JSON/DSL, zero image/video generation) synced via PostgreSQL (Supabase) + Prisma + Dexie `IndexedDB`.

---

## 2. Current Live Capabilities (V1 & V2 Complete)
- **Custom JWT Auth & Offline Sync:** `jose` HS256 + `bcryptjs` auth (`username`/`email` + `password`), PgBouncer-safe Prisma v6 client (`pgbouncer=true&statement_cache_size=0`), and `Dexie v4 <-> /api/sync` delta engine with monotonic stage merging.
- **Plan Studio (`Index | DAG` + Topological Batch Lookahead):** Neutral Principal Engineer & Applied Scientist prompts, mobile-friendly `Index` filter view + lazy-loaded React Flow `DAG`, topological lookahead batch picker (pre-generates downstream locked episodes in strict prerequisite order without waiting for `ep_01` completion!), and per-episode `Mark Unread` / `Mark Known` / `Clear & Re-Paste`.
- **Zero-Chrome Tactile Card Deck (`Home` & `Feed`):** Auto-hidden Top/Bottom bars with pull-down/scroll-up reveal, natural book-turn swipes (`Swipe Left ←` forward, `Swipe Right →` GK Prerequisite Card), `85%` Stage 2 scroll gate, dynamic `0–4` gated Stage 3 Question Cards (`ab_misconception` + `complex_application` Answer Recorder), Slack-style circular Emerald check stamps (`✓`), granular Double-Tap **Amber (`#F59E0B`)** Likes + `Home`-only Time-Range Vault, and `Feed` Stage-3 bypass handoff to `Home`.

---

## 3. V3 KodeKloud-Shorts Visual Learning Roadmap (Execute Sequentially `10 -> 11 -> 12`)

### Core Visual Philosophy (Zero Image/Video Generation — Pure Structured DSL -> 60fps SVG/React)
1. **No Raw LLM Pixel Coordinates:** LLMs never write raw `<svg>` coordinates (which clip/overlap on 360px phones). Instead, the LLM emits semantic JSON/DSL specs (`zones`, `nodes`, `edges`, `frames`, `actors`, `cells`, `sliders`), and our client engine (`Dagre` + SVG + CSS Grid) computes crisp responsive mobile-portrait (`TB`) and desktop (`LR`) layouts automatically.
2. **5 High-Impact Visual Card Archetypes:**
   - **Type 1 (`architecture_flow`):** KodeKloud-style spatial zones, system icons, animated glowing signal packets moving along SVG paths, live node status/metric badges (`healthy` emerald, `bottleneck` amber, `failed` red), **`▶ Auto-Play` (`3.2s`/step)**, and manual **`◀ Step k/N ▶`** scrubber + 2-line caption.
   - **Type 2 (`before_after`):** 1-tap toggle at top switching between **`🔴 Naive Approach (Why It Fails)`** and **`🟢 Engineered Solution (How It Works)`**—each with animated step frames!
   - **Type 3 (`sequence_timeline`):** Protocol & concurrency waterfall with actor lifelines, animated request/ack/timeout arrows, and race-condition/deadlock collision markers.
   - **Type 4 (`state_cells`):** Step-by-step memory/cache/tree/buffer/pointer inspector (`idle` -> `active` -> `dirty` -> `evicted` + pointer tags).
   - **Type 5 (`interactive_lab` & `decision_matrix`):** Tactile `1–2` slider "What-If" micro-simulator (safe predefined parametric models: `roofline`, `amdahl`, `quorum`, `queue_latency`, `linear_tradeoff`) + post-concept Decision Tree / Trade-Off Matrix card.
3. **5-Stage Visual-First Card Deck Placement:**
   - **Stage 1 (`hook`):** Curiosity Question Card + **Zero-Token Mini DAG Context Strip** (`[Prereq] -> [This Concept] -> [Unlocks]`).
   - **Stage 2 (`visual_intro` — `100dvh` Pre-Concept Visual Short):** Dedicated animated `architecture_flow` or `before_after` player **before** prose so the learner builds the entire spatial & causal map in 45 seconds!
   - **Stage 3 (`content`):** 800–1,100w Deep Dive enhanced with `1–2` **inline interactive visuals** (`sequence_timeline`, `state_cells`, or `interactive_lab`) inside `###` sub-sections.
   - **Stage 4 (`visual_summary` — Optional `100dvh`):** Visual Decision Matrix / Trade-Off Cheat Sheet locking in when to apply X vs. Y.
   - **Stage 5 (`questions`):** Dynamic `0–4` gated Diagnostic & Application Question Cards.
   - *(In **`Feed`**, playing `Stage 1 Question -> Stage 2 Animated Visual Short -> Stage 3 Deep Dive` turns `Feed` into a true KodeKloud-Shorts technical stream, while every visual is wrapped in `<LikeableBlock />` for Double-Tap Amber Liking!)*

### Planned Sequential Milestones
- [ ] **Milestone 10 (`plans/10-visual-dsl-schema-prompts-and-parser.md`):** Prisma + Dexie `v5` (`preVisual`, `postVisual`, `CardStage` visual stages), TypeScript Visual DSL & defensive validators (`lib/visual-schema.ts`), 2-module rich visual Stage 2 prompt, and fault-isolated delimiter/inline `:::visual` parser + `/api/sync`.
- [ ] **Milestone 11 (`plans/11-kodekloud-svg-animation-and-simulators.md`):** 60fps `ArchitectureFlowPlayer` (`Dagre` responsive layout + animated SVG packet orbs + `▶ Play` scrubber), `BeforeAfterTogglePlayer`, `SequenceTimelinePlayer`, `StateCellsInspector`, `InteractiveLabCard`, `VisualCheatSheetCard`, and `MiniDagContextStrip`.
- [ ] **Milestone 12 (`plans/12-visual-card-deck-feed-and-likes.md`):** Integrate Pre-Concept & Post-Concept Visual Cards + Inline Body Visuals into `CardDeckReader` and `FeedStream`, wire Double-Tap Amber Visual Likes into `LikedVaultDrawer`, and verify end-to-end.