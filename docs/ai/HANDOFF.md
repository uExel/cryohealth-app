# HANDOFF — CryoHealth-app — 2026-12-15
Session: mobile-app-audit + open-issue review  Model: claude-sonnet-5-5  Branch: four focused branches (see State)  Goal: audit the app, review issues #1 #2 #3 #5, fix verified bugs  Task: #1 (last-synced criterion)
Prior session archived: docs/ai/sessions/2026-11-30-urdu-rtl-public-path-handoff.md

## State
`main` is at 0ff5ae0 (#14, the two-row app bar, merged). There were no open PRs before this session. Four independent PRs now exist. #15, #16 and #17 carry an identical copy of the first part of this file. This branch (`fix/real-last-synced-time`) adds one table row and the issue review at the bottom, so whichever lands second needs a trivial HANDOFF.md merge: keep both.

| Branch | What it does |
|---|---|
| `fix/alert-window-local-time` | An alert's impact window was printed as raw UTC timestamps (`2026-12-15T08:00:00.000Z – ...`) on the alert detail and the CRITICAL screen. It now shows local time in the app's language and digits (`15 Dec, 13:00 – 19:00`). Month names added to `strings.ts` (English and Urdu). |
| `fix/chw-case-owner` | A queued CHW case had no owner, and sign out only clears the token, so the next health worker to sign in on the same phone pushed the previous worker's cases under their own account. Cases now record their owner (JWT `sub`, schema v6) and only that account pushes them. The home screen's "cases waiting" count shows only the signed-in worker's. |
| `fix/real-last-synced-time` | Issue #1 asks for "last synced" to always be visible. Nothing showed it: the Map tab said "Tiers current as of last sync" but displayed the server data age (live: 30 days old right after a sync), and the Alerts tab showed when the newest alert was issued. Now a persisted time of the last successful lakes+alerts pull is shown on both, "Not synced yet" before the first. |
| `ci/typecheck-lint-test` | Nothing ran `tsc`, lint or Jest in CI. Adds a `ci` workflow (Node 22: `npm ci`, typecheck, lint, `jest --ci`). |

## Done this session
- Audited the whole app by reading the code: API client, auth, sync, WatermelonDB schema and migrations, push notifications, startup and navigation, the alert, home, map, guidance and case screens, and Urdu/RTL. Checked the app's types against the live API (`/lakes`, `/alerts`, `/alerts/:id`, `/protocols`): the shapes match.
- Baseline before any change: `tsc` clean, lint 0 errors (2 warnings), 144 tests in 15 suites passing.
- Each fix has tests. The case-owner bug was reproduced first: two tests failed on the unfixed code and pass now. Totals: window branch 154 tests, case-owner branch 167, both with `tsc` clean and lint clean on the changed files.

## Not done / deferred
- **Nothing was run on a phone or emulator.** There is no Android SDK, Java, `adb` or emulator on this machine, and no Node, so Jest ran under Bun. No screen was looked at. In particular, the v5 to v6 migration was checked only by the schema/migration parity test, not by upgrading a real install, so do that before releasing `fix/chw-case-owner`. `atob` (used to read the token) is present in React Native's Hermes but was not run there.
- **No native build was run.** `ci/typecheck-lint-test` has not run on GitHub yet; its first run on its own PR is the real check (the install step, `expo lint`, and `tsc` without the git-ignored `.expo/` and `expo-env.d.ts`, which I simulated locally and found clean).
- **Found, not fixed (not verified as user-visible, or a product decision):**
  - Sync fetches only page 1 (100 items) of lakes and alerts. The API caps a page at 100. Production has 6 lakes and 12 alerts, so nothing is lost today.
  - `useFonts` in `_layout.tsx` ignores its error, so a font that fails to load would leave a blank app. Unlikely with bundled fonts; not reproduced.
  - Saving a case (`case.tsx`) has no `catch`: a failed local write would fail silently.
  - An alert's checklist ticks (`alert/[id].tsx`) are local state sized to the checklist at first render; if a sync changes the checklist length, new rows will not tick.
  - `@tanstack/react-query` is installed and a `queryClient` exists, but nothing uses it.
  - Production has 11 protocols and none has structured `steps`, so the public Guidance screen shows "not available yet" for every one (by design, see `CLAUDE.md`). That is API data.
  - `docs/ai/` notes and issue #5 describe Guidance as still on mock data; the code reads the `protocols` cache, so #5 looks done but is still open.
- A stale personal-fork branch, `fix/issue-2-push-routing-integration` (12 commits ahead of `main` on an older line from early November, not a PR), touches the same window lines but only re-quotes them; it does not conflict with these PRs.

## Next action
Review and merge the three PRs. Suggested order: `ci/typecheck-lint-test` first (the other two then get checked by it when their branches are updated), then `fix/alert-window-local-time`, then `fix/chw-case-owner` (the schema change; install it over an existing build on a phone first). Then run the on-device checks above.

## Open questions for a human
- Should cases saved before this change (no owner) keep being pushed by whoever signs in? That is what the fix does, so nothing already queued is stranded. The alternative is to hold them, which risks stranding real cases. — blocking: no
- Which Urdu month names does the team want? I used the standard Pakistani names (جنوری ... دسمبر). — blocking: no

## Failed approaches (do not retry)
- Formatting the window with `Intl.DateTimeFormat`: output differs between JS engines, so tests would not match a phone. The formatter uses plain date arithmetic with an injectable offset instead.
- A `jest.mock` factory may only use variables named `mock...`; a test that kept its queue in a plain variable would not run.

## Loops run
- none

## Files touched
This commit: docs/ai/HANDOFF.md. Across the three PRs: src/lib/{format,strings,jwt,sync}.ts, src/lib/db/{schema,migrations}.ts, src/lib/db/models/ChwCaseModel.ts, src/app/critical.tsx, src/app/(tabs)/{alert/[id],case,home}.tsx, tests under src/lib/__tests__, CLAUDE.md (schema version line), .github/workflows/ci.yml.

## Verification status
tests: window branch 154 pass, case-owner branch 167 pass (Jest under Bun, 15 and 17 suites)  tsc: clean on both  lint: clean on the changed files  review: none  qa: not run on a device or emulator (none available); API shapes checked against the live API

## Resume with
/uexel:orient   (then: gh pr list --repo uExel/cryohealth-app --state open)

## Open issue review (2026-12-15, read-only investigation, then one fix)
- **#1 (goal): not met.** No IMCI triage engine exists (Health is a text box plus 4 chips resolving through an empty `COMPLAINT_TO_SLUG`; in public mode every one lands on "no stored protocol"). Urdu is missing on Health, Case, Guidance and Login (`EnglishOnly`). Clinical sign-off is a human process. Fixed here: the "last synced" criterion. Needs a human: triage content, Urdu review, sign-off.
- **#2: code done, device criterion unverified.** Auth, local database, `npm test` (green) and an offline-safe boot path (session from SecureStore, local DB, sync deferred, failures caught) are in. The airplane-mode cold launch on a 2-4 GB phone has not been run by anyone.
- **#3: not started.** No `0001-tier2-llm.md` and no LLM runtime anywhere. Needs a physical 4 GB phone.
- **#5: resolved in code.** `GUIDANCE` is gone; Guidance reads the `protocols` cache. Production has 11 protocols, all with `steps: null`, so public Guidance says "not available yet" by design. Open on content: map the 4 complaints to real slugs, author `steps`, do the Step 8 device check.
- No issue was closed or edited.
