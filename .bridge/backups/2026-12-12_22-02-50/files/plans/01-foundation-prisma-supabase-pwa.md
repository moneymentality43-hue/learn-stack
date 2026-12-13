# Plan 01: Foundation — Prisma ORM, Supabase Auth, Dexie Local Cache & PWA UI Base

## Goals
Establish the complete data, ORM, offline-cache, and visual foundation for ScrollNovel before building the Auth, `Plan`, `Home`, and `Feed` screens.

## Scope & Architecture
1. **Prisma v6 + Supabase Postgres (`prisma/schema.prisma`, `lib/prisma.ts`):**
   - Models: `Path`, `ConceptNode` (with `@@unique([pathId, nodeKey])` to prevent cross-path LLM ID collisions), and `Episode`.
   - Configured with `url = env("DATABASE_URL")` (Transaction Pooler port 6543) and `directUrl = env("DIRECT_URL")` (Direct/Session port 5432 for `prisma db push`).
2. **Supabase SSR Auth Clients (`lib/supabase/client.ts`, `lib/supabase/server.ts`):**
   - Browser and async Next.js 16 cookie-based server clients.
3. **Dexie.js Local-First Store (`lib/db.ts`):**
   - Mirrors `Path`, `ConceptNode`, `Episode`, and `ReaderSettings` in `IndexedDB` plus `recomputePathUnlocks()` topological DAG unlocker.
4. **Standalone PWA & Evidence-Based Typography (`app/manifest.ts`, `public/icon.svg`, `app/globals.css`, `app/layout.tsx`):**
   - Loads *Literata*, *Merriweather*, *Inter*, *Atkinson Hyperlegible*, and *Plus Jakarta Sans* (`###` sub-headings) with Warm Parchment & Dimmed Midnight Ink tokens.

## Edge Cases Handled
- Two separate Paths generating identical LLM node keys (`ep_01`) will not collide thanks to UUID primary keys + `@@unique([pathId, nodeKey])`.
- Next.js hot-reload connection exhaustion prevented via global Prisma singleton (`lib/prisma.ts`).
- Mobile dynamic browser bars handled via `100dvh` and `viewportFit: "cover"`.

## Checklist
- [ ] Install Prisma, Supabase SSR, Dexie, React Flow, Dagre, and Lucide dependencies
- [ ] Generate Prisma Client cleanly (`npx prisma generate`)
- [ ] Pass strict TypeScript compilation (`npx tsc --noEmit`)
- [ ] Push Prisma schema to live Supabase database (`npx prisma db push`) once user creates `.env` from `.env.example`