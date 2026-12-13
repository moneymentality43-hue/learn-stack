# ScrollNovel — Master Architecture, Feature Inventory & Implementation Bible

## 1. Core Product Vision
ScrollNovel is a **Mobile-First Progressive Web App (PWA)** built to replace mindless short-form scrolling with **curiosity-driven scientific & engineering questions**, **rigorous 800–1,100 word industry-expert deep dives**, and **tactile horizontal card mechanics**. Users generate curricula at **$0 API cost** via ChatGPT Web or Gemini Web on desktop and sync seamlessly across devices via PostgreSQL + Prisma + Dexie `IndexedDB`.

---

## 2. Non-Negotiable Feature Inventory & UX Rules (Anti-Context-Loss Log)

### A. Prompt Persona & Curiosity Philosophy (NO Light-Novel / Fictional Stories)
1. **Persona:** Seasoned **Principal Engineer & Applied Scientist**.
2. **Neutral Syllabus Titles:** `pathTitle` and `microTitle` must be strictly neutral, clear, and concept-accurate. Zero fictional drama or story titles.
3. **Genuine Scientific & Technological Curiosity Hooks:** `intrigueQuestion` sparks interest through **real-world engineering applications, physical/hardware limits, benchmark anomalies, or controlled experiments**.
4. **Digestible Expert Deep Dives:** `800–1,100` words per node, structured into `3–5` **`### Technical Sub-Headings`** (`<=200` words per sub-section, crisp `2–4` sentence paragraphs, sparse full-term `**bolding**`, zero half-word Bionic bolding), plus a real-world **Application / Production Pitfall Callout**.

### B. Zero-Chrome Immersion & Pull-Up / Pull-Down Bar Mechanics
1. **Auto-Hidden Chrome on Card Open:** Whenever a node opens in `Home` or `Feed`, **BOTH the Top Header Bar and Bottom Navigation Footer are hidden (`chromeVisible = false`)** for a clean horizontal screen.
2. **Deliberate Reveal Gesture ("Try to Scroll Up"):**
   - **On Non-Scrolling `100dvh` Cards:** Pulling downward (`touch deltaY >= +40px` at `scrollTop === 0`) or wheeling up (`wheel deltaY <= -18` at `scrollTop === 0`) reveals Top + Bottom bars.
   - **On Vertically Scrollable Cards:** Cumulative upward scroll `>= 36px` reveals bars; downward scroll `>= 14px` hides them. Minor finger-lift settle (`<36px`) and bottom bounce (`>= maxScrollY - 12px`) are ignored.
3. **Zero Scroll-Jump Bugfix:** `lastParagraphIndex` restoration (`scrollIntoView`) is guarded by `initialRestoreDoneRef` so it runs **strictly once per `node.id` mount**.

### C. 3-Stage Tactile Card Deck (`Home` Full Mode) + Left-Swipe GK Card
1. **Stage 1 (`hook`):** Single-screen (`100dvh`) Curiosity Question Card. **Swipe Right (`→`)** enters Stage 2; **Swipe Left (`←`)** slides in the **GK Prerequisite Points Card**.
2. **Stage 2 (`content`):** Long scrollable Content Card. **Swipe Left (`←`)** opens GK anytime; **Swipe Right (`→`)** is **gated until `>=85%` scroll depth**.
3. **Stage 3 (`questions` — Dynamic `0` to `4` Sequential Cards):** Locked from swiping right until answered:
   - **Type 1 (`ab_misconception`):** `Option A` vs. `Option B` with instant diagnostic & misconception rationale reveal + **Slack-Style Round Emerald Check (`✓`)**.
   - **Type 2 (`complex_application`):** Scrollable open-ended synthesis card with persistent **Multiline Answer Recorder** + 1-click Copy for LLM Critique + **Slack-Style Round Emerald Check (`✓`)**.
4. **Backward Stage Navigation:** Compact **3-Pill Stage Bar (`1. Question · 2. Concept · 3. Practice`)** inside the revealed Top Bar.

### D. Tactile Visual Feedback — Slack Emerald Stamp & Amber Double-Tap Likes
1. **Completion Stamp (`Emerald` `#10B981` / `#2E7D5B`):** Slack-style circular Emerald badge with crisp white checkmark (`✓`) + spring-pop animation.
2. **Granular Double-Tap / Double-Click Like (`Amber` `#F59E0B`):** Double-tapping any Question card, `###` Sub-Section, or Expert Callout triggers an Amber burst and toggles a timestamped `LikedItem`.
3. **`Home`-Only Liked Vault & Time-Range Exporter:** Visible **only on the `Home` hub header**. Filters likes by `24h`, `7d`, `30d`, `All`, or `Custom Start–End` and exports a **1-Click `Copy LLM Taste & Framing Prompt`** (with optional auto-attach inside `Plan Studio`).

### E. `Feed` Tab — Continuous Stage 1 + Stage 2 Stream & Deferred Stage 3 Handoff
1. **Jumbled Multi-Path Selection:** Interleaves unlocked `hasContent === true` nodes across unpaused Active Paths excluding `currentStage === "questions"`.
2. **Stage 3 Cut Out in `Feed`:** Plays **ONLY Stage 1 -> Stage 2**, with **`Skip Topic ↻`** tucked inside the pull-down Top Bar.
3. **Deferred Stage 3 Handoff to `Home`:** Swiping right at `>=85%` of Stage 2 in `Feed` sets `currentStage = "questions"` (or `completed` if `0` questions); opening that Path later in **`Home`** jumps straight to its pending Stage 3 Question Cards.

---

## 3. Milestone Completion Status (9 / 9 Complete — 34/34 Vitest Tests Passing)
- [x] **Milestone 1 (`plans/01-foundation-prisma-supabase-pwa.md`):** Foundation, Prisma, Custom JWT, Dexie & PWA.
- [x] **Milestone 2 (`plans/02-auth-and-app-shell.md`):** Auth Screens, `<0.3s` Bypass, 3-Tab Shell & Preferences.
- [x] **Milestone 3 (`plans/03-plan-tab-dag-llm-studio.md`):** 2-Stage LLM Studio & Lazy React Flow DAG.
- [x] **Milestone 4 (`plans/04-local-first-sync-engine.md`):** `/api/sync` Cloud Delta Engine & Outbox.
- [x] **Milestone 5 (`plans/05-home-and-trance-reader.md`):** Home Hub & V1 Reader.
- [x] **Milestone 6 (`plans/06-feed-continuous-stream.md`):** Multi-Path DAG-Safe Feed Engine.
- [x] **Milestone 7 (`plans/07-schema-expert-prompts-and-sync.md`):** Schema `v4`, Applied-Science / Expert Prompts, `0–4` Dynamic Question Parser & Sync.
- [x] **Milestone 8 (`plans/08-tactile-card-deck-and-home-questions.md`):** Zero-Chrome 3-Stage Card Deck, Left-Swipe GK, Gated Questions & Slack Emerald Stamp.
- [x] **Milestone 9 (`plans/09-amber-likes-vault-and-feed-deck.md`):** Granular Amber Double-Tap Likes, `Home`-Only Time-Range Vault & Zero-Chrome `Feed` Stage 1+2 Deck.