# ScrollNovel — Architecture & Current Capabilities

## 1. Product Vision
ScrollNovel is a **Mobile-First Progressive Web App (PWA)** that replaces fragmented short-form scrolling with **curiosity-driven scientific & engineering questions**, **rigorous 800–1,100 word industry-expert deep dives**, and **tactile horizontal card mechanics**. Users generate structured curricula at **$0 API cost** via ChatGPT Web or Gemini Web and sync seamlessly across devices via PostgreSQL (Supabase) + Prisma + Dexie `IndexedDB`.

---

## 2. Current Capabilities

### A. Authentication, Local-First Sync & Database
- **Custom JWT Auth:** `jose` HS256 + `bcryptjs` 12-round password hashing backed by Prisma `User` (`username` or `email` + `password`) with 30-day `httpOnly` cookie (`scrollnovel_session`) and `<0.3s` instant cached session bypass.
- **Database & Pooler Safety:** PostgreSQL via Prisma v6 (`users`, `paths`, `concept_nodes`, `episodes`, `question_responses`, `liked_items`) with automatic `pgbouncer=true&statement_cache_size=0` URL normalization in `lib/prisma.ts`.
- **Offline-First Sync (`Dexie v4 <-> /api/sync`):** Instant `<5ms` IndexedDB reads/writes, outbox queueing with online auto-flush, monotonic status & stage merging (`hook -> content -> questions -> completed`), 500ms local / 12s cloud debounced scroll persistence, and full workspace cleanup on logout.

### B. Plan Studio — Applied-Science Prompts, Mobile Index & Prerequisite DAG
- **Principal Engineer & Applied Scientist Prompts:** Stage 1 generates neutral, concept-accurate DAG blueprints (validated via Kahn's cycle detection); Stage 2 generates 800–1,100 word deep dives (`3–5` `###` sub-sections `<=200w`, optional `---GK---`, real-world application/pitfall callout, and `0–4` dynamic Stage 3 questions) using a crash-proof delimiter format (`===NODE: key===`).
- **Mobile-First `Index | DAG` Views:** Switch seamlessly between a structured Episode **Index** (with `All`, `Ready to Read`, `Needs Prompt`, `Done`, and `Locked` filters) and a lazy-loaded **React Flow + Dagre** interactive DAG.
- **Per-Episode Controls:** Every module supports `Copy Prompt`, **`Mark Unread`** (resets status/stage/responses while keeping hydrated chapter text so it immediately reappears in `Home` & `Feed`), `Mark Known / Skip` (unlocking DAG children), and `Clear & Re-Paste`.

### C. Home Hub & Zero-Chrome 3-Stage Tactile Card Deck
- **Active vs. Paused Paths:** Active Paths pinned on top with progress bars and `Resume` shortcut pill; Paused Paths sunk to the bottom and excluded from `Feed`.
- **Zero-Chrome Immersion:** Opening any card hides both Top Header and Bottom Nav Bar; pulling down / wheeling up at `scrollTop === 0` (or scrolling up `>=36px` in scrollable cards) slides the Top Bar (`← Home`, `1. Question · 2. Concept · 3. Practice` stage pills, `☰` Checklist) and Bottom Nav Bar into view.
- **Natural Book-Turn Swipe Physics (12px Vertical Axis-Lock):**
  - **Stage 1 (`hook`):** Single-screen (`100dvh`) Curiosity Question Card. **Swipe Left (`←`)** enters Stage 2; **Swipe Right (`→`)** pulls out the **GK Prerequisite Points Card** from the left edge.
  - **Stage 2 (`content`):** Vertically scrollable deep-dive card with single-run `lastParagraphIndex` restoration (zero scroll-pause jumps). **Swipe Right (`→`)** opens GK anytime; **Swipe Left (`←`)** is gated until `>=85%` scroll depth.
  - **Stage 3 (`questions` — Dynamic `0–4` Gated Cards):** Each card locks forward swiping until answered:
    - **Type 1 (`ab_misconception`):** Binary A/B diagnostic with instant misconception rationale reveal + **Slack-style Round Emerald Check Stamp (`✓`)**.
    - **Type 2 (`complex_application`):** Scrollable synthesis card with persistent multiline **Answer Recorder**, optional expert lens reveal, 1-click **Copy for LLM Critique**, and **Emerald Check Stamp (`✓`)**.

### D. Granular Amber Likes & Home-Only Time-Range Vault
- **Double-Tap / Double-Click Like (`#F59E0B`):** Double-tapping any Question card, Stage 2 `###` sub-section, or Application Callout triggers an Amber star burst and syncs a timestamped `LikedItem`.
- **Home-Only Liked Vault:** Accessible exclusively from the `Home` hub header, supporting **Time-Range filtering** (`24h`, `7d`, `30d`, `All`, `Custom Start–End`), **1-Click `Copy LLM Taste & Framing Prompt`**, and optional auto-attachment of recent likes into Stage 2 prompts in `Plan Studio`.

### E. Continuous Zero-Chrome Feed (`Stage 1 + Stage 2` Only)
- Interleaves unlocked unread modules across unpaused Active Paths while cutting out Stage 3 for frictionless reading.
- Opens in pure Zero-Chrome mode; pulling down / scrolling up reveals the Top Bar with **`Skip Topic ↻`** and Bottom Nav Bar.
- Finishing Stage 2 in `Feed` sets `currentStage = "questions"` (or `completed` if `0` questions), queuing unanswered practice cards directly for **`Home`**.

### F. Typography & Theme System
- **Themes:** Warm Parchment (`#F6F1E7`) default, Dimmed Midnight Ink (`#12141A`), or System Auto, with global hidden scrollbars and safe-area `100dvh` mobile layout.
- **4-Font Speed Switcher:** *Literata*, *Merriweather*, *Inter*, and *Atkinson Hyperlegible* with `clamp(18.5px, 2.2vw, 20px)` size, `1.5` line-height, and `52ch` measure.