# Staging and release — CommentGuard

Commands here are taken from `package.json` and were run on 2026-12-05 against a **local stand-in for staging**: a production build (`next start`) on the developer machine with a disposable PostgreSQL 17 database. **No client staging host exists yet**: the hosting target is open (GAP-04). The local results are evidence that the steps work, not evidence of a client deployment. Production deployment, DNS and real comment data are human-only steps and are not covered by this file.

## Prerequisites (client-owned)

- One Node.js 22 host (pinned in `.nvmrc`; `package.json` `engines` is `>=22.12 <23`) that serves the app behind HTTPS.
- One PostgreSQL database for staging, separate from development and production, reachable only from the app host.
- A secret store on the host for the values marked "secret" below. Values are entered by a human, never committed and never given to an agent.
- A backup location separate from the database credentials (`DEPLOYMENT.md`, "Backups, retention and recovery ownership").
- The synthetic fixture `fixtures/seed-comments.synthetic.json` (CG-03) or a client-approved fixture with `"source": "synthetic"` or `"client-approved"`. No real comments on staging until retention and access are approved.
- `pg_dump` and `pg_restore` of the same major version as the server, on a machine that can reach the database.

## Environment

The app validates these with `src/server/env.ts` when it first reads its configuration and refuses to serve if one is missing or invalid.

| Name | Where the value comes from | Notes |
|---|---|---|
| `APP_ORIGIN` | Client technical contact: the staging HTTPS origin, for example `https://staging.<client domain>` | Mutations must send a matching `Origin`. Use `https://` so cookies, HSTS and `upgrade-insecure-requests` apply |
| `DATABASE_URL` | Host secret store (**secret**) | Staging database only. Add `sslmode=require` when the database is not on the same private network |
| `SESSION_SECRET` | Host secret store (**secret**), at least 32 random characters, generated on the host | Signs CSRF tokens. Rotating it does not end sessions (they are stored hashed in the database), but pages already open must be reloaded before their next save |
| `SEED_FIXTURE_PATH` | Fixed: a path inside `fixtures/` | `fixtures/seed-comments.synthetic.json` for staging |
| `SEED_MAX_COMMENTS`, `SEED_MAX_TEXT_CHARS` | CG-03 approved defaults (`.env.example`: 500 and 2000) | |
| `WORD_LIST_MAX_ENTRIES` | CG-04 approved default (`.env.example`: 200) | |
| `MATCHING_MODE` | Fixed by ADR-004: `literal_case_insensitive` | Any other value is rejected |
| `RECLASSIFY_ON_LIST_CHANGE` | Fixed by CG-04: `false` | |
| `MODERATION_REASON_REQUIRED` | CG-05 approved default: `true` | |
| `AUDIT_RETENTION_DAYS`, `BACKUP_RETENTION_DAYS` | CG-06, **open**: placeholders 365 and 7 until the client owner agrees retention | |
| `LOG_LEVEL` | Client technical contact; `info` recommended | Logs are JSON lines on stdout |
| `GRIEVANCE_CONTACT` | Optional, supplied by the client | Shown to the moderator when set |
| `PORT` | Host | `next start` listens on 3000 unless `-p` or `PORT` is given |

Recommended for build and install steps, not read by the app: `NEXT_TELEMETRY_DISABLED=1` and `CHECKPOINT_DISABLE=1` turn off Next.js and Prisma CLI telemetry (`docs/handover/DEPENDENCIES_AND_LICENCES.md`). `npm ci` downloads the Prisma schema engine from `binaries.prisma.sh` unless `PRISMA_ENGINES_MIRROR` points elsewhere.

## Deploy order

Run from a checkout of the release commit, with the environment above loaded.

1. Record the release: `git rev-parse --short HEAD`, `node -v`, and the newest folder name in `prisma/migrations/`.
2. Install from the lockfile: `npm ci`.
3. Generate the Prisma client: `npm run db:generate`.
4. Check: `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run audit`.
5. Build: `npm run build`. Keep the previous release's checkout and `.next` folder in place until step 10 passes.
6. Back up before migrating: `pg_dump -Fc -d "$DATABASE_URL" -f commentguard-pre-migrate-<UTC timestamp>.dump`, then confirm the file is non-empty and list it with `pg_restore -l`.
7. Migrate (a separate step, never at app start): `npm run db:migrate` (runs `prisma migrate deploy`). Confirm with `npx prisma migrate status` ("Database schema is up to date").
8. First deploy only: create the staging moderator. A human runs `npm run create-moderator -- --email <staging moderator email> --create-business "<synthetic staging brand>"` and types the password at the prompt; it is not echoed or logged.
9. Start: `npm run start` (or `npx next start -p <port>`) behind the HTTPS proxy.
10. Health: `GET /api/health/live` returns 200; `GET /api/health/ready` returns 200 `{"status":"ready","database":"ok"}` with `cache-control: no-store`, and 503 when the database is unreachable. Then run the smoke below.

