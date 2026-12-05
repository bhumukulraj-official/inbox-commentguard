# PROGRESS — CommentGuard prompt suite

Build agents update this ledger at the end of every stage. Statuses: `NOT STARTED`, `IN PROGRESS`, `DONE`, `BLOCKED`. Case statuses: `NOT RUN`, `PASS`, `FAIL`. Never write `PASS` without a recorded run in `docs/engineering/TEST_EVIDENCE.md`.

## Prompts

| Prompt | Stage | Status | Commit / PR | Notes |
|---|---|---|---|---|
| 10-discovery-spec-lock | Start | DONE | | SPEC-LOCK written; owner approved defaults 2026-12-05 |
| 11-plan | Start | DONE | | PLAN approved by bhumukulraj 2026-12-05 |
| 12-scaffold | Start | DONE | | 8 scripts green; effect override 3.22.6 for prisma CLI advisory; .cursorignore blocked by workspace permissions (human task) |
| 13-ci-guardrails | Start | DONE | | workflow + 6 checks; actions SHA-pinned; branch protection is a human task |
| 14-data-model | Start | DONE | | schema + init migration (CHECKs, partial uniques, append-only triggers); 17 constraint tests; seed idempotent |
| 15-auth-permissions | Start | DONE | | custom DB sessions + Argon2id (GAP-01); permission table; route guard; CSRF; rate limit; create-moderator; mutation-checked |
| 16-cross-cutting-foundations | Start | DONE | | clock, version guard, pagination cap, idempotency helper, health routes, nonce CSP proxy, redaction; 71 unit/78 integration/2 e2e green; mutations caught |
| 20-feature-F1 | Build | DONE | | CG-F1-P, CG-F1-F, CG-X-SC2 (labelled seed): parseSeedFixture, importSeed (one transaction, natural-key idempotent, audited), /api/seed, /api/comments, /comments page with empty/loading/error states; 94 unit, 93 integration, 6 e2e |
| 21-feature-F2 | Build | DONE | | CG-F2-P, CG-F2-F, CG-X-VR1 support: normaliseEntry/validateEntrySet, saveWordList (new version per save, superseded kept, 409 stale, idempotent, audited, never classifies), /api/word-list, /word-list editor + history; 105 unit, 108 integration, 9 e2e |
| 22-feature-F3 | Build | DONE | | CG-F3-P, CG-F3-F, CG-X-MT1, CG-X-VR1, CG-X-ST1 (received/classified/queued): findMatches (no regex, length-preserving fold, overlaps), statusAfterClassification, classifyComments (per-comment tx as worker, idempotent per version, failures isolated), /api/classify, highlight from offsets; matcher mutations caught |
| 23-feature-F4 | Build | DONE | | CG-F4-P, CG-F4-F, CG-X-ST1, CG-X-AU1: applyAction transition table, decide/recordAppeal/resolveAppeal (row lock, classification + last-decision guard -> 409, idempotent, append-only, audited), /api/decisions, /api/appeals, /queue (3 views, history), /audit; no outbound HTTP; 177 unit, 149 integration, 15 e2e (x3 stable) |
| 33-files-and-storage | Build | DONE | | part A only (GAP-05 closed: no export; part B not built). realpath containment, regular file, size cap from limits before read, strict UTF-8 (no NUL), nesting-depth prescan, hostile content inert and unlogged, <bdi> isolation; CG-F1-F, CG-X-SC2 |
| 38-ui-states-and-a11y | Build | DONE | | axe (wcag2a/aa, 21aa, 22aa) 0 serious/critical on home, login, comments, word list, queue x3 views, audit, empty and filled, at 1280 and 320 px; keyboard-only journey; skip link; tables as labelled focusable regions that stack under 40rem; 24 px targets; reduced motion; focus to status after a decision; UI halves of CG-F1..F4 |
| 39-privacy-consent-retention | Build | DONE | | owner-run scripts retention-report / retention-apply / erase-author (dry-run unless --apply, counts-only output, one transaction, audit without erased content); anonymise not delete; moderator notice with GRIEVANCE_CONTACT on comments page; no endpoint or scheduler; supports CG-X-SC2 |
| 50-unit-test-gap-pass | Test | DONE | | 130 new unit tests: full 7-state x 6-action table, 5x5 status edges, classification status table, seeded matcher properties vs a direct-scan reference (300 + 100 overlap cases), entry and fixture boundaries, pagination, version guard. Mutations M1-M7 all killed. Coverage: domain 99.2% stmts / 98.6% branches; comment-state, word-entry, seed-fixture 100%; matcher line 29 unreachable (entries deduped by fold, so equal start + entry means equal end). Covers CG-X-MT1, CG-X-ST1, unit halves of CG-F1-F, CG-F2-F, CG-F3-F (statuses set at 55) |
| 51-integration-tests | Test | DONE | | 7 new tests: full service journey (import, list, classify, hide, unhide, hide, appeal, overturn) with rows and audit per step and zero outbound requests; CG-X-VR1 re-run keeps v1 and v2 and a decision on v1 returns 409; rollback via an injected audit-insert failure (decision, word list, seed import); mixed new and duplicate seed import; audit page cap; migrations from empty and from seeded. 176 integration tests pass in order and shuffled (seed 51). Mutations I1, I2a, I2b, I3, I4, I5 killed |
| 52-e2e-acceptance | Test | DONE | | E2E acceptance: CG-F1-P (f1-seeded-comments + anonymous redirect), CG-F1-F visible half (new f1-invalid-fixture: field errors, list unchanged, no live wording), CG-F2-P (f2-word-list), CG-F3-P (f3-classify + new f3-queue: only flagged queued), CG-F4-P (f4-moderation hide/unhide/appeal/overturn with history), CG-F4-F visible half (two tabs, stale message, refresh). 24 E2E pass in two consecutive full runs; mutations E1 and E2 killed. Synthetic fixture only |
| 53-negative-security-privacy-tests | Test | DONE | | security suite (19 integration + 2 E2E): role x route matrix, cross-business reads/writes on all seven tables, CSRF, denial audit, validation envelope, payload/cookie/log hygiene, no outbound, static platform scan, inert hostile rendering. Finding F-53-1 (no write rate limit, Medium) fixed in 90. All mutations S1-S6, S5b, E2E killed. CG-X-SC1, CG-X-SC2, permission halves of CG-F1-F..F4-F. Needs human review of every test |
| 54-concurrency-idempotency-resilience | Test | IN PROGRESS | | 13 tests with lock barriers; finding F-54-1 (racing seed imports both report created=12, rows correct) handed to 90-bugfix |
| 55-test-evidence-register | Test | NOT STARTED | | |
| 56-accessibility-and-responsive-checks | Test | NOT STARTED | | |
| 57-performance-smoke | Test | NOT STARTED | | |
| 60-self-review-and-human-pass | Review | NOT STARTED | | |
| 61-security-review | Review | NOT STARTED | | |
| 62-independent-review | Review | NOT STARTED | | fresh chat, read-only |
| 63-supply-chain-and-license-audit | Review | NOT STARTED | | |
| 70-deployment-staging | Ship | NOT STARTED | | |
| 71-backup-restore-runbook | Ship | NOT STARTED | | |
| 72-handover-docs | Ship | NOT STARTED | | |
| 73-release-gate-audit | Ship | NOT STARTED | | |
| 90-bugfix, 91-change-request, 92-resume-context, 93-dependency-update | Utility | NOT STARTED | | run on demand |

