# Security review · CommentGuard (`61`)

| Field | Value |
| --- | --- |
| Date | 2026-12-06 |
| Reviewer | AI agent (Cursor), fresh chat that did not write this code. **Not a human review, not a penetration test and not a certification.** |
| Commit reviewed | `a1f3eed` on `feat/pilot-build` (base `main`; 29 commits, 178 files changed) |
| Case IDs | `CG-X-SC1` (anonymous / cross-business / worker denial), `CG-X-SC2` (no outbound social-platform call) |
| Method | Code read of `src/`, `prisma/`, `scripts/`, `next.config.ts` against `ARCHITECTURE.md` "Security and privacy model", ADR-003, ADR-004, `PILOT_SPEC.md`, `DEPLOYMENT.md`, `02-STANDARDS.md` §S1/§S2/§S3/§S5, OWASP ASVS 5.0 chapters in scope. Nothing was executed against a database or server. |

This report lists what was checked and what was found. It does not show that the product is secure or compliant. Every finding needs human approval before it is fixed through `90-bugfix.md`.

**No critical or high finding.** No cross-business access path and no authorization bypass were found.

## Where risk was expected to be highest (plan)

- Tenant isolation: every query on the seven business tables, and the `protectedRoute` guard that all API routes share.
- Session and CSRF handling on cookie-authenticated mutations, logout and login.
- Anonymous entry points (login, health): throttling, body size, cost per request.
- Rendering of hostile comment, match, reason and author text.
- Append-only and version/idempotency guarantees under replay and races.
- Owner-run scripts that touch credentials or personal data.

## Counts by severity

| Severity | Count |
| --- | --- |
| Critical | 0 |
| High | 0 |
| Medium | 1 |
| Low | 9 |
| Info | 7 |

## Findings

### F-61-01 · Medium · V6 Authentication (anti-automation), V2 Business Logic (anti-automation)
**Login throttle is keyed only on the submitted email.**

- **Where:** `src/server/auth/login.ts:28`, `src/server/auth/rate-limit.ts:7-29` and `:31-37`.
- **Evidence:** `limiter.hit(\`login:${email}\`)` is the only throttle. No client-level key exists (no IP or connection identifier is read anywhere in `src/`). Consequences:
  1. Anyone who knows the moderator's email can keep that account locked: 5 wrong attempts per 15 minutes block the real moderator too, because the key is shared.
  2. Attempts that rotate the email are never throttled. Each one runs an Argon2id verification against the dummy hash (`password.ts:17-19`, about 19 MiB and two passes each), so one anonymous client can drive unbounded CPU and memory cost.
  3. The `windows` map (`rate-limit.ts:13`) has no eviction. Each new email adds an entry (keys up to 254 characters) that stays until the process restarts, so memory grows without bound.
  4. `SECURITY-TEST-NOTES.md` says "Repeated failures from one address reach 429". The code limits per email, not per address, so that note overstates what is enforced.
- **Suggested fix:** Add a second, per-client key, taken from the client address the hosting proxy supplies. This needs a decision on which proxy header is trusted, recorded in `DEPLOYMENT.md`. Also cap concurrent Argon2 verifications, evict expired windows (or cap the map size), and consider a growing delay for the known account in place of a hard lockout. Record the chosen behaviour in ADR-003 or `SPEC-LOCK.md`.
- **Proposed failing tests:**
  - `login attempts with 50 different unknown emails from one client reach 429 (§S1 rate-limit login, ADR-003)`
  - `the login rate limiter keeps no window older than LOGIN_WINDOW_MS after a later hit (§S1 abuse limits)`

### F-61-02 · Low · V4 API and Web Service, V15 Secure Coding (resource limits)
**The 64 KB body limit is enforced only after the whole body is buffered when no `Content-Length` is sent.**

