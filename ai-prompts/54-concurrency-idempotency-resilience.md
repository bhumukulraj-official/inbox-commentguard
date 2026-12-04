# 54 — Concurrency, idempotency and resilience · CommentGuard

**Stage:** Test
**Mode:** Agent  ·  **Fresh chat:** yes
**Run after:** `53-negative-security-privacy-tests.md`.
**Attach / @-reference:** `docs/product/PILOT_SPEC.md` (F3 idempotency, F4 error state), `docs/architecture/ARCHITECTURE.md` ("State flow and invariants"), `docs/operations/DEPLOYMENT.md` ("Minimal incident runbook"), `ai-prompts/01-AGENT-RULES.md`, `02-STANDARDS.md` (§S5, §S6, §S7), `_state/PROGRESS.md`
**Anchor:** `tests/integration/*` helpers from `51`.
**Gate:** none new.
**Human inputs needed:** none.
**Produces:** `tests/integration/concurrency/**` only. Any defect found is reported and handed to `90-bugfix.md`.

## Role
A senior engineer who tests races, replays and partial failures in a small transactional app.

## Context
- Docs rules to prove: re-running classification for the same comment and list version creates no duplicate (`CG-F3-F`); a stale classification or stale decision leaves state unchanged and returns a refresh message (`CG-F4-F`); a failed save leaves the prior state unchanged and visible for retry (ARCHITECTURE.md); duplicate seed IDs return the existing comment; word-list edits create a new version and do not rewrite old evidence.
- Database outage: comments stay unclassified or unmoderated, state is retryable and versions are reconciled after recovery (DEPLOYMENT.md incident runbook).
- Idempotency keys exist for decisions, appeals and word-list saves. Natural keys cover seed import and classification.
- Clock and ID generation are injectable. No `sleep`-based waits.
- No queue, retry worker or outside provider exists, so there is no provider-timeout case. Database timeouts exist.
- Cases: `CG-F3-F`, `CG-F4-F`, `CG-X-VR1`, `CG-X-AU1`.

## Task
Write deterministic tests using parallel promises against the real database and controlled barriers: two simultaneous `classifyComments` for the same list version produce one classification per comment; two simultaneous decisions on the same queued comment: one succeeds and the other gets 409, one decision row exists; the same idempotency key replayed (sequential and parallel) creates one decision, one appeal, one word-list version; two simultaneous word-list saves from the same base version: one wins, the other gets 409 and the saved list equals the winner; two simultaneous seed imports with overlapping IDs produce no duplicates; a decision based on a classification that a list edit and re-run has superseded returns 409 with state unchanged (`CG-F4-F`); a forced database error mid-transaction (decision written, audit write fails) rolls back both; after a simulated database outage (connection closed) the next call fails with the standard envelope, nothing partial remains, and the retry succeeds without duplicates; ordering of audit entries is by timestamp then ID under an injected clock. If more than about 15 files change, split by flow.

## Process
1. **Explore (read-only):** read the helpers and the transaction code boundaries.
2. **Plan:** at most 6 bullets naming the barrier technique per race. Ask if a docs rule is ambiguous.
3. **Tests first:** show each test failing against a deliberately broken variant (temporary removal of a unique constraint or version check, reverted).
4. **Implement:** tests only.
5. **Verify:** `format:check`, `lint`, `typecheck`, `test:integration`, repeated 10 times to prove stability, `audit`.
6. **Self-review the diff:** no production change, no fixed sleeps.

## Constraints
- Follow `01-AGENT-RULES.md`. Recap: behaviour-named tests with case IDs, injected clock and IDs, readable failures.
- Standards: `§S7` (determinism, no sleeps, flaky tests are bugs), `§S6` (idempotency, version guard, transactions, 409), `§S5` (graceful degradation, never false success).
- Anti-cheating: no expected values lifted from the implementation, no `skip`, `only`, `xfail`, no mocking the transaction layer, no swallowed exceptions, no loosened assertions to hide flakiness, no retries added to tests to get green.
- Do not build: a retry queue, locks or advisory locks as a workaround, new endpoints.
- No new dependencies.
- Never edit, skip or delete an existing test.
- Run only against a disposable database. Synthetic data only.
- Do not change protected files.

## Acceptance (done means)
- [ ] One classification per comment and list version under parallel runs (`CG-F3-F`)
- [ ] Exactly one winner for racing decisions and racing word-list saves, loser gets 409
- [ ] Idempotency replay proved for decision, appeal and list save
- [ ] Stale classification returns 409 with unchanged state (`CG-F4-F`)
- [ ] Mid-transaction failure leaves no partial rows, outage retry creates no duplicates
- [ ] Ten consecutive runs pass
- [ ] Format, lint, typecheck, tests and audit pass
- [ ] Standards: `§S6`, `§S7`, `§S5` checks
- [ ] Diff touches only `tests/integration/concurrency/**`
- [ ] `_state/PROGRESS.md` updated (`54` DONE, cases covered)

## Failure budget
If the same check still fails after 3 focused attempts, or progress stalls, stop. Report what you tried, what you observed and your best hypothesis. Do not keep looping, weaken a test, widen scope or add a workaround.

## Output contract
Finish with a **verification report**: (1) files changed, (2) exact commands and results including the ten-run summary, (3) case IDs covered, (4) new dependencies (none), (5) assumptions, (6) defects found, (7) human review focus: the barrier mechanisms and the rollback test. Propose a Conventional Commit (`test: add concurrency and idempotency tests`) and a PR description with the AI-assistance record.

## Stop and ask if
A race cannot be made deterministic without production changes · a test shows a duplicate or lost decision (report at once) · the only fix is a lock the plan does not include.
