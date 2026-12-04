# 55 — Test evidence register · CommentGuard

**Stage:** Test
**Mode:** Agent  ·  **Fresh chat:** yes
**Run after:** `50` to `54`. All suites exist.
**Attach / @-reference:** `docs/engineering/TESTING_STRATEGY.md` ("Release gate / evidence register"), `docs/handover/HANDOVER.md` ("Acceptance evidence and publication"), `ai-prompts/01-AGENT-RULES.md`, `02-STANDARDS.md` (§S7, §S9), `_state/PROGRESS.md`
**Anchor:** none (the first evidence file).
**Gate:** CG-06 (acceptance signatory and representative fixtures) read for the reviewer column. If not closed, mark reviewer `PENDING` and fixtures `synthetic`.
**Human inputs needed:** a named human reviewer for each row. The agent never fills in a reviewer name.
**Produces:** `docs/engineering/TEST_EVIDENCE.md` (new file) and `_state/PROPOSED-DOC-UPDATES.md` (first entry: how `TESTING_STRATEGY.md` should point to the register). Existing docs are not edited.

## Role
A senior QA engineer who records only what was actually run.

## Context
- `TESTING_STRATEGY.md` says all current results are **NOT RUN** and requires, per case: fixture, environment, result, timestamp, reviewer, sanitized evidence. The register table lists test execution, classification evidence, moderation evidence and handover.
- The documents keep the register inline and `HANDOVER.md` says to retain evidence in `TESTING_STRATEGY.md`. Agents may not edit docs, so evidence goes in a new file and the doc change is only proposed.
- Required columns (suite standard): test ID, fixture ID, environment, provider mode, result, timestamp, reviewer. Provider mode is always `none — no provider`.
- Evidence items from the docs: classification evidence (comment and list version, matched entries and positions, expected vs actual flag); moderation evidence (decision, actor, reason, timestamp, reversal or appeal result); handover (accepted limitations, retention owner, client signatory).
- Rows: `CG-F1-P`…`CG-F4-F`, plus `CG-X-ST1`, `CG-X-MT1`, `CG-X-VR1`, `CG-X-AU1`, `CG-X-SC1`, `CG-X-SC2`. `CG-X-OP1` and `CG-X-RG1` stay `NOT RUN` until `70`, `71`, `73`.
- Results from staging cannot be claimed before `70`.

## Task
Run the full suite (`format:check`, `lint`, `typecheck`, `test`, `test:integration`, `test:e2e`, `audit`) on a clean checkout with a disposable database and a recorded environment (OS, Node, PostgreSQL versions, commit). Create `docs/engineering/TEST_EVIDENCE.md` with: the environment block; one table row per case ID above with fixture ID (the synthetic fixture name and version), result (`PASS`, `FAIL`, `NOT RUN`), timestamp from the run output, the test file and test name that proves it, and reviewer `PENDING`; a classification evidence table with 5 hand-checked examples (comment ID, list version, expected entries and positions worked out by hand from the docs rule, actual output); a moderation evidence table with one hide, one allow, one unhide and one appeal-and-resolve (actor, reason, timestamp, result). Mark anything not run as `NOT RUN`. Never edit a result to match an expectation. Write the first entry in `_state/PROPOSED-DOC-UPDATES.md`. Update the case table in `_state/PROGRESS.md` from the recorded results.

## Process
1. **Explore (read-only):** read the register requirements and the test names.
2. **Plan:** at most 6 bullets: what runs, how timestamps and versions are captured.
3. **Tests first:** not applicable. This stage runs and records. If a case has no test, mark `NOT RUN` and report.
4. **Implement:** run, then write the register from the real output.
5. **Verify:** each `PASS` row cites a test that ran in this session. Each hand-checked example was worked out before looking at the output.
6. **Self-review the diff:** only the two new files and the progress update.

## Constraints
- Follow `01-AGENT-RULES.md`. Recap: facts only, no narration.
- Standards: `§S7` (evidence format, unrun means `NOT RUN`), `§S9` (definition of done), `§S3` (no personal data in evidence).
- Do not build: new tests, production code, claims of acceptance, a reviewer name, any staging result.
- No new dependencies.
- Never edit, skip or delete a test to improve results. Do not rerun until green without recording the failures first.
- Evidence uses synthetic fixtures only. No real comments, tokens or credentials.
- Do not edit `docs/engineering/TESTING_STRATEGY.md` or `HANDOVER.md`.

## Acceptance (done means)
- [ ] `docs/engineering/TEST_EVIDENCE.md` exists with every case row, results taken from this run
- [ ] Each `PASS` names the proving test and timestamp
- [ ] Classification and moderation evidence tables filled from real output
- [ ] Anything not run is `NOT RUN`, including `CG-X-OP1` and `CG-X-RG1`
- [ ] Reviewer column is `PENDING` everywhere
- [ ] `_state/PROPOSED-DOC-UPDATES.md` has the proposal
- [ ] `_state/PROGRESS.md` case statuses updated (`55` DONE)

## Failure budget
If the same check still fails after 3 focused attempts, or progress stalls, stop. Report what you tried, what you observed and your best hypothesis. Do not keep looping, weaken a test, widen scope or add a workaround.

## Output contract
Finish with a **verification report**: (1) files changed, (2) exact commands and results, (3) case IDs recorded with status, (4) new dependencies (none), (5) assumptions, (6) open questions, (7) human review focus: every `PASS` row against the log, the hand-checked examples, the reviewer sign-off still owed. Propose a Conventional Commit (`docs: record test evidence for F1 to F4`) and a PR description with the AI-assistance record.

## Stop and ask if
A case has no test · a failure appears you cannot explain · you are asked to mark a case `PASS` without a run · reviewer or signatory names are requested from you.
