# Plan 07: Schema v4 Upgrade, Applied-Science/Expert Prompts, Dynamic 0–4 Question Parser & Sync

## Goal
**Execution Order: Milestone 7 of 9 (Execute FIRST in V2 — Depends On: Plans 01–06).**
Upgrade PostgreSQL (`prisma/schema.prisma`) and Dexie `IndexedDB` (`lib/db.ts` `version(4)`) to store 3-stage card state, dynamic `0–4` Stage 3 questions, recorded application answers, and timestamped block likes; fix the live Dexie `userId` index error; overhaul Stage 1 & Stage 2 prompts to a neutral **Principal Engineer & Applied Scientist** persona; and extend `/api/sync`.

## Use Cases
- [x] UC-1: Prisma schema (`npx prisma db push`) and Dexie `version(4)` add `currentStage`, `currentQuestionIndex`, `Episode.questions`, `QuestionResponse`, and `LikedItem`, with `userId` indexed across all Dexie stores.
- [x] UC-2: `buildStage1BlueprintPrompt` and `buildStage2BatchPrompt` enforce neutral, concept-first titles, applied science/engineering curiosity questions, and dynamic `0–4` Stage 3 question instructions (zero light-novel/fictional story language).
- [x] UC-3: `parseStage2Episodes` parses `0..4` mixed `ab_misconception` (with per-option misconception rationales) and `complex_application` blocks, while preserving backward compatibility with legacy `---CHECK---`.
- [x] UC-4: `/api/sync` pushes and pulls `currentStage`, `currentQuestionIndex`, `questions`, `questionResponses`, and `likedItems` with strict `userId` isolation and monotonic stage merging.

## Edge Cases
- [x] EC-1: Querying `db.conceptNodes.where("userId")`, `db.likedItems.where("[userId+likedAt]")`, and `db.questionResponses.where("nodeId")` executes with zero `SchemaError` exceptions.
- [x] EC-2: Stage 2 output with `0` question blocks parses validly (`questions: []`); Stage 2 output with `>4` question blocks slices cleanly to `4`.
- [x] EC-3: Syncing a stale `currentStage: "hook"` payload over a node already at `currentStage: "questions"` preserves `"questions"` unless `resetStatus: true` (`Clear & Re-Paste`).

## Verification Tests (Required Before Checking Off)
- [x] TEST-1: `npm test` passes unit tests for Dexie `v4` indexes, neutral expert prompt assertions, `0..4` `ab_misconception` + `complex_application` delimiter parsing, monotonic `currentStage` merging, and `/api/sync` `QuestionResponse` + `LikedItem` isolation.
- [x] TEST-2: `npx prisma db push`, `npx tsc --noEmit`, `npm run lint`, and `npm run build` pass with zero errors.

## Status
- Verified Live: [x]