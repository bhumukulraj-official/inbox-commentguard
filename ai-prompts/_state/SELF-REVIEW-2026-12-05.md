# Self-review — whole branch — 2026-12-05

Prompt `60`, run once over the whole branch before `61`.

- Base: `main` (`ec82e8a`). Head under review: `b25e6aa` (177 files, +25,963 / −39).
- Fix commit made by this review: `f8dabc4 fix(classify): include the request ID in failure logs`.
- Reviewer: the build agent (self-review). This is not the independent review (`62`) and not a human review.

## Checks run

| Check | Command | Result |
|---|---|---|
| Protected files | `BASE_REF=main npx tsx scripts/ci/protected-files.ts` | pass |
| Conventional Commits | `BASE_REF=main npx tsx scripts/ci/conventional-commits.ts` | pass |
| Test count / skips | `BASE_REF=main npx tsx scripts/ci/test-count.ts` | pass |
| Invisible characters | `npx tsx scripts/ci/unicode-scan.ts` | pass |
| Secret scan | `npx tsx scripts/ci/secret-scan.ts` | pass |
| Forbidden hosts | `npx tsx scripts/ci/forbidden-hosts.ts` | pass |
| Greps | `RegExp`/`new RegExp` near entries, `any`, `.skip`/`.only`, `TODO`/`FIXME`, `dangerouslySetInnerHTML`, "published"/"synced"/"posted"/"live" in UI and API strings, log calls with text/label/reason fields | no finding beyond those below |

After the fix: `format:check`, `lint`, `typecheck`, `test` (314 passed), `test:integration` (210 passed, up from 208), `build` and `audit` all pass (exit 0). The assertion count went up, not down.

## Findings

Action key: **fixed**, **left for human**, **rejected** (with reason).

| # | Area | File and line | Finding | Severity | Action |
|---|---|---|---|---|---|
| SR-1 | Logging | `src/server/classify.ts:154` | "classification failed for one comment" was logged without the request ID, breaking the "request ID on every log line" rule (`02-STANDARDS.md`). The route already had a request ID. | Low | **Fixed** in `f8dabc4`. Failing test written first: `tests/integration/classify/classify-logging.test.ts` (it failed on the missing `requestId`, then passed). `ClassifyOptions` gains an optional `requestId`; `src/app/api/classify/route.ts:12` passes it in. The test also checks no entry text reaches the log. |
| SR-2 | Over-engineering | `scripts/perf/disposable.ts:3` | `PERF_DATABASE_PREFIX` was exported but only used in its own file. | Info | **Fixed** in `f8dabc4` (this stage's own code). |
| SR-3 | Over-engineering | about 60 types and constants across `src/domain/*`, `src/server/*`, `scripts/ci/*` (for example `src/domain/comment-state.ts` `REASON_MAX_CHARS`, `src/server/http.ts` `MAX_BODY_BYTES`) | Exported but used only inside their own file. No dead code, only unneeded `export` keywords. | Info | **Left for human.** Removing them would touch many files outside this stage, which `60` forbids as churn. Worth one small `refactor:` commit if the human wants it. |
| SR-4 | Error handling | `src/server/health.ts:7` | The readiness probe swallows the database error and returns `false` with no log line. Readiness turns 503 but the operator cannot see why. | Info | **Left for human.** Adding a log line is a behaviour change to the ops surface; prompt `71` (runbook) should decide. |
| SR-5 | Casts | `src/server/db.ts:8` | `globalThis as unknown as { commentGuardDb?: PrismaClient }`. | Info | **Rejected:** the standard development-reload singleton pattern from the Prisma docs; the type is narrow. |
| SR-6 | Casts | `src/app/client-api.ts:23–24`, `src/app/login/login-form.tsx:28`, `src/server/idempotency.ts:42`, `src/server/http.ts:83`, `src/app/audit/page.tsx:13` | Casts at JSON boundaries (own API responses, stored idempotent replies, audit detail JSON). | Info | **Rejected:** each value comes from this app's own server or database and is shaped by zod or by the writer; `http.ts:83` runs after a type check. No `any` and no non-null assertions found. |
| SR-7 | Casts | `src/domain/permissions.ts:34`, `src/app/queue/page.tsx:69`, `src/server/log.ts:52,57` | `Object.keys(...) as K[]`, `process.env.LOG_LEVEL as Level \| undefined` and `redact(fields) as object`. | Info | **Rejected:** `Object.keys` loses key types by design; in `log.ts` an unknown level falls back to `info` (`?? LEVELS.info`), and `redact` returns the same object shape it was given. |
| SR-8 | Duplication | `tests/integration/helpers.ts:25`, `tests/e2e/support.ts:27`, `scripts/perf/generate-data.ts:61` | Third copy of "truncate every app table". | Info | **Rejected:** three different harnesses (Prisma in Vitest, raw `pg` in Playwright, a perf script that must refuse non-`cg_perf` databases). Each is a few lines; sharing them would couple test code into scripts. |
| SR-9 | Error handling | `src/server/seed-source.ts:43,79,117`, `src/server/http.ts:63`, `src/app/client-api.ts:32`, `src/app/login/login-form.tsx:32` | Bare `catch {}` blocks. | Info | **Rejected:** each turns one specific failure (missing file, bad JSON, network error) into a typed validation error or a user message; none hides an unrelated error. |
| SR-10 | Protected files | `b90f035` (scaffold) | Touches AGENTS.md, lockfile and lint, format and tsconfig configs without a `Protected-Change:` trailer. | Info | **Rejected:** the commit predates the guard; `5b02c3f` carries the trailer that explains it. Every later protected change (`a256e25`, `ac7ae52`) has a trailer. |
| SR-11 | Dependencies | `package.json` | Matches `_state/PLAN.md`. `@axe-core/playwright` is MPL-2.0 (dev only). | Info | **Left for human** (supply-chain audit `63`, CG-07). |

No findings for: scope (every file maps to a PLAN stage), deleted or weakened tests, `.skip`/`.only`, invisible characters, regex built from entries (ADR-004 matcher only), live-action wording, logging of comment text, labels, matched text or reasons, out-of-scope features.

## Diff after the fix

Four files changed in `f8dabc4`: one new test, the request ID in `classify.ts` and its route, and one fewer export in `disposable.ts`. All are SR-1 and SR-2 work.
