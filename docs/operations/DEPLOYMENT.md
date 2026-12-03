# Deployment, integrations and operations — CommentGuard

Status: **proposed runbook, not a record of an existing deployment**. No source repository, host, database or production URL exists yet. Runtime: one Next.js full-stack application with server-side seed/classification/moderation modules and PostgreSQL. Exact commands and variable names below are proposed and must be pinned to the implementation at M1.

## Client-owned prerequisites

- One Node.js-supported host/managed Next.js environment with HTTPS and one PostgreSQL database. Private fixture/export storage is needed only if the approved handover includes exports.
- Client moderator supplies the approved seed fixture and ownership/labelling (CG-03), word-list limits/duplicate/re-classification behavior (CG-04), unhide/appeal/reason/audit rules (CG-05), representative comments/word list, retention and acceptance signatory.
- No Meta app, app review, model moderation or live social account is required for the seeded pilot. The client pays hosting directly.

## Provider-specific readiness

There is no live outside provider. Before activation, verify the seed schema, literal substring matching, word-list versioning and preview-only hide/allow/unhide/appeal behavior with synthetic comments. Confirm no action calls Meta or is presented as a live social action. Live Meta integration requires a new ADR, app-review gate, integration contract and scope/price review.

## Environment separation

Use separate synthetic development, staging and production brands, databases and seed fixtures. Proposed configuration names (final names are implementation-defined and must appear in a redacted `.env.example`):

- `APP_ORIGIN`, `DATABASE_URL`, `SESSION_SECRET` — application origin, PostgreSQL and moderator session.
- `SEED_FIXTURE_PATH`, `SEED_MAX_COMMENTS`, `SEED_MAX_TEXT_CHARS` — approved fixture and bounds.
- `WORD_LIST_MAX_ENTRIES`, `MATCHING_MODE=literal_case_insensitive`, `RECLASSIFY_ON_LIST_CHANGE=false` — approved matching/version behavior.
- `MODERATION_REASON_REQUIRED`, `AUDIT_RETENTION_DAYS`, `BACKUP_RETENTION_DAYS`, `LOG_LEVEL` — audit, retention and sanitized logging.

Never commit real personal comments, moderator credentials or session secrets. Use synthetic/client-approved comments until production retention/access is approved.

## Proposed commands and deployment sequence

1. Pin Node.js and dependencies in the lockfile. Install with `npm ci`, run checks with `npm test` and build with `npm run build`.
2. Provision PostgreSQL. Back up before migration, then apply the controlled migration (proposed `npx prisma migrate deploy`). Restrict network and database access.
3. Deploy staging with `npm run start` behind HTTPS. Run F1–F4 smoke and failure cases: invalid seed, empty/duplicate word list, no matches, stale moderation decision and anonymous/cross-brand access.
4. Verify hand-checked literal matches and positions, word-list version behavior, hide/allow/unhide/appeal audit and the absence of any Meta call. Confirm unflagged comments are not queued and worker cannot decide moderation.
5. Deploy production only after client approval. Record version, migration, seed/word-list versions and smoke result. Keep the previous release for rollback; schema rollback may require a forward fix or restore.

## Backups, retention and recovery ownership

The client moderator/owner owns comment/word-list/audit retention and the client technical contact owns database backups. Proposed baseline until CG-06 closes: daily encrypted PostgreSQL backups with seven daily copies, stored separately from production credentials. Restore at least one isolated sample before M3 and after material schema changes. Seed/comment/audit retention and deletion require written agreement. Recovery point/time and acceptable data loss are not sold as an SLA.

## Monitoring and cost control

Observe seed validation failures, classification errors, moderation conflicts, audit growth, database health and backup age. Alert through one client-approved channel without comment payloads or secrets. No external per-comment provider cost exists; hosting spend remains under the client-approved cap.

## Minimal incident runbook

- **Incorrect matching/moderation:** pause classification, preserve seed/word-list/classification versions, obtain moderator correction and identify affected comments; never claim live Meta action.
- **Comment/data exposure:** revoke affected sessions, stop public sharing, preserve sanitized evidence and notify the client owner under the approved response process.
- **Bad deploy/migration:** stop writes, compare version/migration, roll back only if schema-compatible; otherwise forward-fix or restore with approval.
- **Database outage:** keep comments unclassified/unmoderated, preserve retryable state and reconcile classification/moderation versions after recovery.

Support contact, production URL, actual commands, health path, observability destination and recovery test results are required at handover and currently **not supplied**.
