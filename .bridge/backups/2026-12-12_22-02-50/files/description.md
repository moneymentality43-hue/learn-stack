# ScrollNovel — Light-Novel Flow Learning PWA

## Vision & Core Problem Solved
ScrollNovel replaces mindless short-form video scrolling (TikTok, Reels, YouTube Shorts) with unbroken **4–5 minute (800–1,100 word) Light-Novel learning chapters**. Users generate structured curricula at **$0 API cost** by copying tailored prompts into ChatGPT Web or Gemini Web and pasting the output back into the app.

## Core Architecture
- **Framework:** Next.js 16 (App Router, TypeScript, Tailwind CSS v4) configured as an installable standalone Mobile-First PWA.
- **Database & ORM:** Supabase PostgreSQL managed entirely via **Prisma ORM** (`prisma/schema.prisma`), paired with **Supabase Auth** (Google OAuth & Email/Password).
- **Local-First Engine:** **Dexie.js (`IndexedDB`)** caches active Paths, DAG states, and ready Episodes on-device for `<5ms` zero-spinner transitions on mobile, syncing silently to Prisma/Supabase in the background.
- **DAG Engine:** **React Flow (`@xyflow/react`) + Dagre** (lazy-loaded inside `Plan`) enforces topological prerequisite ("GK") ordering so users never hit unexplained concepts.

## 3-Tab Navigation & User Loop
1. **`Plan` (DAG & Web-LLM Studio):** Add a new Path -> copy Stage 1 Blueprint Prompt -> paste JSON to build the prerequisite DAG -> copy Stage 2 Batch Prompt (3 unlocked nodes at a time, ~3,000 words using crash-proof delimiter tags) -> paste chapters to mark nodes `Ready`.
2. **`Home` (Focused Path Hub):** Pinned Active Paths at the top (`isPaused = false`) with fuel badges (`Ready` count) and `Resume Last Read` pill; Paused Paths sink to the bottom and are excluded from `Feed`. Clicking a Path opens the exact next incomplete/in-progress lesson at `lastParagraphIndex` with a slide-out checklist menu.
3. **`Feed` (Continuous Boredom Stream):** Full-screen (`100dvh`) vertical stream interleaving unlocked `Ready` chapters across unpaused Paths. Shows Pre-Read Intrigue Question + optional `gkNotes` + unbroken 800–1,100w prose with bold `###` sub-headings and Twist callouts. End-of-chapter Q&A can be toggled OFF for pure continuous scrolling (auto-completing at 90% scroll depth + 45s dwell).

## Evidence-Based UI/UX Principles
- **Polarity:** Warm Light-Novel Parchment (`#F6F1E7` canvas, `#1F2124` ink) default for Positive Polarity comprehension speed; OS-aware Dimmed Midnight Ink (`#12141A` canvas, `#DED9CE` ink) for dark bedrooms.
- **Typography:** 4-font individual speed switcher (*Literata*, *Merriweather*, *Inter*, *Atkinson Hyperlegible*) + *Plus Jakarta Sans* bold `###` sub-headings; `18.5px–20px` size, `1.5` line-height, `52ch` max-width, `+0.015em` letter-spacing, zero half-word Bionic bolding.