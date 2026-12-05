# As built — CommentGuard

What exists in the repository at the end of this build (branch `feat/pilot-build`), written from the code, schema, scripts and evidence. Truthful description (`HANDOVER.md`): **proposed CommentGuard seeded moderation pilot for one brand/creator**. It is preview-only: it makes no call to Meta or any other platform and changes nothing outside its own database. It has not been deployed to a client host (GAP-04) and has not been accepted by the client (CG-06 signatory TBD).

## Stack

| Part | As built | Source |
|---|---|---|
| Runtime | Node.js 22 (`.nvmrc` = `22`; `package.json` `engines` `>=22.12 <23`) | `.nvmrc`, `package.json` |
| App | Next.js 16.5.0 App Router, React 19.3.1; server components for reads, JSON route handlers under `/api/*` for every mutation; `src/proxy.ts` adds the request ID and a per-request nonce CSP | `package.json`, `src/app`, `src/proxy.ts` |
| Database | PostgreSQL (17.12 used in every test run) through Prisma 7.10.1 with the `@prisma/adapter-pg` driver adapter; client generated to `src/generated/prisma` (git-ignored) | `prisma/schema.prisma` |
| Validation | zod 4 schemas at every boundary (env, fixture, request bodies, word entries, reasons) | `src/server/env.ts`, `src/domain/*`, route files |
| Passwords | Argon2id via `@node-rs/argon2` (memory 19,456 KiB, time cost 2, parallelism 1) | `src/server/auth/password.ts` |
| Sessions and CSRF | Built in with `node:crypto`: random 32-byte token in cookie `cg_session` (`HttpOnly`, `Secure`, `SameSite=Lax`), only its SHA-256 stored in `Session`, 12-hour lifetime, rotated at sign-in, deleted at sign-out. CSRF token = HMAC-SHA256(`SESSION_SECRET`, session hash) sent as `x-csrf-token`; mutations also need `Origin` = `APP_ORIGIN` | `src/server/auth/session.ts`, `src/server/http.ts` |
| Rate limits | In-memory fixed windows, single instance: sign-in 5 attempts per 15 minutes per email; writes 120 per minute per signed-in moderator | `src/server/auth/rate-limit.ts` |
| Logging | JSON lines on stdout with `level`, `time`, `message`, `requestId`; error name and code only, never comment text, labels, matched text, reasons or secrets | `src/server/log.ts` |

## Modules

| Path | Responsibility |
|---|---|
| `src/domain/matcher.ts` | ADR-004 literal matcher: trimmed entries, case-insensitive on a same-length lower-cased copy, every occurrence including overlaps, zero-based UTF-16 offsets with exclusive `end` (GAP-03) |
| `src/domain/comment-state.ts` | Comment status transitions and the CG-05 moderation rule table; reason rules |
| `src/domain/permissions.ts` | Role × action table (below) |
| `src/domain/seed-fixture.ts`, `src/domain/word-entry.ts` | Fixture and word-entry validation (CG-03, CG-04 limits) |
| `src/server/seed-source.ts`, `seed-import.ts` | Reads the fixture only from inside `fixtures/`; imports unseen `businessId + seedCommentId` rows as `received` in one transaction |
| `src/server/word-list.ts` | Saves the whole entry set as a new version; old versions stay readable |
| `src/server/classify.ts` | Classification run (moderator-triggered, performed as the worker actor), one transaction per comment |
| `src/server/moderation.ts`, `appeal.ts` | Hide, allow, unhide, appeal record and resolution with version guards (409 on stale input) |
| `src/server/audit.ts` | Append-only audit entries and the audit list |
| `src/server/idempotency.ts` | Idempotency keys for word-list saves and moderation actions: one transaction, stored reply replayed |
| `src/server/retention.ts` | Retention report, retention apply, author erasure (anonymisation) |
| `src/server/http.ts` | `protectedRoute`: session, role and business check, CSRF and origin check, write rate limit, 64 KB JSON body limit, error envelope, denied-attempt audit |
| `src/server/env.ts`, `security-headers.ts`, `health.ts`, `log.ts`, `request-id.ts`, `db.ts` | Config, headers, readiness, logging, request IDs, database client |

## Routes

