# Test evidence register · CommentGuard

Records what was run for the release-gate register in `TESTING_STRATEGY.md` ("Release gate / evidence register"). Only results from the run below are recorded. Nothing here is client acceptance: every reviewer cell is `PENDING` until a named human reviews the row, and the acceptance signatory is still TBD (CG-06).

## Run environment

| Item | Value |
|---|---|
| Commit | `de1a07119a7cced7a2d5bddf1e24e89961d348d1` (branch `feat/pilot-build`) |
| Checkout | Fresh `git clone` into a temporary directory, `npm ci` from `package-lock.json`, `npm run db:generate` |
| OS | Linux 7.0.0-43-generic (developer machine) |
| Node / npm | v22.23.5 / 10.9.9 |
| PostgreSQL | 17.12, disposable cluster on `127.0.0.1:54329`; each suite creates and drops its own databases |
| Browser (E2E) | Playwright 1.65.2, Chromium; production build served by `next start` |
| Environment label | Local test run. Not client staging; staging evidence belongs to `70` |
| Provider mode | `none — no provider` (no external model or platform exists in this build) |
| Fixtures | `synthetic-v1` = `fixtures/seed-comments.synthetic.json` (source `synthetic`, 12 comments); `e2e-invalid` = `fixtures/e2e-invalid.synthetic.json` (source `live-meta`, used only to prove rejection). No real comments, tokens or credentials |

## Suite results (2026-12-05, UTC)

| Command | Started | Result |
|---|---|---|
| `npm run format:check` | 18:27:30Z | PASS |
| `npm run lint` | 18:27:36Z | PASS |
| `npm run typecheck` | 18:27:53Z | PASS |
| `npm test` (unit, Vitest) | 18:28:10Z | PASS — 314 passed, 0 failed |
| `npm run test:integration` (Vitest, real PostgreSQL) | 18:28:15Z | PASS — 208 passed, 0 failed |
| `npm run build` then `npx playwright test` (`test:e2e`) | 18:29:55Z (tests 18:30:25Z) | PASS — 26 passed, 0 failed, 0 flaky, 0 skipped |
| `npm run audit` | 18:31:57Z | PASS — 0 vulnerabilities at moderate or above |
| `scripts/ci/secret-scan.ts`, `unicode-scan.ts`, `forbidden-hosts.ts` | 18:31:58Z | PASS |

No failures occurred in this run, so no failure had to be recorded before a rerun.

## Case register

Each `PASS` names representative proving tests that ran above. Every test whose name carries the case ID passed; the count is given. Unit and integration names are `file :: describe > test`; E2E names are `file :: test`.

