<execution_report run_id="2026-12-13_11-31-11" repo_name="scroll-novel-learn" repo_id="ec7cfdd4">
  <applied_files>
    - UPDATED: prisma/schema.prisma
    - UPDATED: lib/db.ts
    - UPDATED: lib/llm-pipeline.ts
    - UPDATED: lib/sync-merge.ts
    - UPDATED: lib/prisma-sync-store.ts
    - UPDATED: lib/sync-client.ts
    - UPDATED: lib/preferences.ts
    - UPDATED: components/PlanStudio.tsx
    - UPDATED: tests/foundation.test.ts
    - UPDATED: tests/auth-and-shell.test.ts
    - UPDATED: tests/plan-studio.test.ts
    - UPDATED: tests/sync-engine.test.ts
    - CREATED: tests/v2-schema-prompts-sync.test.ts
  </applied_files>

  <command_results>
    <command cmd="npx prisma generate &amp;&amp; npx prisma db push" cwd="." status="executed" exit_code="0" duration_ms="8413">
      Environment variables loaded from .env
      Prisma schema loaded from prisma\schema.prisma
      
      ✔ Generated Prisma Client (v6.19.3) to .\node_modules\@prisma\client in 268ms
      
      Start by importing your Prisma Client (See: https://pris.ly/d/importing-client)
      
      Tip: Interested in query caching in just a few lines of code? Try Accelerate today! https://pris.ly/tip-3-accelerate
      
      Environment variables loaded from .env
      Prisma schema loaded from prisma\schema.prisma
      Datasource "db": PostgreSQL database "postgres", schema "public" at "aws-0-ap-south-1.pooler.supabase.com:5432"
      
      Your database is now in sync with your Prisma schema. Done in 1.53s
      
      Running generate... (Use --skip-generate to skip the generators)
      Running generate... - Prisma Client
      ✔ Generated Prisma Client (v6.19.3) to .\node_modules\@prisma\client in 399ms
      ┌─────────────────────────────────────────────────────────┐
      │  Update available 6.19.3 -> 8.0.0-rc.43                 │
      │                                                         │
      │  This is a major update - please follow the guide at    │
      │  https://pris.ly/d/major-version-upgrade                │
      │                                                         │
      │  Run the following to update                            │
      │    npm i --save-dev prisma@latest                       │
      │    npm i @prisma/client@latest                          │
      └─────────────────────────────────────────────────────────┘
    </command>

    <command cmd="npm test" cwd="." status="executed" exit_code="0" duration_ms="2985">
      
      > scroll-novel-learn@0.1.0 test
      > vitest run
      
      
       RUN  v3.2.7 C:/personal/scroll-novel-learn
      
       ✓ tests/plan-studio.test.ts (4 tests) 6ms
       ✓ tests/home-and-reader.test.ts (3 tests) 4ms
       ✓ tests/feed-stream.test.ts (2 tests) 27ms
       ✓ tests/sync-engine.test.ts (3 tests) 14ms
       ✓ tests/v2-schema-prompts-sync.test.ts (7 tests) 40ms
       ✓ tests/foundation.test.ts (5 tests) 716ms
         ✓ Milestone 1 — Custom JWT & Password Security (lib/auth.ts) > UC-2: hashes passwords securely and verifies matching vs non-matching inputs  694ms
       ✓ tests/auth-and-shell.test.ts (3 tests) 1145ms
         ✓ Milestone 2 — Auth API Routes & Validation (Plan 02 TEST-1) > UC-1, UC-2 & EC-2: allows login via username OR email, rejects bad password, verifies /me, and clears cookie on logout  864ms
      
       Test Files  7 passed (7)
            Tests  27 passed (27)
         Start at  11:31:26
         Duration  1.83s (transform 378ms, setup 0ms, collect 1.61s, tests 1.95s, environment 1ms, prepare 680ms)
    </command>

    <command cmd="npx tsc --noEmit &amp;&amp; npm run lint &amp;&amp; npm run build" cwd="." status="executed" exit_code="0" duration_ms="17553">
      
      > scroll-novel-learn@0.1.0 lint
      > eslint
      
      
      > scroll-novel-learn@0.1.0 build
      > prisma generate && next build
      
      Environment variables loaded from .env
      Prisma schema loaded from prisma\schema.prisma
      
      ✔ Generated Prisma Client (v6.19.3) to .\node_modules\@prisma\client in 271ms
      
      Start by importing your Prisma Client (See: https://pris.ly/d/importing-client)
      
      Tip: Want to turn off tips and other hints? https://pris.ly/tip-4-nohints
      
      ▲ Next.js 16.5.1 (Turbopack)
      - Environments: .env
      ✓ Running next.config.ts took 130ms
      - Cache Components enabled
      - Partial Prefetching enabled
      - Experiments (use with caution):
        ✓ agentFeedback
      
        Creating an optimized production build ...
      ✓ Compiled successfully in 1291ms
        Running TypeScript ...
        Finished TypeScript in 2.3s ...
        Collecting page data using 7 workers ...
        Generating static pages using 7 workers (0/10) ...
        Generating static pages using 7 workers (2/10) 
        Generating static pages using 7 workers (4/10) 
        Generating static pages using 7 workers (7/10) 
      ✓ Generating static pages using 7 workers (10/10) in 369ms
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
  │   ├── DagGraphCanvas.tsx
  │   ├── FeedStream.tsx
  │   ├── HomeHub.tsx
  │   ├── IntroAuthScreen.tsx
  │   ├── PlanStudio.tsx
  │   ├── PreferencesDrawer.tsx
  │   └── TranceReader.tsx
  ├── lib/
  │   ├── auth-service.ts
  │   ├── auth.ts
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
    <file path="plans/07-schema-expert-prompts-and-sync.md" lines="61">
# Plan 07: Schema v4 Upgrade, Applied-Science/Expert Prompts, Dynamic 0–4 Question Parser & Sync

## Goal
**Execution Order: Milestone 7 of 9 (Execute FIRST in V2 — Depends On: Plans 01–06).**
Upgrade PostgreSQL (`prisma/schema.prisma`) and Dexie `IndexedDB` (`lib/db.ts` `version(4)`) to store 3-stage card state, dynamic `0–4` Stage 3 questions, recorded application answers, and timestamped block likes; fix the live Dexie `userId` index error; overhaul Stage 1 & Stage 2 prompts to a neutral **Principal Engineer & Applied Scientist** persona; and extend `/api/sync`.

## Complete Feature & Implementation Blueprint
1. **Fix Live Browser `SchemaError` + Dexie `version(4)` (`lib/db.ts`):**
   - Add `version(3)` and `version(4)` stores on `ScrollLearnDB` so every user table indexes `userId`:
     - `paths: "id, userId, isPaused, updatedAt"`
     - `conceptNodes: "id, &[pathId+nodeKey], userId, pathId, status, currentStage, hasContent, [pathId+status]"`
     - `episodes: "nodeId, userId, pathId, updatedAt"`
     - `questionResponses: "id, &[userId+nodeId+questionId], userId, nodeId, pathId, updatedAt"`
     - `likedItems: "id, &[userId+nodeId+blockKey], userId, pathId, nodeId, likedAt, [userId+likedAt]"`
     - `settings: "id"`
     - `outbox: "id, entityType, entityId, updatedAt"`
   - Define TypeScript types:
     - `CardStage = "hook" | "content" | "questions"`
     - `AbMisconceptionQuestion = { id: string; type: "ab_misconception"; prompt: string; optionA: string; rationaleA: string; optionB: string; rationaleB: string; correctOption: "A" | "B" }`
     - `ComplexApplicationQuestion = { id: string; type: "complex_application"; prompt: string; keyConsiderations?: string | null }`
     - `Stage3Question = AbMisconceptionQuestion | ComplexApplicationQuestion`
     - `LocalQuestionResponse` & `LocalLikedItem`
   - Provide helper `normalizeEpisodeQuestions(episode)` that returns `episode.questions` if non-empty, or converts legacy `episode.closingCheck` (options 0 & 1) into a fallback `ab_misconception` item so existing V1 episodes keep working seamlessly.
2. **Prisma Schema Upgrade (`prisma/schema.prisma` + `npx prisma db push`):**
   - Add `CardStage` enum (`hook`, `content`, `questions`).
   - Add `currentStage CardStage @default(hook) @map("current_stage")` and `currentQuestionIndex Int @default(0) @map("current_question_index")` to `ConceptNode`.
   - Add `questions Json @default("[]")` to `Episode`.
   - Create `QuestionResponse` (`@@unique([userId, nodeId, questionId])`, `@@map("question_responses")`) and `LikedItem` (`@@unique([userId, nodeId, blockKey])`, `@@index([userId, likedAt])`, `@@map("liked_items")`) models with Cascade foreign keys to `User`, `Path`, and `ConceptNode`.
3. **Neutral Industry-Expert / Applied-Science Prompts & Delimiter Parser (`lib/llm-pipeline.ts`):**
   - **Stage 1 Prompt (`buildStage1BlueprintPrompt`):**
     - Persona: Principal Engineer & Applied Scientist.
     - Enforces neutral, concept-accurate `pathTitle` and `microTitle` (strictly banning story/fictional/light-novel titles).
     - Enforces `intrigueQuestion` rooted in real technological/scientific applications, physical constraints, or experimental/benchmark anomalies.
   - **Stage 2 Prompt (`buildStage2BatchPrompt`):**
     - Accepts optional `likedExamplesText?: string` parameter (used in Milestone 9 when user attaches liked framing examples).
     - Enforces neutral, rigorous technical deep dives (`800–1,100` words, `3–5` `### Technical Sub-Headings` `<=200w` each, real-world application/production pitfall in `---TWIST---`).
     - Instructs the LLM to output **`0 to 4` dynamic questions** (`---QUESTION_1---` .. `---QUESTION_4---`) choosing `TYPE: ab_misconception` (with `OPTION_A`, `RATIONALE_A`, `OPTION_B`, `RATIONALE_B`, `CORRECT: A|B`) and/or `TYPE: complex_application` (with `PROMPT` and optional `KEY_CONSIDERATIONS`).
   - **Stage 2 Parser (`parseStage2Episodes`):**
     - Parses `0` to `4` `---QUESTION_k---` blocks cleanly (capping at 4 if an LLM emits more; returning `questions: []` if 0 are emitted; supporting legacy `---CHECK---` fallback).
4. **Extended Cloud Sync Engine (`lib/sync-merge.ts`, `lib/prisma-sync-store.ts`, `lib/sync-client.ts`, `app/api/sync/route.ts`):**
   - Extend `SyncEntityType` to `"path" | "node" | "episode" | "response" | "like"`.
   - Monotonic stage merge in `mergeConceptNodeRecord`: rank `hook (0) < content (1) < questions (2)` so a node whose Stage 1 & 2 were finished in `Feed` (`currentStage = "questions"`) never regresses to `"hook"` on stale sync unless `resetStatus: true`.
   - Pull and push `questionResponses` and `likedItems` in `/api/sync` with strict `userId` isolation, and clear both tables on logout in `clearLocalUserWorkspace()`.

## Use Cases
- [ ] UC-1: Prisma schema (`npx prisma db push`) and Dexie `version(4)` add `currentStage`, `currentQuestionIndex`, `Episode.questions`, `QuestionResponse`, and `LikedItem`, with `userId` indexed across all Dexie stores.
- [ ] UC-2: `buildStage1BlueprintPrompt` and `buildStage2BatchPrompt` enforce neutral, concept-first titles, applied science/engineering curiosity questions, and dynamic `0–4` Stage 3 question instructions (zero light-novel/fictional story language).
- [ ] UC-3: `parseStage2Episodes` parses `0..4` mixed `ab_misconception` (with per-option misconception rationales) and `complex_application` blocks, while preserving backward compatibility with legacy `---CHECK---`.
- [ ] UC-4: `/api/sync` pushes and pulls `currentStage`, `currentQuestionIndex`, `questions`, `questionResponses`, and `likedItems` with strict `userId` isolation and monotonic stage merging.

## Edge Cases
- [ ] EC-1: Querying `db.conceptNodes.where("userId")`, `db.likedItems.where("[userId+likedAt]")`, and `db.questionResponses.where("nodeId")` executes with zero `SchemaError` exceptions.
- [ ] EC-2: Stage 2 output with `0` question blocks parses validly (`questions: []`); Stage 2 output with `>4` question blocks slices cleanly to `4`.
- [ ] EC-3: Syncing a stale `currentStage: "hook"` payload over a node already at `currentStage: "questions"` preserves `"questions"` unless `resetStatus: true` (`Clear & Re-Paste`).

## Verification Tests (Required Before Checking Off)
- [ ] TEST-1: `npm test` passes unit tests for Dexie `v4` indexes, neutral expert prompt assertions, `0..4` `ab_misconception` + `complex_application` delimiter parsing, monotonic `currentStage` merging, and `/api/sync` `QuestionResponse` + `LikedItem` isolation.
- [ ] TEST-2: `npx prisma db push`, `npx tsc --noEmit`, `npm run lint`, and `npm run build` pass with zero errors.

## Status
- Verified Live: [ ]
    </file>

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
  </requested_files>
</execution_report>
