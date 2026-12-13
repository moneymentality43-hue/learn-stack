# ScrollNovel — Master Architecture, Feature Inventory & Implementation Bible

## 1. Core Product Vision
ScrollNovel is a **Mobile-First Progressive Web App (PWA)** built to replace mindless short-form scrolling with **curiosity-driven scientific & engineering questions**, **rigorous 800–1,100 word industry-expert deep dives**, and **tactile horizontal card mechanics**. Users generate curricula at **$0 API cost** via ChatGPT Web or Gemini Web on desktop and sync seamlessly across devices via PostgreSQL + Prisma + Dexie `IndexedDB`.

---

## 2. Non-Negotiable Feature Inventory & UX Rules (Anti-Context-Loss Log)

### A. Prompt Persona & Curiosity Philosophy (NO Light-Novel / Fictional Stories)
1. **Persona:** Seasoned **Principal Engineer & Applied Scientist**.
2. **Neutral Syllabus Titles:** `pathTitle` and `microTitle` must be strictly neutral, clear, and concept-accurate (e.g., `"B-Tree Page Splits & Write Amplification"`, `"KV-Cache Memory Bandwidth Bottlenecks"`). Zero fictional drama or story titles.
3. **Genuine Scientific & Technological Curiosity Hooks:** `intrigueQuestion` must spark interest through **real-world engineering applications, physical/hardware limits, benchmark anomalies, or controlled experiments**—never imaginary characters or fictional narratives.
4. **Digestible Expert Deep Dives:** `800–1,100` words per node, structured into `3–5` **`### Technical Sub-Headings`** (`<=200` words per sub-section, crisp `2–4` sentence paragraphs, sparse full-term `**bolding**`, zero half-word Bionic bolding), plus a real-world **Application / Production Pitfall Callout**.

### B. Zero-Chrome Immersion & Pull-Up / Pull-Down Bar Mechanics
1. **Auto-Hidden Chrome on Card Open:** Whenever a node opens in `Home` or `Feed` (starting right on the Stage 1 Question Card), **BOTH the Top Header Bar and Bottom Navigation Footer are hidden (`chromeVisible = false`)** so the card fills a clean, distraction-free horizontal screen.
2. **Deliberate Reveal Gesture ("Try to Scroll Up"):**
   - **On Non-Scrolling `100dvh` Cards (Stage 1 Question, short Stage 3 Cards):** Pulling downward (`touch deltaY > +40px` at `scrollTop === 0`) or scrolling mouse wheel upward (`wheel deltaY < -18` at `scrollTop === 0`) sets `chromeVisible = true`, sliding in the Top Bar and Bottom Nav Bar. Pushing upward (`deltaY < -25px`) or swiping to the next card hides them again.
   - **On Vertically Scrollable Cards (Stage 2 Content, long Type 2 Application Cards):** Deliberate upward scroll `>= 36px` (measured cumulatively from direction-reversal anchor) reveals Top + Bottom bars; downward scroll `>= 14px` hides them. Minor finger-lift settle (`<36px`) and bottom rubber-band bounce (`>= maxScrollY - 12px`) are ignored so bars NEVER pop open accidentally when pausing scroll.
3. **Zero Scroll-Jump Bugfix:** `lastParagraphIndex` restoration (`scrollIntoView`) MUST be guarded by `initialRestoreDoneRef` (`useRef<string | null>(null)`) so it runs **strictly once per `node.id` mount**. Background `500ms` Dexie writes of `lastParagraphIndex` must NEVER re-trigger `scrollIntoView` while reading.

### C. 3-Stage Tactile Card Deck (`Home` Full Mode) + Left-Swipe GK Card
Every node opened from `Home` is experienced as **3 distinct card stages** (never aggregated onto one page):
1. **Stage 1 — Curiosity Question Card (`currentStage = "hook"`):**
   - Single-screen (`100dvh`), non-scrolling card displaying Path/Node badge, `intrigueQuestion`, and `microTitle`.
   - **Swipe Right (`→`):** Concept question understood -> transitions to Stage 2 (`currentStage = "content"`).
   - **Swipe Left (`←`):** Doubtful about terms -> slides in the **GK Prerequisite Points Card**.
2. **Stage 2 — Deep-Dive Content Card (`currentStage = "content"`):**
   - Elevated long card (`rounded-3xl`) that scrolls vertically through the `800–1,100` word expert module.
   - **Swipe Left (`←`):** Available at **any** scroll position to slide in the **GK Prerequisite Points Card**; swiping right on GK returns to the exact scroll pixel.
   - **Swipe Right (`→`) Gated at Bottom 15% (`scrollRatio >= 0.85`):** Locked while reading the upper 85% so vertical scrolling never triggers accidental skips. At `>=85%` scroll depth, bottom readiness indicator unlocks `Swipe Right (→)` into Stage 3 (or completes the node immediately if `questions.length === 0`).
