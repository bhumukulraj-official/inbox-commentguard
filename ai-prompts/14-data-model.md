# 14 — Data model · CommentGuard

**Stage:** Start
**Mode:** Plan then Agent  ·  **Fresh chat:** yes
**Run after:** `12-scaffold.md` and `13-ci-guardrails.md`. Prisma and a disposable test database work.
**Attach / @-reference:** `docs/architecture/ARCHITECTURE.md` ("Conceptual data model"), `docs/architecture/adr/ADR-002-data.md`, `docs/product/PILOT_SPEC.md` ("State and action rules"), `ai-prompts/01-AGENT-RULES.md`, `02-STANDARDS.md` (§S3, §S6), `_state/SPEC-LOCK.md`, `_state/PLAN.md`
**Anchor:** none yet
**Gate:** CG-03 (seed bounds), CG-04 (list limits, duplicates), CG-05 (decision, appeal and reason columns), CG-06 (retention fields) closed or approved assumptions.
**Human inputs needed:** none.
**Produces:** `prisma/schema.prisma`, `prisma/migrations/*` (new, reversible approach per the plan), `prisma/seed.*` with synthetic data, `tests/integration/schema/*`. Protected files created here: migrations.

## Role
A senior backend engineer designing a small PostgreSQL schema for versioned word lists and an append-only moderation log.

## Context
- Tables: `Comment(id, businessId, seedCommentId, authorLabel, text, postedAt, status)`, `WordList(id, businessId, version, status, createdBy)`, `WordEntry(id, wordListId, value, active)`, `Classification(id, commentId, wordListVersion, status, matches, positions, createdAt)`, `ModerationDecision(id, commentId, classificationId, decision, reason, actor, createdAt)`, `Appeal(id, commentId, status, reason, createdAt, resolvedBy)`, `AuditEntry(actor, action, resource, timestamp, outcome)` (`docs/architecture/ARCHITECTURE.md`).
- All rows carry a stable opaque ID, `businessId` and created/updated timestamps. Decisions and audit entries are append-only.
- Uniques: `businessId + seedCommentId`; `commentId + wordListVersion` (ADR-002).
- Comment `status` values: `received`, `classified`, `queued`, `hidden_or_allowed`, `appealed`. Decision values: `hide`, `allow`, `unhide`. Whether an appeal resolution is a decision value is settled by CG-05 in `_state/SPEC-LOCK.md`.
- A word-list edit creates a new version and keeps old classifications (`PILOT_SPEC.md`). One active list per business.
- Money is not stored. Times are `timestamptz` UTC. Idempotency keys are stored for decisions, appeals and word-list saves (`02-STANDARDS.md §S6`).
- Seed data is synthetic and labelled. Comment text is third-party personal data.

## Task
Model the seven tables plus idempotency keys and a `source` label on imported comments, with: foreign keys, unique constraints above, `CHECK` constraints on status and decision values, entry value non-empty after trim and bounded by the CG-04 limit, text bounded by the CG-03 limit, a unique index on `(businessId, lower(trim(value)))` per list if CG-04 rejects duplicates, indexes on every foreign key and on the queue lookup (`businessId, status`), and a DB rule or trigger that rejects `UPDATE` and `DELETE` on `ModerationDecision` and `AuditEntry`. Provide a down or reset path as the plan specifies. Add a small synthetic seed script: one business, one moderator placeholder (no real credentials), 12 comments covering flagged, unflagged, substring-in-larger-word, mixed case, punctuation, non-English and a duplicate-text case, and a word list of 4 entries. If more than about 15 files change, split schema, then migration, then seed.

## Process
1. **Explore (read-only):** read the attached docs, the Prisma setup and the integration-test config.
2. **Plan:** at most 6 bullets: columns that depend on CG answers, how append-only is enforced, how the disposable test database is created. Stop on an open gate.
3. **Tests first:** write failing integration tests for each constraint: duplicate seed ID, duplicate classification for the same comment and list version, bad status, over-limit text, `UPDATE`/`DELETE` on decisions and audit, missing foreign key. Name them after the rule (for example `rejects a second classification for the same comment and list version`) and tag `CG-F1-F`, `CG-F3-F`, `CG-X-AU1`.
4. **Implement:** schema and migration to make them pass.
5. **Verify:** `format:check`, `lint`, `typecheck`, `test:integration`, `audit`. Apply the migration to an empty disposable database and to one with the seed.
6. **Self-review the diff:** unused columns, speculative tables, files outside *Produces*.

## Constraints
- Follow `01-AGENT-RULES.md`. Recap: domain vocabulary, no speculative fields, schema comments only for CG references.
- Standards: `§S6` (constraints mirror code, UTC `timestamptz`, opaque IDs, FK indexes, transactions), `§S3` (store only the inventory fields; no age, phone, location), `§S1` (no raw SQL from strings).
- Do not build: tables for Meta tokens, platform page IDs, users beyond what the auth library requires (that is `15`), model outputs, payments, tenants beyond `businessId`.
- No new dependency.
- Never edit applied migrations. New change means a new migration.
- Seed text is synthetic. Do not paste real comments.
- Never run destructive commands against a non-disposable database.

## Acceptance (done means)
- [ ] Every constraint above has a failing-then-passing integration test with a case-tagged name
- [ ] Migration applies cleanly to an empty and a seeded disposable database
- [ ] `UPDATE`/`DELETE` on `ModerationDecision` and `AuditEntry` is rejected at database level
- [ ] Seed script is idempotent and contains only synthetic labelled data
- [ ] Format, lint, typecheck, integration tests and audit pass
- [ ] Standards: `§S6` constraints and indexes, `§S3` inventory fields only
- [ ] Diff contains only this stage's work
- [ ] `_state/PROGRESS.md` updated (`14` DONE)

## Failure budget
If the same check still fails after 3 focused attempts, or progress stalls, stop. Report what you tried, what you observed and your best hypothesis. Do not keep looping, weaken a test, widen scope or add a workaround.

## Output contract
Finish with a **verification report**: (1) files changed, (2) exact commands and results, (3) case IDs covered (constraint tests for CG-F1-F, CG-F3-F, CG-X-AU1), (4) new dependencies (none), (5) assumptions, (6) open questions, (7) human review focus: migration SQL, append-only enforcement, bounds taken from CG-03/04. Propose a Conventional Commit (`feat(db): add comment, word list and decision schema`) and a PR description with the AI-assistance record.

## Stop and ask if
CG-03, CG-04, CG-05 or CG-06 is open · the plan wants a table the docs do not name · append-only enforcement needs a database extension · a migration would run against a non-disposable database.