| Case ID | Fixture | Environment | Provider mode | Result | Timestamp (UTC) | Proving tests | Reviewer |
|---|---|---|---|---|---|---|---|
| CG-F1-P | synthetic-v1 | local test run | none — no provider | PASS | 2026-12-05 18:28:15Z (integration), 18:30:25Z (E2E) | 11 tests. `tests/integration/seed/seed-import.test.ts :: importSeed service > loads the approved fixture once with source label and stable IDs (CG-F1-P)`; `... > returns the existing comment for a duplicate seed ID and never overwrites its text (CG-F1-P)`; `tests/integration/concurrency/races.test.ts :: racing seed imports (CG-F1-P) > two simultaneous imports of overlapping IDs create each comment once and report it once`; `tests/e2e/f1-seeded-comments.spec.ts :: loads the approved fixture once with source label and stable IDs (CG-F1-P)` | PENDING |
| CG-F1-F | synthetic-v1, e2e-invalid | local test run | none — no provider | PASS | 2026-12-05 18:28:10Z (unit), 18:28:15Z (integration), 18:30:25Z (E2E) | 55 tests. `tests/unit/boundaries.test.ts :: seed fixture limits (CG-F1-F, CG-03) > ...` (limit boundaries); `tests/unit/seed-fixture.test.ts :: parseSeedFixture > rejects a wrong or live source label (CG-F1-F, CG-X-SC2)`; `tests/e2e/f1-invalid-fixture.spec.ts :: shows field errors for an invalid fixture and keeps the loaded list unchanged (CG-F1-F)`; `tests/e2e/f1-seeded-comments.spec.ts :: redirects an anonymous visitor to sign in (CG-F1-F)` | PENDING |
| CG-F2-P | synthetic-v1 | local test run | none — no provider | PASS | 2026-12-05 18:28:15Z (integration), 18:30:25Z (E2E) | 5 tests. `tests/integration/word-list/word-list.test.ts :: saveWordList service > adds, edits and deactivates entries as new versions while old versions stay readable (CG-F2-P)`; `... > creates one version when the same idempotency key is sent twice (CG-F2-P)`; `tests/e2e/f2-word-list.spec.ts :: adds, edits and deactivates entries as new versions (CG-F2-P)` | PENDING |
| CG-F2-F | synthetic-v1 | local test run | none — no provider | PASS | 2026-12-05 18:28:10Z (unit), 18:28:15Z (integration), 18:30:25Z (E2E) | 32 tests. `tests/unit/boundaries.test.ts :: word entry normalisation edge cases (CG-F2-F, CG-04) > ...`; `tests/e2e/f2-word-list.spec.ts :: shows a field error and keeps the list for a duplicate entry (CG-F2-F)`; `... :: tells the moderator to refresh when another tab saved first (CG-F2-F)` | PENDING |
| CG-F3-P | synthetic-v1 | local test run | none — no provider | PASS | 2026-12-05 18:28:10Z (unit), 18:28:15Z (integration), 18:30:25Z (E2E) | 7 tests. `tests/integration/classify/classify.test.ts :: classifyComments service > queues a flagged comment with entries, positions and list version (CG-F3-P)`; `tests/e2e/f3-classify.spec.ts :: flags literal matches with entries, positions and list version (CG-F3-P)`; `tests/e2e/f3-queue.spec.ts :: queues only flagged comments, with matched entries, and keeps unflagged ones out (CG-F3-P)`. Hand-checked examples below | PENDING |
| CG-F3-F | synthetic-v1 | local test run | none — no provider | PASS | 2026-12-05 18:28:10Z (unit), 18:28:15Z (integration), 18:30:25Z (E2E) | 12 tests. `tests/unit/matcher.test.ts :: findMatches (CG-X-MT1) > does not match stems or synonyms (CG-F3-F)`; `... > matches regex metacharacters literally (CG-F3-F)`; `tests/integration/classify/classify.test.ts :: classifyComments service > creates no second row and no state change when run again for the same version (CG-F3-F)`; `... > never hides or decides anything, and the worker cannot run or decide (CG-F3-F)`; `tests/e2e/f3-classify.spec.ts :: tells the moderator to add words when the list is empty (CG-F3-F)` | PENDING |
| CG-F4-P | synthetic-v1 | local test run | none — no provider | PASS | 2026-12-05 18:28:10Z (unit), 18:28:15Z (integration), 18:30:25Z (E2E) | 19 tests. `tests/unit/transitions.test.ts :: applyAction legal transitions (CG-X-ST1, CG-F4-P) > hide / allow / unhide / appeal / uphold / overturn`; `tests/integration/journey/journey.test.ts :: full moderation journey through the services (CG-F1-P … CG-F4-P, CG-X-AU1) > imports, saves a list, classifies, decides, unhides, appeals and resolves with rows and audit at each step`; `tests/e2e/f4-moderation.spec.ts :: hides, unhides and shows the history in order (CG-F4-P)`; `... :: records an appeal and overturns it (CG-F4-P, CG-05)`. Moderation examples below | PENDING |
| CG-F4-F | synthetic-v1 | local test run | none — no provider | PASS | 2026-12-05 18:28:10Z (unit), 18:28:15Z (integration), 18:30:25Z (E2E) | 47 tests. `tests/unit/boundaries.test.ts :: version guard (CG-F4-F) > passes on equal versions and throws a stale error on any mismatch`; `tests/integration/concurrency/resilience.test.ts :: superseded classification (CG-F4-F, CG-X-VR1) > a decision based on a classification superseded by a list edit and re-run returns 409 with state unchanged`; `tests/e2e/f4-moderation.spec.ts :: asks the moderator to refresh after a stale decision (CG-F4-F)` | PENDING |
| CG-X-ST1 | synthetic-v1 | local test run | none — no provider | PASS | 2026-12-05 18:28:10Z (unit), 18:28:15Z (integration) | 110 tests. `tests/unit/comment-state.test.ts :: classification transitions (CG-X-ST1) > ...`; `tests/unit/state-table.test.ts` (every state × action pair); `tests/unit/transitions.test.ts :: applyAction legal transitions (CG-X-ST1, CG-F4-P) > ...` | PENDING |
| CG-X-MT1 | synthetic-v1 | local test run | none — no provider | PASS | 2026-12-05 18:28:10Z (unit) | 34 tests. `tests/unit/matcher.test.ts :: findMatches (CG-X-MT1) > ...`; `tests/unit/matcher-properties.test.ts :: matcher properties over seeded inputs (CG-X-MT1) > records every overlapping occurrence of the same entry (GAP-03)`; `... > finds exactly the occurrences a direct scan finds, overlaps included` | PENDING |
| CG-X-VR1 | synthetic-v1 | local test run | none — no provider | PASS | 2026-12-05 18:28:15Z (integration) | 4 tests. `tests/integration/classify/classify.test.ts :: classifyComments service > keeps the first classification after a list edit and re-runs with the new version (CG-X-VR1)`; `tests/integration/journey/journey.test.ts :: list edit and explicit re-run (CG-X-VR1, CG-F4-F) > keeps both classification versions and rejects a decision made on the old one with 409`; `tests/integration/word-list/word-list.test.ts :: saveWordList service > does not create or change any classification when saved (CG-X-VR1)` | PENDING |
| CG-X-AU1 | synthetic-v1 | local test run | none — no provider | PASS | 2026-12-05 18:28:15Z (integration) | 10 tests. `tests/integration/moderation/moderation.test.ts :: append-only and audit (CG-X-AU1) > refuses to change or delete decisions and audit entries`; `... > audits each decision and appeal with actor and IDs but no reason text`; `tests/integration/schema/constraints.test.ts :: append-only decisions and audit (CG-X-AU1) > rejects UPDATE of a moderation decision`; `tests/integration/concurrency/resilience.test.ts :: audit ordering under an injected clock (CG-X-AU1) > orders entries by timestamp then ID, newest first, even when timestamps tie` | PENDING |
| CG-X-SC1 | synthetic-v1 | local test run | none — no provider | PASS | 2026-12-05 18:28:15Z (integration), 18:30:25Z (E2E) | 40 tests. `tests/integration/permissions/route-guard.test.ts :: authorize (CG-X-SC1) > denies worker ...`; `tests/integration/security/access-matrix.test.ts` (role × route matrix); `tests/integration/security/cross-business.test.ts` (reads and writes on all business-scoped tables); `tests/e2e/security-hostile.spec.ts :: anonymous visitor is sent to sign in from every page and sees no data (CG-X-SC1)` | PENDING |
| CG-X-SC2 | synthetic-v1 | local test run | none — no provider | PASS | 2026-12-05 18:28:10Z (unit), 18:28:15Z (integration), 18:31:58Z (static scans) | 7 tests plus CI scans. `tests/unit/seed-fixture.test.ts :: parseSeedFixture > accepts the repository synthetic fixture (CG-F1-P, CG-X-SC2)`; `tests/integration/security/input-and-payload.test.ts :: logs and outbound traffic (§S3, CG-X-SC2) > no flow opens a connection to any host other than the database`; `... > source contains no social-platform host, token variable or HTTP client call (CG-X-SC2)`; `scripts/ci/forbidden-hosts.ts`, `secret-scan.ts` | PENDING |
| CG-X-OP1 | synthetic-v1, e2e-invalid | local stand-in for staging (not client staging; GAP-04 open) | none — no provider | PARTIAL: staging smoke, restore drill | 2026-12-05 20:03:32Z (smoke), 20:10:59Z (restore drill) | `scripts/ops/staging-smoke.ts`: 22 checks PASS, S20 covered by integration tests; see "Local staging smoke". Restore drill PASS with `scripts/restore-verify.ts` (tested by `tests/integration/ops/restore-verify.test.ts`, 4 tests); see "Local restore drill". Client staging behind HTTPS and a client-run restore not done (no host) | PENDING |
| CG-X-RG1 | — | — | none — no provider | NOT RUN | — | Release-gate audit belongs to `73`; client approvals are not recorded by agents | PENDING |