- **Where:** `src/server/http.ts:57-60`. Used anonymously by `src/app/api/auth/login/route.ts:11`.
- **Evidence:** `declared = Number(content-length ?? "0")` passes a chunked request, then `await request.text()` reads all of it before `Buffer.byteLength(text) > MAX_BODY_BYTES`. The only upper bound is Next.js's default `proxyClientMaxBodySize` of 10 MB (`node_modules/next/dist/server/config-shared.js:294`), which applies because `src/proxy.ts` matches `/api`. `next.config.ts:3-6` does not lower it. Impact is bounded (about 10 MB per request) but reachable without a session through login.
- **Suggested fix:** Read the body stream with a byte counter and stop at `MAX_BODY_BYTES + 1`. Also set `experimental.proxyClientMaxBodySize` to a small value in `next.config.ts`.
- **Proposed failing test:** `readJsonBody rejects a chunked body larger than MAX_BODY_BYTES with 413 after reading no more than MAX_BODY_BYTES plus one chunk (§S1 request-size limits)`

### F-61-03 · Low · V7 Session Management (session termination)
**Logout can fail silently and leave the server session valid.**

- **Where:** `src/app/api/auth/logout/route.ts:6-18` (via `protectedRoute`, `src/server/http.ts:121-129`), `src/app/sign-out-button.tsx:11-16`.
- **Evidence:** Logout is a `mutation: true` route, so it counts against the write limiter (120 per minute per actor). When that limit is hit, the route returns 429 and `deleteSession` never runs. The same happens on a CSRF failure. `SignOutButton` ignores the result and calls `router.replace("/login")`, and the login page then sends a still-valid session back to `/comments` (`src/app/login/page.tsx:9`). On a 401 (session already expired) the stale cookie is not cleared either.
- **Suggested fix:** Exempt logout from the write limiter. Always clear the cookie in the response, even on 401. Show an error in `SignOutButton` when the call fails.
- **Proposed failing test:** `logout after 120 writes in one minute still deletes the session and a later request with the old cookie gets 401 (ADR-003, §S1 logout invalidates server-side)`

### F-61-04 · Low · V7 Session Management (timeouts, active sessions)
**There is no inactivity timeout, no way to end other sessions, and expired sessions are never purged.**

- **Where:** `src/server/auth/session.ts:7` (12-hour absolute TTL only), `:27-38` (no last-seen check), `src/server/auth/login.ts:52` (deletes only the session presented at login).
- **Evidence:** A session stays valid for 12 hours whether or not it is used. Concurrent sessions are unlimited. The only way to revoke all of them is to re-run `scripts/create-moderator.ts:68`. Expired `Session` rows stay in the table.
- **Suggested fix:** Record the inactivity timeout and concurrent-session policy as a decision (ADR-003 or `SPEC-LOCK.md`). Then add `lastSeenAt` with an idle limit, a "sign out everywhere" action or documented script, and purge expired rows.
- **Proposed failing test:** `a session unused for longer than the idle limit resolves to no actor (ADR-003, §S1 sessions)`. Write this after the limit is decided.

### F-61-05 · Low · V3 Web Frontend Security (cookie setup)
**The session cookie name has no `__Host-` prefix.**

- **Where:** `src/server/auth/session.ts:6` (`cg_session`). The flags at `:9-14` are already `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/` with no `Domain`.
- **Evidence:** Without the prefix, a sibling subdomain or an attacker on plain HTTP can plant a cookie with the same name (cookie tossing). The impact is limited because tokens are looked up by hash and a planted token resolves to no session.
- **Suggested fix:** Rename the cookie to `__Host-cg_session`. All the prefix's conditions already hold.
- **Proposed failing test:** `the login response sets a session cookie whose name starts with __Host- (§S1 cookies)`

### F-61-06 · Low · V14 Data Protection (client-side caching)
**Authenticated API responses that carry comment text set no `Cache-Control: no-store`.**

- **Where:** `src/server/http.ts:37-39` (`json()`), used by `GET /api/comments` and `GET /api/word-list`. Only the health routes set `no-store` (`src/app/api/health/*/route.ts`).
- **Evidence:** `rg "no-store" src` matches only the health routes. Whether Next.js adds its own header to these dynamic route handlers was not checked at runtime.
- **Suggested fix:** Set `cache-control: no-store` in `json()`, or in `protectedRoute` for every response.
- **Proposed failing test:** `GET /api/comments and GET /api/word-list respond with Cache-Control no-store (§S3 sensitive-by-nature data)`

### F-61-07 · Low · V6 Authentication (password security)
**Moderator passwords are checked only for length.**