## Smoke

`scripts/ops/staging-smoke.ts` is an executable checklist. It works over HTTP only, the way a browser does, and needs no database access or server secret. It expects a freshly migrated database with the one moderator and no comments, and it loads the synthetic fixture. A second run needs a fresh database. Its output holds check IDs, statuses, IDs and counts, never comment text, author labels or credentials. It exits 1 if any check fails.

```bash
APP_ORIGIN=https://<staging origin> \
SMOKE_EMAIL=<staging moderator email> \
SMOKE_PASSWORD=<typed by the human, not stored in shell history> \
INVALID_SEED_ORIGIN=<optional: a second instance started with SEED_FIXTURE_PATH=fixtures/e2e-invalid.synthetic.json> \
SMOKE_SERVER_LOG=<optional: a copy of the app's stdout> \
npx tsx scripts/ops/staging-smoke.ts
```

| ID | Check |
|---|---|
| S01–S02 | Liveness and readiness |
| S03 | Security headers: nonce CSP with `strict-dynamic`, `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: no-referrer`, HSTS on HTTPS |
| S04 | Anonymous API read is 401; pages redirect to sign-in |
| S05 | Sign-in sets an `HttpOnly`, `Secure`, `SameSite` session cookie |
| S06 | A mutation without the CSRF token is 403 |
| S07 | A request naming another business is 403 (cross-brand) |
| S08 | Starting state has no comments |
| S09 | An invalid fixture is rejected with field errors and stores nothing (needs `INVALID_SEED_ORIGIN`) |
| S10–S11 | The synthetic fixture loads once; a second load adds nothing |
| S12 | Classifying with an empty word list queues nothing |
| S13 | A duplicate word-list entry is rejected on the right field |
| S14 | Word list version 1 saves |
| S15 | Classification flags exactly c-002, c-003, c-004, c-005, c-007, c-010, c-012 |
| S16 | Hand-checked matches and UTF-16 positions on c-002, c-003 and c-007 |
| S17 | Unflagged comments stay `classified` with no matches and are not queued |
| S18–S19 | A hide decision is recorded; a stale decision is 409 and changes nothing |
| S20 | Worker cannot decide: not reachable over HTTP by design (no worker sign-in); proved by `tests/integration/permissions/route-guard.test.ts` |
| S21 | The audit trail shows sign-in, seed load, list save, classification, decision and the denied attempts |
| S22 | Screens say preview only and make no live-platform claim |
| S23 | Sign-out ends the session on the server |
| S24 | The server log holds no comment text, author label, multi-word or non-ASCII entry, or the smoke password (needs `SMOKE_SERVER_LOG`) |

No social-platform request: on a real host, confirm from the host's egress or firewall log for the smoke window that the app connected only to its database. The local run used a Node preload that recorded every outbound socket and DNS lookup (see `docs/engineering/TEST_EVIDENCE.md`).

Record in `TEST_EVIDENCE.md`: timestamp, release commit, migration name, fixture ID, word-list version and each check's result. Leave the reviewer cell `PENDING` for a named human.

## Rollback

Choose by what changed between the previous release and this one.

- **App only (no new migration):** stop the new process, start the kept previous checkout with `npm run start`, and re-run S01–S05. No database step.
- **New migration that only adds (new tables, nullable columns, new indexes):** the previous app still works on the new schema. Roll the app back as above and leave the schema in place; fix forward in the next release.
- **Migration the previous app cannot run on, or data damaged:** stop writes (stop the app). Prefer a forward fix: a new migration and release that repairs the problem, tested on a copy first. If a forward fix is not possible, restore the pre-migration backup from step 6 into a new database (`createdb <new name>` then `pg_restore --no-owner -d <new database URL> <dump>`), point `DATABASE_URL` at it, start the previous release, and run the smoke. Writes made after the backup are lost; the client owner approves this before it is done. The full restore drill is in `docs/operations/RUNBOOK.md` (`71`).

Never edit or delete rows in `ModerationDecision` or `AuditEntry` to roll back; the database refuses it, and history is append-only by design.

As of this release the migrations are `20261205000000_init` and `20261205000100_moderator_session`. Both create objects only; there is no earlier schema to roll back to, so the first-deploy rollback is "drop the staging database and start again".
