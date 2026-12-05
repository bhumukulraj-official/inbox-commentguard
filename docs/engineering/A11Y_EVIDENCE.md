# Accessibility evidence · CommentGuard

Records the accessibility and responsive checks from prompt `56` against WCAG 2.2 AA (`02-STANDARDS.md` §S4). Only checks that ran are recorded. This is not an accessibility conformance claim: automated tools find only part of the issues, and the manual rows below are still to be done by a named human. Every reviewer cell is `PENDING`.

## Run environment

| Item | Value |
|---|---|
| Code under test | Branch `feat/pilot-build` at `77e23d2` plus the stage-56 fixes below (committed with this file) |
| OS | Linux 7.0.0-43-generic (developer machine) |
| Node | v22.23.5 |
| Browser | Playwright 1.65.2, Chromium (Desktop Chrome profile); production build served by `next start` on ports 3100 and 3101 |
| axe | `@axe-core/playwright` 4.14.1 with axe-core 4.14.1, tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa` |
| Database | Disposable PostgreSQL 17 cluster on `127.0.0.1:54329`, database `cg_e2e` reset before each test |
| Fixtures | `fixtures/seed-comments.synthetic.json` (12 synthetic comments, including Devanagari `c-007`); `fixtures/e2e-invalid.synthetic.json`; layout comments inserted by `tests/e2e/a11y-reflow.spec.ts` (99-character unbroken author label, 1,204-character unbroken comment, Arabic right-to-left author and text, a URL of about 500 characters). All synthetic |
| Environment label | Local test run. Not client staging and not a real device |
| Date | 2026-12-05 (UTC) |

## Defects found and fixed

| ID | Screen | Defect | WCAG | Fix | Regression test |
|---|---|---|---|---|---|
| A11Y-1 | Review queue (all three views) | Every card's decision buttons had the same accessible name ("Hide in preview", "Allow", and so on), so a screen-reader user listing buttons could not tell which comment a button acts on | 2.4.6, 4.1.2 | Each button is named by its own text followed by the card heading (`aria-labelledby` = button, heading). Example: "Hide in preview Synthetic User 02 · 1 Nov 2026, 09:05 UTC". The visible text still starts the name (2.5.3) | `tests/e2e/a11y-states.spec.ts :: each decision button's accessible name identifies its comment` (failed before the fix: name was "Hide in preview") |
| A11Y-2 | Comments table, audit table, queue cards | A long unbroken author label overflowed its table cell at 320 px, so part of it could only be read by scrolling inside the table | 1.4.10 | Table cells and card headings wrap long words (`overflow-wrap: anywhere`), as comment text already did | `tests/e2e/a11y-reflow.spec.ts :: long unbroken, Devanagari and right-to-left comments keep the layout intact at 320 px and 200% zoom (S4)` (failed before the fix on `td[data-label="Author"]`) |

No serious or critical axe violation is open.

## axe-core results by screen and state

Counts are violation nodes by impact. Command: a one-off Playwright script that ran the same `AxeBuilder` call as the committed tests on each state in turn (not committed; the committed tests assert zero serious and critical on the same states). Run 2026-12-05 19:00Z.

