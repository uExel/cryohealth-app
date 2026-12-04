# HANDOFF — CryoHealth-app — 2026-11-30
Session: app-bar-two-rows  Model: claude-sonnet-5-5  Branch: fix/app-bar-two-rows  Goal: v1 UI audit, PR B (truncated app bar titles)  Task: none (no GitHub issue; found by a real-device audit)
Prior session archived: docs/ai/sessions/2026-11-30-dark-mode-contrast-handoff.md

## State
This branch is PR B of the v1 UI fixes found on a real phone (OPPO A11k, 360 dp). It is based on main at
f3a2c8f, which already holds PR A (dark-mode contrast, status bar, bottom inset, #13).

The app bar titles and subtitles were cut at 360 dp ("CryoHea…", "Health a…", "Guidance" subtitle,
"GILGIT-BALT…", "New c…"). The bar was one fixed-height row, so the title column got about 83 to 101 dp
after the logo, settings, language and SOS buttons. The bar is now a column of two parts.

1. An action row, at least `size.appBar` (56) high. The logo or back button sits at the start. Settings,
   the language toggle (`اردو` / `EN`) and SOS sit at the end edge, so the row mirrors in Urdu.
2. A full-width title band below it. The title and subtitle wrap and carry no `numberOfLines` or
   `ellipsizeMode`. A 2 px rule runs under both.

`AppBar` and `Chromed` keep their props, so no call site changed. `theme.ts` is untouched.
`size.appBar` keeps its value and now means the action row's minimum height. The language button uses
`minWidth` and `minHeight` of 44 instead of a fixed 44 square, so it grows with its label at large font scale.

## Done this session
- `src/design/styles.ts`: dated `note 2026-11-30` and `appbar:` markers. `appBar` lost `height`,
  `flexDirection`, `alignItems` and `gap`. New `appBarActions`, `appBarEnd`, `appBarLang`, `appBarTitleBand`.
- `src/components/chrome.tsx`: `AppBar` body rebuilt as above. The `minWidth: 0` wrapper and its comment
  are gone, and the safe-area comment no longer says "fixed-height row".
- `src/components/__tests__/app-bar.test.tsx`: new, 31 tests. English and Urdu, with and without back, over
  the real strings of Home, Alerts, Health, New case, Guidance and Settings plus a 120 and a 252 character
  subtitle. It checks no `numberOfLines` or `ellipsizeMode`, no `height` or `maxHeight` above the title, the
  title never in a row, no button in the title band, all four buttons in the action row, the language label,
  the language button's minimum sizes, Nastaliq leading, and an action row width budget at 360 dp for font
  scale 1.0 and 2.0. The SOS label width in that budget is an estimate.
- `docs/design/DESIGN_SYSTEM.md`: the AppBar text rewritten. It now names the settings button. This file is
  binding, so it needs the owner's sign-off.
- Mutation checks, each restored afterwards: `numberOfLines={1}` back on the title (4 tests fail), `height` back
  on `appBar` (4 fail), `minWidth` removed from `appBarLang` (4 fail).

## Not done / deferred
- NOT run on a device or emulator. Real glyph widths, wrapping, Nastaliq clipping and font scale are
  unverified. Jest has no layout engine.
- Manual check wanted before merge. On a 360 dp phone at font scale 1.0, 1.3 and 2.0, open Home, Alerts,
  Health, New case, Guidance and Settings in English and Urdu, and one screen with a 300 character data
  subtitle.
- The bar is taller now, about +44 dp in English and +76 dp in Urdu with a subtitle (estimates). A very long
  data subtitle (`protocol.title`, `downstreamSummary`) makes it taller still. A 3 line cap on the subtitle
  was considered and not taken, because it would truncate.
- The hard-coded English titles on Health, Case and Guidance stay as they are, and use Nastaliq line heights
  in Urdu.
- Other audit items (N1 raw timestamps, M1, M2, M6) are separate PRs.

## Next action
Install a build of this branch on a 360 dp phone and run the manual check above, then take the DESIGN_SYSTEM.md
change to the owner.

## Open questions for a human
- Does the owner accept the DESIGN_SYSTEM.md AppBar rewrite (two parts, wrapping title band)? — blocking: for merge
- Should a data-driven subtitle be capped at 3 lines? Not capped now, to avoid truncation. — non-blocking

## Failed approaches (do not retry)
- none this session

## Loops run
- none

## Files touched
src/design/styles.ts, src/components/chrome.tsx, src/components/__tests__/app-bar.test.tsx,
docs/design/DESIGN_SYSTEM.md, docs/ai/HANDOFF.md, docs/ai/sessions/2026-11-30-dark-mode-contrast-handoff.md

## Verification status
tests: `npm test` 16 suites, 175 tests pass (baseline 15 suites, 144 tests); `rtl.test.ts` and `contrast.test.ts` unchanged and passing
review: `tsc --noEmit` 0 errors; `expo lint` 0 errors (the 1 existing `src/design/styles.ts` warning remains)
qa: not run on a device or emulator

## Resume with
/uexel:orient   (then: device check of PR B, or the next audit item)
