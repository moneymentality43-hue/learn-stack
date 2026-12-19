<execution_report run_id="2026-12-19_23-00-43" repo_name="scroll-novel-learn" repo_id="ec7cfdd4">
  <applied_files>
    (none)
  </applied_files>

  <requested_files>
    <file path="app/globals.css" lines="144">
@import "tailwindcss";

:root,
[data-theme="parchment"] {
  --bg-canvas: #F6F1E7;
  --bg-card: #EFE8D8;
  --text-body: #1F2124;
  --text-muted: #6E6A61;
  --accent-curiosity: #D95D39;
  --accent-mastery: #2E7D5B;
  --accent-like: #F59E0B;
  --border-subtle: #DFD6C3;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme="parchment"]) {
    --bg-canvas: #12141A;
    --bg-card: #1A1D26;
    --text-body: #DED9CE;
    --text-muted: #8A93A2;
    --accent-curiosity: #F59E0B;
    --accent-mastery: #10B981;
    --accent-like: #F59E0B;
    --border-subtle: #272B38;
  }
}

[data-theme="midnight"] {
  --bg-canvas: #12141A;
  --bg-card: #1A1D26;
  --text-body: #DED9CE;
  --text-muted: #8A93A2;
  --accent-curiosity: #F59E0B;
  --accent-mastery: #10B981;
  --accent-like: #F59E0B;
  --border-subtle: #272B38;
}

/* Hide scrollbars globally while preserving smooth native touch/wheel scrolling */
html,
body,
* {
  scrollbar-width: none;
  -ms-overflow-style: none;
}

html::-webkit-scrollbar,
body::-webkit-scrollbar,
*::-webkit-scrollbar {
  display: none;
  width: 0;
  height: 0;
}

body {
  background-color: var(--bg-canvas);
  color: var(--text-body);
  min-height: 100dvh;
  overscroll-behavior-y: none;
  -webkit-font-smoothing: antialiased;
}

/* Evidence-Based Deep-Dive Typography */
.story-reader {
  font-size: clamp(18.5px, 2.2vw, 20px);
  line-height: 1.5;
  max-width: 52ch;
  letter-spacing: 0.015em;
  margin-inline: auto;
  padding-inline: 20px;
}

.story-reader p {
  margin-bottom: 1.15em;
}

.story-reader h3 {
  font-family: var(--font-heading), sans-serif;
  font-weight: 800;
  font-size: 1.22rem;
  line-height: 1.3;
  margin-top: 2.2em;
  margin-bottom: 0.6em;
  padding-left: 0.65rem;
  border-left: 3px solid var(--accent-curiosity);
}

/* Tactile Card Deck, Emerald Stamp & Amber Like Micro-Animations */
.card-touch-surface {
  touch-action: manipulation;
}

@keyframes emeraldStampPop {
  0% {
    transform: scale(0.6);
    opacity: 0;
  }
  65% {
    transform: scale(1.14);
    opacity: 1;
  }
  100% {
    transform: scale(1);
    opacity: 1;
  }
}

@keyframes amberLikeBurst {
  0% {
    transform: scale(0.55) translateY(4px);
    opacity: 0;
  }
  50% {
    transform: scale(1.18) translateY(-2px);
    opacity: 1;
  }
  100% {
    transform: scale(1) translateY(0);
    opacity: 1;
  }
}

@keyframes cardDealIn {
  0% {
    transform: translate3d(22px, 0, 0);
    opacity: 0.25;
  }
  100% {
    transform: translate3d(0, 0, 0);
    opacity: 1;
  }
}

.animate-emerald-stamp {
  animation: emeraldStampPop 320ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

.animate-amber-burst {
  animation: amberLikeBurst 340ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

.animate-card-deal {
  animation: cardDealIn 240ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
}
    </file>
  </requested_files>
</execution_report>
