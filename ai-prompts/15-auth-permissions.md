# 15 — Auth and permissions · CommentGuard

**Stage:** Start
**Mode:** Plan then Agent  ·  **Fresh chat:** yes (write the denial tests from the docs first)
**Run after:** `14-data-model.md`. Schema and seed exist.
**Attach / @-reference:** `docs/architecture/ARCHITECTURE.md` ("Security and privacy model"), `docs/architecture/adr/ADR-003-auth.md`, `docs/product/PILOT_SPEC.md` ("Roles and permissions"), `ai-prompts/01-AGENT-RULES.md`, `02-STANDARDS.md` (§S1), `_state/SPEC-LOCK.md`, `_state/PLAN.md`
**Anchor:** none yet
**Gate:** GAP-01 (auth library, account provisioning) and GAP-02 (worker identity) closed or approved assumptions.
**Human inputs needed:** the moderator account provisioning method (for example an owner-run script with a one-time password supplied through the terminal). No real credentials in the repo or chat.
**Produces:** auth setup under `src/server/auth/*`, a `requireRole`-style guard, login page, logout, session cookie config, rate limiter, `scripts/create-moderator.*`, `tests/integration/auth/*`, `tests/integration/permissions/*`.

## Role
A senior security-minded engineer wiring one moderator login and server-side role and business checks into a Next.js app.

## Context
- Roles: **moderator** (only human; reads everything, edits word list, imports seed, decides, handles appeals), **worker** (reads comments and active word list, creates classifications; cannot hide, allow, unhide, edit list or replace seed), **anonymous** (no access) (`docs/product/PILOT_SPEC.md`).
- Single business scope. Every comment, list, classification, decision, appeal and audit query checks `businessId`. A request naming another business is denied (`ADR-003`).
- No public sign-up. No public comment submission. No multi-moderator or client portal (needs a new ADR and price).
- Denied attempts are written to `AuditEntry` (`docs/architecture/ARCHITECTURE.md`).
- Worker default: an in-app actor assumed by the classification service and recorded as audit actor, not a login (GAP-02 assumption unless `_state/SPEC-LOCK.md` says otherwise).
- Cases: `CG-X-SC1`, plus the permission-failure halves of `CG-F1-F`, `CG-F2-F`, `CG-F3-F`, `CG-F4-F`.

## Task
Implement: maintained auth library per `_state/PLAN.md`; Argon2id hashing; login, logout and session with `HttpOnly`, `Secure`, `SameSite` cookie, rotation at login, server-side invalidation at logout; CSRF protection on mutations; login rate limit with a generic failure message; a single server-side authorization function `authorize(actor, action, resource)` backed by one permission table keyed by action name (`seed.import`, `wordlist.edit`, `classification.create`, `decision.create`, `appeal.record`, `audit.read`, `comment.read`, and so on); route and server-action wrappers that call it; audit entries for login failure and access denied; a one-off `scripts/create-moderator.*` that reads the password interactively and never logs it. Later feature prompts reuse the guard. If more than about 15 files change, do auth, then guard, then denial tests.

## Process
1. **Explore (read-only):** read the docs, schema and `_state/PLAN.md`. Look at the auth library's installed types.
2. **Plan:** at most 6 bullets. Stop on an open gate.
3. **Tests first (fresh chat if possible):** from the docs, write failing tests: anonymous gets 401 on every protected route; worker gets 403 on `wordlist.edit`, `seed.import`, `decision.create`, `appeal.record`; moderator of business A gets 403 or 404 on every business B read; login rate limit returns 429 after the planned threshold; session cookie flags present; logout makes the old cookie fail; missing CSRF token fails. Table-drive role × action. Name tests like `denies worker decision.create (CG-F4-F)`.
4. **Implement:** minimum to pass.
5. **Verify:** `format:check`, `lint`, `typecheck`, `test`, `test:integration`, `audit`.
6. **Self-review the diff:** remove unused helpers. List files not in *Produces*.

## Constraints
- Follow `01-AGENT-RULES.md`. Recap: deny by default, thin handlers, no custom crypto, no `any`.
- Standards: `§S1` access control (role × action × `businessId`, tested), `§S1` authentication and sessions (Argon2id, rate limit, cookie flags, rotation, CSRF), `§S1` logging (no passwords, no session values, no comment text), `§S3` (store only login identifier and password hash for the moderator).
- Do not build: sign-up, password reset by email, social login, roles beyond moderator and worker, API keys, multi-business switching, admin UI.
- No dependency beyond `_state/PLAN.md`.
- Never edit, skip or delete a test.
- Never print, log or commit a password, hash, `SESSION_SECRET` or cookie value.
- Worker identity must not be creatable from a request.

## Acceptance (done means)
- [ ] Role × action matrix test passes, and the matrix includes every action name used by F1–F4
- [ ] Cross-business reads and writes are denied and audited (`CG-X-SC1`)
- [ ] Worker cannot perform any moderator action (`CG-F1-F`, `CG-F2-F`, `CG-F3-F`, `CG-F4-F` permission halves)
- [ ] Login rate limit, cookie flags, rotation, logout invalidation, CSRF tested
- [ ] `scripts/create-moderator.*` never echoes the password and works on a disposable database
- [ ] Format, lint, typecheck, tests and audit pass
- [ ] Standards checks: `§S1` authorization and authentication items
- [ ] Diff contains only this stage's work
- [ ] `_state/PROGRESS.md` updated (`15` DONE)

## Failure budget
If the same check still fails after 3 focused attempts, or progress stalls, stop. Report what you tried, what you observed and your best hypothesis. Do not keep looping, weaken a test, widen scope or add a workaround.

## Output contract
Finish with a **verification report**: (1) files changed, (2) exact commands and results, (3) case IDs covered, (4) new dependencies, (5) assumptions (worker identity, provisioning), (6) open questions, (7) human review focus: authorization function, permission table, cookie and CSRF config, rate limiter, denial tests. Propose a Conventional Commit (`feat(auth): add moderator login and role checks`) and a PR description with the AI-assistance record.

## Stop and ask if
GAP-01 or GAP-02 is open · the library needs an email provider, external IdP or paid service · the plan implies a second human role · a test requires a real credential.
