# 72 — Handover documents · CommentGuard

**Stage:** Ship
**Mode:** Agent  ·  **Fresh chat:** yes
**Run after:** `70`, `71`, `63`, `55`. The code is final for this release.
**Attach / @-reference:** `docs/handover/HANDOVER.md`, `docs/operations/DEPLOYMENT.md`, `docs/architecture/ARCHITECTURE.md`, `ai-prompts/01-AGENT-RULES.md`, `02-STANDARDS.md` (§S3, §S13), `docs/operations/RUNBOOK.md`, `docs/engineering/TEST_EVIDENCE.md`, `docs/handover/DEPENDENCIES_AND_LICENCES.md`, `_state/SPEC-LOCK.md`, `_state/PROGRESS.md`
**Anchor:** none.
**Gate:** CG-06 (retention, signatory) and GAP-05 (export) read for what to document. CG-07 is listed as open where it is.
**Human inputs needed:** hosting and support contacts, retention values, the acceptance signatory name. The agent writes `TBD — owner to supply` for anything not given.
**Produces:** new files `docs/handover/AS_BUILT.md`, `DATA_INVENTORY.md`, `SECRETS_AND_ROTATION.md`, `KNOWN_LIMITATIONS.md`, root `CHANGELOG.md`, and proposals in `_state/PROPOSED-DOC-UPDATES.md`. Existing docs are not edited.

## Role
A senior engineer documenting what was built, from the final code, for a client who will own it.

## Context
- The handover checklist expects: source and licence terms, F1–F4 demonstration evidence, staging or live URL, migrations and tested restore, hosting billing and rotated secrets (no Meta connector), operational transfer, final acceptance (`docs/handover/HANDOVER.md`).
- Product-specific artifacts to cover: the seed fixture and its labelling; the versioned word list and hand-checked matches; preview moderation evidence with actor, reason and timestamp; re-classification behaviour; permission evidence.
- Truthful description in HANDOVER: "proposed CommentGuard seeded moderation pilot for one brand/creator". Do not call it Meta-connected, built or delivered beyond what evidence shows.
- Data inventory content: comment text, author display label, timestamp, optional post reference; matched entries and positions; moderator identifier and password hash; decisions, reasons, appeals, audit entries. Processors: hosting, PostgreSQL host, backup storage, any email provider the auth choice needs.
- Retention and offboarding are owned by the client (CG-06, ADR-003). The product has no consent screen for commenters; counsel decides notice and basis.
- Source transfer: invite the client to its own hosting and database rather than emailing passwords; rotate temporary secrets; remove developer access only after the client verifies seed, matching, moderation and restore.
- Limitations disclosed in the docs: false positives and false negatives possible, literal matching only, preview-only, no live Meta, no SLA.

## Task
Write from the code, config and evidence, not from the plan: `AS_BUILT.md` (modules, routes, tables and constraints as implemented, env names, commands as in `package.json`, deviations from the docs with ADR references, state machine as coded); `DATA_INVENTORY.md` (fields, purpose, where stored, who sees it, retention value or `TBD`, erasure path from `39`, processors, items for counsel); `SECRETS_AND_ROTATION.md` (every secret by name, where it lives, how to rotate: `SESSION_SECRET`, database credentials, moderator password; no values); `KNOWN_LIMITATIONS.md` (matching limits, preview-only, open decisions with status, SLA not sold, anything `NOT RUN` in the evidence); `CHANGELOG.md` in Keep a Changelog 1.1.0 format with an `Unreleased` section and `0.x` entries. In `_state/PROPOSED-DOC-UPDATES.md` propose, do not apply, edits to `HANDOVER.md` and `TESTING_STRATEGY.md`. Every command you write must be run first. If more than about 15 files change, write one document at a time.

## Process
1. **Explore (read-only):** read the code, schema, scripts, evidence and the handover checklist.
2. **Plan:** at most 6 bullets listing each document and its main source files.
3. **Tests first:** not applicable. For every command or path you document, run it and note the result.
4. **Implement:** write the documents. State only what exists.
5. **Verify:** a second pass: each statement cites a file, command output or evidence row. Remove anything unsupported.
6. **Self-review the diff:** new files only; no secrets, no real contacts or comments.

## Constraints
- Follow `01-AGENT-RULES.md`. Recap: facts only, no marketing language.
- Standards: `§S13` (as built, ADR for deviations, handover pack contents), `§S3` (data inventory, processors, open legal items), `§S1` (secrets named, never valued).
- Do not build: code, new features, a public case study, a compliance statement. Do not state that the product is Meta-connected, secure or compliant.
- No new dependencies. Never edit, skip or delete a test.
- Human-only: acceptance, payment, licence terms, contacts.
- Never print secrets. Use synthetic examples only.
- Do not edit `docs/handover/HANDOVER.md` or `internal-files/`; propose only.

## Acceptance (done means)
- [ ] Five new documents exist and every command in them was run
- [ ] Data inventory matches the schema and lists processors and counsel items
- [ ] Limitations list includes every `NOT RUN` item and every open decision with status
- [ ] No claim of live Meta, completeness, security or compliance
- [ ] No secrets, real contacts or real comments
- [ ] `_state/PROPOSED-DOC-UPDATES.md` lists the proposed edits to `HANDOVER.md` and `TESTING_STRATEGY.md`
- [ ] Format and lint (for markdown, if configured) pass
- [ ] `_state/PROGRESS.md` updated (`72` DONE)

## Failure budget
If the same check still fails after 3 focused attempts, or progress stalls, stop. Report what you tried, what you observed and your best hypothesis. Do not keep looping, widen scope or add a workaround.

## Output contract
Finish with a **verification report**: (1) files changed, (2) commands run, (3) case IDs referenced, (4) new dependencies (none), (5) assumptions, (6) items marked `TBD — owner to supply`, (7) human review focus: data inventory, limitations, secrets list. Propose a Conventional Commit (`docs: add as-built handover pack`) and a PR description with the AI-assistance record.

## Stop and ask if
Code and docs disagree and the as-built version looks like a defect · evidence is missing for something you would otherwise state · you are asked to describe the product as accepted or delivered.