| Route | Method | Permission | Notes |
|---|---|---|---|
| `/api/auth/login` | POST | anonymous | Rate limited; same error for unknown email and wrong password |
| `/api/auth/logout` | POST | signed in | Deletes the session row |
| `/api/comments` | GET | `comment.read` | Paginated (`page`, `pageSize` ≤ 100), latest classification per comment |
| `/api/seed` | POST | `seed.import` | Loads `SEED_FIXTURE_PATH` |
| `/api/word-list` | GET, POST | `wordlist.read`, `wordlist.edit` | POST needs `baseVersion` and `idempotencyKey` |
| `/api/classify` | POST | `classification.run` | `{ rerun, commentIds? }` |
| `/api/decisions` | POST | `decision.create` | hide, allow, unhide with `classificationId`, `lastDecisionId`, `idempotencyKey` |
| `/api/appeals` | POST | `appeal.record` / `appeal.resolve` | record, uphold, overturn |
| `/api/health/live`, `/api/health/ready` | GET | public | Ready checks the database; `no-store` |

Pages (server-rendered, sign-in required except `/login`): `/` (redirects), `/login`, `/comments`, `/word-list`, `/queue` (views queued, decided, appealed), `/audit`.

Errors use one envelope `{ error: { code, message, details? } }`: 401 unauthenticated, 403 forbidden or CSRF, 404, 409 `stale_version` or `invalid_transition`, 413 body too large, 422 `validation_failed`, 429 rate limited, 500 without stack or SQL.

## Roles

| Action | Moderator | Worker (in-app actor, no sign-in) | Anonymous |
|---|---|---|---|
| Read comments, word list, classifications, decisions | yes | yes | no |
| Load seed, edit word list, run classification | yes | no | no |
| Create a classification | no (runs as the worker) | yes | no |
| Decide, record or resolve an appeal | yes | no | no |
| Read the audit trail | yes | no | no |

Every service call also checks that the requested `businessId` equals the actor's business (cross-business access returns 403 and writes an `access.denied` audit entry).

## Tables and constraints

From `prisma/schema.prisma` and `prisma/migrations/` (`20261205000000_init`, `20261205000100_moderator_session`).

| Table | Purpose | Key constraints |
|---|---|---|
| `Business` | The one brand per deployment | — |
| `Comment` | Seeded comments | unique (`businessId`, `seedCommentId`); text ≤ 2,000, label ≤ 100, post ref ≤ 200 |
| `WordList` | Versions of the word list | unique (`businessId`, `version`); one `active` per business (partial unique index) |
| `WordEntry` | Entries of one version | unique (`wordListId`, `lower(btrim(value))`); value ≤ 100 |
| `Classification` | One result per comment per list version | unique (`commentId`, `wordListVersion`); `matches` JSON `[{ entry, start, end }]` |
| `ModerationDecision` | hide / allow / unhide | **append-only trigger**; the only allowed update is a one-time retention redaction of `reason` |
| `Appeal` | Appeals on hidden comments | one `open` appeal per comment (partial unique index); status updated in place on resolution |
| `AuditEntry` | What happened, by whom, outcome | **append-only trigger**; holds IDs and counts, no text |
| `IdempotencyKey` | Stored replies for retried writes | unique (`businessId`, `actor`, `scope`, `key`) |
| `Moderator` | The human sign-in | unique email (lower-cased); Argon2id hash |
| `Session` | Server-side sessions | unique `tokenHash` (SHA-256); cascade on moderator delete |

All foreign keys are `ON DELETE RESTRICT` except `Session → Moderator` (cascade) and `ModerationDecision.appealId` (set null).

## State machine as coded

Comment status (`src/domain/comment-state.ts`): `received → classified → queued → hidden_or_allowed ⇄ appealed`. Classification moves `received` to `classified`, and to `queued` only when flagged; a re-run never moves a comment that is already queued or decided (CG-04).

| Action | From status | Preview state before | Result | Needs |
|---|---|---|---|---|
| hide | `queued` | none | `hidden_or_allowed`, hidden | flagged classification; reason |
| allow | `queued` | none | `hidden_or_allowed`, allowed | — |
| unhide | `hidden_or_allowed` | hidden | `hidden_or_allowed`, allowed | — |
| appeal | `hidden_or_allowed` | hidden, no open appeal | `appealed`, stays hidden | reason |
| uphold | `appealed` | hidden, open appeal | `hidden_or_allowed`, hidden (new hide decision) | reason |
| overturn | `appealed` | hidden, open appeal | `hidden_or_allowed`, allowed (new allow decision) | reason |

Any other action is 409 `invalid_transition`. A decision whose `classificationId` is not the latest, or whose `lastDecisionId` is not the latest, is 409 `stale_version` and changes nothing. Reasons are required where listed when `MODERATION_REASON_REQUIRED=true`.

## Environment

