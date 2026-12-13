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