## Classification evidence (hand-checked)

The expected column was worked out by hand at 2026-12-05 18:32:41Z, before the run, from PILOT_SPEC F3 and GAP-03: trimmed, case-insensitive literal substring matching; zero-based UTF-16 offsets into the stored text, `end` exclusive; every occurrence recorded. The actual column was captured at 18:33:12Z from `importSeedFromFile`, `saveWordList` and `classifyComments` on a fresh test database at the commit above.

Word list version 1, entries as typed: `" Scam "` (stored as `Scam`), `spam`, `free followers`, `धोखा`.

| Comment (synthetic-v1) | Text | List version | Expected flag and matches | Actual flag and matches | Agrees |
|---|---|---|---|---|---|
| c-003 | `These scammers keep posting links` | 1 | flagged; `Scam` [6, 10) | flagged; `Scam` [6, 10); status `queued` | yes |
| c-004 | `Get FREE followers now!!! visit my profile` | 1 | flagged; `free followers` [4, 18) | flagged; `free followers` [4, 18); status `queued` | yes |
| c-007 | `यह उत्पाद धोखा है` | 1 | flagged; `धोखा` [10, 14) (each Devanagari letter and sign is one UTF-16 unit) | flagged; `धोखा` [10, 14); status `queued` | yes |
| c-009 | `free   followers are not real` | 1 | unflagged; no match (three spaces; whitespace is not collapsed) | unflagged; no matches; status `classified` | yes |
| c-012 | `Spamming the comments with sp4m again` | 1 | flagged; `spam` [0, 4) only (`sp4m` is not a match) | flagged; `spam` [0, 4); status `queued` | yes |

