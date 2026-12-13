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