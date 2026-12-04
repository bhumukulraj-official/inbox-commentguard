# 16 — Cross-cutting foundations · CommentGuard

**Stage:** Start (runs before any `20+` prompt)
**Mode:** Agent  ·  **Fresh chat:** yes
**Run after:** `15-auth-permissions.md`. Auth guard and denial tests pass.
**Attach / @-reference:** `docs/architecture/ARCHITECTURE.md`, `docs/operations/DEPLOYMENT.md` ("Monitoring", "Environment separation"), `ai-prompts/01-AGENT-RULES.md`, `02-STANDARDS.md` (§S1, §S5, §S6), `_state/PLAN.md`
**Anchor:** none yet
**Gate:** none new. CG-05 (reason required) is read at `23`.
**Human inputs needed:** none.
**Produces:** `src/server/env.*` (if not from `12`), `src/server/log.*`, `src/server/errors.*`, `src/server/request-id.*`, `src/server/idempotency.*`, `src/server/version-guard.*`, `src/server/audit.*`, health routes, security-header config, shared validation helpers, `tests/unit/foundations/*`, `tests/integration/foundations/*`. Protected files touched: Next.js config for headers only.

## Role
A senior engineer who builds the shared plumbing once so F1–F4 do not each reinvent it.

## Context
- One error envelope for all handlers: `code`, `message`, optional `details`. Statuses: 400/422 validation, 401, 403, 404, 409 stale classification or stale decision or stale word-list version, 429.
- Logs are JSON on stdout with level, timestamp and request ID. Never comment text, author labels, matched text, passwords or session values (`docs/operations/DEPLOYMENT.md` alerts carry no comment payloads).
- Audit actions in the docs: seed import, list edits, classification, moderation, denied attempts. `AuditEntry(actor, action, resource, timestamp, outcome)` is append-only and carries `businessId`.
- Idempotency keys apply to decision, appeal and word-list save. Natural keys cover seed import and classification.
- Version guard: a decision names the classification it was based on. A mismatch returns 409 and writes nothing (`PILOT_SPEC.md` F4 error state).
- Health: the docs state a health path is "not supplied". Choose `/api/health/live` and `/api/health/ready` here and record them in README.
- Clock and ID source are injectable for tests.

## Task
Build: request-ID creation and propagation; structured logger with a redaction layer that drops known sensitive keys (`text`, `authorLabel`, `matches`, `password`, `token`, `cookie`, `authorization`) and a test that proves it; error envelope and a mapper from domain errors (`ValidationError`, `ForbiddenError`, `NotFoundError`, `StaleVersionError`, `RateLimitedError`) to HTTP; idempotency helper (key scoped to actor, route and payload hash, replay returns the original result); version-guard helper; audit writer that records inside the caller's transaction; liveness (process up) and readiness (database reachable) routes; security headers (HSTS, CSP, `X-Content-Type-Options`, `Referrer-Policy`, frame restriction) and an `APP_ORIGIN`-only CORS policy; injectable clock and ID generator; shared pagination helper with a hard cap. Keep each helper small. Do not add middleware that is not used by F1–F4.

## Process
1. **Explore (read-only):** read what `12` and `15` created. Find existing patterns to extend.
2. **Plan:** at most 6 bullets. Note any helper a feature does not need and drop it.
3. **Tests first:** failing unit tests: logger redacts nested `text` and `authorLabel`; error mapper status table; idempotent replay returns the same result and creates one row; version guard throws on mismatch; pagination caps at the limit. Failing integration tests: readiness fails when the database is down; response headers present; unknown origin gets no CORS grant. Show them fail.
4. **Implement:** minimum to pass.
5. **Verify:** `format:check`, `lint`, `typecheck`, `test`, `test:integration`, `build`, `audit`.
6. **Self-review the diff:** delete helpers with no caller outside tests.

## Constraints
- Follow `01-AGENT-RULES.md`. Recap: plain functions, no class hierarchies, no DI framework, short specific error messages.
- Standards: `§S1` logging and errors (redaction, no stack traces to users), `§S1` headers, `§S5` (JSON logs, liveness and readiness, graceful shutdown if the platform needs it), `§S6` (envelope, idempotency, version guard, UTC).
- Do not build: tracing vendors, metrics backends, feature flags, retry or queue helpers, an HTTP client, a plugin system.
- No new dependency unless `_state/PLAN.md` names it (a logger library only if named).
- Never edit, skip or delete a test.
- No comment text in any fixture used for log-redaction tests except obviously synthetic strings.
- Next.js header config is a protected-config change: list it in the report.

## Acceptance (done means)
- [ ] Redaction test proves no listed key reaches stdout at any nesting depth
- [ ] Every domain error maps to the documented status through the one envelope
- [ ] Idempotent replay and version-guard mismatch tested (supports `CG-F4-F`, `CG-F3-F`)
- [ ] Health routes and security headers verified by integration tests
- [ ] README lists the health paths
- [ ] Format, lint, typecheck, tests and audit pass
- [ ] Standards checks: `§S1` logging, headers; `§S5` health; `§S6` envelope
- [ ] Diff contains only this stage's work
- [ ] `_state/PROGRESS.md` updated (`16` DONE)

## Failure budget
If the same check still fails after 3 focused attempts, or progress stalls, stop. Report what you tried, what you observed and your best hypothesis. Do not keep looping, weaken a test, widen scope or add a workaround.

## Output contract
Finish with a **verification report**: (1) files changed, (2) exact commands and results, (3) case IDs supported, (4) new dependencies, (5) assumptions (health paths chosen), (6) open questions, (7) human review focus: redaction list, CSP, CORS, idempotency scoping. Propose a Conventional Commit (`feat: add logging, error envelope and health routes`) and a PR description with the AI-assistance record.

## Stop and ask if
A helper would need a dependency not in the plan · CSP breaks the framework's required behaviour in a way that needs `unsafe-inline` · the logger cannot guarantee redaction for a code path.
