# Runbook — CommentGuard

For the client's technical contact. Each section starts with the first thing to do. Commands are taken from the repository and were drilled on 2026-12-05 against a **local** disposable PostgreSQL 17 (see `docs/engineering/TEST_EVIDENCE.md`, `CG-X-OP1`). No client host exists yet (GAP-04), so host-specific values are placeholders in angle brackets that the client fills in. Nothing here is an SLA: recovery point and recovery time are not promised.

Deploy, health checks, smoke and rollback are in `STAGING_AND_RELEASE.md`. This file covers backups, restore, incidents and secret rotation.

## Contacts (client fills in)

| Role | Name and how to reach them |
|---|---|
| Client technical contact (owns hosting and backups) | `<name, phone, email>` |
| Client owner (owns comments, word list, audit retention; approves restores and notifications) | `<name, phone, email>` |
| Moderator lead | `<name, email>` |
| Incident contact (first call for any incident) | `<name, phone>` |
| Client's legal counsel (breach notification) | `<name, email>` |
| Studio support (only if a support term is agreed, CG-07) | `<contact or "none">` |

## Backups

| Item | Value |
|---|---|
| Schedule | Daily, at `<time and timezone>` (proposed baseline) |
| Copies kept | 7 daily copies — **placeholder** `BACKUP_RETENTION_DAYS=7` until the client owner agrees retention (CG-06) |
| Encryption | `<client tool or storage-level encryption, and who holds the key>`. Backups contain comment text and author labels, so they must be encrypted at rest |
| Storage location | `<location>`, separate from the production database credentials and host |
| Owner | Client technical contact |
| Restore test | At least one isolated restore before M3 and after any material schema change, recorded in `TEST_EVIDENCE.md` |

### Take a manual backup

Do this before every migration and at the start of any incident that may need a restore.

```bash
pg_dump -Fc -d "$DATABASE_URL" -f commentguard-<env>-<UTC timestamp>.dump
pg_restore -l commentguard-<env>-<UTC timestamp>.dump > /dev/null && echo "backup readable"
```

Use `pg_dump` from the same PostgreSQL major version as the server (17 at the time of writing). Encrypt and move the file to the backup location; do not leave it on the app host. A backup of the drill database (12 synthetic comments) took 0.21 s and was 41 KB; real sizes and times will differ.

### Check backup age

Look at the newest file's timestamp in the backup location. Older than one day means the schedule failed: take a manual backup and tell the technical contact.

## Restore into an isolated database

First action: **stop writes** (stop the app) if the live database is damaged; otherwise leave it running. Restores need the client owner's approval when they will replace live data, because writes after the backup are lost.