## Moderation evidence

Captured at 2026-12-05 from `decide`, `recordAppeal` and `resolveAppeal` on the same test database, after the classification above. Actor is the test moderator label. Reasons are synthetic test strings; the audit trail stores the action, actor, outcome and timestamp but not the reason text.

| Action | Comment | Actor | Reason (synthetic) | Timestamp (UTC) | Result |
|---|---|---|---|---|---|
| hide | c-002 | `moderator:evidence` | `synthetic: matched scam entry` | 2026-12-05 18:33:12.258Z | `hidden_or_allowed`, effective `hidden`; audit `decision.create` success |
| allow | c-005 | `moderator:evidence` | `synthetic: question, not spam` | 2026-12-05 18:33:12.309Z | `hidden_or_allowed`, effective `allowed`; audit `decision.create` success |
| unhide (reversal) | c-002 | `moderator:evidence` | `synthetic: false positive reversed` | 2026-12-05 18:33:12.330Z | `hidden_or_allowed`, effective `allowed`; the earlier hide row is kept; audit `decision.create` success |
| hide (before appeal) | c-003 | `moderator:evidence` | `synthetic: matched scam entry` | 2026-12-05 18:33:12.353Z | effective `hidden` |
| appeal recorded | c-003 | `moderator:evidence` | `synthetic: author says it warns others` | 2026-12-05 18:33:12.376Z | status `appealed`, effective stays `hidden`; audit `appeal.record` success |
| appeal resolved (uphold) | c-003 | `moderator:evidence` | `synthetic: hide stands` | 2026-12-05 18:33:12.398Z | appeal `upheld`, new `hide` decision row, status `hidden_or_allowed`, effective `hidden`; audit `appeal.resolve` success |

An appeal resolved by overturning is proved by `tests/e2e/f4-moderation.spec.ts :: records an appeal and overturns it (CG-F4-P, CG-05)` and the integration journey test.

## Local staging smoke (CG-X-OP1, staging half)

