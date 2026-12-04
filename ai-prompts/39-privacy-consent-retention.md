# 39 — Privacy, retention and erasure hooks · CommentGuard

**Stage:** Build
**Mode:** Plan then Agent  ·  **Fresh chat:** yes
**Run after:** `38-ui-states-and-a11y.md`. F1–F4 and logging exist.
**Attach / @-reference:** `docs/architecture/ARCHITECTURE.md` ("Security and privacy model"), `docs/operations/DEPLOYMENT.md` ("Backups, retention and recovery ownership"), `docs/handover/HANDOVER.md`, `ai-prompts/01-AGENT-RULES.md`, `02-STANDARDS.md` (§S3, §S1 logging), `_state/SPEC-LOCK.md`, `_state/PLAN.md`
**Anchor:** the admin-script pattern from `scripts/create-moderator.*` (`15`) and the audit writer (`16`).
**Gate:** CG-06 (retention, signatory, representative data) closed or approved assumption. Erasure approach needs owner approval and is flagged for counsel.
**Human inputs needed:** retention values, grievance contact, and the owner's decision on erasure by anonymisation.
**Produces:** `src/server/retention.*`, `scripts/retention-*.*`, `scripts/erase-author.*`, tests under `tests/integration/retention*`, a short moderator-facing notice of what is stored. The data inventory document itself is written later in `72`.

## Role
A senior engineer adding the technical privacy hooks a client's counsel will review, without claiming compliance.

## Context
- Personal data held: comment text, author display label, timestamp, optional post reference; matched entries and positions derived from them; moderator login identifier and password hash; decisions, reasons, appeal reasons and audit entries.
- Comments come from a social platform, not from a form in this app. There is no consent capture for commenters and none may be invented (`02-STANDARDS.md §S3`).
- Retention names: `AUDIT_RETENTION_DAYS`, `BACKUP_RETENTION_DAYS`. Comment and audit retention need written agreement before production (`docs/operations/DEPLOYMENT.md`). Backups: daily encrypted copies, seven daily, stored apart from production credentials.
- Decisions and audit entries are append-only (`ADR-002`), which conflicts with erasure. Proposed approach pending CG-06: anonymise `authorLabel` and `text`, null the `reason` text if it quotes the comment, keep IDs, counts, decision values and timestamps.
- Audit must be able to answer what, when, how many, which data (breach readiness).
- Offboarding: the client owns operator offboarding (`ADR-003`).
- Minors: the docs do not flag minors, and the product collects no age. Confirm status in `_state/SPEC-LOCK.md`.

## Task
Build, as one-off admin scripts (never HTTP endpoints): a retention report listing counts by age against the approved values; a retention job (dry-run by default, `--apply` required) that anonymises comments, classifications' stored matches text and appeal reasons older than the approved period and deletes nothing that the approved plan keeps; an author erasure script that finds all comments by an exact `authorLabel` for one business, shows a dry-run count, and with `--apply` anonymises them and records an audit entry without the erased text; a moderator-facing page section or text stating what is stored and why, the grievance contact (from config supplied by the client) and how to request erasure; an audit query that can count affected rows for a given period and kind of data. Write the approach into `_state/SPEC-LOCK.md` as `ASSUMPTION — needs owner approval` if not approved. If more than about 15 files change, do the report, the job, the erasure script, the notice.

## Process
1. **Explore (read-only):** read the attached docs, the schema and the audit writer.
2. **Plan:** at most 6 bullets. State which retention values are approved and which are placeholders. Stop on an open gate.
3. **Tests first:** failing integration tests on a disposable database: dry-run changes nothing; `--apply` anonymises only rows older than the period and only in the target business; classification and decision IDs, counts and timestamps survive; erasure by author touches that author only; the audit entry exists and holds no erased text; logs from the scripts hold no comment text; another business's rows are untouched. Show them fail.
4. **Implement:** smallest change that passes.
5. **Verify:** `format:check`, `lint`, `typecheck`, `test`, `test:integration`, `build`, `audit`.
6. **Self-review the diff:** no endpoint or schedule was added.

## Constraints
- Follow `01-AGENT-RULES.md`. Recap: plain scripts, dry-run first, no narration comments.
- Standards: `§S3` (inventory limited to listed fields, retention per approved values, erasure path, security log retention keeps personal data out, breach readiness), `§S1` logging (no comment text), `§S5` (admin tasks are scripts).
- Do not build: consent screens for commenters, cookie banners, tracking, analytics, a public privacy portal, automatic deletion on a timer, age collection, a claim of DPDP compliance.
- No new dependencies.
- Never edit, skip or delete a test. Never run `--apply` against anything except a disposable database.
- Use synthetic data only. No real personal data in sessions.
- No protected files change.

## Acceptance (done means)
- [ ] Retention report, retention job and author erasure exist as dry-run-first scripts
- [ ] Tests prove scope (business, author, age) and that history identifiers and counts survive
- [ ] Audit entry records the erasure without the erased content
- [ ] Moderator-facing notice states what is stored and the client's grievance contact
- [ ] No endpoint or scheduler added
- [ ] Format, lint, typecheck, tests, build and audit pass
- [ ] Standards: `§S3` inventory, retention, erasure, breach-readiness items
- [ ] Diff contains only this stage's work
- [ ] `_state/PROGRESS.md` updated (`39` DONE; legal items listed)

## Failure budget
If the same check still fails after 3 focused attempts, or progress stalls, stop. Report what you tried, what you observed and your best hypothesis. Do not keep looping, weaken a test, widen scope or add a workaround.

## Output contract
Finish with a **verification report**: (1) files changed, (2) exact commands and results, (3) case IDs touched (none directly; supports `CG-X-SC2`), (4) new dependencies (none), (5) assumptions (erasure approach, retention values), (6) open questions for the owner and counsel, (7) human review focus: anonymisation fields, `--apply` guards, audit content. Propose a Conventional Commit (`feat(privacy): add retention and author erasure scripts`) and a PR description with the AI-assistance record. List items for the client's counsel; do not say the product is compliant.

## Stop and ask if
CG-06 is open · the owner wants hard deletion of audit or decisions · a retention rule would conflict with a legal obligation you cannot verify · any script would run against a non-disposable database.
