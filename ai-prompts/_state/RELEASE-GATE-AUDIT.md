# Release gate audit · CommentGuard (`73`)

Audit of branch `feat/pilot-build` at `3f74ba4` (code unchanged since `02c0a86`; `3f74ba4` adds documents only). Written by an agent. It reports evidence and gaps; it does not grant any approval, acceptance or payment, and it does not claim the product is secure or compliant. A row is `PASS` only where a run or file is cited.

**Result: the release gate does not pass.** One high finding is unresolved (independent review H1), no client approval or review is evidenced, and the staging and restore evidence is local only (GAP-04 open). Every technical check that can run on a local machine passed on the confirming run below.

## Confirming run

`bash /tmp/cg/verify.sh` (the full CI command set), started 2026-12-05 20:18:01Z on `02c0a86`, Node 22, PostgreSQL 17.12 disposable cluster, synthetic fixture:

| Command | Result |
|---|---|
| `npm run format:check`, `npm run lint`, `npm run typecheck` | PASS (re-run on `3f74ba4` for format and lint: PASS) |
| `npm test` | PASS — 314 tests, 16 files |
| `npm run test:integration` | PASS — 214 tests, 22 files |
| `npm run build` then `npx playwright test` | PASS — 37 passed |
| `npm run audit` | PASS — 0 vulnerabilities |
| `scripts/ci/secret-scan.ts`, `unicode-scan.ts`, `forbidden-hosts.ts` | PASS (re-run on `3f74ba4`: PASS) |

## 1. Delivery gates (`docs/product/SCOPE.md` "Proposed delivery gates")

### M1 — scope feasibility

| Requirement | Evidence | Result | Reason |
|---|---|---|---|
| F1 inputs defined | `fixtures/comments.seed.json` (`source: "synthetic"`), schema `src/domain/seed-fixture.ts`; CG-F1-P, CG-F1-F in `docs/engineering/TEST_EVIDENCE.md` | PASS | Fixture loads and invalid fixtures are rejected in the confirming run |
| Sample data | Synthetic fixture `synthetic-v1`; hand-checked matches in `TEST_EVIDENCE.md` "Classification evidence" | PASS | Synthetic only, as CG-03 requires until retention is agreed |
| Access and permissions | CG-X-SC1 (`tests/integration/security/access-matrix.test.ts`, `route-guard.test.ts`) | PASS | Integration run green |
| Provider sandbox success | — | N/A | No provider exists (CG-01, ADR-001); see the Go / no-go conflict in section 7 |
| Owner approves bounded scope and baseline fixtures | `_state/SPEC-LOCK.md` approval record: "owner bhumukulraj approved all proposed defaults on 2026-12-05" | NOT EVIDENCED | A named approver is recorded, but nothing shows bhumukulraj is the client owner or client moderator that `PILOT_SPEC.md` names for CG-03…CG-06 (independent review H1). Needs human confirmation |

### M2 — reviewable pilot

| Requirement | Evidence | Result | Reason |
|---|---|---|---|
| F1–F4 demonstrated | CG-F1-P … CG-F4-F all PASS, local test run (`TEST_EVIDENCE.md`); confirming run green | PASS (local) | Demonstrated on a developer machine |
| …on staging | Local stand-in only: `scripts/ops/staging-smoke.ts` 22 PASS, 1 INFO (`TEST_EVIDENCE.md` "Local staging smoke") | NOT EVIDENCED | No client staging host exists (GAP-04); HTTPS, HSTS and the `Secure` cookie were not exercised on a real host |
| Failure handling | CG-F1-F, CG-F2-F, CG-F3-F, CG-F4-F PASS; `tests/integration/concurrency/*` | PASS (local) | |
| Owner reviews artifacts and requests corrections | — | NOT EVIDENCED | No review record; every reviewer cell in `TEST_EVIDENCE.md` is `PENDING` |

### M3 — handover

