# Plan 09: Granular Amber Double-Tap Likes, Home Time-Range Vault & Zero-Chrome Feed Deck

## Goal
**Execution Order: Milestone 9 of 9 (Depends On: Plan 08).**
Implement **Granular Double-Tap / Double-Click Amber Liking (`#F59E0B`)** across all cards, build the **`Home`-Only Liked Vault** with Time-Range filtering and **1-Click LLM Taste & Framing Prompt export**, and upgrade **`Feed`** into a Zero-Chrome Stage 1 + Stage 2 continuous card deck with a Pull-Down Top Bar `Skip Topic` button and seamless Stage 3 handoff to `Home`.

## Use Cases
- [x] UC-1: Double-tapping/clicking any Question card, `###` Content Sub-Section, or Expert Callout triggers an **Amber (`#F59E0B`)** spring highlight and persists/syncs a timestamped `LikedItem`.
- [x] UC-2: An Amber **Likes** button is visible **only on the `Home` hub screen**, opening the Time-Range Liked Vault (`24h`, `7d`, `30d`, `All`, `Custom Start–End`) with **1-Click `Copy LLM Taste & Framing Prompt`**.
- [x] UC-3: Opening `Feed` hides both Top and Bottom bars immediately, presenting a clean Stage 1 Question Card; pulling down / scrolling up reveals the Top Bar containing **`Skip Topic ↻`** and the Bottom Nav Bar.
- [x] UC-4: `Feed` plays **only Stage 1 -> Stage 2**; swiping right at `>=85%` of Stage 2 sets `currentStage = "questions"` (removing it from `Feed`), and opening that Path on `Home` jumps straight to its unanswered Stage 3 Question Cards.

## Edge Cases
- [x] EC-1: Fast vertical scroll flicks on mobile (`>24px` finger movement) never trigger false double-tap likes; desktop double-click clears accidental blue text selection.
- [x] EC-2: Custom Time-Range filter handles inclusive start/end timestamps accurately and disables copy buttons gracefully when `0` items match the chosen window.
- [x] EC-3: Pausing a Path on `Home` immediately excludes its nodes from `Feed`; when all `Feed` Stage 1+2 cards are read, `Feed` links directly to pending Stage 3 practice in `Home` or batch generation in `Plan`.

## Verification Tests (Required Before Checking Off)
- [x] TEST-1: `npm test` passes unit tests for block-level Like toggle, Time-Range filtering (`24h`, `7d`, custom start/end), LLM Taste Prompt formatting, and `Feed -> Home` `currentStage = "questions"` queue exclusion & resumption.
- [x] TEST-2: `npx tsc --noEmit`, `npm run lint`, and `npm run build` pass with zero errors across the completed V2 application.

## Status
- Verified Live: [x]