<execution_report run_id="2026-12-13_11-41-16" repo_name="scroll-novel-learn" repo_id="ec7cfdd4">
  <applied_files>
    - UPDATED: plans/07-schema-expert-prompts-and-sync.md
    - UPDATED: app/globals.css
    - CREATED: lib/card-deck-engine.ts
    - UPDATED: lib/reader-engine.ts
    - CREATED: components/EmeraldCheckStamp.tsx
    - CREATED: components/GkSlideCard.tsx
    - CREATED: components/Stage3QuestionCard.tsx
    - CREATED: components/CardDeckReader.tsx
    - UPDATED: components/HomeHub.tsx
    - UPDATED: components/AppShell.tsx
    - CREATED: tests/card-deck.test.ts
  </applied_files>

  <command_results>
    <command cmd="npm test" cwd="." status="executed" exit_code="0" duration_ms="3111">
      
      > scroll-novel-learn@0.1.0 test
      > vitest run
      
      
       RUN  v3.2.7 C:/personal/scroll-novel-learn
      
       ✓ tests/plan-studio.test.ts (4 tests) 6ms
       ✓ tests/card-deck.test.ts (4 tests) 4ms
       ✓ tests/feed-stream.test.ts (2 tests) 36ms
       ✓ tests/sync-engine.test.ts (3 tests) 16ms
       ✓ tests/v2-schema-prompts-sync.test.ts (7 tests) 40ms
       ✓ tests/home-and-reader.test.ts (3 tests) 3ms
       ✓ tests/foundation.test.ts (5 tests) 725ms
         ✓ Milestone 1 — Custom JWT & Password Security (lib/auth.ts) > UC-2: hashes passwords securely and verifies matching vs non-matching inputs  701ms
       ✓ tests/auth-and-shell.test.ts (3 tests) 1126ms
         ✓ Milestone 2 — Auth API Routes & Validation (Plan 02 TEST-1) > UC-1, UC-2 & EC-2: allows login via username OR email, rejects bad password, verifies /me, and clears cookie on logout  852ms
      
       Test Files  8 passed (8)
            Tests  31 passed (31)
         Start at  11:41:21
         Duration  1.81s (transform 660ms, setup 0ms, collect 1.79s, tests 1.96s, environment 1ms, prepare 706ms)
    </command>

    <command cmd="npx tsc --noEmit &amp;&amp; npm run lint &amp;&amp; npm run build" cwd="." status="executed" exit_code="0" duration_ms="13232">
      
      > scroll-novel-learn@0.1.0 lint
      > eslint
      
      
      > scroll-novel-learn@0.1.0 build
      > prisma generate && next build
      
      Environment variables loaded from .env
      Prisma schema loaded from prisma\schema.prisma
      
      ✔ Generated Prisma Client (v6.19.3) to .\node_modules\@prisma\client in 288ms
      
      Start by importing your Prisma Client (See: https://pris.ly/d/importing-client)
      
      Tip: Need your database queries to be 1000x faster? Accelerate offers you that and more: https://pris.ly/tip-2-accelerate
      
      ▲ Next.js 16.5.1 (Turbopack)
      - Environments: .env
      ✓ Running next.config.ts took 44ms
      - Cache Components enabled
      - Partial Prefetching enabled
      - Experiments (use with caution):
        ✓ agentFeedback
      
        Creating an optimized production build ...
      ✓ Compiled successfully in 715ms
        Running TypeScript ...
        Finished TypeScript in 2.1s ...
        Collecting page data using 7 workers ...
        Generating static pages using 7 workers (0/10) ...
        Generating static pages using 7 workers (2/10) 
        Generating static pages using 7 workers (4/10) 
        Generating static pages using 7 workers (7/10) 
      ✓ Generating static pages using 7 workers (10/10) in 250ms
        Finalizing page optimization ...
      
      Route (app)
      ┌ ○ /
      ├ ○ /_not-found
      ├ ƒ /api/auth/login
      ├ ƒ /api/auth/logout
      ├ ƒ /api/auth/me
      ├ ƒ /api/auth/signup
      ├ ƒ /api/sync
      └ ○ /manifest.webmanifest
      
      
      ○  (Static)   prerendered as static content
      ƒ  (Dynamic)  server-rendered on demand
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
  │   ├── AppShell.tsx
  │   ├── BottomNavBar.tsx
  │   ├── CardDeckReader.tsx
  │   ├── DagGraphCanvas.tsx
  │   ├── EmeraldCheckStamp.tsx
  │   ├── FeedStream.tsx
  │   ├── GkSlideCard.tsx
  │   ├── HomeHub.tsx
  │   ├── IntroAuthScreen.tsx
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
  │   ├── llm-pipeline.ts
  │   ├── preferences.ts
  │   ├── prisma-sync-store.ts
  │   ├── prisma-user-store.ts
  │   ├── prisma.ts
  │   ├── reader-engine.ts
  │   ├── sync-client.ts
  │   └── sync-merge.ts
  ├── plans/
  │   ├── 01-foundation-prisma-supabase-pwa.md
  │   ├── 02-auth-and-app-shell.md
  │   ├── 03-plan-tab-dag-llm-studio.md
  │   ├── 04-local-first-sync-engine.md
  │   ├── 05-home-and-trance-reader.md
  │   ├── 06-feed-continuous-stream.md
  │   ├── 07-schema-expert-prompts-and-sync.md
  │   ├── 08-tactile-card-deck-and-home-questions.md
  │   └── 09-amber-likes-vault-and-feed-deck.md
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
  │   ├── auth-and-shell.test.ts
  │   ├── card-deck.test.ts
  │   ├── feed-stream.test.ts
  │   ├── foundation.test.ts
  │   ├── home-and-reader.test.ts
  │   ├── plan-studio.test.ts
  │   ├── sync-engine.test.ts
  │   └── v2-schema-prompts-sync.test.ts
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
    <file path="plans/08-tactile-card-deck-and-home-questions.md" lines="55">
# Plan 08: 3-Stage Tactile Card Deck, Left-Swipe GK, Sequential Questions & Slack Emerald Stamp

## Goal
**Execution Order: Milestone 8 of 9 (Depends On: Plan 07).**
Build the **Zero-Chrome 3-Stage Tactile Card Deck** for `Home`, featuring 60fps axis-locked horizontal card physics, Left-Swipe GK Prerequisite Overlay Card, `85%` scroll-gated Stage 2 Content Card (with zero scroll-pause jumping), dynamic `0–4` sequentially gated Stage 3 Question Cards (`A/B Misconception` instant reveal + scrollable `Complex Application` Answer Recorder), and Slack-style circular Emerald completion stamps.

## Complete Feature & Implementation Blueprint
1. **Pure Card Physics & Chrome State Helpers (`lib/card-deck-engine.ts`):**
   - **Axis-Locked Swipe Classifier (`classifySwipeVector`):**
     - Locks gesture to `"vertical"` immediately if initial movement exceeds `12px` with `|dy| > |dx|` (protecting vertical scroll on Stage 2 & long Type 2 Question Cards).
     - Activates `"horizontal"` drag only when `|dx| > 20px && |dx| > |dy| * 1.8`.
     - Commits `"swipe_right"` (forward) when `dx < -80px` OR `"swipe_left"` (Wait—let's keep natural card/page direction intuitive AND explicit: verify finger vs. semantic direction! Note: When user says *"swipe it to the right -> next stage; swipe left -> GK points"*, `deltaX > +80px` [finger moves left-to-right `→`] advances forward to Next Stage, and `deltaX < -80px` [finger moves right-to-left `←`] slides in the GK Prerequisite Card from the right—PLUS explicit clickable footer/edge pills `← GK Points` and `Next Stage →` so finger direction is 100% unmistakable!).
   - **Zero-Chrome Visibility Reducer (`computeCardChromeVisibility`):**
     - Defaults to `false` (both Top Header and Bottom Nav hidden) whenever a card opens or advances.
     - Flips `true` on: (a) vertical pull-down `deltaY >= +40px` at `scrollTop === 0`, (b) upward mouse wheel `deltaY <= -18` at `scrollTop === 0`, or (c) cumulative upward scroll `>= 36px` inside scrollable cards (ignoring `<36px` finger-lift settle and `>= maxScrollY - 12px` bottom bounce).
     - Flips `false` on downward scroll `>= 14px`, upward push `deltaY <= -25px`, or stage transition.
   - **Stage Transition & Gate Validator (`canAdvanceFromStage`):**
     - Stage 1 (`"hook"`): `canSwipeRight = true`, `canSwipeLeftForGk = true`.
     - Stage 2 (`"content"`): `canSwipeRight = scrollRatio >= 0.85` (or content fits without scrollbar `maxScrollY <= 8`), `canSwipeLeftForGk = true`.
     - Stage 3 (`"questions"`, index `qIdx` of `N`): `canSwipeRight = isQuestionAnswered(qIdx)` (strictly `false` until Option A/B is selected for `ab_misconception` or non-empty text is saved for `complex_application`).
2. **Slack-Style Circular Emerald Check Stamp (`components/EmeraldCheckStamp.tsx`):**
   - Renders a crisp circular Emerald badge (`#10B981` in Midnight / `#2E7D5B` in Parchment) with bold white Check icon (`strokeWidth={3}`), subtle outer emerald halo, label (e.g., `"Answered · Swipe Right →"` or `"Module Mastered"`), and CSS spring-pop entrance animation (`scale(0.65) -> scale(1.14) -> scale(1)`).
3. **Slide-In GK Prerequisite Card (`components/GkSlideCard.tsx`):**
   - Triggered by **Swipe Left (`←`, `deltaX < -80px`)** (or `GK Points` pill) on Stage 1 or Stage 2.
   - Renders `episode.gkNotes` as crisp scannable concept cards (or clean `"All prerequisites are self-contained"` card if empty). Swiping Right (`→`) or clicking `Back to Card` dismisses without losing Stage 2 scroll offset.
4. **Dynamic Stage 3 Question Cards (`components/Stage3QuestionCard.tsx`):**
   - **Type 1 (`ab_misconception`):** Single-screen card (`min-h-[82dvh]`, auto-scroll safety on tiny viewports). Tapping `Option A` or `Option B`:
     - Persists `LocalQuestionResponse` (`selectedOption`, `isCompleted: true`) to Dexie + `/api/sync`.
     - Instantly reveals **both** diagnostic rationales: highlights why the chosen option was tempting (exposing the misconception if wrong, or confirming the mechanism if right) + displays `<EmeraldCheckStamp />` and unlocks `Swipe Right →`!
   - **Type 2 (`complex_application`):** Vertically scrollable card (`rounded-3xl`) for rich engineering scenarios.
     - Displays the open-ended synthesis prompt + multiline `<textarea>` Answer Recorder + **`Record Answer`** button.
     - Saving a non-empty answer persists `LocalQuestionResponse` (`answerText`, `isCompleted: true`) to Dexie + `/api/sync`, stamps `<EmeraldCheckStamp />`, reveals optional `keyConsiderations` + **`Copy Question + My Answer for LLM Critique`** button, and unlocks `Swipe Right →`!
5. **3-Stage Tactile Card Deck (`components/CardDeckReader.tsx`) & `HomeHub` Integration:**
   - Replaces `TranceReader` inside `HomeHub.tsx` and communicates `chromeVisible` up to `AppShell.tsx` so `BottomNavBar` hides immediately on card open and only appears on pull-down / scroll-up!
   - Guards Stage 2 `lastParagraphIndex` restoration with `initialRestoreDoneRef` (`strictly once per node.id`) so pausing scroll NEVER jumps upward.
   - Revealed Top Bar includes `← Home`, **3-Pill Backward Stage Switcher (`1. Question · 2. Concept · 3. Practice`)**, parallel branch switcher (if `>1` unlocked sibling), and `☰` Checklist Drawer (`Clear & Re-Paste`).
   - Updates `pickNextLessonForPath` & `findResumeCandidate` (`lib/reader-engine.ts`) so nodes at `currentStage === "questions"` (including nodes whose Stage 1+2 were read in `Feed`!) open **directly at their pending Stage 3 Question Card**!

## Use Cases
- [ ] UC-1: Opening a Path on `Home` enters **Zero-Chrome Mode** (Top Header & Bottom Nav hidden) at the exact saved `currentStage` (`hook`, `content` + `lastParagraphIndex`, or `questions` + `currentQuestionIndex`).
- [ ] UC-2: Pulling down / wheeling up at `scrollTop === 0` (or scrolling up `>=36px` in scrollable cards) reveals the Top Bar (`← Home`, `1. Question · 2. Concept · 3. Practice` pills, `☰` Checklist) and Bottom Nav Bar.
- [ ] UC-3: Stage 1 & Stage 2 support Left-Swipe (`←`) into the GK Prerequisite Card and Right-Swipe (`→`) forward—with Stage 2 Right-Swipe strictly gated until `>=85%` scroll depth and zero upward scroll-jump on `500ms` saves.
- [ ] UC-4: Stage 3 renders `0..4` sequential Question Cards locked until answered: Type 1 (`A/B`) instantly reveals misconception rationales on tap; Type 2 (`Complex Application`) records multiline solutions (scrollable if long) with 1-click LLM critique copy; both stamp the **Slack-style Round Emerald Check (`✓`)** and unlock DAG children upon finishing the last card.

## Edge Cases
- [ ] EC-1: `12px` vertical axis-locking prevents accidental horizontal card dragging while scrolling Stage 2 prose or long Type 2 application prompts.
- [ ] EC-2: Nodes with `0` Stage 3 questions (`questions.length === 0`) complete immediately with the Slack Emerald Check Stamp when swiping right from the bottom (`>=85%`) of Stage 2.
- [ ] EC-3: Keyboard (`ArrowLeft` / `ArrowRight`) and clickable action pills provide 100% parity on desktop laptops without touchscreens (automatically disabled while focused inside `<textarea>`).

## Verification Tests (Required Before Checking Off)
- [ ] TEST-1: `npm test` passes unit tests for axis-locked swipe physics, `85%` Stage 2 gate, sequential `0..4` question answer-lock state machine, `currentStage === "questions"` direct resume in `Home`, and pull-to-reveal chrome state transitions.
- [ ] TEST-2: `npx tsc --noEmit`, `npm run lint`, and `npm run build` succeed with zero errors.

## Status
- Verified Live: [ ]
    </file>

    <file path="plans/09-amber-likes-vault-and-feed-deck.md" lines="60">
# Plan 09: Granular Amber Double-Tap Likes, Home Time-Range Vault & Zero-Chrome Feed Deck

## Goal
**Execution Order: Milestone 9 of 9 (Depends On: Plan 08).**
Implement **Granular Double-Tap / Double-Click Amber Liking (`#F59E0B`)** across all cards, build the **`Home`-Only Liked Vault** with Time-Range filtering and **1-Click LLM Taste & Framing Prompt export**, and upgrade **`Feed`** into a Zero-Chrome Stage 1 + Stage 2 continuous card deck with a Pull-Down Top Bar `Skip Topic` button and seamless Stage 3 handoff to `Home`.

## Complete Feature & Implementation Blueprint
1. **Granular Double-Tap / Double-Click Amber Like Engine (`lib/likes-engine.ts` + `components/LikeableBlock.tsx`):**
   - Wraps individual curiosity units across `CardDeckReader` and `FeedStream`:
     - Stage 1 Question Card (`blockKey = "hook"`, `targetType = "hook_question"`)
     - Each Stage 2 `###` Sub-Section (`blockKey = "section:<index>"`, `targetType = "content_section"`)
     - Stage 2 Application / Production Pitfall Callout (`blockKey = "insight"`, `targetType = "expert_insight"`)
     - Each Stage 3 Question Card (`blockKey = "question:<id>"`, `targetType = "stage3_question"`)
   - **Touch & Mouse Gesture Handling:**
     - Mobile: custom `280ms` two-tap interval detector (`touch-action: manipulation` prevents mobile browser zoom; ignores taps separated by `>24px` movement so fast scroll flicks never trigger false likes).
     - Desktop: `onDoubleClick` handler that calls `window.getSelection()?.removeAllRanges()` so double-clicking doesn't leave ugly blue text selection.
   - **Amber Visual Satisfaction (`#F59E0B`):**
     - Liking triggers a spring-pop **Amber Star/Bookmark Burst** badge + persistent warm amber subtle border/pill (`rgba(245, 158, 11, 0.35)` border + `#F59E0B` icon indicator). Double-tapping an already-liked block removes the like cleanly (`action: "delete"` synced to `/api/sync`).
2. **`Home`-Only Liked Vault & Time-Range LLM Exporter (`components/LikedVaultDrawer.tsx`):**
   - **Strict Placement Rule:** The Amber **Saved / Likes** button (with count badge) is rendered **ONLY in the `Home` hub screen header** (when `settings.lastTab === "home"` and no card deck is open)—completely invisible on `Plan`, `Feed`, and inside reading cards!
   - **Time-Range Filter Presets + Custom Window (`filterLikesByTimeRange`):**
     - Presets: `Last 24h`, `Last 7 Days`, `Last 30 Days`, `All Time`, and **`Custom Range`** (`startIso` & `endIso` `<input type="datetime-local" />`).
   - **Export & Copy Actions:**
     - **`Copy LLM Taste & Framing Prompt`:** Formats all liked items within the active time window (grouped into *Liked Curiosity Questions*, *Liked Technical Explanations*, and *Liked Application Insights*) with explicit instructions for ChatGPT/Gemini Web to mirror this exact depth, tone, and curiosity framing in upcoming modules.
     - **`Copy Raw Liked Content`:** Copies clean markdown of the filtered excerpts for personal notes.
     - Individual item `Copy` and `Remove` buttons.
   - **Optional `PlanStudio` Integration:** Adds a clean checkbox inside `PlanStudio` (`Attach my recent Liked framing examples to Stage 2 Prompt`) so users can inject their liked style directly when clicking `Copy Next 3 Nodes Prompt`.
3. **Zero-Chrome `Feed` Deck — Stage 1 + Stage 2 Only + Deferred Stage 3 (`components/FeedStream.tsx` & `lib/feed-engine.ts`):**
   - **Queue Filter (`buildInterleavedFeedQueue`):**
     - Selects unlocked `hasContent === true` nodes across all unpaused Active Paths (`isPaused === false`) where **`currentStage !== "questions"`** and `status !== "completed" && status !== "skipped"`.
   - **Zero-Chrome Stage 1 Question Card:**
     - Opens with **both** Top Header and Bottom Nav Bar hidden (`chromeVisible = false`) and **zero floating buttons** on the card—just the clean horizontal Stage 1 Question Card!
     - **Pull Down / Wheel Up (`chromeVisible = true`):** Reveals the Top Bar—which contains the **`Skip Topic ↻`** button—and the Bottom Nav Bar! Clicking `Skip Topic` swaps immediately to another Active Path's Stage 1 card and resets `chromeVisible = false`.
     - **Swipe Left (`←`):** Opens the GK Prerequisite Points Card.
     - **Swipe Right (`→`):** Transitions cleanly into Stage 2 (`currentStage = "content"`).
   - **Stage 2 Content Card -> Stage 3 Cut-Out & Handoff:**
     - Scrolls vertically through the `800–1,100w` expert deep dive (with double-tap Amber liking enabled on every `###` section!).
     - At `>=85%` scroll depth, **Swipe Right (`→`) bypasses Stage 3**:
       - If `questions.length > 0`: Updates `ConceptNode` to `status = "in_progress"`, `currentStage = "questions"`, `lastParagraphIndex = 0` (synced via `/api/sync`), briefly displays the **Slack Emerald Check Stamp (`"Concept Read · Practice Queued in Home"`)**, and deals the next jumbled Active Path's Stage 1 card in Zero-Chrome mode!
       - If `questions.length === 0`: Marks `ConceptNode` `completed`, runs `recomputePathUnlocks`, flashes the **Slack Emerald Check Stamp**, and deals the next jumbled Active Path's Stage 1 card!
   - **Caught-Up Empty State in `Feed`:**
     - Counts how many nodes across unpaused Paths are currently waiting at `currentStage === "questions"` in `Home`; offers **`Answer X Queued Practice Node(s) in Home →`** alongside **`Generate Next 3 Modules in Plan →`**.

## Use Cases
- [ ] UC-1: Double-tapping/clicking any Question card, `###` Content Sub-Section, or Expert Callout triggers an **Amber (`#F59E0B`)** spring highlight and persists/syncs a timestamped `LikedItem`.
- [ ] UC-2: An Amber **Likes** button is visible **only on the `Home` hub screen**, opening the Time-Range Liked Vault (`24h`, `7d`, `30d`, `All`, `Custom Start–End`) with **1-Click `Copy LLM Taste & Framing Prompt`**.
- [ ] UC-3: Opening `Feed` hides both Top and Bottom bars immediately, presenting a clean Stage 1 Question Card; pulling down / scrolling up reveals the Top Bar containing **`Skip Topic ↻`** and the Bottom Nav Bar.
- [ ] UC-4: `Feed` plays **only Stage 1 -> Stage 2**; swiping right at `>=85%` of Stage 2 sets `currentStage = "questions"` (removing it from `Feed`), and opening that Path on `Home` jumps straight to its unanswered Stage 3 Question Cards.

## Edge Cases
- [ ] EC-1: Fast vertical scroll flicks on mobile (`>24px` finger movement) never trigger false double-tap likes; desktop double-click clears accidental blue text selection.
- [ ] EC-2: Custom Time-Range filter handles inclusive start/end timestamps accurately and disables copy buttons gracefully when `0` items match the chosen window.
- [ ] EC-3: Pausing a Path on `Home` immediately excludes its nodes from `Feed`; when all `Feed` Stage 1+2 cards are read, `Feed` links directly to pending Stage 3 practice in `Home` or batch generation in `Plan`.

## Verification Tests (Required Before Checking Off)
- [ ] TEST-1: `npm test` passes unit tests for block-level Like toggle, Time-Range filtering (`24h`, `7d`, custom start/end), LLM Taste Prompt formatting, and `Feed -> Home` `currentStage = "questions"` queue exclusion & resumption.
- [ ] TEST-2: `npx tsc --noEmit`, `npm run lint`, and `npm run build` pass with zero errors across the completed V2 application.

## Status
- Verified Live: [ ]
    </file>
  </requested_files>
</execution_report>
