# 51 — Integration tests · CommentGuard

**Stage:** Test
**Mode:** Agent  ·  **Fresh chat:** yes
**Run after:** `50-unit-test-gap-pass.md`. `test:integration` runs against a disposable PostgreSQL.
**Attach / @-reference:** `docs/engineering/TESTING_STRATEGY.md`, `docs/architecture/ARCHITECTURE.md`, `docs/architecture/adr/ADR-002-data.md`, `ai-prompts/01-AGENT-RULES.md`, `02-STANDARDS.md` (§S6, §S7), `_state/PROGRESS.md`
**Anchor:** `tests/integration/*` from `14`, `15`, `20`–`23`.
**Gate:** none new.
**Human inputs needed:** none.
**Produces:** new or extended files under `tests/integration/**` only, plus a shared test-database helper if one is missing.

## Role
A senior engineer testing services, route handlers and the real PostgreSQL schema together.

## Context
- Real database in a disposable container or schema, never shared. Services and route handlers run together, with the clock and ID source injected.
- There is no outside provider. The only fake at the boundary is an HTTP interceptor that must record zero outbound requests during any flow.
- Evidence rules from the docs: word-list edits keep old classifications; explicit re-run uses the new version without duplicates; every hide, allow, unhide and appeal is append-only and attributable (`TESTING_STRATEGY.md`).
- Constraints from `ADR-002`: unique `businessId + seedCommentId`, unique `commentId + wordListVersion`, append-only decisions.
- Cases: `CG-X-VR1`, `CG-X-AU1`, and integration halves of all `CG-F1`…`CG-F4` cases. Permission denials are in `53`.
- Idempotency keys exist on decisions, appeals and word-list saves.
- Comment text is synthetic.

## Task
Review what exists, then add integration tests for flows that cross modules and are not yet proved: the full journey in service calls (import → save list → classify → decide → unhide → appeal → resolve) asserting state, rows and audit entries at each step; list edit then explicit re-run proving both classification versions exist and a decision made on the old one returns 409 (`CG-X-VR1`, `CG-F4-F`); append-only enforcement through the database (attempted `UPDATE` and `DELETE` fail) and every decision and audit row names an actor and timestamp (`CG-X-AU1`); transaction rollback leaves no partial state when the audit write fails; seed import of a mix of new and duplicate IDs; pagination caps; readiness endpoint reports database loss; migrations apply from empty and from seeded; zero outbound requests across the whole journey. Reuse helper builders from the anchor. If more than about 15 files change, split by flow.

## Process
1. **Explore (read-only):** list existing integration tests and the journeys they miss.
2. **Plan:** at most 6 bullets. Each integration test must prove something no unit test can.
3. **Tests first:** show each new test failing against a deliberately broken service (temporary mutation, reverted) or against the missing behaviour.
4. **Implement:** tests only. A real defect is reported and handed to `90-bugfix.md`.
5. **Verify:** `format:check`, `lint`, `typecheck`, `test`, `test:integration`, `audit`, run twice to prove order independence.
6. **Self-review the diff:** no production file changed.

## Constraints
- Follow `01-AGENT-RULES.md`. Recap: behaviour-named tests with case IDs, arrange–act–assert, builders over deep fixtures.
- Standards: `§S7` (real database, fakes only at boundaries, determinism, no sleeps), `§S6` (constraints, transactions, 409, idempotency), `§S1` logging (assert no comment text in captured logs).
- Anti-cheating: no expected values lifted from the implementation, no snapshot-everything, no `skip`, `only`, `xfail`, no mocking the service under test, no swallowed exceptions, no deleted tests or reduced assertion counts.
- Do not build: a provider fake for Meta (none exists), a mocked database, feature changes.
- No new dependencies unless the plan named them.
- Never edit, skip or delete an existing test.
- Never point tests at a non-disposable database.
- Do not change protected files.

## Acceptance (done means)
- [ ] Full-journey test passes with state, rows and audit asserted at each step
- [ ] `CG-X-VR1` and `CG-X-AU1` proved at integration level
- [ ] Rollback test proves no partial writes
- [ ] Zero outbound requests recorded across the journey
- [ ] Suite is order-independent (run twice, shuffled if supported)
- [ ] Format, lint, typecheck, tests and audit pass
- [ ] Standards: `§S7` and `§S6` integration items
- [ ] Diff touches only `tests/integration/**` and test helpers
- [ ] `_state/PROGRESS.md` updated (`51` DONE, cases covered)

## Failure budget
If the same check still fails after 3 focused attempts, or progress stalls, stop. Report what you tried, what you observed and your best hypothesis. Do not keep looping, weaken a test, widen scope or add a workaround.

## Output contract
Finish with a **verification report**: (1) files changed, (2) exact commands and results, (3) case IDs covered, (4) new dependencies (none), (5) assumptions, (6) open questions or defects found, (7) human review focus: rollback test, append-only test, the journey test. Propose a Conventional Commit (`test: add cross-module integration tests`) and a PR description with the AI-assistance record.

## Stop and ask if
A test needs a shared or production database · a flow contradicts the docs · a defect appears that needs a production change · tests are only passing when run in a specific order.
