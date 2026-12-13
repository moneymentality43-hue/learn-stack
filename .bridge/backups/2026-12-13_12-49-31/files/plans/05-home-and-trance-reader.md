# Plan 05: Home Tab (Active/Paused Paths) & Unbroken Light-Novel Trance Reader

## Goal
**Execution Order: Milestone 5 of 6 (Depends On: Plan 04).**
Build the `Home` hub (Active vs. Paused Paths, fuel badges, `Resume Last Read` shortcut) and the core **Light-Novel Trance Reader** featuring the Pre-Read Intrigue Hook, optional `gkNotes`, bold `###` sub-headings, Twist callout, `☰` Checklist Drawer, and Dual Completion Engine.

## Use Cases
- [x] UC-1: `Home` displays the `Resume Last Read` pill at the top, followed by **Active Paths** (`isPaused = false`) with progress bars and `Ready` chapter counts, and **Paused Paths** sunk to the bottom (`isPaused = true`).
- [x] UC-2: Clicking an Active Path opens the **Trance Reader** at the exact next lesson (prioritizing `in_progress` first, then the unlocked `Ready` node with the highest downstream child count) and scrolls smoothly to `lastParagraphIndex`, offering a `1 of K Unlocked` branch switcher when parallel DAG siblings exist.
- [x] UC-3: The **Trance Reader** renders: (1) Pre-Read **Intrigue Question** + collapsible `gkNotes` pills (rendered *only* if non-empty), (2) 800–1,100w prose formatted with `52ch` width, `1.5` line-height, bold `### Sub-Topic Headings`, and tinted **Twist / Surprise Callout**, (3) 3-segment `2px` top progress thread (zero timers), and (4) `☰` Slide-Out Path Menu listing Completed vs. Remaining nodes + `Clear & Re-Paste`.
- [x] UC-4: **Dual Completion Engine:** When Q&A is ON, answering `closingCheck` marks the node `completed`, recomputes DAG unlocks, and reveals the `"Pull Up for Next Lesson"` transition; when Q&A is OFF, reaching >=90% scroll depth after >=45s reading dwell auto-completes and chains seamlessly into the next unlocked lesson.

## Edge Cases
- [x] EC-1: Fast-skimming to the bottom in `<45s` with Q&A OFF does *not* falsely mark a 1,000-word chapter `completed` (shows a subtle manual `"Mark Completed & Continue"` button instead).
- [x] EC-2: Clicking an Active Path whose unlocked DAG nodes all have `hasContent = false` (`0 Ready`) displays a clean 1-tap `"Refuel Next 3 Chapters in Plan ->"` card instead of an empty reader.
- [x] EC-3: Markdown rendering strips any accidental half-word Bionic bolding while preserving sparse semantic `**bold phrases**` and `###` sub-topic hierarchy.

## Verification Tests (Required Before Checking Off)
- [x] TEST-1: `npm test` passes DAG next-lesson tie-breaker tests (`in_progress` priority + downstream child count), 45s dwell + 90% scroll completion guard tests, and markdown section/heading parser tests.
- [x] TEST-2: `npx tsc --noEmit` and `npm run build` succeed cleanly.
- [x] TEST-3: Live check: pause/unpause Paths on `Home`, read a chapter with `###` headings and Twist callout, resume mid-chapter at `lastParagraphIndex`, complete via Q&A and via Q&A-OFF mode, and verify child nodes unlock in `☰` menu.

## Status
- Verified Live: [x]