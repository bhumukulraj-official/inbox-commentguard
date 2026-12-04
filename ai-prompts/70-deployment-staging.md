# 70 — Staging deployment · CommentGuard

**Stage:** Ship
**Mode:** Agent (staging only)  ·  **Fresh chat:** yes
**Run after:** `63-supply-chain-and-license-audit.md`, `62`, and all findings triaged. `test`, `test:integration`, `test:e2e`, `build` pass.
**Attach / @-reference:** `docs/operations/DEPLOYMENT.md`, `docs/engineering/TESTING_STRATEGY.md` ("Security and operational checks"), `ai-prompts/01-AGENT-RULES.md`, `02-STANDARDS.md` (§S5, §S6, §S12), `docs/engineering/TEST_EVIDENCE.md`, `_state/SPEC-LOCK.md`
**Anchor:** none.
**Gate:** GAP-04 (hosting target, Node version, health path) closed or approved. CG-03 and CG-06 read for the staging seed and word list.
**Human inputs needed:** a client-owned staging host with HTTPS, a staging PostgreSQL database, staging environment values entered by the human into the host's secret store, the staging moderator account created by the human. **Agents never receive production credentials or real comments.**
**Produces:** `docs/operations/STAGING_AND_RELEASE.md` (new: exact commands, deploy order, rollback step), updated rows in `docs/engineering/TEST_EVIDENCE.md`, `_state/PROGRESS.md`. Deployment config files only if the plan names them (protected).

## Role
A senior engineer deploying a small Next.js and PostgreSQL app to staging with a documented rollback.

## Context
- Runtime: one Next.js app and PostgreSQL. Proposed commands in the docs: `npm ci`, `npm test`, `npm run build`, `npm run start`, `npx prisma migrate deploy`. Confirm each against `package.json` and write the real ones.
- Env names: `APP_ORIGIN`, `DATABASE_URL`, `SESSION_SECRET`, `SEED_FIXTURE_PATH`, `SEED_MAX_COMMENTS`, `SEED_MAX_TEXT_CHARS`, `WORD_LIST_MAX_ENTRIES`, `MATCHING_MODE=literal_case_insensitive`, `RECLASSIFY_ON_LIST_CHANGE=false`, `MODERATION_REASON_REQUIRED`, `AUDIT_RETENTION_DAYS`, `BACKUP_RETENTION_DAYS`, `LOG_LEVEL`.
- Separate synthetic development, staging and production brands, databases and fixtures. Staging uses the synthetic or client-approved fixture only.
- Sequence from the docs: provision PostgreSQL; back up before migration; apply the controlled migration; deploy behind HTTPS; run F1–F4 smoke and failure cases; verify matches, positions, list version behaviour, audit, absence of any Meta call; keep the previous release for rollback. Schema rollback may need a forward fix or restore.
- Smoke list: invalid seed, empty or duplicate word list, no matches, stale moderation decision, anonymous and cross-brand access; unflagged comments are not queued; worker cannot decide.
- Support contact, production URL and health path are not supplied. Provider onboarding: there is no provider.
- Case: `CG-X-OP1` (staging half).

## Task
(1) Write `docs/operations/STAGING_AND_RELEASE.md`: prerequisites, env table with where each value comes from (never the values), build, back-up-then-migrate, start, health paths, smoke script, and a rollback section covering app rollback, forward-fix and restore. (2) With the human's staging access, deploy, run migrations, load the synthetic fixture, run the full smoke list and record each result with timestamp, version, migration name and the seed and word-list versions. (3) Verify hand-checked matches and positions on three comments. (4) Verify with a network capture or log that no request goes to any social platform. (5) Verify security headers, readiness, and that logs contain no comment text. (6) Record results in `docs/engineering/TEST_EVIDENCE.md` under `CG-X-OP1` as `PARTIAL: staging smoke` — restore evidence comes from `71`. If more than about 15 files change, split docs, then deploy, then evidence.

## Process
1. **Explore (read-only):** read `DEPLOYMENT.md`, `package.json`, the migration list.
2. **Plan:** at most 6 bullets with exact commands and the rollback step. Stop if staging access is missing.
3. **Tests first:** write the smoke script as an executable checklist and show it fails against an empty staging, then passes after deploy.
4. **Implement:** deploy only to staging.
5. **Verify:** staging smoke passes; local `format:check`, `lint`, `typecheck`, `test`, `build`, `audit` still pass.
6. **Self-review the diff:** only docs, evidence and approved config.

## Constraints
- Follow `01-AGENT-RULES.md`. Recap: facts only, commands read from `package.json`.
- Standards: `§S5` (env validated at startup, migrations as a separate step, rollback written, JSON logs, health), `§S6` (backward-compatible migrations), `§S1` (HTTPS, secrets in host store, nothing in the repo), `§S12` (staging numbers labelled as staging).
- Do not build: production deployment, DNS changes, monitoring vendors, CI deploy jobs, auto-deploy on merge, a provider integration.
- Human-only: production credentials, DNS, production release and any real comment data.
- No new dependencies. Never edit, skip or delete a test.
- Never print or log secret values. Never run destructive database commands outside staging.
- Do not edit `docs/operations/DEPLOYMENT.md`; propose changes in `_state/PROPOSED-DOC-UPDATES.md`.

## Acceptance (done means)
- [ ] Staging runs behind HTTPS at the client-owned host, version and migration recorded
- [ ] Smoke list passes with evidence rows (`CG-X-OP1` staging half)
- [ ] Hand-checked matches and positions verified on three comments
- [ ] No social-platform request observed
- [ ] Rollback section written and the previous release kept
- [ ] Logs contain no comment text; headers present
- [ ] Format, lint, typecheck, tests, build and audit pass
- [ ] Standards: `§S5` checks
- [ ] `_state/PROGRESS.md` updated (`70` DONE)

## Failure budget
If the same check still fails after 3 focused attempts, or progress stalls, stop. Report what you tried, what you observed and your best hypothesis. Do not keep looping, weaken a test, widen scope or add a workaround.

## Output contract
Finish with a **verification report**: (1) files changed, (2) exact commands and results, (3) case IDs covered (`CG-X-OP1` partial), (4) new dependencies (none), (5) assumptions, (6) open questions, (7) human review focus: rollback section, env list, smoke evidence, anything touching hosting config. Propose a Conventional Commit (`docs: add staging runbook and smoke evidence`) and a PR description with the AI-assistance record.

## Stop and ask if
GAP-04 is open · staging access is missing · a step would touch production or real comments · a migration is not backward compatible · the host cannot give HTTPS.