| Screen | State | Critical | Serious | Moderate | Minor | Rules passed | Reviewer |
|---|---|---|---|---|---|---|---|
| `/` | signed out | 0 | 0 | 0 | 0 | 17 | PENDING |
| `/login` | empty form | 0 | 0 | 0 | 0 | 23 | PENDING |
| `/login` | error (wrong password) | 0 | 0 | 0 | 0 | 23 | PENDING |
| `/comments` | empty | 0 | 0 | 0 | 0 | 22 | PENDING |
| `/word-list` | empty | 0 | 0 | 0 | 0 | 25 | PENDING |
| `/queue?view=queued` | empty | 0 | 0 | 0 | 0 | 21 | PENDING |
| `/queue?view=decided` | empty | 0 | 0 | 0 | 0 | 21 | PENDING |
| `/queue?view=appealed` | empty | 0 | 0 | 0 | 0 | 21 | PENDING |
| `/audit` | empty | 0 | 0 | 0 | 0 | 24 | PENDING |
| `/word-list` | error (duplicate entry) | 0 | 0 | 0 | 0 | 26 | PENDING |
| `/comments` on port 3101 | error (invalid fixture) | 0 | 0 | 0 | 0 | 22 | PENDING |
| `/queue` | error (reason missing) | 0 | 0 | 0 | 0 | 25 | PENDING |
| `/queue` | after a decision (status message) | 0 | 0 | 0 | 0 | 25 | PENDING |
| `/comments` | populated, 1280 px and 320 px | 0 | 0 | 0 | 0 | 24 | PENDING |
| `/word-list` | populated, 1280 px and 320 px | 0 | 0 | 0 | 0 | 28 | PENDING |
| `/queue?view=queued` | populated, 1280 px and 320 px | 0 | 0 | 0 | 0 | 25 | PENDING |
| `/queue?view=decided` | populated (decided card present in the committed test; empty in the counting run because its card had been appealed), 1280 px and 320 px | 0 | 0 | 0 | 0 | 21 | PENDING |
| `/queue?view=appealed` | populated, 1280 px and 320 px | 0 | 0 | 0 | 0 | 26 | PENDING |
| `/audit` | populated, 1280 px and 320 px | 0 | 0 | 0 | 0 | 24 | PENDING |
| `/word-list` | conflict (another tab saved first) | 0 | 0 | 0 | 0 | 28 | PENDING |
| `/queue` | conflict (stale decision), 1280 px and 320 px | 0 | 0 | 0 | 0 | 25 | PENDING |

Not covered by axe: the comments loading screen (shown only while the page streams) and the classification error message (needs a database failure mid-request; the integration suite covers the behaviour, not the rendering).

## Checks by method

| Screen | State | Tool or method | Result | Command | Date | Reviewer |
|---|---|---|---|---|---|---|
| All key screens | empty, populated, error, conflict | axe-core, 0 serious or critical | PASS | `npx playwright test tests/e2e/a11y.spec.ts tests/e2e/a11y-states.spec.ts` | 2026-12-05 | PENDING |
| All key screens and login | populated, 320 px | No horizontal page scroll; every visible control at least 24×24 px | PASS | `npx playwright test tests/e2e/a11y.spec.ts` | 2026-12-05 | PENDING |
| All key screens and login | 200% zoom (1280×800 at 200%, emulated as a 640×400 viewport) | No horizontal page scroll; no text wider than its box; every Tab stop has a visible 3 px ring, is on screen and is not covered | PASS | `npx playwright test tests/e2e/a11y-reflow.spec.ts` | 2026-12-05 | PENDING |
| Comments, queue (queued and decided), audit | long unbroken, Devanagari and right-to-left text, 320 px and 200% zoom | No horizontal page scroll; no clipped cell or heading; Devanagari match `धोखा` and the `scam` match inside Arabic text are highlighted | PASS after A11Y-2 fix | `npx playwright test tests/e2e/a11y-reflow.spec.ts` | 2026-12-05 | PENDING |
| Login, all key screens | populated, error and status messages | Contrast from computed styles (WCAG formula), text at least 4.5:1. Lowest measured: 6.47:1 (white on the red "Hide in preview" button); notices, hints, status and error text, table status cells, highlighted matches and links all at least 6.70:1 | PASS | `npx playwright test tests/e2e/a11y-visual.spec.ts` | 2026-12-05 | PENDING |
| Login, all key screens | every Tab stop | Focus ring against the background behind it, at least 3:1. Measured 6.70:1 at every stop (10 to 21 stops per screen) | PASS | `npx playwright test tests/e2e/a11y-visual.spec.ts` | 2026-12-05 | PENDING |
| Word list | disabled "Save as new version" button | Contrast measured for the record: 2.56:1. Exempt under WCAG 1.4.3 (inactive control). It is disabled until the draft has unsaved changes | INFORMATIONAL | `npx playwright test tests/e2e/a11y-visual.spec.ts` | 2026-12-05 | PENDING |
| Status words | all | Comment states are words in text ("Waiting for review", "Hidden in preview", "Allowed in preview", "Appealed — hidden while under review", "Queued for review", "Flagged (list v1)"), never colour only. Highlighted matches are also listed as text under the comment | PASS (code read and the queue and comments tests above) | — | 2026-12-05 | PENDING |
| Login and all key screens | `prefers-reduced-motion: reduce` | No element has a transition or animation longer than 1 ms and no smooth scrolling | PASS. The app has no motion at all today, so the check guards future changes | `npx playwright test tests/e2e/a11y-visual.spec.ts` | 2026-12-05 | PENDING |
| Review queue | each decision | Live-region text is exactly "&lt;author label&gt;: &lt;outcome&gt; Nothing was changed on Meta.", at most 120 characters, and never contains comment text (hide, record appeal, uphold, unhide checked) | PASS | `npx playwright test tests/e2e/a11y-states.spec.ts` | 2026-12-05 | PENDING |
| Review queue | each card | Every decision button's accessible name contains the card's author label | PASS after A11Y-1 fix | `npx playwright test tests/e2e/a11y-states.spec.ts` | 2026-12-05 | PENDING |
| Login | password field | Paste allowed; `autocomplete` set to `username` and `current-password`; no cognitive test | PASS | `npx playwright test tests/e2e/a11y.spec.ts` | 2026-12-05 | PENDING |
| All signed-in screens | first Tab | Skip link is the first stop and moves focus to `main` | PASS | `npx playwright test tests/e2e/a11y.spec.ts` | 2026-12-05 | PENDING |