| Requirement | Evidence | Result | Reason |
|---|---|---|---|
| Acceptance tests | Case register in `TEST_EVIDENCE.md`; confirming run | PASS (run) / NOT EVIDENCED (reviewed) | Tests pass; no named reviewer has checked them |
| Repository or export | Repository, branch `feat/pilot-build`, not merged or transferred; export not built (GAP-05 closed: no export) | NOT EVIDENCED | The repository exists; transfer to the client has not happened |
| Deployment instructions | `docs/operations/STAGING_AND_RELEASE.md`, `docs/handover/AS_BUILT.md`; every command in them was run (stages `70`, `72`) | PASS | Run on the local stand-in only |
| Restore evidence | `TEST_EVIDENCE.md` "Local restore drill"; `scripts/restore-verify.ts` with `tests/integration/ops/restore-verify.test.ts` | PASS (local) / NOT EVIDENCED (client) | Backup encryption, off-host storage and a client-run restore not exercised |
| Named signatory records final acceptance | `TEST_EVIDENCE.md` "Handover evidence": signatory NOT RECORDED; CG-06 signatory TBD | NOT EVIDENCED | Human-only |

## 2. Release-gate checks (`docs/engineering/TESTING_STRATEGY.md` "Release gate / evidence register")

| Check | Evidence | Result |
|---|---|---|
| No unresolved critical or high security finding | `_state/SECURITY-REVIEW.md`: 0 critical, 0 high (1 medium F-61-01, 9 low, 7 info, all awaiting triage). `_state/SECURITY-TEST-NOTES.md`: F-53-1 (medium) fixed in `9b6142d`; "No cross-business leak was found" | PASS |
| No unresolved critical or high finding in the independent review | `_state/INDEPENDENT-REVIEW.md` H1 (High): CG-03…CG-06 approvals not shown to come from the named client owners. Verdict FIXES NEEDED; M1–M4 medium | **FAIL** — unresolved, needs a human answer |
| Cross-business access tests green | CG-X-SC1 (`tests/integration/security/access-matrix.test.ts`, cross-business reads and writes on all seven tables per `SECURITY-TEST-NOTES.md`); confirming integration run 214 passed | PASS |
| Misleading detection or live action | Search of `src/app` and `README.md` for detection, guarantee, automatic, live, Meta, Instagram, Facebook: every hit is a preview-only or limitation statement (for example `src/app/app-header.tsx` "Preview only — not connected to Meta", `src/app/comments/classify-panel.tsx` "will miss abuse written with other words. Nothing is hidden automatically", `README.md` excludes "guaranteed abuse detection"). E2E `tests/e2e/smoke.spec.ts` checks the notice | PASS for detection and live-action wording. Separate wording defect: `src/app/queue/page.tsx` says decisions "can be reversed" while an allow cannot be (independent review M1, open) |
| Audit loss | CG-X-AU1 PASS (`tests/integration/moderation/moderation.test.ts` "append-only and audit"); every hide, allow, unhide, appeal and resolution writes its audit entry in the same transaction, rollback tested in `tests/integration/journey/journey.test.ts` (independent review "Audit completeness") | PASS for state changes. Open: `prisma/seed.ts` (development seed) writes data without audit (M2); rejected attempts (409, anonymous 401, unknown-email login, empty classification run) are not audited (L3); `TRUNCATE` bypasses the append-only triggers (F-61-12, L3) |
| Client approves F1–F4, seed, matching, moderation rules and the preview-only boundary | SPEC-LOCK approval by bhumukulraj; client identity not evidenced (H1) | NOT EVIDENCED |

## 3. Case register (`_state/PROGRESS.md` case IDs, status from `docs/engineering/TEST_EVIDENCE.md`)

| Case ID | Evidence status | Environment | Reviewer |
|---|---|---|---|
| CG-F1-P | PASS | local | PENDING |
| CG-F1-F | PASS | local | PENDING |
| CG-F2-P | PASS | local | PENDING |
| CG-F2-F | PASS | local | PENDING |
| CG-F3-P | PASS | local | PENDING |
| CG-F3-F | PASS | local | PENDING |
| CG-F4-P | PASS | local | PENDING |
| CG-F4-F | PASS | local | PENDING |
| CG-X-ST1 | PASS | local | PENDING |
| CG-X-MT1 | PASS | local | PENDING |
| CG-X-VR1 | PASS | local | PENDING |
| CG-X-AU1 | PASS | local | PENDING |
| CG-X-SC1 | PASS | local | PENDING |
| CG-X-SC2 | PASS | local, plus static scans | PENDING |
| CG-X-OP1 | PARTIAL — local staging smoke and local restore drill; client staging and client restore NOT RUN | local stand-in (GAP-04) | PENDING (human-gated) |
| CG-X-RG1 | NOT RUN — this audit is the agent's input; the gate decision is human | — | PENDING (human-gated) |

