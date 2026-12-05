# PLAN — CommentGuard

Approval: plan and dependency list approved by bhumukulraj on 2026-12-05 (owner instruction to run the suite end to end with all proposed defaults approved). Gates read from `_state/SPEC-LOCK.md`: CG-01, CG-03, CG-04, CG-05, CG-06, GAP-01, GAP-02, GAP-03 are `APPROVED ASSUMPTION`; GAP-05 `CLOSED — no export`; CG-07 and GAP-04 open and gated later (`72`, `70`).

Order is fixed: `12` scaffold → `13` CI → `14` data → `15` auth → `16` foundations → `20`–`23` features → `33` → `38` → `39` → tests `50`–`57` → reviews `60`–`63` → ship `70`–`73`. **`16` runs before every `20+` prompt.**

## 1. Stack decisions and dependencies (all `needs approval` → approved above)

Versions were looked up on the npm registry on 2026-12-05. Exact versions are pinned in `package-lock.json`.

| Package | Version | Purpose / why needed | Registry | Licence |
|---|---|---|---|---|
| Node.js | 22 LTS (`.nvmrc`) | Runtime; Next 16 needs ≥ 20.9 | <https://nodejs.org> | MIT |
| `typescript` | 6.0.x | Strict typing. 7.x is not supported by `typescript-eslint` (peer `<6.1.0`) | <https://www.npmjs.com/package/typescript> | Apache-2.0 |
| `next` | 16.5.x | ADR-001 full-stack app. **App Router**, server components for reads, JSON route handlers under `/api/*` for every mutation (testable in-process), `proxy.ts` for request ID and nonce CSP | <https://www.npmjs.com/package/next> | MIT |
| `react`, `react-dom` | 19.x | Required by Next | <https://www.npmjs.com/package/react> | MIT |
| `prisma`, `@prisma/client` | 7.10.x (latest stable; `latest` tag is an 8.0 RC and is not used) | ADR-002 PostgreSQL access, migrations; parameterised queries | <https://www.npmjs.com/package/prisma> | Apache-2.0 |
| `@prisma/adapter-pg`, `pg` | 7.10.x, 8.x | Prisma 7 requires a driver adapter | <https://www.npmjs.com/package/@prisma/adapter-pg> | Apache-2.0, MIT |
| `zod` | 4.x | Allow-list validation shared by forms and handlers (§S6) | <https://www.npmjs.com/package/zod> | MIT |
| `@node-rs/argon2` | 2.x | Argon2id password hashing (§S1, GAP-01) | <https://www.npmjs.com/package/@node-rs/argon2> | MIT |
| `vitest` | 5.x | Unit and integration runner (two configs), coverage via `@vitest/coverage-v8` | <https://www.npmjs.com/package/vitest> | MIT |
| `@vitest/coverage-v8` | 5.x | Branch coverage for `50` | <https://www.npmjs.com/package/@vitest/coverage-v8> | MIT |
| `@playwright/test` | 1.x | E2E runner | <https://www.npmjs.com/package/@playwright/test> | Apache-2.0 |
| `@axe-core/playwright` | 4.x | axe-core accessibility checks (§S4). Dev only; MPL-2.0 flagged for `63` | <https://www.npmjs.com/package/@axe-core/playwright> | MPL-2.0 |
| `tsx` | 4.x | Run TypeScript admin scripts (`scripts/*.ts`) and the Prisma seed | <https://www.npmjs.com/package/tsx> | MIT |
| `eslint` | 9.x (maintenance line; plugin peers) + `eslint-config-next` 16.5.x | Lint, including `jsx-a11y` rules | <https://www.npmjs.com/package/eslint> | MIT |
| `prettier` | 3.x | Format | <https://www.npmjs.com/package/prettier> | MIT |
| `@types/node`, `@types/react`, `@types/react-dom`, `@types/pg` | current | Types | npm | MIT |

Built-ins instead of dependencies: session tokens and CSRF via `node:crypto` (GAP-01: no hosted auth library, no email provider); login rate limit via an in-memory fixed window (single-instance pilot); JSON logger on `process.stdout`; request ID via `crypto.randomUUID()`; secret scan and other CI checks as small Node scripts. No logger library, no UI kit, no state-management library, no property-testing library.

## 2. Folder layout

```
src/domain/        pure: matcher, comment-state transitions, seed-fixture schema, word-entry rules, permissions table
src/server/        services (seed-import, word-list, classify, moderation, appeal, audit), auth, env, log, errors, db
src/app/           pages (login, comments, word-list, queue, audit) and /api route handlers
src/generated/     Prisma client output (generated, git-ignored)
prisma/            schema.prisma, migrations, seed.ts
fixtures/          seed-comments.synthetic.json (+ tests/fixtures for hostile and planted cases)
scripts/           create-moderator, retention-*, erase-author, restore-verify, ci/*, perf/*
tests/unit         pure-module tests
tests/integration  real PostgreSQL (fresh database per run)
tests/e2e          Playwright against `next start`
```