**Label: local.** A production build served by `next start` on the developer machine, with a disposable PostgreSQL database. This is a stand-in, not client staging: no client host or HTTPS exists (GAP-04 open), so HSTS and HTTPS cookies were not exercised on a real origin. Procedure: `docs/operations/STAGING_AND_RELEASE.md`.

| Item | Value |
|---|---|
| Release | commit `e0c8a00` (`feat/pilot-build`), package `0.1.0`, Node v22.23.5; `npm run build` at 2026-12-05 20:02:11Z (app code identical to the smoke run) |
| Database | PostgreSQL 17.12, fresh database `cg_staging` on `127.0.0.1:54329` |
| Backup before migration | `pg_dump -Fc` at 20:03:21Z, exit 0 |
| Migrations applied | `20261205000000_init`, `20261205000100_moderator_session` at 20:03:21Z; `prisma migrate status`: up to date |
| Moderator | created with `npm run create-moderator` (password from stdin, not echoed) for a new synthetic business |
| Instances | app on `http://localhost:3300`; second instance on `:3301` with `SEED_FIXTURE_PATH=fixtures/e2e-invalid.synthetic.json` for S09; same database |
| Seed | fixture `synthetic-v1`, 12 comments, source `synthetic` |
| Word list | version 1: `scam`, `spam`, `free followers`, `धोखा` |
| Classification | word-list version 1: 7 flagged, 5 unflagged, 0 failed |
| Smoke run | `npx tsx scripts/ops/staging-smoke.ts` at 2026-12-05 20:03:32Z, exit 0: 24 checks, 22 PASS, 1 INFO, 0 FAIL |
| Before deploy | the same script against the empty target at 20:01:42Z: exit 1, 20 FAIL (nothing listening) |

| Check | Result | Detail |
|---|---|---|
| S01 liveness, S02 readiness | PASS | `/api/health/live` 200; `/api/health/ready` 200 `ready`, `cache-control: no-store` |
| S03 security headers | PASS | nonce CSP with `strict-dynamic`, `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: no-referrer`. HSTS not expected on an http origin (local only) |
| S04 anonymous | PASS | API 401; `/queue` redirects to sign-in (307) |
| S05 sign-in cookie | PASS | `HttpOnly`, `Secure`, `SameSite` set |
| S06 missing CSRF | PASS | 403 |
| S07 other business (cross-brand) | PASS | 403 |
| S08 starting state | PASS | 0 comments |
| S09 invalid seed | PASS | 422 with 3 field errors; 0 comments stored |
| S10 seed load, S11 reload | PASS | 12 created; second load created 0, existing 12 |
| S12 empty word list | PASS | `no_active_entries`, 0 processed, no comment changed status |
| S13 duplicate entry | PASS | 422 on `entries.1.value` |
| S14 list save | PASS | version 1, 4 entries |
| S15 flags | PASS | exactly c-002, c-003, c-004, c-005, c-007, c-010, c-012 |
| S16 hand-checked positions | PASS | c-002 `scam` [0, 4); c-003 `scam` [6, 10); c-007 `धोखा` [10, 14) — worked out by hand beforehand and hard-coded in the script; each span's text was also compared with its entry |
| S17 unflagged not queued | PASS | 5 unflagged comments `classified` with no matches (no-match example c-006) |
| S18 hide, S19 stale decision | PASS | hide recorded, effective `hidden`; stale `unhide` 409 and last decision unchanged |
| S20 worker cannot decide | INFO | no worker sign-in exists; proved by `tests/integration/permissions/route-guard.test.ts` (CG-X-SC1 row) |
| S21 audit | PASS | `auth.login`, `seed.import`, `wordlist.save`, `classification.run`, `classification.create`, `decision.create`, `access.denied` present |
| S22 wording | PASS | "not connected to Meta" notice present; no "published", "synced" or "removed from Facebook/Instagram" |
| S23 sign-out | PASS | old cookie gets 401 after logout |
| S24 server log | PASS | 7 log lines; none of the 12 comment texts, 12 author labels, the multi-word and Devanagari entries, or the smoke password present. The only JSON lines were two `access denied` warnings with request ID, code and action |