- **Where:** `scripts/create-moderator.ts:57-60`, `src/server/auth/password.ts:23-24`.
- **Evidence:** The only rule is 12-128 characters. There is no check against a list of common or breached passwords, so a password such as "password1234" is accepted.
- **Suggested fix:** Reject passwords found in a committed list of the most common passwords (a plain data file, so no new dependency), with a plain error message.
- **Proposed failing test:** `create-moderator rejects a 12-character password that is on the common-password list and creates no moderator (GAP-01, §S1 authentication)`

### F-61-08 · Low · V16 Security Logging and Error Handling (security events)
**Several security-relevant events are neither logged nor audited.**

- **Where:** `src/server/http.ts:143-148`. Only `ForbiddenError` and `CsrfError` are logged or audited there.
- **Evidence:** §S1 Logging asks to log "validation anomaly, version conflict, seed rejected". At present:
  - 422 validation failures, 409 `stale_version` / `invalid_transition` / `conflict`, the write-limiter 429 and 401s on protected routes produce no log line.
  - Seed and word-list rejections are audited (`seed-import.ts:26-35`, `word-list.ts:52-60`) but not logged.
  - Errors thrown inside server-component pages are left to Next.js's default console logging, not to `logError`.
- **Suggested fix:** In the `protectedRoute` catch block, add `logger.warn` with `{ requestId, code, action }` only, with no body or details, for these error classes.
- **Proposed failing test:** `a stale moderation decision (409) writes one warn log line with code stale_version and the request ID and no reason or comment text (§S1 logging)`

### F-61-09 · Low · V13 Configuration, §S2 context leakage
**There is no `.cursorignore` in the repository.**

- **Where:** repo root. `ls .cursorignore` reports no such file; `.gitignore` covers `.env*` for git only.
- **Evidence:** §S2 "Context leakage" requires `.cursorignore` to exclude `.env*`, keys and credential files from agent sessions. Without it, an agent session could read a local `.env` that holds `DATABASE_URL` or `SESSION_SECRET`.
- **Suggested fix:** Add `.cursorignore` listing `.env`, `.env.*` (with `!.env.example`), `*.pem`, `*.key` and backup or dump files.
- **Proposed failing test:** `CI fails when .cursorignore is missing or does not exclude .env* (§S2)`, as a small check in `scripts/ci/`.

### F-61-10 · Low · V14 Data Protection, §S3 (personal data in operator tooling)
**The erasure script takes the author label (personal data) as a command-line argument.**

- **Where:** `scripts/erase-author.ts:12` and `:21-22`.
- **Evidence:** `--author <label>` puts the third party's display label into shell history and process listings (`ps`), and into CI logs if the script is ever run there. The script itself never prints the label.
- **Suggested fix:** Read the label from a no-echo stdin prompt, as `create-moderator.ts:10-25` already does for passwords.
- **Proposed failing test:** `erase-author reads the author label from stdin and refuses an --author argument (§S3)`

### F-61-11 · Info · V8 Authorization (defence in depth)
**Some follow-up queries are scoped by row ID only, after a business-scoped check.**

- **Where:**
  - `src/server/moderation.ts:84-102` (classification, decision and appeal lookups by `commentId`) and `:171` (`comment.update` by `id`)
  - `src/server/appeal.ts:135-142` (`appeal.update` by `id`) and `:143`
  - `src/server/classify.ts:123-126`
  - `src/server/word-list.ts:82-85` and `:178-182`
- **Evidence:** None of these is exploitable as written. In each case the ID was first proven to belong to `actor.businessId` in the same transaction: by the `FOR UPDATE` lock with `"businessId" = …` at `moderation.ts:78-81`, or by business-filtered reads. For appeals, `appeal.ts:117-120` plus `applyAction` (`comment-state.ts:129`) force `appealId` to equal that comment's open appeal. Two further points:
  - The schema has no composite foreign key tying a child row's `businessId` to its parent's (for example `Classification.businessId` to `Comment.businessId`).
  - `authorize()` is always called with `{ businessId: actor.businessId }` (`http.ts:134` and every service), so its business comparison is tautological. Isolation rests on the query filters.
