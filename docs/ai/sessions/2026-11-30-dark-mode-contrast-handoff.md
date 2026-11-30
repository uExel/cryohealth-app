# HANDOFF — CryoHealth-app — 2026-11-30
Session: dark-mode-contrast-and-system-bars  Model: claude-sonnet-5-5  Branch: fix/dark-mode-contrast-and-system-bars  Goal: v1 UI audit, PR A (items C2, N3, N2)  Task: none (no GitHub issue; found by a real-device audit)
Prior session archived: docs/ai/sessions/2026-11-30-urdu-rtl-public-path-handoff.md

## State
PR #12 (Urdu and right-to-left for the public hazard path) is merged to main as 67a83cc. #1 stays open.
This branch is PR A of the v1 UI fixes found on a real phone (OPPO A11k, 360 dp). It fixes three things.

1. Dark-mode contrast (C2). Text on the critical fill and on the accent fill is now `onTier` / `onAccent`
   instead of a fixed white. In the dark theme those are dark ink: white was 2.81:1 on the critical
   fill (SOS button, tab badge, critical badge, critical screen) and 2.65:1 on the accent fill
   (primary buttons, syncing banner, checkbox tick, toggle knob). Dark `onAccent` changed from
   `#ffffff` to `#0d151a` (6.97:1). The light theme is unchanged. Secondary text on the critical
   screen is now 0.9 opaque, which stays above 4.5:1 in both themes.
2. System bars (N3). The status bar follows the app theme (`ThemedStatusBar`, `design/system-bars.ts`)
   instead of `auto`, the splash forces light icons (it is dark blue in both themes), and the critical
   screen sets icons to match its text. A theme pinned in Settings is also pushed to the system with
   `Appearance.setColorScheme`, so the phone's own bars follow it.
3. Bottom inset (N2). `BareScreen` (welcome, permission, battery, login), the splash and the critical
   screen keep their last row above the Android navigation bar.

## Done this session
- `src/design/theme.ts`, `styles.ts`: dated `contrast:` notes where a fixed white became a token.
- `src/components/ui.tsx`, `chrome.tsx`: icons use `onTier` / `onAccent`; `BareScreen` adds the bottom inset.
- `src/app/critical.tsx`, `index.tsx`, `_layout.tsx`, `src/state/app.tsx`: as above.
- Tests: 144 tests in 15 suites (was 124 in 12). `contrast.test.ts` checks the real theme tokens in both
  themes and fails on a fixed white in `styles.ts`, `ui.tsx`, `chrome.tsx` or `critical.tsx`.
  `system-bars.test.ts` and `bare-screen.test.tsx` cover the status bar mapping and the bottom inset.
  Each was mutation-checked: dark `onAccent` back to white (3 fail), a fixed white back in a style
  (1 fails), `BareScreen` without the inset (2 fail).

## Not done / deferred
- NOT run on a device. The phone has an older build installed, so none of this is seen on screen yet.
  To check on a phone, in light and dark: the SOS button and tab badge, primary buttons and the syncing
  banner, the critical screen (open it with `cryohealth:///critical`), the status bar clock and battery
  on every screen, and that the splash text and the critical screen's buttons clear the navigation bar.
- Whether `Appearance.setColorScheme` also turns the Android navigation bar icons dark or light is
  unverified. If the bar stays light grey under a dark app, add `expo-navigation-bar` (a new dependency).
- The splash and the critical screen's inset have no automated test (they need the database and router).
- PR B (compact header language toggle `اردو` / `EN` plus a `minHeight` app bar, to fix the truncated
  titles) and the other audit items (N1 raw timestamps, M1, M2, M6) are separate PRs.

## Next action
Build and install this branch on a phone and run the checks above, then PR B.

## Open questions for a human
- Is a device build of this branch wanted on the OPPO test phone? It replaces the installed app. — blocking: for device checks

## Failed approaches (do not retry)
- none this session

## Loops run
- none

## Files touched
src/design/{theme,styles,system-bars}.ts, src/components/{ui,chrome}.tsx, src/app/{_layout,index,critical}.tsx,
src/state/app.tsx, tests under src/design/__tests__ and src/components/__tests__, docs/ai/HANDOFF.md,
docs/ai/sessions/2026-11-30-urdu-rtl-public-path-handoff.md

## Verification status
tests: `npm test` 15 suites, 144 tests pass
review: `tsc --noEmit` 0 errors; `expo lint` 0 errors (the 1 existing `src/design/styles.ts` warning remains)
qa: not run on a device or emulator

## Resume with
/uexel:orient   (then: device check of PR A, or PR B)