## 3. Vertical slices

| Slice | Prompt | Files | Done checks | Case IDs |
|---|---|---|---|---|
| S0 scaffold + CI | 12, 13 | tooling, env schema, workflow, `scripts/ci/*` | 8 scripts green; CI checks fail on planted cases | CG-X-SC2 (static scan part) |
| S1 schema + auth | 14, 15 | `prisma/*`, `src/server/auth/*`, `src/domain/permissions.ts`, login page | constraint tests; role × action matrix | CG-F1-F, CG-F3-F, CG-X-AU1 (DB), CG-X-SC1 |
| S2 foundations | 16 | log, errors, request-id, idempotency, version-guard, audit, health, headers | redaction, envelope, idempotent replay, headers | supports CG-F3-F, CG-F4-F |
| S3 F1 | 20 | `src/domain/seed-fixture.ts`, `src/server/seed-import.ts`, `/api/seed`, `/comments` | fixture loads once; invalid changes nothing | CG-F1-P, CG-F1-F, CG-X-SC2 |
| S4 F2 | 21 | `src/domain/word-entry.ts`, `src/server/word-list.ts`, `/api/word-list`, `/word-list` | versioned save; 409 stale; idempotent | CG-F2-P, CG-F2-F, CG-X-VR1 (support) |
| S5 F3 | 22 | `src/domain/matcher.ts`, `src/domain/comment-state.ts`, `src/server/classify.ts`, `/api/classify` | matcher edge cases; idempotent re-run | CG-F3-P, CG-F3-F, CG-X-MT1, CG-X-VR1, CG-X-ST1 |
| S6 F4 | 23 | transitions, `src/server/moderation.ts`, `src/server/appeal.ts`, `/api/decisions`, `/api/appeals`, `/queue`, `/audit` | full transition matrix; 409; append-only | CG-F4-P, CG-F4-F, CG-X-ST1, CG-X-AU1 |
| S7 fixture hardening | 33 | `src/server/seed-source.ts` | traversal, symlink, size, UTF-8, label | CG-F1-F, CG-X-SC2 |
| S8 UI states + a11y | 38 | `src/app/**` | axe clean, keyboard journey | UI halves of CG-F1…F4 |
| S9 privacy scripts | 39 | `src/server/retention.ts`, `scripts/retention-*`, `scripts/erase-author.ts` | dry-run first, scoped | supports CG-X-SC2 |
| Tests | 50–57 | `tests/**`, evidence docs | evidence register | all |
| Reviews | 60–63 | `_state/*` reports | findings triaged | CG-X-SC1, CG-X-SC2 |
| Ship | 70–73 | runbooks, handover docs | local staging smoke + restore drill | CG-X-OP1, CG-X-RG1 |

## 4. Test strategy per slice

- **Unit** (`npm test`): matcher (CG-X-MT1), transitions (CG-X-ST1), fixture schema (CG-F1-F), word-entry rules (CG-F2-F), permissions table, env schema, logger redaction, error mapper, pagination.
- **Integration** (`npm run test:integration`): real PostgreSQL. A global setup creates a uniquely named database on the server given by `TEST_DATABASE_ADMIN_URL`, applies migrations with `prisma migrate deploy`, and drops it at the end. Tables are truncated between tests. Route handlers are invoked in-process with real `Request` objects. Covers CG-F1…F4 (P and F), CG-X-VR1, CG-X-AU1, CG-X-SC1, CG-X-SC2 (no outbound request: `fetch` and `http(s).request` are intercepted and must record zero calls).
- **E2E** (`npm run test:e2e`): Playwright against a production build with a dedicated database reset per file. CG-F1-P, CG-F1-F (visible), CG-F2-P, CG-F3-P, CG-F4-P, CG-F4-F (visible), axe checks.

## 5. Risks and unknowns

| Risk | Asked / handled in |
|---|---|
| Retention values and signatory unanswered (CG-06) | placeholders; `39`, `72`, `73` |
| Hosting target unknown (GAP-04) | local production-build staging, labelled local; `70` |
| No Docker on the build machine | disposable PostgreSQL cluster started from the installed PostgreSQL 17 binaries on a separate port; never the system cluster |
| Prisma 7 driver-adapter and config changes | verified at `12`/`14` by running migrations |
| Nonce CSP with Next.js App Router | `16`; `unsafe-inline` for scripts is not used |
| Erasure vs append-only decisions | DB trigger allows only a redaction update (reason → NULL) on decisions; `39`, flagged for counsel |
| Commercial terms (CG-07) | reported only at `72`, `73` |

## 6. Fixed script names

`format:check`, `lint`, `typecheck`, `test`, `test:integration`, `test:e2e`, `build`, `audit` (plus `format`, `start`, `db:migrate`, `db:seed`, `create-moderator` helpers).
