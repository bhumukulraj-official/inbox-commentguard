# 52 — End-to-end acceptance journeys · CommentGuard

**Stage:** Test
**Mode:** Agent  ·  **Fresh chat:** yes
**Run after:** `51-integration-tests.md`. The app builds and runs locally with synthetic data.
**Attach / @-reference:** `docs/engineering/TESTING_STRATEGY.md`, `docs/product/PRD.md` ("Main user journey"), `ai-prompts/01-AGENT-RULES.md`, `02-STANDARDS.md` (§S7, §S4), `_state/PROGRESS.md`
**Anchor:** the E2E config from `12` and any page-level tests from `38`.
**Gate:** CG-06 (representative comments and word list for acceptance) closed or approved assumption. Until then use the synthetic fixture and label results as synthetic.
**Human inputs needed:** none for synthetic runs. Client-approved fixtures only if CG-06 supplies them.
**Produces:** `tests/e2e/**` only.

## Role
A senior QA engineer writing a small set of browser journeys that prove the pilot's acceptance cases.

## Context
- Main journey: moderator loads the approved seed, edits the word list, runs classification, flagged comments enter a human queue with matched entries and positions, moderator hides or allows in the preview and can reverse it (`docs/product/PRD.md`).
- Only critical journeys belong here. Cases already proved by unit or integration tests are not repeated (`02-STANDARDS.md §S7`).
- Case IDs to embed in test names: `CG-F1-P`, `CG-F2-P`, `CG-F3-P`, `CG-F4-P`, and visible halves of `CG-F1-F` (invalid fixture message, no live-Meta wording) and `CG-F4-F` (stale decision message).
- The UI must say preview only. It must never say published.
- Roles used: moderator (login) and anonymous (redirect to login). Worker has no UI.
- Evidence format later goes into `docs/engineering/TEST_EVIDENCE.md` in `55`.
- Staging comes later at `70`.

## Task
Write four to six E2E tests, each embedding its case ID in the name: (1) login, load the synthetic fixture, see the comment list with source label and the preview notice (`CG-F1-P`); (2) load an invalid fixture, see the validation error and unchanged list (`CG-F1-F` visible half); (3) add, edit and deactivate entries and see the version number change (`CG-F2-P`); (4) run classification and see a flagged comment with matched entry and position highlighted, an unflagged comment absent from the queue (`CG-F3-P`); (5) hide a flagged comment, unhide it, record an appeal and resolve it, with history visible (`CG-F4-P`); (6) two browser contexts: decide in one, then try a decision from the other with stale data and see the refresh message with state unchanged (`CG-F4-F` visible half). Add an anonymous visit redirect check to (1). Use only the visible UI, role and label selectors, and a freshly seeded disposable database per test file. No fixed sleeps.

## Process
1. **Explore (read-only):** run the app, walk the journeys by hand, note selectors from labels and roles.
2. **Plan:** at most 6 bullets mapping each test to its case ID and what lower levels already prove.
3. **Tests first:** the tests are the deliverable. Show that each fails if you break the behaviour it covers (temporary mutation, reverted).
4. **Implement:** tests only. Defects go to `90-bugfix.md`.
5. **Verify:** `format:check`, `lint`, `typecheck`, `test:e2e` twice to check stability, `audit`.
6. **Self-review the diff:** each test earns its place by proving a case no lower level shows end to end.

## Constraints
- Follow `01-AGENT-RULES.md`. Recap: behaviour names with case IDs, small helpers, readable failure messages.
- Standards: `§S7` (small E2E set, no sleeps, deterministic data, order independence), `§S4` (use accessible selectors), `§S1` (synthetic data only, assertions never read secrets).
- Anti-cheating: no expected values taken from the implementation, no snapshot-everything, no `skip`, `only`, `xfail`, no swallowed exceptions to get green, no deleted tests, no raising timeouts to hide flakiness.
- Do not build: tests against production or staging with real data, visual-regression suites, load tests, a Meta fake.
- No new dependencies unless the plan names the E2E runner.
- Never edit, skip or delete an existing test.
- Do not paste real comments.
- Do not change protected files.

## Acceptance (done means)
- [ ] Each of `CG-F1-P`, `CG-F2-P`, `CG-F3-P`, `CG-F4-P` has one E2E test with its ID in the name
- [ ] Visible halves of `CG-F1-F` and `CG-F4-F` covered
- [ ] No test uses a fixed sleep or depends on another test's data
- [ ] Two consecutive full runs pass
- [ ] Format, lint, typecheck, E2E and audit pass
- [ ] Standards: `§S7` E2E items
- [ ] Diff touches only `tests/e2e/**`
- [ ] `_state/PROGRESS.md` updated (`52` DONE, cases covered at e2e level)

## Failure budget
If the same check still fails after 3 focused attempts, or progress stalls, stop. Report what you tried, what you observed and your best hypothesis. Do not keep looping, weaken a test, widen scope or add a workaround.

## Output contract
Finish with a **verification report**: (1) files changed, (2) exact commands and results of both runs, (3) case IDs covered, (4) new dependencies (none), (5) assumptions (synthetic fixture used), (6) open questions or defects found, (7) human review focus: the stale-decision test and the preview wording assertions. Propose a Conventional Commit (`test(e2e): add acceptance journeys for F1 to F4`) and a PR description with the AI-assistance record.

## Stop and ask if
A journey cannot run without real data · CG-06 supplies client comments that were never approved for use · a test would need production access · the UI wording conflicts with the preview-only rule.