## 4. Standards checklist (`ai-prompts/02-STANDARDS.md`)

### §S9 Definition of Done

| Item | Evidence | Result |
|---|---|---|
| Acceptance met and shown, tied to case IDs | Section 3 | PASS (local) |
| Tests at the right level and passing; format, lint, typecheck, audit green | Confirming run | PASS |
| Diff reviewed by a human | — | NOT EVIDENCED |
| No unrelated changes; no protected file changed without approval | `scripts/ci/protected-files.ts` and `scripts/ci/ci-checks.test.ts`; `SELF-REVIEW-2026-12-05.md` SR-10: scaffold commit `b90f035` touched protected files without a `Protected-Change:` trailer (before the check existed) | PASS with SR-10 left for a human |
| Security and privacy impact considered (S1–S3) | `SECURITY-REVIEW.md`, `SECURITY-TEST-NOTES.md`, `docs/handover/DATA_INVENTORY.md` | PASS (considered); human review of the security and concurrency tests NOT EVIDENCED |
| Accessibility for user-facing change (S4) | `docs/engineering/A11Y_EVIDENCE.md`: automated checks PASS; five manual checks NOT RUN | NOT EVIDENCED for the manual part |
| Logs, health, error handling (S5) | `src/server/log.ts`, `/api/health/live`, `/api/health/ready`, error envelope; smoke S01–S04 | PASS |
| Docs from final code; PROGRESS updated | `docs/handover/AS_BUILT.md` and siblings (`72`); `_state/PROGRESS.md` | PASS |
| ADR for any approved deviation | GAP-01 (built-in authentication instead of an auth library) has no ADR; proposed as ADR-005 (`PROPOSED-DOC-UPDATES.md` item 6) | NOT EVIDENCED |
| Follow-ups tracked | `docs/handover/KNOWN_LIMITATIONS.md`, the review files | PASS |
| Open decisions closed or gated | CG-07, GAP-04, MINORS open; CG-06 values and signatory TBD (section 5) | NOT EVIDENCED |

### §S1–§S5 items ("Standard item → product meaning → verified in")

| Item | Verified in | Result |
|---|---|---|
| S1 access control | `15`, `53`, `61`; CG-X-SC1 | PASS |
| S1 input validation | `16`, `20`–`23`, `53`; CG-F1-F, CG-F2-F, CG-F4-F | PASS |
| S1 output encoding | `20`, `38`, `53`; `tests/e2e/security-hostile.spec.ts` | PASS |
| S1 auth and sessions | `15`, `53`, `61` | PASS with open findings F-61-01 (medium), F-61-03…F-61-05, F-61-07 (low); not an auth library (GAP-01, no ADR) |
| S1 secrets | `12`, `13`, `63`; secret scan PASS; `.env.example` fake values | NOT EVIDENCED — `.cursorignore` does not exist (human task) |
| S1 headers | `16`, `61`; `tests/e2e/security-headers.spec.ts` | PASS locally; HSTS only applies over HTTPS, not exercised on a host |
| S1 file handling | `33` (part A); fixture path, size, UTF-8, schema tests | PASS; export part B not built (GAP-05 closed) |
| S1 logging and errors | `16`, `53`, `61`; `tests/integration/classify/classify-logging.test.ts` | PASS with L3 and F-61-08 open |
| S1 no outbound social call | `13`, `53`, `62`; CG-X-SC2; forbidden-hosts scan | PASS |
| S2 package safety | `12`, `63`; `docs/handover/DEPENDENCIES_AND_LICENCES.md`; audit 0 vulnerabilities | PASS for vulnerabilities; licence flags (MPL-2.0, LGPL, EPL-2.0, CC-BY-4.0) open under CG-07 |
| S2 protected files, test integrity | `13`, `60`; protected-files and test-count checks | PASS |
| S3 data inventory, retention | `39`, `72`; `DATA_INVENTORY.md`; retention scripts tested | PASS for the hooks; retention values TBD (CG-06); counsel items open |
| S3 breach readiness | `71`; `docs/operations/RUNBOOK.md` "Breach steps — FOR COUNSEL" | PASS (steps written); counsel review NOT EVIDENCED |
| S4 accessibility | `38`, `56`; `A11Y_EVIDENCE.md` | PASS (automated); manual checks NOT EVIDENCED |
| S5 config and health | `12`, `16`, `70`; `src/server/env.ts`; smoke | PASS |
| S5 backup and restore | `71`, `70`; local drill | NOT EVIDENCED — daily encrypted copies need a host and backup storage (GAP-04) |

