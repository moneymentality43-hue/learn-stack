# Plan 08: 3-Stage Tactile Card Deck, Left-Swipe GK, Sequential Questions & Slack Emerald Stamp

## Goal
**Execution Order: Milestone 8 of 9 (Depends On: Plan 07).**
Build the **Zero-Chrome 3-Stage Tactile Card Deck** for `Home`, featuring 60fps axis-locked horizontal card physics, Left-Swipe GK Prerequisite Overlay Card, `85%` scroll-gated Stage 2 Content Card (with zero scroll-pause jumping), dynamic `0–4` sequentially gated Stage 3 Question Cards (`A/B Misconception` instant reveal + scrollable `Complex Application` Answer Recorder), and Slack-style circular Emerald completion stamps.

## Use Cases
- [x] UC-1: Opening a Path on `Home` enters **Zero-Chrome Mode** (Top Header & Bottom Nav hidden) at the exact saved `currentStage` (`hook`, `content` + `lastParagraphIndex`, or `questions` + `currentQuestionIndex`).
- [x] UC-2: Pulling down / wheeling up at `scrollTop === 0` (or scrolling up `>=36px` in scrollable cards) reveals the Top Bar (`← Home`, `1. Question · 2. Concept · 3. Practice` pills, `☰` Checklist) and Bottom Nav Bar.
- [x] UC-3: Stage 1 & Stage 2 support Left-Swipe (`←`) into the GK Prerequisite Card and Right-Swipe (`→`) forward—with Stage 2 Right-Swipe strictly gated until `>=85%` scroll depth and zero upward scroll-jump on `500ms` saves.
- [x] UC-4: Stage 3 renders `0..4` sequential Question Cards locked until answered: Type 1 (`A/B`) instantly reveals misconception rationales on tap; Type 2 (`Complex Application`) records multiline solutions (scrollable if long) with 1-click LLM critique copy; both stamp the **Slack-style Round Emerald Check (`✓`)** and unlock DAG children upon finishing the last card.

## Edge Cases
- [x] EC-1: `12px` vertical axis-locking prevents accidental horizontal card dragging while scrolling Stage 2 prose or long Type 2 application prompts.
- [x] EC-2: Nodes with `0` Stage 3 questions (`questions.length === 0`) complete immediately with the Slack Emerald Check Stamp when swiping right from the bottom (`>=85%`) of Stage 2.
- [x] EC-3: Keyboard (`ArrowLeft` / `ArrowRight`) and clickable action pills provide 100% parity on desktop laptops without touchscreens (automatically disabled while focused inside `<textarea>`).

## Verification Tests (Required Before Checking Off)
- [x] TEST-1: `npm test` passes unit tests for axis-locked swipe physics, `85%` Stage 2 gate, sequential `0..4` question answer-lock state machine, `currentStage === "questions"` direct resume in `Home`, and pull-to-reveal chrome state transitions.
- [x] TEST-2: `npx tsc --noEmit`, `npm run lint`, and `npm run build` succeed with zero errors.

## Status
- Verified Live: [x]