- **Suggested fix:** Add `businessId` to these `where` clauses. Consider composite `(id, businessId)` foreign keys in a new migration.
- **Proposed test:** `inserting a Classification whose businessId differs from its Comment's businessId fails at the database (CG-X-SC1)`

### F-61-12 · Info · V15 Secure Architecture, V8 (append-only at the database)
**Append-only triggers do not cover `TRUNCATE`, and the runtime database role owns the tables.**

- **Where:** `prisma/migrations/20261205000000_init/migration.sql:268-277` and `:279-300`.
- **Evidence:** The triggers are `BEFORE UPDATE OR DELETE … FOR EACH ROW`, so `TRUNCATE` is not blocked. Separately, `DATABASE_URL` is a single role used for both migrations and runtime, so that role can drop the triggers. App code never truncates. `scripts/perf/generate-data.ts:61` truncates only databases whose name starts with `cg_perf` (`scripts/perf/disposable.ts:11-16`).
- **Suggested fix:** Add `BEFORE TRUNCATE … FOR EACH STATEMENT` triggers. Document a non-owner runtime role in `DEPLOYMENT.md` (proposal via `PROPOSED-DOC-UPDATES.md`).

### F-61-13 · Info · V13 Configuration, V12 Secure Communication
**Production configuration is not checked strictly enough.**

- **Where:** `src/server/env.ts:12-14`.
- **Evidence:**
  - `APP_ORIGIN` accepts `http://` in any environment. When it is `http://`, HSTS and `upgrade-insecure-requests` are dropped (`src/proxy.ts:12`, `src/server/security-headers.ts:19` and `:32`). Sign-in would simply fail, because the cookie is always `Secure`.
  - `SESSION_SECRET` only needs 32 characters, so the placeholder value in `.env.example:4` would pass.
  - `DATABASE_URL` is not required to request TLS (`sslmode`).
- **Suggested fix:** When `NODE_ENV=production`, require `https:`, reject the known placeholder secret and require `sslmode=require` (or document why a private network is enough).

### F-61-14 · Info · V3 Web Frontend Security (headers)
**Some responses bypass the security headers.**

- **Where:** `src/proxy.ts:26-36`.
- **Evidence:** The proxy matcher skips `_next/static`, `_next/image`, `favicon.ico` and prefetch requests. Those responses carry none of the headers from `security-headers.ts` (CSP, `nosniff`, HSTS). This follows the Next.js nonce-CSP pattern; the skipped paths are hashed build assets and router prefetches.
- **Suggested fix:** None needed. Optionally add `nosniff` and HSTS for all paths through `headers()` in `next.config.ts`.

### F-61-15 · Info · V16 Error Handling, V14
**`create-moderator` prints the raw error message and can silently ignore `--business-id`.**

- **Where:** `scripts/create-moderator.ts:81-86` and `:62-66`.
- **Evidence:** `create-moderator` prints `error.message` directly. The retention scripts use `scriptErrorMessage` (`src/server/retention.ts:19-23`) because driver errors can echo values. A database error here could print host, database or user names; the password itself is never in scope of the message. Separately, `upsert` on an existing email ignores `--business-id`. The success line (`:77`) shows the real business, so this is visible to the operator.
- **Suggested fix:** Use `scriptErrorMessage`-style output. Refuse when the existing moderator's business differs from `--business-id`.

### F-61-16 · Info · V16 Error Handling (fixture content in responses)
**A seed validation error echoes the client-supplied seed comment ID.**

- **Where:** `src/domain/seed-fixture.ts:105`.
- **Evidence:** The duplicate-ID message includes the `seedCommentId`. The value is limited to `[A-Za-z0-9._:-]{1,64}` (`:61-63`) and is shown only to the signed-in moderator as text. No comment text, author label or post reference is echoed.
- **Suggested fix:** None needed. Optionally report the index only.

### F-61-17 · Info · V6 Authentication (account enumeration)
**A small timing difference between unknown and known emails.**

- **Where:** `src/server/auth/login.ts:37-46`.
- **Evidence:** A wrong password for a known email adds an audit insert that an unknown email does not. The response body and status are identical (`:47`), and the dummy-hash verify (`password.ts:17-19`) covers most of the timing gap.
- **Suggested fix:** None needed for the pilot. Optionally write the failure audit after the response, or for both cases.