No social-platform request: both server processes ran with a Node preload that recorded every outbound socket connection and DNS lookup. The capture for the whole smoke window holds 6 connections, all to `127.0.0.1:54329` (the database), and no DNS lookup. A self-test of the same preload recorded a `fetch` call's connection and DNS lookup, so the hook does see HTTP clients. Next.js telemetry was left at its default for this run and made no connection from `next start`.

## Local restore drill (CG-X-OP1, restore half)

**Label: local.** Run by the build agent (an AI), not by the client's technical contact, on the disposable PostgreSQL cluster. The source was the local staging database after the smoke above (synthetic data only). Procedure: `docs/operations/RUNBOOK.md`, "Restore into an isolated database".

| Step | Command | Result |
|---|---|---|
| Tools | `pg_dump` / `pg_restore` 17.12; server 17.12; commit `eb2fc7d` | — |
| 1 Backup | `pg_dump -Fc -d cg_staging -f cg_staging-drill-20261205T201059Z.dump` | exit 0, 0.21 s, 40,916 bytes, 88 table-of-contents entries |
| 2 Isolated database | `createdb cg_restore_drill` equivalent; public tables before restore | 0 |
| 3 Restore | `pg_restore --no-owner --exit-on-error -d cg_restore_drill <dump>` | exit 0, 1.29 s |
| 4 Verify | `RESTORE_DATABASE_URL=<restored> npx tsx scripts/restore-verify.ts` | exit 0, 1.42 s; all 8 checks PASS: migrations `20261205000000_init`, `20261205000100_moderator_session`; 9 unique keys; both append-only triggers enabled; 8 foreign keys; 0 orphaned decisions or classifications; 0 version mismatches |
| 4b Compare | same command on the source | counts identical |
| 5 Trace by ID | `--trace-comment <c-002 id>` on source and restore | identical output (below) |
| 6 Behaviour | `UPDATE "ModerationDecision"` on the restore | refused: "ModerationDecision is append-only" |
| 7 App on restore | `next start` with `DATABASE_URL` = restore | readiness 200 `ready`; sign-in 200; 12 comments listed |

Counts on the restored database: Business 1, Moderator 1, Comment 12, WordList 1, WordEntry 4, Classification 12, ModerationDecision 1, Appeal 0, AuditEntry 24, IdempotencyKey 2, Session 1.

By-ID check (IDs, versions and statuses only):

| Record | ID | Detail |
|---|---|---|
| Seed comment | `1a06076d-4187-4dac-b0e0-3de3550aabf9` | `c-002`, source `synthetic`, status `hidden_or_allowed` |
| Word list | `0be230e7-b432-466d-b49c-914dfb9e6f4d` | version 1, `active`, 4 entries |
| Classification | `0618b575-17a5-4f04-86c3-719fc5da1443` | word-list version 1, `flagged`, 1 match |
| Moderation decision | `30691f49-9d84-464f-aa2e-b95e835f6e7b` | `hide`, based on the classification above, no appeal |
| Audit actions on the comment | — | `classification.create`, `decision.create` |

Drill window 2026-12-05 20:10:59Z to 20:11:07Z (about 8 s end to end, including both verify runs). Not exercised: backup encryption and off-host storage (client-supplied), and a restore by the client's technical contact on client infrastructure. The script's own tests passed on a consistent database and failed as expected on a database with a decision pointing at a missing classification and on one missing an append-only trigger (`tests/integration/ops/restore-verify.test.ts`).

## Handover evidence

| Item | Status |
|---|---|
| Accepted limitations | NOT RECORDED — `KNOWN_LIMITATIONS.md` is written at `72`; client acceptance is a human step |
| Retention owner | NOT RECORDED — retention values are placeholders (CG-06) |
| Client signatory | NOT RECORDED — TBD (CG-06) |

## Reviewer sign-off owed

A named human reviewer must check each `PASS` row against the run output, repeat or confirm the hand-checked examples, and add their name and date in the reviewer column. Agents do not fill in reviewer names.
