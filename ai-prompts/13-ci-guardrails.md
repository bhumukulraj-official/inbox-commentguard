# 13 — CI and repo guardrails · CommentGuard

**Stage:** Start
**Mode:** Agent  ·  **Fresh chat:** yes
**Run after:** `12-scaffold.md`. Scripts `format:check`, `lint`, `typecheck`, `test`, `test:integration`, `build`, `audit` exist and pass.
**Attach / @-reference:** `ai-prompts/01-AGENT-RULES.md`, `02-STANDARDS.md` (§S2, §S8, §S9), `_state/PLAN.md`, `package.json`
**Anchor:** none yet
**Gate:** none. The CI host is assumed to be GitHub Actions. If the client's repo host differs, stop and ask.
**Human inputs needed:** turn on branch protection and required reviewers yourself after this prompt (the agent cannot).
**Produces:** `.github/workflows/*.yml`, `.github/CODEOWNERS`, `.github/pull_request_template.md`, `scripts/ci/*` check scripts. Protected files created here: workflows and CI scripts.

## Role
A senior engineer who makes a small Next.js and PostgreSQL repo hard to break by accident or by an over-eager agent.

## Context
- The product must never call Meta or any social platform (`docs/architecture/ARCHITECTURE.md`; CG-X-SC2). CI can catch hard-coded platform hosts or tokens.
- Matching and permission tests guard the pilot's core claims (CG-F3, CG-X-SC1). Deleting or weakening them must fail CI.
- Fixture comment text may contain unusual Unicode on purpose, so the invisible-character scan targets source, tests and docs and allows a named fixture path.
- A repo-wide secret scan matters because `.env*` stays out of git (`.gitignore`).
- Dependencies come only from `_state/PLAN.md`. Lockfile is `package-lock.json` and install is `npm ci`.

## Task
Add one workflow that runs on pull requests and on pushes to the trunk: install from lockfile, `format:check`, `lint`, `typecheck`, `test`, `test:integration` against a disposable PostgreSQL service, `build`, `audit`. Add these checks as small scripts under `scripts/ci/` called by the workflow:
1. secret scan (use a tool named in the plan, or a minimal pattern scan if none is approved),
2. invisible and bidi character scan (U+202A–U+202E, U+2066–U+2069, U+200B–U+200D, U+FEFF) outside the named fixture directory,
3. test-deletion check: fail if a test file is deleted or the count of test cases in the PR drops versus the base,
4. protected-file check: fail unless the PR label or commit trailer `Protected-Change: <reason>` is present when `AGENTS.md`, `.cursor/rules/**`, `.github/workflows/**`, `package-lock.json`, lint, format or `tsconfig*` configs, or `prisma/migrations/**` change,
5. forbidden-host check: fail on `graph.facebook.com`, `facebook.com/v`, `instagram.com/api` or `access_token=` in `src/**` and `tests/**`, except one allow-listed test that asserts absence,
6. Conventional Commits check on PR title and commit messages.

Pin every third-party action by full commit SHA, set top-level `permissions: contents: read`, and add CODEOWNERS covering `.github/`, `prisma/`, `AGENTS.md`, `src/server/**` auth and permission files. Add a PR template: summary, case IDs, test plan, security and privacy impact, AI tool and model used, "protected files changed: yes/no". List in the README what still needs a human (branch protection, required reviewers, required checks).

## Process
1. **Explore (read-only):** read `package.json`, scripts and the workflow folder.
2. **Plan:** at most 6 bullets with every action and its SHA source. Stop if an action cannot be verified.
3. **Tests first:** for each `scripts/ci/*` script write a failing test or fixture case (a file with a planted bidi character, a planted token, a deleted test) and show it fail, then pass.
4. **Implement:** minimal workflow and scripts.
5. **Verify:** run each script locally against the planted cases and the clean tree. Validate workflow syntax with the tool named in the plan.
6. **Self-review the diff:** no unused jobs or matrix entries.

## Constraints
- Follow `01-AGENT-RULES.md`. Recap: small diffs, no new dependencies, no narration comments.
- Standards: `§S2` (SHA-pinned actions, least privilege, no remote-script download, invisible-character scan, test-integrity check), `§S8` (Conventional Commits, PR template), `§S9`.
- Do not build: deployment jobs, release automation, production secrets in CI, auto-merge, bots that edit code.
- No new dependency unless named in `_state/PLAN.md`.
- Never edit, skip or delete an existing test.
- CI must not echo secrets and must use no real credentials. The test database is disposable.
- Planted bad-case fixtures live under a clearly named test fixtures folder and are excluded from the secret and Unicode scans.

## Acceptance (done means)
- [ ] CI runs all checks listed on a clean branch and fails on each planted violation
- [ ] Actions pinned by SHA, `permissions` least-privilege
- [ ] CODEOWNERS and PR template exist
- [ ] README lists the human-only guardrails
- [ ] Format, lint, typecheck, tests and audit pass locally
- [ ] Standards checks: `§S2` CI hygiene and test-integrity items pass
- [ ] Diff contains only this stage's work
- [ ] `_state/PROGRESS.md` updated (`13` DONE)

## Failure budget
If the same check still fails after 3 focused attempts, or progress stalls, stop. Report what you tried, what you observed and your best hypothesis. Do not keep looping, weaken a test, widen scope or add a workaround.

## Output contract
Finish with a **verification report**: (1) files changed, (2) commands run, (3) case IDs covered (CG-X-SC2 static scan partly), (4) new dependencies (should be none), (5) assumptions, (6) open questions, (7) human review focus: workflows, protected-file check, CODEOWNERS. Propose a Conventional Commit (`ci: add guardrail checks and workflow`) and a PR description with the AI-assistance record. This PR changes protected files: say so.

## Stop and ask if
The repo host is not GitHub · an action cannot be pinned to a verified SHA · a check needs a paid service · the base-branch comparison for the test count cannot work with the repo's history.