Skipped: 30 (no integration contract), 32 (no payments), 34 (no LLM), 35 (no worker or scheduler process), 36 (no realtime).

## Acceptance cases

IDs `CG-F1-P` … `CG-F4-F` come from `docs/engineering/TESTING_STRATEGY.md`. IDs starting `CG-X-` are derived in this suite from the bullets under "State, matching and audit checks" and "Security and operational checks" and from the release gate. They are not in the docs.

| Case ID | What it proves | Owning prompt(s) | Level | Status |
|---|---|---|---|---|
| CG-F1-P | Approved fixture loads one brand page's comments once, with source label and stable IDs | 20 | integration, e2e (52) | PASS (unit, integration, e2e) |
| CG-F1-F | Invalid fixture leaves list unchanged; anonymous and cross-business denied; worker cannot replace seed; no live-Meta claim in UI | 20, 15 | unit (schema), integration | PASS (unit, integration, e2e) |
| CG-F2-P | Moderator adds, edits, deactivates valid entries and saves a versioned list | 21 | unit, integration, e2e (52) | PASS (unit, integration, e2e) |
| CG-F2-F | Empty, overlong, duplicate entries leave list unchanged; worker and anonymous cannot edit; cross-business denied | 21 | unit, integration | PASS (unit, integration, e2e) |
| CG-F3-P | Listed substrings flagged with entries, positions and list version, case-insensitive literal | 22 | unit, integration, e2e (52) | PASS (unit, integration, e2e) |
| CG-F3-F | No stemming, synonym, translation, regex or model match; invalid input retryable; re-run creates no duplicate; worker cannot hide | 22, 54 | unit, integration | PASS (unit, integration, e2e) |
| CG-F4-P | Moderator hides, allows, unhides or records an appeal with actor, reason, timestamp; reversible | 23 | unit, integration, e2e (52) | PASS (unit, integration, e2e) |
| CG-F4-F | Stale classification leaves state unchanged; worker and anonymous cannot decide; no Meta request; cross-business denied | 23, 54, 53 | integration | PASS (unit, integration, e2e) |
| CG-X-ST1 | Every transition in PILOT_SPEC "State and action rules", including unflagged, unhide, appeal; illegal transitions rejected | 22, 23, 50 | unit, integration | PASS (unit, integration) |
| CG-X-MT1 | Case changes, substring inside larger word, punctuation, whitespace, duplicate entries, empty list, non-English text | 22, 50 | unit | PASS (unit) |
| CG-X-VR1 | Word-list edit keeps old classification versions; explicit re-run uses new version without duplicates | 21, 22, 51 | integration | PASS (integration) |
| CG-X-AU1 | Every hide, allow, unhide, appeal is append-only and attributable | 23, 51 | integration | PASS (unit, integration) |
| CG-X-SC1 | Anonymous and cross-business cannot read comments, lists, classifications, decisions; worker cannot moderate | 15, 53 | integration | NOT RUN |
| CG-X-SC2 | Seed labelled synthetic or client-approved; no Meta token, live action or unapproved personal data | 20, 53, 13 | integration, static scan | PARTIAL (labelled seed; 53 completes) |
| CG-X-OP1 | Staging smoke, backup restore, one representative seed/list/classification/moderation verification before M3 | 70, 71 | ops evidence | NOT RUN |
| CG-X-RG1 | Release gate: no unresolved critical/high security, cross-business, misleading-detection or audit-loss defect; client approvals recorded | 73 | audit | NOT RUN |

