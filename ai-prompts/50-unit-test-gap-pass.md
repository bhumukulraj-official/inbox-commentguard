# 50 — Unit test gap pass · CommentGuard

**Stage:** Test
**Mode:** Agent  ·  **Fresh chat:** yes
**Run after:** `23-feature-F4.md`, `38`, `39`. Unit suite is green.
**Attach / @-reference:** `docs/engineering/TESTING_STRATEGY.md` ("State, matching and audit checks"), `docs/product/PILOT_SPEC.md` ("State and action rules"), `docs/architecture/adr/ADR-004-matching.md`, `ai-prompts/01-AGENT-RULES.md`, `02-STANDARDS.md` (§S7), `_state/PROGRESS.md`
**Anchor:** the existing unit tests under `tests/unit/` from `20`–`23`.
**Gate:** none new (CG-04, CG-05 and GAP-03 already read).
**Human inputs needed:** none.
**Produces:** new files or added cases under `tests/unit/**` only. No production code change unless a test finds a real defect, which is reported and fixed via `90-bugfix.md`.

## Role
A senior test engineer finding untested logic in a deterministic matcher and a small state machine.

## Context
- Unit scope: pure modules only: `src/domain/matcher.*`, `comment-state.*`, `word-entry.*`, `seed-fixture.*`, validators, pagination and version-guard helpers.
- State machine: `received → classified → queued → hidden_or_allowed → appealed`, with unflagged comments staying `classified`, unhide reversing to allowed and appeal resolution returning to `hidden_or_allowed` (`docs/product/PILOT_SPEC.md`).
- Matching rule: trimmed, case-insensitive, literal substring, no stemming, synonyms, translation, language detection, regex or model (ADR-004).
- The docs list these matcher inputs: case changes, substring inside larger words, punctuation, whitespace, duplicate entries, empty list, non-English text (`TESTING_STRATEGY.md`).
- Cases: `CG-X-MT1`, `CG-X-ST1`, unit halves of `CG-F1-F`, `CG-F2-F`, `CG-F3-F`.
- Property-based testing is used only if the plan approved a library.

## Task
Run the coverage report and read it to find untested branches in the pure modules, then add unit tests, never production-code changes. Cover: every legal and every illegal state transition as a table (all combinations of state × action, expecting either the next state or a typed error); matcher properties if a library is available (match positions slice back to a case-insensitive equal of the entry; result is independent of entry order; empty list returns none; no match exists unless the entry is a substring after case folding); entry normalisation edge cases (tabs, non-breaking space, combining marks, emoji, zero-width characters); fixture validator boundaries (exactly at, one below and one above the comment and text limits); pagination cap; version-guard mismatch. List any branch you cannot reach and why. If more than about 15 test files change, split by module.

## Process
1. **Explore (read-only):** run the coverage report and read the modules. Write a list of untested branches.
2. **Plan:** at most 6 bullets: modules, tables, what stays at integration level. Ask if a rule is ambiguous.
3. **Tests first:** every new test must first fail against a deliberately broken copy or be shown to catch a mutation you apply temporarily (revert after). Record the mutation you tried.
4. **Implement:** tests only. If one reveals a defect, stop, write the failing test, and hand off to `90-bugfix.md`.
5. **Verify:** `format:check`, `lint`, `typecheck`, `test`, `audit`. Report the coverage figures for the pure modules.
6. **Self-review the diff:** no production file changed.

## Constraints
- Follow `01-AGENT-RULES.md`. Recap: names state behaviour and embed case IDs, arrange–act–assert, one idea per test, small fixture builders.
- Standards: `§S7` (pyramid, determinism, injected clock and IDs, every matcher and transition branch exercised, state-machine tables).
- Anti-cheating: no expected values copied from the implementation's output, no snapshot-everything, no `skip`, `only` or `xfail`, no mocking the unit under test, no swallowed exceptions to get green, no deleted tests or reduced assertion counts. Assert behaviour, with readable failure messages.
- Do not build: regex or stemming support to make a test pass, new features, production refactors.
- No new dependencies unless the plan named a property-testing library.
- Never edit, skip or delete an existing test.
- Test strings are synthetic. Do not paste real comments.
- Do not change protected files.

## Acceptance (done means)
- [ ] State × action table covers every pair (`CG-X-ST1`)
- [ ] Matcher edge cases from the docs covered (`CG-X-MT1`)
- [ ] Coverage report shows every branch in matcher and transition modules exercised, unreachable ones justified
- [ ] Each new test shown to fail for the right reason or to kill a temporary mutation
- [ ] Format, lint, typecheck, unit tests and audit pass
- [ ] Standards: `§S7` unit-level items
- [ ] Diff touches only `tests/unit/**`
- [ ] `_state/PROGRESS.md` updated (`50` DONE, cases covered)

## Failure budget
If the same check still fails after 3 focused attempts, or progress stalls, stop. Report what you tried, what you observed and your best hypothesis. Do not keep looping, weaken a test, widen scope or add a workaround.

## Output contract
Finish with a **verification report**: (1) files changed, (2) exact commands and results with coverage numbers, (3) case IDs covered, (4) new dependencies (none), (5) assumptions, (6) open questions or defects found, (7) human review focus: the transition table, matcher property tests, mutations tried. Propose a Conventional Commit (`test: close unit gaps in matcher and state machine`) and a PR description with the AI-assistance record.

## Stop and ask if
A test exposes a defect in production code · a legal or illegal transition cannot be decided from the docs · the plan has no property-testing library and the owner wants one.