3. **Stage 3 — Dynamic Sequential Question Deck (`currentStage = "questions"`, `0 to 4` Questions Max):**
   - Each node dynamically has **`0` to `4` questions** (`Episode.questions`).
   - Each question renders on its **own separate card** (`Question 1 of N`, `2 of N`, ...), tracked by `ConceptNode.currentQuestionIndex`.
   - **Strict Answer Lock:** A Stage 3 card **cannot be swiped right (`→`) until answered**:
     - **Question Type 1 (`ab_misconception`):** `Option A` vs. `Option B`. Selecting either option **immediately reveals** the diagnostic reason why people pick that option, exposes the misconception vs. reality, stamps the **Slack-Style Round Emerald Check (`✓`)**, and unlocks `Swipe Right (→)`.
     - **Question Type 2 (`complex_application`):** Open-ended real-world synthesis/design challenge (**scrollable card** if prompt or user response is long). User types and saves their solution in the **Answer Recorder** (`QuestionResponse` persisted to Dexie + Postgres, plus a 1-click `Copy Question + My Answer` button for LLM critique). Recording a non-empty answer stamps the **Slack-Style Round Emerald Check (`✓`)** and unlocks `Swipe Right (→)`.
   - Swiping right on the final Stage 3 card marks `ConceptNode.status = "completed"`, runs `recomputePathUnlocks(pathId)` to unlock DAG children, and transitions to the next unlocked node!
4. **Backward Stage Navigation:** Inside the revealed Top Bar (`chromeVisible === true`), a compact **3-Pill Stage Switcher (`1. Question · 2. Concept · 3. Practice`)** lets users jump back to earlier stages without colliding with `Swipe Left = GK`.
5. **Exact Stage & Question Resumption:** Clicking an Active Path on `Home` resumes at the node's saved `currentStage` (`"hook"`, `"content"` + `lastParagraphIndex`, or `"questions"` + `currentQuestionIndex`).

### D. Tactile Visual Feedback — Slack Emerald Stamp & Amber Double-Tap Likes
1. **Completion Stamp (`Emerald` `#10B981` dark / `#2E7D5B` light):**
   - Inspired by **Slack's completed green check badge**: a circular solid Emerald badge with a crisp bold white checkmark (`✓`), subtle outer emerald ring glow, and tactile spring scale pop (`0.6 -> 1.15 -> 1.0`) when a question is answered or a card stage completes.
2. **Granular Double-Tap / Double-Click Like (`Amber` `#F59E0B`):**
   - Double-tapping (`280ms` mobile touch detector with `touch-action: manipulation`) or double-clicking (desktop, clearing accidental browser text selection) on:
     - Stage 1 Question Card (`blockKey = "hook"`),
     - Any Stage 2 `###` Sub-Section (`blockKey = "section:0"`, `"section:1"`, ...) or Application Callout (`blockKey = "insight"`),
     - Any Stage 3 Question Card (`blockKey = "question:q1"`, ...),
     triggers an **Amber (`#F59E0B`) star/bookmark pop animation + subtle warm amber highlight border** and toggles a `LikedItem` record with exact `likedAt` timestamp.
3. **`Home`-Only Liked Vault & Time-Range LLM Taste Exporter:**
   - The Amber **Liked Vault** button is rendered **ONLY in the `Home` hub screen header** (hidden on `Plan`, `Feed`, and inside open cards).
   - Opens the **Liked Vault Sheet** featuring:
     - **Time-Range Filter:** `Last 24h`, `Last 7d`, `Last 30d`, `All Time`, and **`Custom Time Range` (`From` date/time -> `To` date/time)**.
     - **1-Click `Copy LLM Taste & Framing Prompt`:** Packages all liked questions/sections within that time window into a structured calibration prompt so ChatGPT/Gemini Web learns what framing hooks the user best for future content generation (plus `Copy Raw Liked Excerpts` and an optional toggle in `Plan Studio` to auto-append recent likes to Stage 2 prompts).

### E. `Feed` Tab — Continuous Stage 1 + Stage 2 Stream & Deferred Stage 3 Handoff
1. **Jumbled Multi-Path Selection:** `Feed` shuffles/interleaves unlocked `hasContent === true` nodes across all unpaused Active Paths (`isPaused === false`) **excluding** nodes already at `currentStage === "questions"` or `"completed"`.
2. **Stage 3 Cut Out in `Feed`:** `Feed` plays **ONLY Stage 1 (`hook`) -> Stage 2 (`content`)** for continuous reading momentum.
3. **Hidden `Skip Topic` Inside Pull-Down Top Bar:**
   - When Stage 1 opens in `Feed`, **zero headers, zero footers, and zero skip buttons** are visible on the Question screen.
   - Pulling down / scrolling up reveals the Top Bar (containing the **`Skip Topic ↻`** button) and Bottom Nav Bar. Clicking `Skip Topic` immediately swaps to another Active Path's Stage 1 card and re-hides chrome.
