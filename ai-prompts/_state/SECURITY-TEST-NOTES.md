# Security test notes · CommentGuard (`53`)

Written 2026-12-05 by a Cursor agent. **Every test listed here needs human review before merge (§S2).** These tests show what was checked; they do not show that the product is secure.

Deviation: `53` asks for a fresh chat that has not seen the implementation. This run continued the build chat, so the tests were written by an agent that had read the service code. The test names and expectations follow `PILOT_SPEC.md` "Roles and permissions", `ARCHITECTURE.md` "Security and privacy model" and `02-STANDARDS.md` §S1–§S3, but a reviewer should check each expectation against the docs, not against the code.

Run: `TEST_DATABASE_ADMIN_URL=… npx vitest run --config vitest.integration.config.ts tests/integration/security` and `npx playwright test tests/e2e/security-hostile.spec.ts` on a disposable PostgreSQL 17 (port 54329), synthetic data only.

## Results

| Case | What is checked | Test file | Result |
| --- | --- | --- | --- |
| CG-X-SC1, CG-F1-F…CG-F4-F | Anonymous gets 401 and no data on all 11 protected route actions; a forged session cookie gets 401 | `tests/integration/security/access-matrix.test.ts` | PASS |
| GAP-02, CG-F3-F | Worker cannot edit the list, replace the seed, hide, allow, unhide, record or resolve an appeal, or read the audit trail; no rows change | `access-matrix.test.ts` | PASS |
| §S1 CSRF | Every POST fails with 403 `csrf_failed` without a token, with a wrong token, or from another origin; no rows change | `access-matrix.test.ts` | PASS |
| §S1 audit of denials | Each denied attempt by a signed-in moderator writes an `access.denied` audit row with actor and outcome | `access-matrix.test.ts` | PASS |
| CG-X-SC1 reads | Moderator of business B sees none of A's comment, classification, decision, appeal or business IDs via comments, word-list (active and by version), queue views, audit list or moderation state (404) | `tests/integration/security/cross-business.test.ts` | PASS |
| CG-X-SC1 named business | Naming business A in a query or body as B's moderator returns 403 for read, seed, classify and list save | `cross-business.test.ts` | PASS |
| CG-X-SC1 writes | B cannot hide, unhide, record, uphold or overturn on A's rows (403/404, no data); classify with A's comment IDs processes 0; all seven tables' row counts for A unchanged | `cross-business.test.ts` | PASS |
| §S1 validation | Invalid JSON, wrong content type, 70 KB body (413), wrong types, array body, 10,000-character ID, unknown action and unexpected field return the standard envelope | `tests/integration/security/input-and-payload.test.ts` | PASS |
| §S1 SQL metacharacters | SQL-like strings in entries, reasons and page parameters are stored or ignored as data; comments intact | `input-and-payload.test.ts` | PASS |
| §S1 abuse limits (pagination) | Negative, zero and huge page and page-size values never fail and are capped (page ≥ 1, size ≤ 100) | `input-and-payload.test.ts` | PASS (prompt expected a validation error; the standards ask for a cap, which is what is tested) |
| §S1 / §S3 payloads | No route response or header contains an Argon2 hash, `passwordHash`, the session secret, a connection string, a stack trace, SQL or Prisma internals | `input-and-payload.test.ts` | PASS |
| ADR-003 sessions | Same generic login failure for unknown email and wrong password; cookie is HttpOnly, Secure, SameSite=Lax, Path=/; cookie fails after logout | `input-and-payload.test.ts` | PASS |
| ADR-003 login rate limit | Repeated failures from one address reach 429 with the envelope | `input-and-payload.test.ts` | PASS |
| §S1 write rate limit | A burst of 200 writes from one session should reach 429 | `input-and-payload.test.ts` | FAIL at `00aa54c` (finding F-53-1); PASS after the `90` fix |
| §S3 logs | With `LOG_LEVEL=debug`, logs from seed, classify, decide, denied, login and oversize flows contain no fixture text, author labels, reasons, passwords, session tokens or secrets | `input-and-payload.test.ts` | PASS |
| CG-X-SC2 outbound | No `fetch`, `http.request` or `https.request`; sockets only to the database host | `input-and-payload.test.ts` | PASS |
| CG-X-SC2 static | No Graph/Instagram/X hosts, platform token variables, `access_token`, literal-URL `fetch` or `node:http(s)` import in `src/` | `input-and-payload.test.ts` | PASS |
| §S1 output encoding | `<img onerror>`, `<svg onload>`, `javascript:` links, bidi overrides, markup in author labels and instruction-like text render as inert text on the comments and queue pages; no dialog, no script effect, bidi isolated in `<bdi>` | `tests/e2e/security-hostile.spec.ts` | PASS |
| CG-X-SC1 pages | Anonymous visitor is redirected to sign in from every page and sees no comment data | `tests/e2e/security-hostile.spec.ts` | PASS |

## Findings

| ID | Severity | Test | Finding | Status |
| --- | --- | --- | --- | --- |
| F-53-1 | Medium | `write endpoints are rate limited for a burst from one session (§S1 abuse limits)` | `02-STANDARDS.md` §S1 asks for rate limits on login and on write endpoints. Only login is limited; 200 rapid writes from one session all succeeded. Impact is limited (one moderator, authenticated, CSRF-protected), but a stolen session or a stuck client could flood the audit trail and database. | Fixed via `90-bugfix.md`: `protectedRoute` applies a fixed window of 120 writes per minute per signed-in actor after the CSRF check (`src/server/auth/rate-limit.ts`), returning 429 `rate_limited`. Sibling check: login already limited; all other writes go through `protectedRoute`; GET routes are unlimited (reads are paginated and capped). |

No cross-business leak was found.

## Proof that the tests can fail (temporary mutations, all reverted)

| Mutation | Tests that failed |
| --- | --- |
| S1 named `businessId` not checked in `protectedRoute` | cross-business "cannot name business A" |
| S2 CSRF token not checked | CSRF matrix; denial audit |
| S3 denied attempts not audited | denial audit |
| S4 stack trace added to error bodies | validation envelope; payload hygiene (first run survived because the pattern missed the JSON-escaped newline; pattern fixed) |
| S5 log redaction switched off | survived: no code path logs sensitive keys, so it was replaced by S5b |
| S5b request body logged as a JSON string | log hygiene |
| S6 comment row lock ignores `businessId` | cross-business writes |
| E2E: comment text rendered with `dangerouslySetInnerHTML` | hostile rendering |

## Not applicable

SSRF and webhooks: the app fetches no URL and receives no webhook (`ARCHITECTURE.md`). Server actions: none exist (`rg "use server" src` finds nothing).
