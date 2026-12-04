# 71 — Backup, restore and incident runbook · CommentGuard

**Stage:** Ship
**Mode:** Agent (staging copy only)  ·  **Fresh chat:** yes
**Run after:** `70-deployment-staging.md`, and `39` for retention scripts.
**Attach / @-reference:** `docs/operations/DEPLOYMENT.md` ("Backups, retention and recovery ownership", "Minimal incident runbook"), `docs/handover/HANDOVER.md`, `ai-prompts/01-AGENT-RULES.md`, `02-STANDARDS.md` (§S3 breach readiness, §S5), `_state/SPEC-LOCK.md`, `docs/engineering/TEST_EVIDENCE.md`
**Anchor:** `docs/operations/STAGING_AND_RELEASE.md` from `70`.
**Gate:** CG-06 (retention, signatory) closed or approved. Backup retention value is an input.
**Human inputs needed:** the client technical contact runs or approves backups and names the incident contact. The human provides a staging backup and an isolated empty PostgreSQL to restore into. **No production data.**
**Produces:** `docs/operations/RUNBOOK.md` (new), `scripts/restore-verify.*` (read-only checks on a restored database), evidence rows in `docs/engineering/TEST_EVIDENCE.md`.

## Role
A senior operations-minded engineer writing a runbook a client's technical contact can follow at 2 a.m., and proving the restore works.

## Context
- Ownership: the client moderator or owner owns comment, word-list and audit retention; the client technical contact owns database backups (`docs/operations/DEPLOYMENT.md`).
- Proposed baseline until CG-06 closes: daily encrypted PostgreSQL backups, seven daily copies, stored apart from production credentials. Restore at least one isolated sample before M3 and after material schema changes. Recovery point and time are not sold as an SLA.
- Incident types in the docs: incorrect matching or moderation; comment or data exposure; bad deploy or migration; database outage.
  - Incorrect matching: pause classification, preserve seed, word-list and classification versions, get the moderator's correction, identify affected comments, never claim a live Meta action.
  - Exposure: revoke affected sessions, stop public sharing, preserve sanitised evidence, notify the client owner.
  - Bad migration: stop writes, compare version and migration, roll back only if schema-compatible, otherwise forward-fix or restore with approval.
  - Database outage: comments stay unclassified or unmoderated, state is retryable, reconcile versions after recovery.
- Breach readiness (`02-STANDARDS.md §S3`): inform each affected person and the Data Protection Board without delay, with the detailed report due within 72 hours. Audit entries must answer what, when, how many, which data. The client's counsel confirms the process.
- Monitoring watches seed validation failures, classification errors, moderation conflicts, audit growth, database health and backup age, with alerts carrying no comment payloads.
- Case: `CG-X-OP1` (restore half).

## Task
(1) Write `docs/operations/RUNBOOK.md`: backup schedule, encryption and storage location (as values the client supplies), retention, how to take a manual backup, how to restore into an isolated database, verification steps, the four incident playbooks with first actions, who to contact (placeholders the client fills), how to find which comments were affected using version and audit data, breach-intimation steps flagged for counsel, and rotation steps for `SESSION_SECRET` and database credentials. (2) Write `scripts/restore-verify.*`: read-only, takes a database URL, prints counts of comments, word-list versions, classifications, decisions, appeals and audit entries, verifies unique-key and append-only constraints exist and that no decision references a missing classification, prints no comment text. (3) Run a drill on staging: backup, restore into an isolated empty database, run the verify script, and check one representative seed, list, classification and moderation record end to end by id. (4) Record the drill (commands, timing, counts, result, who ran it) in `docs/engineering/TEST_EVIDENCE.md` under `CG-X-OP1` restore half. If more than about 15 files change, split runbook, script, drill.

## Process
1. **Explore (read-only):** read the deployment docs, schema and `70`'s runbook.
2. **Plan:** at most 6 bullets. Stop if no isolated database is available.
3. **Tests first:** write the verify script's own tests with a seeded disposable database and a deliberately broken one (missing classification reference). Show the broken case fails.
4. **Implement:** runbook and script. Run the drill.
5. **Verify:** `format:check`, `lint`, `typecheck`, `test:integration`, `audit`, and the drill results.
6. **Self-review the diff:** no secrets, no real contacts.

## Constraints
- Follow `01-AGENT-RULES.md`. Recap: facts only, commands read from the repo.
- Standards: `§S5` (backups, drilled restore recorded, rollback), `§S3` (breach readiness, no personal data in logs or evidence), `§S1` (secrets rotation).
- Do not build: automated backup infrastructure, a backup service, alerting vendors, SLAs, DR region failover.
- Human-only: operating backups, production restore, contacting the Board or affected persons, legal wording.
- No new dependencies. Never edit, skip or delete a test.
- Run restore only into an empty disposable database. Never print comment text or secrets.
- Do not edit `docs/operations/DEPLOYMENT.md`; propose changes in `_state/PROPOSED-DOC-UPDATES.md`.

## Acceptance (done means)
- [ ] `docs/operations/RUNBOOK.md` covers backup, restore, four incidents, breach steps (marked for counsel) and rotation
- [ ] `scripts/restore-verify.*` tested on a good and a broken database
- [ ] Drill recorded with commands, timing, counts and a by-id check of one seed, list, classification and moderation record (`CG-X-OP1` restore half)
- [ ] No comment text or secret appears in any output or evidence
- [ ] Format, lint, typecheck, tests and audit pass
- [ ] Standards: `§S5` backup and restore, `§S3` breach readiness
- [ ] `_state/PROGRESS.md` updated (`71` DONE)

## Failure budget
If the same check still fails after 3 focused attempts, or progress stalls, stop. Report what you tried, what you observed and your best hypothesis. Do not keep looping, weaken a test, widen scope or add a workaround.

## Output contract
Finish with a **verification report**: (1) files changed, (2) exact commands and results, (3) case IDs covered (`CG-X-OP1`), (4) new dependencies (none), (5) assumptions, (6) open questions, (7) human review focus: breach section for counsel, drill evidence, rotation steps. Propose a Conventional Commit (`docs: add runbook and restore verification`) and a PR description with the AI-assistance record.

## Stop and ask if
No isolated database exists · only production data is available · CG-06 retention is open and a backup value is needed · you are asked to write legal notification text as final.