4. **Deferred Stage 3 Handoff to `Home`:**
   - Swiping right at `>=85%` of Stage 2 in `Feed` sets `node.status = "in_progress"` and `node.currentStage = "questions"` (if `questions.length > 0`; or `status = "completed"` + DAG unlock if `questions.length === 0`), stamps a brief Emerald `"Concept Read · Questions Queued in Home"` badge, and immediately opens the next jumbled Path's Stage 1 card.
   - Later, when the user opens that Path in **`Home`**, `pickNextLessonForPath` prioritizes `in_progress` nodes (including `currentStage === "questions"`), opening **directly to the unanswered Stage 3 Question Card(s)** so the user answers them in `Home` to complete the node and unlock child nodes!

---

## 3. Technical Stack & Database Schema Summary (V2 `version(4)`)
- **Frontend:** Next.js 16.5 (App Router, TypeScript, Tailwind CSS v4), Custom JWT (`jose` + `bcryptjs`), Dexie.js `IndexedDB` (`ScrollLearnDB` `version(4)`), lazy-loaded `@xyflow/react` + `@dagrejs/dagre` in `Plan`.
- **PostgreSQL (Supabase via Prisma v6):**
  - `users`: `id`, `username`, `email`, `passwordHash`
  - `paths`: `id`, `userId`, `title`, `targetOutcome`, `baselineGk`, `isPaused`, `lastActiveNodeId`
  - `concept_nodes`: `id`, `nodeKey`, `userId`, `pathId`, `microTitle`, `coreConcept`, `intrigueQuestion`, `prerequisites`, `status`, `hasContent`, `currentStage` (`hook` | `content` | `questions`), `currentQuestionIndex` (`Int`), `lastParagraphIndex` (`Int`)
  - `episodes`: `nodeId`, `userId`, `pathId`, `gkNotes`, `bodyMarkdown`, `twistType`, `twistCallout`, `closingCheck` (legacy), `questions` (`Json` array of `0..4` `ab_misconception` / `complex_application` items), `wordCount`
  - `question_responses`: `id`, `userId`, `pathId`, `nodeId`, `questionId`, `questionType`, `selectedOption`, `answerText`, `isCompleted`, `updatedAt` (`@@unique([userId, nodeId, questionId])`)
  - `liked_items`: `id`, `userId`, `pathId`, `nodeId`, `blockKey`, `targetType`, `pathTitle`, `nodeTitle`, `sectionHeading`, `contentText`, `likedAt`, `updatedAt` (`@@unique([userId, nodeId, blockKey])`, `@@index([userId, likedAt])`)

---

## 4. Sequential Execution Roadmap
- [x] **Milestone 1 (`plans/01-foundation-prisma-supabase-pwa.md`):** Complete.
- [x] **Milestone 2 (`plans/02-auth-and-app-shell.md`):** Complete.
- [x] **Milestone 3 (`plans/03-plan-tab-dag-llm-studio.md`):** Complete.
- [x] **Milestone 4 (`plans/04-local-first-sync-engine.md`):** Complete.
- [x] **Milestone 5 (`plans/05-home-and-trance-reader.md`):** Complete (superseded by V2 Card Deck in Milestone 8).
- [x] **Milestone 6 (`plans/06-feed-continuous-stream.md`):** Complete (upgraded to V2 Zero-Chrome Stage 1+2 Deck in Milestone 9).
- [ ] **Milestone 7 (`plans/07-schema-expert-prompts-and-sync.md`):** Execute NEXT (Schema `v4` + `userId` index fix + Industry-Expert/Applied-Science Prompts + `0..4` Question Parser + Sync).
- [ ] **Milestone 8 (`plans/08-tactile-card-deck-and-home-questions.md`):** Execute after Plan 07 (Zero-Chrome 3-Stage Card Deck + Left-Swipe GK + `85%` Stage 2 gate + Sequential Stage 3 Questions + Answer Recorder + Slack Emerald Check Stamp + Scroll-Jump Fix).
- [ ] **Milestone 9 (`plans/09-amber-likes-vault-and-feed-deck.md`):** Execute after Plan 08 (Granular Amber Double-Tap Likes + `Home`-Only Time-Range Vault & LLM Taste Exporter + Zero-Chrome `Feed` Stage 1+2 Deck with Pull-Down `Skip` & Deferred Stage 3 handoff).