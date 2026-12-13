# Plan 01: Foundation — Prisma ORM, Custom JWT Auth, Vitest, Dexie Cache & PWA Base

## Goal
**Execution Order: Milestone 1 of 6 (Implement FIRST — No Dependencies).**
Replace leftover Supabase Auth files with Custom JWT Auth (`jose` + `bcryptjs`) backed by a Prisma `User` model (`username` + optional `email` + `passwordHash`), configure Vitest for automated verification, and verify Dexie.js `IndexedDB` topological unlocking, PWA manifest, and evidence-based typography.

## Use Cases
- [x] UC-1: Prisma schema defines `User`, `Path`, `ConceptNode` (`@@unique([pathId, nodeKey])`), and `Episode` using `DATABASE_URL` (`:6543`) and `DIRECT_URL` (`:5432`), with `@supabase/*` dependencies and `lib/supabase/*` completely removed.
- [x] UC-2: `lib/auth.ts` hashes/verifies passwords with `bcryptjs` and signs/verifies 30-day `httpOnly` HS256 JWT tokens (`userId`, `username`, `email`) via `jose`.
- [x] UC-3: `lib/db.ts` provides `Dexie.js` local tables (`paths`, `conceptNodes`, `episodes`, `settings`) and `recomputePathUnlocks()` to unlock nodes once all `prerequisites` are `completed` or `skipped`.
- [x] UC-4: `app/layout.tsx`, `app/globals.css`, and `app/manifest.ts` configure the 4 speed-calibrated fonts (*Literata*, *Merriweather*, *Inter*, *Atkinson Hyperlegible*) + *Plus Jakarta Sans* bold `###` headings and Warm Parchment / Dimmed Midnight Ink themes.

## Edge Cases
- [x] EC-1: Two different Paths containing identical LLM-generated `nodeKey` values (e.g., `"ep_01"`) do not collide in PostgreSQL or `IndexedDB` thanks to UUID primary keys + `[pathId+nodeKey]` compound uniqueness.
- [x] EC-2: Tampered, expired, or malformed JWT strings passed to `verifySessionToken()` return `null` cleanly without throwing unhandled exceptions.
- [x] EC-3: Protected `.env` file is never modified by automated scripts; `.env.example` documents `DATABASE_URL`, `DIRECT_URL`, and `JWT_SECRET`.

## Verification Tests (Required Before Checking Off)
- [x] TEST-1: `npm test` (Vitest) passes unit tests for `lib/auth.ts` (password hash/verify + valid/tampered JWT verification) and `recomputePathUnlocks()` DAG unlocking logic.
- [x] TEST-2: `npx prisma generate` and `npx tsc --noEmit` succeed with zero errors.
- [x] TEST-3: `npm run db:push` (`npx prisma db push`) syncs `users`, `paths`, `concept_nodes`, and `episodes` tables to live Supabase PostgreSQL once `.env` is populated.

## Status
- Verified Live: [x]