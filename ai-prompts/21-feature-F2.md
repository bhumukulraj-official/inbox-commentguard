# 21 — Feature F2: editable word list · CommentGuard

**Stage:** Build
**Mode:** Plan then Agent  ·  **Fresh chat:** yes
**Run after:** `20-feature-F1.md`. The comments page, `importSeed` and the permission table exist.
**Attach / @-reference:** `docs/product/PILOT_SPEC.md` §F2, `docs/engineering/TESTING_STRATEGY.md` (CG-F2-P/F), `docs/architecture/adr/ADR-002-data.md`, `ai-prompts/01-AGENT-RULES.md`, `02-STANDARDS.md` (§S1, §S4, §S6), `_state/SPEC-LOCK.md`, `_state/PLAN.md`
**Anchor:** the F1 files: `src/domain/seed-fixture.*`, `src/server/seed-import.*`, `src/app/comments/*`. Imitate their structure, naming and test layout.
**Gate:** CG-04 (limits, duplicate handling, re-classification after edit) closed or approved assumption.
**Human inputs needed:** none beyond CG-04.
**Produces:** `src/domain/word-entry.*` (normalisation, validation), `src/server/word-list.*`, route or action, page `src/app/word-list/*`, tests under `tests/unit/word-entry*`, `tests/integration/word-list*`.

## Role
A senior full-stack engineer extending an existing Next.js moderation app with a versioned word list.

## Context
- Actor: moderator. Input: word or phrase, optional active flag, list version. Output: a saved `WordList` used by later classification (`docs/product/PILOT_SPEC.md` §F2).
- Validation: non-empty trimmed entries, length and count limits (`WORD_LIST_MAX_ENTRIES`, entry length from CG-04), duplicate handling per CG-04.
- Empty state: an empty list with an add action. Classification yields no flags until words exist.
- Error state: an invalid or duplicate entry leaves the prior list unchanged and shows field errors. Permission failure: worker and anonymous cannot edit, another business's list is denied.
- Every edit creates a new `WordList` version. Old versions and the classifications that used them are kept (`ADR-002`). `RECLASSIFY_ON_LIST_CHANGE` is `false`: saving never triggers classification.
- A save carries the base version. A stale base version returns 409 and changes nothing. A save accepts an idempotency key, so a double submit creates one version.
- Entries are matched case-insensitively later (`ADR-004`). Store the trimmed value as typed and compare duplicates case-insensitively.
- Audit: list edits.
- Cases: `CG-F2-P`, `CG-F2-F`, support for `CG-X-VR1`.

## Task
Add: pure `normaliseEntry` and `validateEntrySet` in `src/domain`; a `saveWordList` service that, in one transaction, checks permission, base version and idempotency key, validates the whole set, writes a new `WordList` row with its `WordEntry` rows, marks the previous version superseded, and writes an audit entry; a read function for the active list and for version history; a word-list page with add, edit, deactivate, field errors, empty state, stale-version message ("the list changed, refresh") and a visible current version number. Match F1's layout and error handling exactly. No classification here. If more than about 15 files change, do domain, service, page.

## Process
1. **Explore (read-only):** read the F1 anchor and the attached docs.
2. **Plan:** at most 6 bullets, including how duplicates and limits follow CG-04. Stop on an open gate.
3. **Tests first:** failing tests: unit — empty after trim, over-length, over-count, duplicate differing only by case or surrounding spaces, internal punctuation preserved (`CG-F2-F`); integration — add, edit and deactivate produce a new version while the old one stays readable (`CG-F2-P`); an invalid save leaves the active version unchanged; stale base version returns 409; same idempotency key twice creates one version; worker 403; anonymous 401; other business denied; audit entry written; saving does not create a classification (`CG-X-VR1` support). Show them fail.
4. **Implement:** smallest change that passes.
5. **Verify:** `format:check`, `lint`, `typecheck`, `test`, `test:integration`, `build`, `audit`.
6. **Self-review the diff:** compare with F1 style. List files not in *Produces*.

## Constraints
- Follow `01-AGENT-RULES.md`. Recap: mirror F1, plain functions, domain vocabulary (`entry`, `word list`, `version`).
- Standards: `§S1` (`wordlist.edit` permission and `businessId` check on server, allow-list validation, text rendering), `§S6` (409 on stale version, idempotency key, transaction, FK and unique constraints from `14`), `§S4` (labelled fields, error text tied to fields).
- Do not build: regex, wildcard or synonym entries, stemming, import or export of lists, per-comment lists, multiple active lists, automatic re-classification on save, shared lists across businesses.
- No new dependencies unless the plan names them.
- Never edit, skip or delete a test. Never edit applied migrations.
- Entries are user text: encode on output, never log them.
- No protected files change.

## Acceptance (done means)
- [ ] `CG-F2-P`: moderator adds, edits, deactivates valid entries and a new version is saved, old version readable
- [ ] `CG-F2-F`: empty, overlong, duplicate entries leave the list unchanged; worker, anonymous, cross-business denied
- [ ] Stale base version and double submit behave as specified
- [ ] Saving the list does not create or change any classification
- [ ] Tests at unit (validators) and integration (service, permissions) level, named after case IDs
- [ ] Format, lint, typecheck, tests, build and audit pass
- [ ] Standards: `§S1`, `§S6`, `§S4` checks for this feature
- [ ] Diff contains only F2 work
- [ ] `_state/PROGRESS.md` updated (`21` DONE, cases covered)

## Failure budget
If the same check still fails after 3 focused attempts, or progress stalls, stop. Report what you tried, what you observed and your best hypothesis. Do not keep looping, weaken a test, widen scope or add a workaround.

## Output contract
Finish with a **verification report**: (1) files changed, (2) exact commands and results, (3) case IDs covered, (4) new dependencies (none), (5) assumptions (limits, duplicate rule from CG-04), (6) open questions, (7) human review focus: version creation transaction, duplicate rule, permission check. Propose a Conventional Commit (`feat(word-list): add versioned editable word list`) and a PR description (summary, case IDs, test plan, security and privacy impact, AI-assistance record).

## Stop and ask if
CG-04 is open · the docs and the owner disagree on whether edits re-run classification · an entry type beyond plain text is requested · the F1 anchor does not exist.
