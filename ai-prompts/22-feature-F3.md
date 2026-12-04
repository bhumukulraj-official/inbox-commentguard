# 22 — Feature F3: flag literal matches · CommentGuard

**Stage:** Build
**Mode:** Plan then Agent  ·  **Fresh chat:** yes (write matcher tests from the docs first)
**Run after:** `21-feature-F2.md`. Comments can be loaded and a versioned list saved.
**Attach / @-reference:** `docs/product/PILOT_SPEC.md` §F3 and "State and action rules", `docs/architecture/adr/ADR-004-matching.md`, `docs/engineering/TESTING_STRATEGY.md` (CG-F3-P/F, "State, matching and audit checks"), `ai-prompts/01-AGENT-RULES.md`, `02-STANDARDS.md` (§S1, §S6, §S7), `_state/SPEC-LOCK.md`, `_state/PLAN.md`
**Anchor:** F1 and F2 files (`src/domain/*`, `src/server/*`, `src/app/*`). Imitate their pure-domain-plus-thin-service split.
**Gate:** CG-04 (re-classification after edit), GAP-02 (worker identity), GAP-03 (match positions, folding, overlaps) closed or approved assumptions. CG-02 is resolved and is the rule you implement.
**Human inputs needed:** none beyond the gates.
**Produces:** `src/domain/matcher.*`, `src/domain/comment-state.*` (the received/classified/queued part), `src/server/classify.*`, a "run classification" action and result summary on the comments page, tests under `tests/unit/matcher*`, `tests/integration/classify*`. May append labelled assumptions to `_state/SPEC-LOCK.md`.

## Role
A senior engineer implementing a deterministic literal text matcher and its idempotent classification service.

## Context
- Rule (CG-02, ADR-004): trim entries, then case-insensitive literal substring match over stored comment text. No stemming, synonyms, translation, language detection, regex or model.
- Output: a `Classification` with flagged or unflagged, matched entries, positions and the word-list version. Unique `commentId + wordListVersion`. Re-run for the same pair is idempotent.
- State: `received → classified`. Flagged comments also enter `queued` in the same transaction. Unflagged stay `classified` with no queue action.
- Empty state: no comments or no active entries gives a true empty result. Default (needs owner approval, record in `_state/SPEC-LOCK.md`): with zero active entries, write no classification, keep comments `received`, and tell the moderator to add words.
- Error state: invalid text or list leaves the comment unclassified and retryable. No hide action ever happens here.
- Re-run after a list edit is explicit only (`RECLASSIFY_ON_LIST_CHANGE=false`). A new version produces a new `Classification` and keeps the old one. Default for comments already `queued` or decided: status is unchanged and the new classification is recorded (needs owner approval).
- Worker actor performs classification when a moderator triggers it. Worker cannot hide, allow or edit the list.
- Positions default (GAP-03): zero-based UTF-16 offsets into the stored text; case-folding must not change string length (keep a character unchanged if lowercasing alters its length, for example `İ`); every non-identical occurrence of every entry is recorded, overlaps included.
- Cases: `CG-F3-P`, `CG-F3-F`, `CG-X-MT1`, `CG-X-VR1`, `CG-X-ST1` (received/classified/queued).

## Task
Add: pure `findMatches(text, entries)` returning `{entry, start, end}[]` sorted by start then entry, with no I/O; pure transition functions for `received → classified` and `classified → queued`; a `classifyComments` service that reads the active list, loops the moderator-selected comments (default: all `received`), and for each in a transaction creates the classification (skipping if one exists for that list version), applies the state change, and writes an audit entry as the worker actor; an explicit "re-run with current list" option; a comments-page action showing counts (processed, flagged, skipped, failed) and, per comment, matched entries and positions as text with `<mark>`-style rendering built from offsets, not from HTML strings. Per-comment failures are isolated and retryable. If more than about 15 files change, do matcher, transitions, service, UI.

