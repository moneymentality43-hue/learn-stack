# Plan 06: Feed Tab — Multi-Path DAG-Safe Stream, Skip Hook & Continuous Scroll

## Goal
**Execution Order: Milestone 6 of 6 (Depends On: Plan 05).**
Build the TikTok-replacement `Feed` tab (`100dvh`) that interleaves unlocked `Ready` chapters across all unpaused Active Paths in strict prerequisite order, supporting `<0.5s` `Skip Hook` topic-swapping and default Q&A-free continuous scrolling.

## Use Cases
- [x] UC-1: Opening `Feed` lands immediately (`<0.3s` from `Dexie`) on a full-screen Pre-Read **Intrigue Question** selected by interleaving across all unpaused Active Paths (`isPaused = false`) while strictly respecting each Path's DAG unlock state.
- [x] UC-2: Tapping `Skip Hook` or swiping left/right on the Intrigue Header swaps in `<0.5s` to a different unlocked lesson hook (preferring a different Active Path when available) without scrolling past 1,000 words or marking the skipped node completed.
- [x] UC-3: Scrolling downward melts seamlessly from the Intrigue Question into optional `gkNotes`, unbroken 800–1,100w Light-Novel prose (`###` sub-headings + Twist callout), and—with Q&A defaulted OFF in `Feed`—spring-loads the next shuffled Intrigue Hook inline at the bottom while auto-unlocking completed DAG children in real time.
- [x] UC-4: Users can optionally toggle `Closing Q&A` ON inside `Feed` via a minimal floating pill if they want active-recall checks at chapter boundaries.

## Edge Cases
- [x] EC-1: Pausing a Path on `Home` immediately purges all lessons from that Path out of the live `Feed` rotation.
- [x] EC-2: Only 1 Active Path has `Ready` nodes -> `Skip Hook` cycles cleanly among parallel unlocked sibling nodes in that Path (or displays a subtle toast `"Only 1 unlocked chapter ready"` without crashing or looping infinitely).
- [x] EC-3: User finishes every `Ready` chapter across all unpaused Paths -> `Feed` renders a rewarding `"All Caught Up — Refuel Next 3 Chapters in Plan"` finish screen rather than a blank viewport.

## Verification Tests (Required Before Checking Off)
- [x] TEST-1: `npm test` passes multi-path interleaving shuffler tests (verifying paused paths are excluded, locked child nodes never leak into `Feed`, and completing a parent dynamically injects newly unlocked `Ready` children into the stream).
- [x] TEST-2: `npx tsc --noEmit`, `npm run lint`, and `npm run build` pass with zero errors across the completed application.
- [x] TEST-3: Live end-to-end check: load 2 Active Paths + 1 Paused Path, verify `Feed` interleaves only the 2 Active Paths, test `Skip Hook`, scroll continuously across a chapter boundary with Q&A OFF, and verify DAG progression updates on `Home` and `Plan`.

## Status
- Verified Live: [x]