## 5. Open decisions (`_state/SPEC-LOCK.md`)

| ID | Status in SPEC-LOCK | Audit note |
|---|---|---|
| CG-01 | APPROVED ASSUMPTION — bhumukulraj, 2026-12-05 (client sign-off on preview-only boundary) | Client sign-off not evidenced (H1) |
| CG-02 | CLOSED (docs) | — |
| CG-03, CG-04, CG-05 | APPROVED ASSUMPTION — bhumukulraj, 2026-12-05 | `PILOT_SPEC.md` still says "Open — blocker", owners "Client moderator" (H1) |
| CG-06 | APPROVED ASSUMPTION — bhumukulraj, 2026-12-05; retention values placeholders (365, 7), signatory TBD | Values and signatory outstanding |
| CG-07 | OPEN — commercial gate | Open |
| GAP-01, GAP-02, GAP-03 | APPROVED ASSUMPTION — bhumukulraj, 2026-12-05 | GAP-01 lacks an ADR |
| GAP-04 | OPEN | Blocks client staging, HTTPS and client restore evidence |
| GAP-05 | CLOSED — no export | — |
| MINORS | QUESTION (risk flags) | Open for owner and counsel |
| `39` assumptions | "ASSUMPTION — needs owner approval": comment retention reuses `AUDIT_RETENTION_DAYS`; old audit rows only counted | Not approved |

## 6. Human-only items outstanding

- Confirm who bhumukulraj is relative to the client owner and client moderator, and obtain client sign-off on CG-01, CG-03…CG-06 (H1).
- Name the acceptance signatory (CG-06) and record final acceptance at M3.
- Supply retention values for comments, audit and backups (CG-06) and approve the `39` assumptions.
- Choose hosting, the PostgreSQL host and backup storage, and the owner of each (GAP-04); then run the staging smoke and a restore on client infrastructure (CG-X-OP1).
- Generate and hold production secrets on the client's host; rotate every temporary secret; remove developer access only after the client verifies seed, matching, moderation and restore (`SECRETS_AND_ROTATION.md`).
- Commercial terms, licence and IP terms, including the flagged licences (CG-07).
- Counsel review of the items in `DATA_INVENTORY.md` › FOR COUNSEL and `RUNBOOK.md` breach steps; MINORS.
- Named reviewers for every `PASS` row in `TEST_EVIDENCE.md` and `A11Y_EVIDENCE.md`; human review of the security and concurrency tests; the five manual accessibility checks.
- Triage of the independent review (H1, M1–M4, L1–L12), the security review (F-61-01…F-61-17), the supply-chain findings and the self-review items left for a human.
- Repository housekeeping: `.cursorignore`, branch protection, the `next.config.ts` `agentRules: false` proposal (`PROPOSED-DOC-UPDATES.md` item 7).
- The CG-X-RG1 gate decision itself, and any move from `0.x` to `1.0.0`.

## 7. Proposals

Recorded as text in `_state/PROPOSED-DOC-UPDATES.md` item 8 (status lines in `docs/handover/HANDOVER.md` and `internal-files/delivery.md`, and the Go / no-go conflict). Nothing applied.

The Go / no-go conflict, reported and not resolved: `docs/product/SCOPE.md` "Go / no-go conditions" and `internal-files/delivery.md` "Go / no-go" both list "Meta permissions and app review required". `PRD.md` "Dependencies and launch constraints", ADR-001 and CG-01 say the seeded pilot needs no Meta access, and the build makes no Meta call. Both cannot hold for this pilot; a human must pick one. The other line, "False positives require reversible actions and audit history", is met for hide (unhide, appeal) and audit, but not for allow (independent review M1).
