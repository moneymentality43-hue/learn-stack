# ScrollNovel — Master Architecture, Product Decisions & Milestone Roadmap

## 1. Core Vision & First-Principles Product Thesis
ScrollNovel is a **Mobile-First Progressive Web App (PWA)** designed to beat TikTok, Instagram Reels, and YouTube Shorts during moments of boredom (especially 9:00 PM – 1:00 AM) by replacing fragmented 30-second snippets with **unbroken 4–5 minute (800–1,100 word) "Light-Novel" learning chapters**. Users generate unlimited structured curricula at **$0 API cost** using their existing ChatGPT Web or Gemini Web sessions on desktop and paste them into the app, which syncs seamlessly to their phone.

## 2. Locked Behavioral & UI/UX Decisions (Do Not Regress)
1. **Why 800–1,100 Words Instead of 30s Cards:** 30-second text breaks trigger the *Digital Switching Boredom Paradox* (interrupting reading right after the 30–45s mental warm-up). Chapters must remain unbroken at **800–1,100 words (~4–5 min trance)**.
2. **Pre-Read Intrigue Hook (Replaces End Cliffhanger):** Every lesson opens with a high-curiosity **Intrigue Question** *before* the prose to spark a curiosity gap, followed by optional **`gkNotes` pills** ONLY when genuinely obscure prerequisite terms appear (hidden completely when empty; no left-swipe analogy bloat).
3. **Organic Narrative Grouping & Bold Sub-Headings:** No rigid mechanical 300-word spacers. Instead, the LLM divides each chapter naturally (`<=200` words per beat, 2–3 sentence airy paragraphs) using **3–5 bold `### Sub-Topic Headings`** (*Plus Jakarta Sans* `800` weight + `3px` curiosity accent left border) plus a mid-chapter **Twist / Surprise Callout** (`plot_twist` | `counterintuitive_fact` | `real_world_disaster`).
4. **Toggleable End-of-Chapter Q&A:** Users can toggle the closing 1-tap question ON or OFF. In `Feed`, Q&A defaults to **OFF** for pure continuous chapter-to-chapter scrolling, using **Implicit Scroll Completion (90% scroll depth + >=45s dwell time)** to unlock downstream DAG nodes.
5. **Evidence-Based Polarity & Typography:**
   - **Primary Default Theme:** **Warm Light-Novel Parchment** (`#F6F1E7` canvas, `#EFE8D8` card, `#1F2124` charcoal ink, `#D95D39` terracotta curiosity accent, `#2E7D5B` sage mastery accent).
   - **Dark / Bedtime Theme:** **Dimmed Midnight Ink** (`#12141A` canvas, `#1A1D26` card, `#DED9CE` 85% bone ink, `#F59E0B` amber curiosity accent, `#10B981` emerald mastery accent) with hidden global scrollbars.
   - **4-Font Individual Speed Switcher:** *Literata* (default serif), *Merriweather*, *Inter*, and *Atkinson Hyperlegible*.
   - **Golden Reader CSS:** `font-size: clamp(18.5px, 2.2vw, 20px)`, `line-height: 1.5`, `max-width: 52ch`, `letter-spacing: +0.015em`, **zero half-word Bionic bolding**, `100dvh` safe-area layout, **zero visible countdown timers**, and a subtle **3-segment `2px` top progress thread**.

## 3. Technical Stack & Security Architecture
- **Framework:** Next.js 16.5 (App Router, TypeScript, Tailwind CSS v4) Standalone PWA (`app/manifest.ts` + `public/icon.svg`).
- **Database & ORM:** PostgreSQL (Supabase) via **Prisma v6 ORM** (`prisma/schema.prisma`, `lib/prisma.ts`) using Transaction Pooler (`:6543?pgbouncer=true`) and Session Pooler (`:5432`).
- **Authentication:** Custom **JWT Authentication** (`jose` HS256 + `bcryptjs` 12-round password hashing) backed by Prisma `User` table (`username`, optional `email`, `passwordHash`) and a 30-day `httpOnly` cookie (`scrollnovel_session`).
- **Local-First Cache & Sync:** **Dexie.js (`IndexedDB`)** (`lib/db.ts`, `lib/sync-client.ts`) with `/api/sync` delta pull/push, monotonic status merging (`lib/sync-merge.ts`), and 500ms/12s debounced scroll sync.
- **DAG Engine & Parser:** Lazy-loaded **React Flow (`@xyflow/react`) + Dagre** inside `Plan` (`components/DagGraphCanvas.tsx`) + Kahn cycle-checked Stage 1 JSON & Stage 2 crash-proof delimiter parsers (`lib/llm-pipeline.ts`).
- **Automated Verification:** **Vitest** (`20/20` passing tests across 6 test files).

## 4. Milestone Completion Status (All 6 Complete)
- [x] **Milestone 1 (`plans/01-foundation-prisma-supabase-pwa.md`):** Prisma v6, Custom JWT helpers, Dexie store, Vitest, PWA manifest & Golden CSS.
- [x] **Milestone 2 (`plans/02-auth-and-app-shell.md`):** Auth API routes, Intro/Auth UI, `<0.3s` session bypass, auto-hiding `Plan | Home | Feed` shell, and Reader Preferences drawer.
- [x] **Milestone 3 (`plans/03-plan-tab-dag-llm-studio.md`):** Stage 1 JSON Blueprint & Stage 2 3-Chapter Delimiter Studio + lazy-loaded React Flow DAG.
- [x] **Milestone 4 (`plans/04-local-first-sync-engine.md`):** `/api/sync` cloud delta engine, Dexie outbox, monotonic conflict resolution, and debounced scroll sync.
- [x] **Milestone 5 (`plans/05-home-and-trance-reader.md`):** `Home` Active/Paused Path Hub, `Resume Last Read` pill, and Unbroken Light-Novel Trance Reader.
- [x] **Milestone 6 (`plans/06-feed-continuous-stream.md`):** Multi-path DAG-safe `Feed` shuffler, `<0.5s` `Skip Hook`, and continuous Q&A-free scroll stream.