# Plan 02: Custom JWT Auth Screens, Session Bypass & 3-Tab Mobile Shell

## Goal
**Execution Order: Milestone 2 of 6 (Depends On: Plan 01).**
Build the Intro & Sign-In/Sign-Up flow supporting `username` or `email` + `password`, `<0.3s` logged-in bypass into the last active tab, the auto-hiding `Plan | Home | Feed` bottom navigation shell, and the global Reader Preferences drawer.

## Use Cases
- [ ] UC-1: Logged-out users see the branded Intro Screen (`ScrollNovel` logo + tagline) with instant toggle between **Sign Up** (`username`, optional `email`, `password`) and **Sign In** (`email or username` + `password`).
- [ ] UC-2: Authenticated users bypass the Intro Screen in `<0.3s`, landing directly on their last active tab (`Home` on first login, or persisted `lastTab` from `Dexie` settings) with a Sign Out option in Settings.
- [ ] UC-3: Persistent mobile-first bottom bar (`Plan | Home | Feed`) switches views cleanly, auto-hides when scrolling downward inside a reader view, and reappears on slight upward scroll.
- [ ] UC-4: Reader Preferences sheet lets users switch Theme (`Parchment`, `Midnight Ink`, `System Auto`), Font (`Literata`, `Merriweather`, `Inter`, `Atkinson Hyperlegible`), and default `Closing Q&A` On/Off, applying immediately to the DOM.

## Edge Cases
- [ ] EC-1: Duplicate `username` or `email` on Sign Up (case-insensitive normalized to lowercase) returns a friendly `409` validation message without leaking stack traces.
- [ ] EC-2: Expired or cleared `scrollnovel_session` cookie smoothly redirects API `401` responses back to the Intro/Auth view without crashing local state.
- [ ] EC-3: Mobile Safari / Chrome dynamic toolbars and home-indicator bars are respected via `100dvh` and `env(safe-area-inset-bottom)` padding on the bottom nav bar.

## Verification Tests (Required Before Checking Off)
- [ ] TEST-1: `npm test` passes API validation & auth handler tests (signup normalization, login via username AND login via email, invalid password rejection, logout cookie clearing).
- [ ] TEST-2: `npx tsc --noEmit` and `npm run build` pass cleanly.
- [ ] TEST-3: Live check: create an account, verify 30-day `httpOnly` cookie + instant reload bypass, switch themes/fonts in Preferences, and verify `Plan | Home | Feed` tab routing.

## Status
- Verified Live: [ ]