## Decisions and deviations

- 2026-12-05 (`12`): TypeScript pinned to 6.0.3 and ESLint to 9.x because `typescript-eslint` and `eslint-config-next` 16.5 do not support TypeScript 7. Prisma pinned to 7.10.1 (the registry `latest` tag is an 8.0 release candidate).
- 2026-12-05 (`12`): `npm audit` reported GHSA-7589-6fvf-x4pw (high) in `effect` ≤3.22.0 via the Prisma CLI (`@prisma/config`). Added `overrides.effect = 3.22.6` (same major, patched). Audit clean.
- 2026-12-05 (`12`): No scaffold placeholder test was added; the env-schema unit tests are the first real tests.
- 2026-12-05 (`12`): `.cursorignore` could not be written: the agent's file permissions block it. Human task: create it with `.env*` (except `.env.example`), `*.pem`, `*.key`, credential files.
- 2026-12-05 (`12`): `SEED_FIXTURE_PATH` resolves inside the project `fixtures/` directory. Added optional `GRIEVANCE_CONTACT` config for `39`.
- 2026-12-05 (`20`): the stage-13 CI self-test held a literal planted connection string, so `secret-scan` failed on the repository itself. The string is now joined at runtime; the assertion is unchanged. Added a shared `parseBody` helper to `src/server/http.ts` and a read-only `GET /api/comments` so comment access can be tested for 401/403 (CG-F1-F).
- 2026-12-05 (`21`): word-list entries have no stored position, so reads return them sorted case-insensitively. A save sends the whole entry set (add, edit, deactivate and remove are client edits to that set). The idempotency key is required on save; the editor makes a new key whenever the entries change.
- 2026-12-05 (`23`): CG-05 "allow from appealed" is implemented as the appeal `overturn` action (an allow decision linked to the appeal); a plain `hide`/`allow` on an appealed comment is rejected, as the prompt's illegal-transition list requires. An unhidden (allowed) comment cannot be hidden again: no listed transition allows it. Illegal transitions return 409 `invalid_transition`; stale classification or last decision return 409 `stale_version`. Decisions lock the comment row and stamp each event after the previous one so history order never ties. Error alerts are focused from an effect (found flaky with `requestAnimationFrame`), and the queue's live region stays mounted when a view empties.
- 2026-12-05 (`38`): contrast by computed palette (WCAG ratio): body text 17.40:1, links and button text 6.70:1, danger button 6.47:1, error text 6.47:1, notice 16.18:1, empty-state 15.81:1, hint 10.31:1, highlighted match 13.98:1; non-text: input border 4.83:1, focus ring 6.70:1. Disabled buttons (opacity 0.7) are exempt under 1.4.3. Target size: every visible button, input, select, textarea and summary is at least 24×24 px on every screen at 1280 and 320 px (`tests/e2e/a11y.spec.ts`); word-list checkboxes grew from 20 to 24 px. Inline text links are exempt under 2.5.8. Wide tables stack into labelled cards when their container is narrower than 40rem, and the table wrapper is a focusable region so it can be scrolled by keyboard. After a queue decision the card leaves the view, so focus moves to the status message. 200% zoom is covered by the 320 px reflow check (1280 px at 400%); manual zoom and screen-reader checks are for `56`.
- 2026-12-05 (`39`): retention values are still placeholders (`AUDIT_RETENTION_DAYS=365`, `BACKUP_RETENTION_DAYS=7`); comment retention reuses `AUDIT_RETENTION_DAYS` until CG-06 names one (SPEC-LOCK "Assumptions added at `39`"). Legal items for the client's counsel: (1) anonymisation instead of deletion while decisions and audit stay append-only; (2) comment and audit retention periods and backup retention, since anonymised rows persist in backups until they age out; (3) whether exact-label matching is enough to find one person's comments; (4) minors (no age is collected); (5) the grievance contact and response time; (6) whether `retention-apply` must run on a schedule (it is manual by design). The product is not claimed to be compliant with DPDP or any other law.
- 2026-12-05 (`50`): mutations tried and killed by the new tests: M1 drop the "hide needs a flagged classification" check; M2 add a hidden_or_allowed → queued edge; M3 skip overlapping matches (first survived; an overlap case and a two-letter generated set were added); M4 fold without the length guard; M5 count entry length in UTF-16 units; M6 text limit off by one; M7 remove the page floor. No defect found. Observed behaviour recorded as tests, not changed: composed and decomposed accents are different entries and do not match each other (no normalisation, ADR-004); a zero-width space is real text.
- 2026-12-05 (`51`): mutation I2 ("import keeps duplicates") survived and was replaced: the unique index plus `skipDuplicates` already protect existing rows, so it was not a meaningful mutation. I2a (count every row as created) and I2b (touch existing rows on re-import) were both killed. The rollback test injects a failing `BEFORE INSERT` trigger on `AuditEntry` in the throwaway test database and removes it after the test. No production change and no defect found.
- 2026-12-05 (`52`): deviation from "diff touches only `tests/e2e/**`": the invalid-fixture journey needs a server whose `SEED_FIXTURE_PATH` names an invalid file, so `playwright.config.ts` starts a second `next start` on port 3101 against the same `cg_e2e` database, and `fixtures/e2e-invalid.synthetic.json` (synthetic, source `live-meta`) was added. No production code changed. The existing stale-decision test uses two tabs in one browser context (same session), which shows the same stale message the prompt describes for two contexts.
- 2026-12-05 (`90` for F-53-1): `02-STANDARDS.md` §S1 asks for rate limits on write endpoints; only login had one. `protectedRoute` now applies 120 writes per minute per signed-in actor (in-memory fixed window, single instance), after the CSRF check so rejected requests do not count. Regression test: `write endpoints are rate limited for a burst from one session (§S1 abuse limits)`. Affects CG-X-SC1 support; no feature added.