`APP_ORIGIN`, `DATABASE_URL`, `SESSION_SECRET`, `SEED_FIXTURE_PATH`, `SEED_MAX_COMMENTS`, `SEED_MAX_TEXT_CHARS`, `WORD_LIST_MAX_ENTRIES`, `MATCHING_MODE` (only `literal_case_insensitive`), `RECLASSIFY_ON_LIST_CHANGE` (only `false`), `MODERATION_REASON_REQUIRED`, `AUDIT_RETENTION_DAYS`, `BACKUP_RETENTION_DAYS`, `LOG_LEVEL`, optional `GRIEVANCE_CONTACT`. Schema: `src/server/env.ts`; fake example values: `.env.example`; where each value comes from: `docs/operations/STAGING_AND_RELEASE.md`. Tests also read `TEST_DATABASE_ADMIN_URL`.

## Commands

Each was run during this build (results in `docs/engineering/TEST_EVIDENCE.md`, `A11Y_EVIDENCE.md`, `PERF_EVIDENCE.md` and the stage notes).

| Command | What it does |
|---|---|
| `npm ci` | Install from the lockfile |
| `npm run db:generate` | Generate the Prisma client |
| `npm run db:migrate` | `prisma migrate deploy` |
| `npm run db:seed` | Development seed: a synthetic business, word list v1 and the 12 synthetic comments, written directly (no audit entries) |
| `npm run create-moderator -- --email <email> [--business-id <uuid> \| --create-business <name>]` | Create a moderator, or reset an existing one's password and sessions; password typed at the prompt |
| `npm run dev` | Development server. Next.js 16.5 also appends a managed block to `AGENTS.md` when it starts (see `KNOWN_LIMITATIONS.md`) |
| `npm run build`, `npm run start` | Production build and server |
| `npm run format`, `format:check`, `lint`, `typecheck` | Prettier, ESLint, TypeScript |
| `npm test` | Unit tests (Vitest) |
| `TEST_DATABASE_ADMIN_URL=… npm run test:integration` | Integration tests on throwaway databases |
| `TEST_DATABASE_ADMIN_URL=… npm run test:e2e` | Build, then Playwright on ports 3100 and 3101 |
| `npm run audit` | `npm audit --audit-level=moderate` |
| `npm run retention:report`, `retention:apply`, `erase-author` | Owner-run retention and erasure, dry-run unless `--apply` |
| `npx tsx scripts/ops/staging-smoke.ts` | Staging smoke checklist (`STAGING_AND_RELEASE.md`) |
| `RESTORE_DATABASE_URL=… npx tsx scripts/restore-verify.ts [--trace-comment <uuid>]` | Read-only checks on a restored database (`RUNBOOK.md`) |
| `npx tsx scripts/perf/*.ts` | Performance tooling; refuses any database not named `cg_perf…` (`PERF_EVIDENCE.md`) |
| `npx tsx scripts/ci/*.ts` | CI guards: protected files, Conventional Commits, test count, secret, invisible-character and forbidden-host scans |

## Deviations from the docs

| Topic | Docs say | As built | Record |
|---|---|---|---|
| Authentication | ADR-003 and §S1: "one maintained auth library" | No auth library: built-in sessions and CSRF with `node:crypto`, Argon2id via `@node-rs/argon2`, owner-run account script (no sign-up, email or IdP) | GAP-01 approved assumption in `_state/SPEC-LOCK.md`; **no ADR yet** (proposed as ADR-005 in `_state/PROPOSED-DOC-UPDATES.md`) |
| Allow from appealed | CG-05 default: "allow valid from `queued` and `appealed`" | An appealed comment is allowed only through the appeal `overturn` action (an allow decision linked to the appeal) | `_state/PROGRESS.md` note for `23` |
| Reversing an allow | PRD: the moderator "can reverse the decision"; queue notice says decisions "can be reversed" | Hide is only legal from `queued`, so an allowed comment cannot be hidden later | `_state/PROGRESS.md` note for `23`; independent review M1 (open for triage) |
| Append-only scope | ADR-002: decisions append-only | Decisions and audit entries have triggers; appeals and classifications do not (appeal status is updated on resolution; classification `matches` are rewritten only by retention anonymisation) | Independent review M3 (open for triage) |
| Extra tables | ADR-002 lists seven tables | Adds `Business`, `IdempotencyKey`, `Moderator`, `Session` | Plan `11`, `14`, `15` |
| Export | Handover mentions export | Not built | GAP-05 closed: no export |
| Write rate limit | §S1 | 120 writes per minute per moderator, in memory | `_state/PROGRESS.md` note for `90` (F-53-1) |
