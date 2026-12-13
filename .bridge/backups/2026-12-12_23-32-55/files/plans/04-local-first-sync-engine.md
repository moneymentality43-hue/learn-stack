# Plan 04: Local-First Cloud Sync Engine (Dexie IndexedDB <-> Prisma Postgres)

## Goal
**Execution Order: Milestone 4 of 6 (Depends On: Plan 03).**
Connect the client-side `Dexie.js` store to Prisma/PostgreSQL API routes so Paths and 3,000-word chapters pasted on a desktop browser appear automatically on the user's phone while keeping all mobile reads/taps under `<5ms` even offline.

## Use Cases
- [ ] UC-1: On login or app boot, the sync engine pulls Paths, ConceptNodes, and Episodes updated since the last sync timestamp from `/api/sync` into `Dexie.js` in a single batched round trip.
- [ ] UC-2: Creating Paths, pasting Blueprints/Episodes, toggling `Pause`, or completing/skipping nodes writes immediately to `Dexie.js` (`<5ms` UI update) and queues an asynchronous push to Prisma PostgreSQL.
- [ ] UC-3: Scrolling inside a chapter updates `lastParagraphIndex` in `Dexie.js` every 500ms locally and flushes to Prisma only every 12 seconds or on `document.visibilitychange` / page hide (cutting DB write load by ~95%).

## Edge Cases
- [ ] EC-1: User reads and completes a chapter on mobile while temporarily offline (airplane mode / elevator) -> mutations persist in `Dexie` outbox and flush automatically when `online` fires.
- [ ] EC-2: Laptop and phone update the same node -> `updatedAt` timestamp comparison + monotonic status progression (`completed` is never downgraded back to `in_progress` unless explicitly `Clear & Re-Paste`d) prevents lost progress.
- [ ] EC-3: Switching accounts on the same browser clears the previous user's `Dexie.js` tables on logout so private learning paths never leak across accounts.

## Verification Tests (Required Before Checking Off)
- [ ] TEST-1: `npm test` passes sync merge/conflict-resolution unit tests, debounce batching tests, and strict user-scoping API authorization checks (`userId` isolation).
- [ ] TEST-2: `npx tsc --noEmit` and `npm run build` succeed cleanly.
- [ ] TEST-3: Live check: create/paste a Path in Desktop window, log into a fresh Incognito window (simulating phone), and verify full DAG + Episode hydration and cross-session scroll-position resume.

## Status
- Verified Live: [ ]