The contrast, reduced-motion and reflow tests were checked against deliberate breaks in a throwaway build (focus ring set to `#d1d5db`, a 200 ms button transition with the reduced-motion rule removed): the ring and motion tests failed as expected, and the stylesheet was restored before committing.

## Keyboard-only pass (automated)

`tests/e2e/a11y.spec.ts :: signs in, loads the seed, edits the list, classifies, hides and appeals by keyboard` uses only Tab, typing and Enter. Each step and what it checks:

| Step | Keys | Expected and observed |
|---|---|---|
| 1. Sign in | Tab to "Email", type, Tab, type password, Enter | Lands on `/comments` |
| 2. Load seed | Tab to "Load seed fixture", Enter | Status says "Loaded 12" |
| 3. Open word list | Tab to "Word list", Enter | On `/word-list` |
| 4. Add an entry | Tab to "New entry (word or phrase)", type `scam`, Enter | Entry added to the draft |
| 5. Save | Tab to "Save as new version", Enter | Status says "Saved version 1" |
| 6. Classify | Tab to "Comments", Enter; Tab to "Classify new comments", Enter | Status says "3 flagged" |
| 7. Open queue | Tab to "Review queue", Enter | On `/queue` |
| 8. Hide | Tab to the first "Reason" field, type, Tab to "Hide in preview", Enter | Status says "Hidden in this preview" and receives focus |
| 9. Appeal | Tab to "Decided", Enter; Tab to "Reason", type; Tab to "Record appeal", Enter | Status says "Appeal recorded" |

The same journey passes after the A11Y-1 fix: the test reads each control's visible text, which did not change.

## Manual checks (not automated, still to do)

| Check | Why it cannot be automated here | Result | Reviewer |
|---|---|---|---|
| A human repeats the keyboard journey above in a real browser, including Shift+Tab, Space on buttons and checkboxes, and opening the history disclosure | Needs human judgement of focus order and visibility | NOT RUN | PENDING |
| Screen-reader pass (for example NVDA with Firefox, or TalkBack on Android) of the queue: button names, the status announcement after a decision, the stale-decision alert | No screen reader in this environment | NOT RUN | PENDING |
| Real low-end Android phone on a slow network: comments and queue pages readable and usable, no layout shift | No device in this environment; emulated widths only | NOT RUN | PENDING |
| Real 200% and 400% browser zoom (not an emulated viewport) and text-only zoom | The emulated viewport covers layout reflow, not text-only scaling | NOT RUN | PENDING |
| Windows high-contrast (forced colours) mode | Not emulated in these tests | NOT RUN | PENDING |

## Suite results for this stage

| Command | Result |
|---|---|
| `npm run format:check` | PASS |
| `npm run lint` | PASS |
| `npm run typecheck` | PASS |
| `npm test` | PASS — 314 passed |
| `npm run test:integration` | PASS — 208 passed |
| `npm run build` then `npx playwright test` | PASS — 37 passed (26 existing, 11 new), 0 failed, 0 skipped |
| `npm run audit` | PASS — 0 vulnerabilities |
| `scripts/ci/secret-scan.ts`, `unicode-scan.ts`, `forbidden-hosts.ts` | PASS |

An earlier full E2E run in this stage had 4 timeouts (sign-in and classification still pending after 5 s) while the 4-core machine was at load average 9 to 10 with the editor busy. The same 4 tests passed when rerun alone, and the full suite then passed twice in a row. Recorded here rather than hidden; no test was changed to pass.