1. Create an empty database that nothing else uses: `createdb <restore database name>` (or the host's equivalent). Confirm it has no tables: `psql -d <restore url> -Atc "select count(*) from pg_tables where schemaname='public'"` returns `0`.
2. Restore: `pg_restore --no-owner --exit-on-error -d <restore url> <backup file>`. Exit code 0 is required. The drill restore took 1.29 s.
3. Verify (read-only; prints counts and IDs, never comment text):

   ```bash
   RESTORE_DATABASE_URL=<restore url> npx tsx scripts/restore-verify.ts
   ```

   Every line must be `PASS` and the last line `restore-verify: ok`. It checks that migrations are recorded, the unique keys and foreign keys exist, both append-only triggers are enabled, and no decision or classification points at a missing row.
4. Compare with the source, if it is still readable: run the same command against the source and check the `count` lines match.
5. Trace one moderated comment end to end by ID (seed record, word list, classification, decision, appeal, audit actions):

   ```bash
   RESTORE_DATABASE_URL=<restore url> npx tsx scripts/restore-verify.ts --trace-comment <comment uuid>
   ```

6. Point the app at the restored database (`DATABASE_URL` in the host secret store), start it, check `GET /api/health/ready`, sign in and open the queue. Run the smoke in `STAGING_AND_RELEASE.md` only on staging (it loads data).

## Monitoring

Logs are JSON lines on stdout with `level`, `time`, `message` and `requestId`; they never hold comment text, author labels, matched text, reasons or secrets. Watch for:

| Signal | Where |
|---|---|
| Database health | `GET /api/health/ready` returns 503 `unavailable` |
| Request failures | `level: error`, `message: "request failed"` |
| Classification errors | `message: "classification failed for one comment"` (with `commentId`, `requestId`); the run summary also reports `failed` |
| Denied attempts and CSRF failures | `level: warn`, `message: "access denied"` with `code` (`forbidden`, `csrf_failed`, …) |
| Audit write failure on a denial | `message: "could not record denied attempt"` |
| Seed validation failures | audit action `seed.import` with outcome `failed` (Audit trail screen) |
| Moderation conflicts | HTTP 409 responses in the host's access log (stale decisions are not logged by the app) |
| Audit growth | `SELECT count(*) FROM "AuditEntry"` over time |
| Backup age | newest file in the backup location |

Alerts go to one client-approved channel and must not include comment payloads or secrets. No alerting vendor is configured.

## Incident playbooks

### Incorrect matching or moderation

1. Tell moderators to stop pressing **Classify** and stop deciding the affected comments. Classification only runs when a moderator starts it (`RECLASSIFY_ON_LIST_CHANGE=false`), so nothing runs on its own.
2. Take a manual backup to preserve the seed, word-list and classification versions.
3. Find the affected comments (queries below) and give the list of IDs to the moderator lead.
4. The moderator corrects the word list (a new version) and re-runs classification, or reverses decisions with **Unhide** or an appeal. History is kept: old versions and decisions are never edited.
5. Never describe any of this as a live Meta action: the app is a preview and changes nothing on any platform.

### Comment or data exposure

1. Revoke sessions. For one moderator, reset their password; this also deletes their sessions: `npm run create-moderator -- --email <moderator email>` (password typed at the prompt). For everyone: `psql -d "$DATABASE_URL" -c 'DELETE FROM "Session"'`.
2. If a secret may have leaked, rotate it (below).
3. Stop any public sharing (links, screenshots, exports). The app has no public pages or export.
4. Preserve sanitised evidence: the host's access log and the app's JSON log for the window, the audit trail rows (`auth.login`, `access.denied`), and a backup. Do not copy comment text into tickets or chat.
5. Tell the client owner straight away and follow the breach steps below.

### Bad deploy or migration

1. Stop writes (stop the app).
2. Compare the running commit and the last applied migration with the release record: `npx prisma migrate status`.
3. Roll back the app only if the previous release works on the current schema; otherwise fix forward or restore the pre-migration backup with the client owner's approval. Details in `STAGING_AND_RELEASE.md`, "Rollback".

### Database outage

1. Readiness returns 503; the app cannot load, classify or decide. Comments stay in their last state. Each seed load, list save, decision and per-comment classification is its own transaction, so an interrupted request leaves either the whole change or none of it.
2. Restore database service (host's procedure). If the database is damaged, restore from backup as above.
3. After recovery: run `scripts/restore-verify.ts` against the live database, check `/api/health/ready`, and ask moderators to run **Classify** again (a plain run picks up comments still `received`; a re-run covers every comment without a classification for the active list version, and neither touches existing classifications) and to refresh the queue before deciding. Stale screens get a 409 and must be refreshed; that is expected.

## Finding affected comments

Read-only queries; they return IDs, versions and counts only. Run them with `psql -d "$DATABASE_URL"` (inside `BEGIN READ ONLY; … ROLLBACK;` if you prefer).

Comments classified with a given word-list version, and whether they were flagged:

```sql
SELECT c.id, c."seedCommentId", k."wordListVersion", k.status, c.status AS comment_status
FROM "Classification" k JOIN "Comment" c ON c.id = k."commentId"
WHERE k."businessId" = '<business uuid>' AND k."wordListVersion" = <version>
ORDER BY c."seedCommentId";
```

Comments matched by a particular entry (matches are stored with the entry as typed):

```sql
SELECT k."commentId", k."wordListVersion"
FROM "Classification" k, jsonb_array_elements(k.matches) m
WHERE k."businessId" = '<business uuid>' AND lower(m->>'entry') = lower('<entry>');
```

Decisions made in a time window, with the classification they were based on:

```sql
SELECT d.id, d."commentId", d.decision, d."classificationId", d.actor, d."createdAt"
FROM "ModerationDecision" d
WHERE d."businessId" = '<business uuid>' AND d."createdAt" BETWEEN '<from>' AND '<to>'
ORDER BY d."createdAt";
```

What happened, when and by whom (the audit trail holds IDs and counts, not text):

```sql
SELECT "createdAt", actor, action, resource, outcome, detail
FROM "AuditEntry" WHERE "businessId" = '<business uuid>' AND "createdAt" BETWEEN '<from>' AND '<to>'
ORDER BY "createdAt", id;
```

For a single comment, `scripts/restore-verify.ts --trace-comment <uuid>` prints its classifications, word lists, decisions, appeals and audit actions.

## Breach steps — FOR COUNSEL, not final legal text

`02-STANDARDS.md` §S3 sets the expectation below. The client's counsel must confirm the process, the authority and the wording before anything is sent. Agents and the studio do not contact the Board or affected people.

1. Contain (exposure playbook above) and preserve sanitised evidence.
2. Establish from the audit trail and logs: what data (comment text, author labels, moderator emails), when, how many records and people, and how it happened. Use the queries above; record counts and IDs, not content.
3. Client owner and counsel decide whether this is a personal-data breach.
4. If it is: inform each affected person and the Data Protection Board without delay, with the detailed report to the Board within 72 hours, as counsel directs.
5. Record the decision, timings and notices sent, outside the app.

## Secret and credential rotation

### `SESSION_SECRET`

1. Generate a new value of at least 32 random characters on the host (for example `openssl rand -base64 48`); do not paste it into chat or tickets.
2. Replace it in the host secret store and restart the app.
3. Effect: CSRF tokens on pages already open stop working, so moderators reload before their next save. Sessions are stored hashed in the database and are not ended by this; to end them too, delete the rows in `"Session"` (exposure playbook).
4. Check `/api/health/ready`, sign in, and save one harmless change on staging.

### Database credentials

1. Create the new password on the database: `ALTER ROLE <app role> WITH PASSWORD '<new>'` (or the host's console), or create a new role with the same grants.
2. Update `DATABASE_URL` in the host secret store and restart the app.
3. Check `/api/health/ready` returns 200, then revoke the old password or role.
4. Update any backup job that uses the credential.

### Moderator password

`npm run create-moderator -- --email <moderator email>` and type the new password at the prompt. This replaces the password, deletes the moderator's sessions and writes a `moderator.provision` audit entry.

## Retention

Retention values are placeholders until CG-06 closes (`AUDIT_RETENTION_DAYS=365`). Owner-run scripts, dry-run by default, print counts only:

- `npm run retention:report -- --business-id <uuid> [--days N] [--from ISO --to ISO]`
- `npm run retention:apply -- --business-id <uuid> [--days N] [--apply]`
- `npm run erase-author -- --business-id <uuid> --author "<exact author label>" [--apply]` (the label is personal data and lands in shell history; clear it afterwards)