## Verify items: results

| # | Verify item (from `61` Task) | Result |
| --- | --- | --- |
| 1 | Every route and server action calls authorization and passes `businessId` | **Clean.** All protected handlers use `protectedRoute` (`http.ts:108-151`): `comments` GET, `word-list` GET/POST, `seed`, `classify`, `decisions`, `appeals`, `logout`. `rg "export (const\|async function) (GET\|POST\|…)" src` lists exactly these plus login and the two health routes. `protectedRoute` resolves the session (`:118-119`), rejects any `businessId` in the query or body that differs from the session's (`:132-133`) and calls `authorize` (`:134`). Each service calls `authorize` again (`comments.ts:24`, `word-list.ts:48,140,149,158`, `seed-import.ts:40,108`, `classify.ts:66`, `moderation.ts:142,289,314`, `appeal.ts:43,99`, `audit.ts:26`). Pages call `requirePageSession` (`current-session.ts:11-16`) and then the same services. There are no server actions: `rg "use server" src` finds nothing. See F-61-11 on the tautological `businessId` argument. |
| 2 | No query lacks `businessId` | **Clean, with Info F-61-11.** Every read entry point filters on `actor.businessId`: `comments.ts:26`, `moderation.ts:291` and `:315`, `word-list.ts:77,90,142,151,160`, `audit.ts:28`, `classify.ts:72,87`, `seed-import.ts:61,78`, `idempotency.ts:28-31`, raw lock at `moderation.ts:78-81`. Follow-up writes by ID are listed in F-61-11. None is reachable with another business's ID. |
| 3 | Worker cannot be created through any request | **Clean.** `workerActor` (`actor.ts:10-12`) has one caller, `classify.ts:68`, which builds it from the moderator's own `businessId`. `resolveSession` only ever returns `moderatorActor` (`session.ts:37`). No request field selects a role. The worker's permissions (`permissions.ts:19-32`) exclude `seed.import`, `wordlist.edit`, `decision.create`, `appeal.*` and `audit.read`. |
| 4 | CSRF applies to every cookie-authenticated mutation | **Clean.** Every POST except login is `mutation: true` and passes `assertSameOrigin` plus the HMAC token check (`http.ts:121-123`, `session.ts:46-57`, `timingSafeEqual`). Login (`login/route.ts:10`) uses the Origin check only. That is acceptable because login carries no session, the body must be `application/json` (`http.ts:54-56`, which forces a CORS preflight cross-origin) and no CORS headers are sent (`proxy.ts:5`). No GET handler or page mutates state. |
| 5 | Cookie flags and rotation | **Clean, with Low F-61-05.** `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`, `expires` (`session.ts:9-14`, `login/route.ts:14-17`). The token is 32 random bytes and only its SHA-256 is stored (`session.ts:20-25`). Login rotates by deleting the presented session and issuing a new one (`login.ts:51-53`). A password reset deletes all sessions (`create-moderator.ts:68`). |
| 6 | Argon2id parameters | **Clean.** `@node-rs/argon2` 2.2.2 defaults to `Algorithm.Argon2id` (`node_modules/@node-rs/argon2/index.d.ts:15-19`). Parameters are m=19456 KiB, t=2, p=1 (`password.ts:4`), the OWASP baseline. Unknown accounts verify against a dummy hash (`password.ts:16-20`). |
| 7 | Login rate limit | **Finding F-61-01 (Medium).** The limit exists (5 per 15 minutes, `rate-limit.ts:31-37`, checked before the database lookup at `login.ts:28`) but is keyed only on the email. |
| 8 | Session invalidation at logout | **Server-side deletion is clean** (`logout/route.ts:9`, `session.ts:40-43`), and the cookie is cleared (`:14`). **Low F-61-03:** logout can fail because of the write limiter or CSRF and the client ignores the failure. |
| 9 | Error responses use the envelope, with no stack, SQL or fixture content | **Clean, with Info F-61-16.** `toEnvelope` (`errors.ts:95-116`) returns only `code`, `message`, optional field `details` and `requestId`. Unknown errors become a generic 500. Validation details carry Zod messages and paths only (`http.ts:68-77`, `seed-fixture.ts:113-121`, `word-entry.ts:69-82`), and the fixture reader's own messages never quote content (`seed-source.ts:13-18`). The page error boundary shows fixed text (`error.tsx:3-12`). |
| 10 | Logs redact comment text, author label, matched text, reasons and secrets | **Clean, with Low F-61-08 on coverage.** All log calls pass static messages plus IDs and codes (`login.ts:29,36`, `http.ts:43,104,146`, `classify.ts:154-157`). `redact` drops sensitive keys recursively (`log.ts:6-23,27-39`), including `text`, `authorLabel`, `matches`, `entry`, `value`, `reason`, `email`, `password`, `token`, `cookie` and the secrets. `logError` logs only the error name and code, never the message (`log.ts:70-79`). Audit `detail` holds counts, IDs and versions only (`audit.ts:14`, and every `recordAudit` call checked). |
| 11 | Headers and CSP | **Clean, with Info F-61-14.** The CSP has a per-request nonce with `strict-dynamic` (`unsafe-eval` in development only), `object-src 'none'`, `base-uri 'none'`, `frame-ancestors 'none'` and `form-action 'self'` (`security-headers.ts:7-22`). Also set: `nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, `Permissions-Policy`, COOP, and HSTS when the origin is https (`:24-35`). Headers are applied to pages and API routes by `proxy.ts:6-24`. `poweredByHeader: false` (`next.config.ts:4`). No `Access-Control-*` headers are set anywhere. |
| 12 | Env schema fails closed | **Clean, with Info F-61-13.** `envSchema` (`env.ts:11-27`) requires every §S5 name. `MATCHING_MODE` accepts only `literal_case_insensitive` and `RECLASSIFY_ON_LIST_CHANGE` only `false`. `parseEnv` throws `EnvError` naming the bad variables, not their values (`:31-43`), and `instrumentation.ts:1-6` calls it at Node startup. |
| 13 | `NEXT_PUBLIC_*` holds no secret | **Clean.** No `NEXT_PUBLIC_` variable exists in tracked files; the only matches are in the prompt and standards text. Client components receive only the CSRF token, IDs and display data as props. |
| 14 | No raw HTML sink for comment, match or reason text | **Clean.** `rg "dangerouslySetInnerHTML\|innerHTML\|outerHTML\|insertAdjacentHTML\|document.write\|eval(\|new Function" src` finds nothing. Comment text is rendered as React text segments inside `<bdi>` (`highlighted-text.tsx:4-11`, `matcher.ts:54-81`). Match entries are text (`highlighted-text.tsx:14-23`). Reasons and actors render as text (`moderation-card.tsx:207-214`), as do author labels (`comments/page.tsx:81`, `moderation-card.tsx:136-137`), word-list values (`word-list/page.tsx:56-61`) and audit detail (`audit/page.tsx:11-16,61-69`). No `href` or `src` is built from stored data. |
| 15 | No regex built from entries | **Clean.** Matching uses `indexOf` on case-folded strings (`matcher.ts:33-51`). The only `new RegExp` calls build fixed ID patterns from numeric constants (`seed-fixture.ts:62,85`). |
| 16 | No outbound HTTP call (`CG-X-SC2`) | **Clean.** In `src/`, `fetch(` appears only with same-origin relative paths (`client-api.ts:16`, `login-form.tsx:18`). There is no `node:http(s)`, `node:net`, axios or WebSocket. `forbidden-hosts.ts` passes. Outbound `fetch` exists only in `scripts/perf/load-smoke.ts`, aimed at the app's own origin. |
| 17 | Append-only enforcement at database level | **Clean, with Info F-61-12.** Triggers reject `UPDATE` and `DELETE` on `AuditEntry` (`migration.sql:268-277`). `ModerationDecision` allows only a one-time reason redaction that leaves every other column unchanged (`:279-300`). The `appealId ON DELETE SET NULL` path (`:236`) would itself be rejected by the decision trigger. |
| 18 | Version guard and idempotency not bypassable | **Clean.** Decisions and appeals lock the comment row (`moderation.ts:78-81`) and must name the latest classification and last decision (`:128-135`). When no classification exists, `applyAction` rejects every action anyway (`comment-state.ts:126`). Resolving an appeal requires that comment's open appeal (`appeal.ts:117-120`). A replayed idempotency key returns the stored result only for an identical payload hash and is 409 otherwise (`idempotency.ts:38-43`), scoped by business, actor and route (`:25-35`, unique index `migration.sql:203`). Word-list saves need the current `baseVersion` (`word-list.ts:80`) plus the one-active-list partial index (`migration.sql:257`). Classification is unique per comment and version (`migration.sql:179`). Seed import is unique per business and seed ID (`:161`). |
| 19 | Moderator provisioning script leaks nothing | **Clean, with Info F-61-15.** The password is read from stdin without echo (`create-moderator.ts:10-25`), length-checked and never printed. Output is the moderator and business IDs only (`:77`). The audit row has no detail (`:69-76`). All sessions are revoked on reset (`:68`). |
| 20 | Dependency audit | **Clean.** `npm audit --audit-level=moderate` reports `found 0 vulnerabilities`. |
| 21 | Secret scan | **Clean.** `secret-scan.ts` reports ok. Assignments to `SESSION_SECRET` in tracked files (`.env.example:4`, `playwright.config.ts:16`, `tests/integration/setup-env.ts:6`, `tests/unit/env.test.ts:7,64`) are placeholder or test values, checked for a fake or test marker without printing them. The scanner's patterns do not cover generic high-entropy strings (`secret-scan.ts:7-14`), so this is not proof of absence. |

### Other rules from the security model

| Rule | Result |
| --- | --- |
| Anonymous denied (`CG-X-SC1`) | **Clean.** `protectedRoute` returns 401 before any handler runs (`http.ts:119`). Pages redirect to `/login` (`current-session.ts:14`). The home and login pages show no data. Health routes return only status words (`health/ready/route.ts:9-12`). |
| Cross-business access (`CG-X-SC1`) | **Clean.** See items 1, 2 and 18. Classifying with another business's comment IDs selects nothing (`classify.ts:85-90`). |
| No public comment submission | **Clean.** The only comment write path is the moderator-triggered fixture import from a server path (`seed/route.ts:8-15`, `seed-import.ts:107-117`). |
| V5 File handling (fixture) | **Clean.** The path must resolve inside `fixtures/` and end in `.json`, before and after `realpath` (`seed-source.ts:23-30,71-84`). The file must be a regular file and pass a size cap derived from the `SEED_MAX_*` limits (`:105-109`). Decoding is fatal UTF-8 and NUL is rejected (`:38-47`). Nesting depth is counted without recursion before `JSON.parse` (`:50-69,112-114`). Content is never evaluated. A strict schema checks bounds and source labels (`seed-fixture.ts:56-96`), and the database has matching `VARCHAR` and check constraints (`migration.sql:38-45,250-253`). |
| Input validation (V2) | **Clean.** Every route body is a strict Zod object (`decisions/route.ts:7-15`, `appeals/route.ts:8-24`, `classify/route.ts:6-10`, `word-list/route.ts:10-15`, `seed/route.ts:6`). Entries are trimmed, 1-100 characters, NUL-free and de-duplicated (`word-entry.ts:32-82`, plus the database index at `migration.sql:259`). Reasons are capped at 500 characters and NUL-free (`comment-state.ts:142-162`). Pagination is capped (`pagination.ts:11-25`). |
| Parameterised database access | **Clean.** Prisma throughout. The raw queries use tagged templates with bound parameters (`moderation.ts:78-81`, `retention.ts:164-171`, `health.ts:5`). The one `$executeRawUnsafe` is in a perf script, takes table names from `pg_tables` and is guarded to `cg_perf*` databases (`generate-data.ts:58-61`, `disposable.ts:8-17`). |
| V11 Cryptography | **Clean.** Uses `randomBytes(32)` session tokens, SHA-256 token storage, an HMAC-SHA256 CSRF token bound to the session and keyed by `SESSION_SECRET`, `timingSafeEqual` (`session.ts`), and `crypto.randomUUID` for the CSP nonce and request IDs. No custom cryptography, MD5 or SHA-1. |
| Audit coverage | **Clean.** Audited events: seed import (success and failure), list save (success and failure), each classification plus the run, decisions, appeal record and resolution, login (success and failure), denied attempts by signed-in actors (`http.ts:88-106`) and owner scripts. Anonymous 401s are not audited because there is no business to scope them to; see F-61-08. |
| Personal data in payloads (§S3) | **Clean.** Login returns `{ ok: true }` only. No route selects `passwordHash` or the session hash. Idempotency `responseBody` stores IDs and counts only (`moderation.ts:188-195`, `appeal.ts:81-87,158-166`, `word-list.ts:104-109`). |
| Docs vs code on who may act | **No disagreement found** with `PILOT_SPEC.md` §2 or the `ARCHITECTURE.md` access list. The code lets the worker read any word-list version, not only the active one, but the worker never reaches a read path. |

## Commands run (all read-only)

| Command | Result |
| --- | --- |
| `git rev-parse --short HEAD` | `a1f3eed` |
| `git log --oneline main..HEAD \| wc -l`, `git diff --stat main...HEAD` | 29 commits; 178 files changed |
| `npm audit --audit-level=moderate` | `found 0 vulnerabilities` |
| `npx tsx scripts/ci/secret-scan.ts` | `secret-scan: ok` |
| `npx tsx scripts/ci/unicode-scan.ts` | `unicode-scan: ok` |
| `npx tsx scripts/ci/forbidden-hosts.ts` | `forbidden-hosts: ok` |
| `rg` searches: route exports, `use server`, HTML sinks, `new RegExp`, raw SQL, `fetch(`/`node:http(s)`, `NEXT_PUBLIC_`, `workerActor`/`moderatorActor`, `no-store`, logger calls, `SESSION_SECRET` assignments (values never printed), `proxyClientMaxBodySize` in `node_modules/next` | As cited above |

No database command was run, no server was started, and no file other than this one was written.

## Verification report

1. **Files changed:** `ai-prompts/_state/SECURITY-REVIEW.md` (new). No code, test, config or doc changed. `PROGRESS.md` was not edited; the parent agent records `61` DONE.
2. **Commands run:** see the table above.
3. **Case IDs touched:** `CG-X-SC1` (items 1-5, 8, 18 and the anonymous and cross-business rows), `CG-X-SC2` (item 16). Both were reviewed by reading code only; no test was run.
4. **New dependencies:** none.
5. **Assumptions:**
   - Production runs one Node process, as `rate-limit.ts:6` states.
   - HTTPS is terminated by the host.
   - Next.js 16.5.0 behaviour (proxy body buffering, default headers) was read from `node_modules`, not observed at runtime.
6. **Open questions for the human:**
   - Which client address source (proxy header) is trusted for a per-client login limit (F-61-01)?
   - What inactivity timeout and concurrent-session policy is wanted (F-61-04)?
   - Will a separate non-owner database role be used at runtime (F-61-12)?
7. **Human review focus:**
   - No critical or high findings.
   - Please confirm the Medium F-61-01 and decide each Low before any `90-bugfix.md` run.
   - Security-critical files read: `src/server/http.ts`, `src/server/auth/*`, `src/domain/permissions.ts`, `src/server/moderation.ts`, `src/server/appeal.ts`, `prisma/migrations/*`.
   - Protected files changed: none.

**Proposed commit:** `docs: add security review findings`

**PR description (draft):**

> **Summary.** Adds `ai-prompts/_state/SECURITY-REVIEW.md`, a read-only code review of `feat/pilot-build` at `a1f3eed` against ASVS 5.0 chapters V1–V8 and V11–V16 and the CommentGuard security model. It contains 17 findings (0 critical, 0 high, 1 medium, 9 low, 7 info) and a "checked and clean" result for every verify item.
> **Case IDs.** CG-X-SC1, CG-X-SC2 (reviewed, not re-tested).
> **Test plan.** None (docs only). Each finding includes a proposed failing test for `90-bugfix.md`.
> **Security and privacy impact.** None from this change. The findings need human approval before any fix.
> **AI assistance.** Written by an AI agent in Cursor in a fresh chat. It is not a human review, penetration test or certification.
> **Protected files changed:** no.