## Process
1. **Explore (read-only):** read the F1 and F2 anchors and the attached docs.
2. **Plan:** at most 6 bullets. State the position and folding rule you will implement and any assumption written to SPEC-LOCK. Stop on an open gate.
3. **Tests first:** failing unit tests from the docs, each named for behaviour with a case ID: upper/lower/mixed case matches; entry is trimmed before matching; substring inside a larger word matches (`scam` in `scammers`); `scammer` does not match `scam`; entry `a.*b` is matched literally; no match for stem or synonym (`bought` vs `buy`); punctuation next to a word; internal whitespace is literal; duplicate entries record one match each only if the list allows duplicates; empty entry list returns none; non-English text with Devanagari entry matches under the same rule; `İ` does not shift later positions; overlapping entries both recorded (`CG-X-MT1`, `CG-F3-P/F`). Integration: flagged comment becomes `queued`; unflagged stays `classified`; second run for the same list version creates no second row and no state change; list edit then explicit re-run creates a second classification and keeps the first (`CG-X-VR1`); invalid input leaves the comment unclassified; worker cannot hide; anonymous 401; other business 403. Show them fail.
4. **Implement:** smallest change that passes.
5. **Verify:** `format:check`, `lint`, `typecheck`, `test`, `test:integration`, `build`, `audit`.
6. **Self-review the diff:** matcher has no dependencies and no regex built from entries. List files not in *Produces*.

## Constraints
- Follow `01-AGENT-RULES.md`. Recap: matcher is a pure function, no `any`, comments only for CG references, mirror F1 and F2.
- Standards: `§S1` (matcher never builds a regex from user input, no comment text in logs, `classification.create` allowed to worker only through the service), `§S6` (unique key, transaction, UTC), `§S7` (every matcher branch covered, deterministic clock).
- Do not build: stemming, synonyms, translation, language detection, fuzzy or phonetic match, regex entries, model scoring, auto-hide or auto-allow, scheduled or background classification, a queue or worker process.
- No new dependencies. Property-based testing library only if the plan names it.
- Never edit, skip or delete an existing test. Test expectations are written from the docs, never copied from matcher output.
- Do not claim complete detection anywhere in UI text. Say matches are literal and may include false positives and miss others.
- No protected files change.

## Acceptance (done means)
- [ ] `CG-F3-P`: listed substrings flagged with entries, positions and list version
- [ ] `CG-F3-F`: no stem, synonym, translation, regex or model match; invalid input retryable; re-run creates no duplicate; worker cannot hide
- [ ] `CG-X-MT1`: all listed matcher edge cases covered by unit tests
- [ ] `CG-X-VR1`: old classifications kept after a list edit, explicit re-run uses the new version without duplicates
- [ ] `CG-X-ST1` (received, classified, queued): legal and illegal transitions tested
- [ ] Format, lint, typecheck, tests, build and audit pass
- [ ] Standards: `§S1`, `§S6`, `§S7` checks for this feature
- [ ] Diff contains only F3 work
- [ ] `_state/PROGRESS.md` updated (`22` DONE, cases covered)

## Failure budget
If the same check still fails after 3 focused attempts, or progress stalls, stop. Report what you tried, what you observed and your best hypothesis. Do not keep looping, weaken a test, widen scope or add a workaround.

## Output contract
Finish with a **verification report**: (1) files changed, (2) exact commands and results, (3) case IDs covered, (4) new dependencies (none), (5) assumptions written to SPEC-LOCK, (6) open questions, (7) human review focus: `findMatches`, the folding and offset rule, transaction in `classifyComments`, matcher tests. Propose a Conventional Commit (`feat(classify): flag comments by literal word-list match`) and a PR description (summary, case IDs, test plan, security and privacy impact, AI-assistance record).

## Stop and ask if
CG-04, GAP-02 or GAP-03 is open · a request asks for fuzzy, stem or regex matching · the owner wants automatic classification after list saves · a transition for a decided comment after re-run cannot be derived from the docs.
