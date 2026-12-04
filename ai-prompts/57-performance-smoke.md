# 57 — Performance smoke · CommentGuard

**Stage:** Test
**Mode:** Agent  ·  **Fresh chat:** yes
**Run after:** `56-accessibility-and-responsive-checks.md`.
**Attach / @-reference:** `docs/product/PRD.md` ("Non-functional baseline"), `docs/architecture/ARCHITECTURE.md`, `docs/operations/DEPLOYMENT.md` ("Monitoring and cost control"), `ai-prompts/01-AGENT-RULES.md`, `02-STANDARDS.md` (§S12, §S6), `_state/SPEC-LOCK.md`, `_state/PROGRESS.md`
**Anchor:** none.
**Gate:** CG-03 (`SEED_MAX_COMMENTS`) and CG-04 (`WORD_LIST_MAX_ENTRIES`) read for sizing.
**Human inputs needed:** none.
**Produces:** `docs/engineering/PERF_EVIDENCE.md` (new file), `scripts/perf/*` smoke scripts, `tests/perf/**` if the plan has a tool. Index changes only through a new migration approved in this stage.

## Role
A senior backend engineer checking that a one-brand pilot is fast enough without building for scale it does not need.

## Context
- Workload is one seeded brand page, one moderator, no SLA sold (`docs/product/PRD.md`). Size the test to `SEED_MAX_COMMENTS` and `WORD_LIST_MAX_ENTRIES`, plus a 3× margin, not to thousands of users.
- Classification is synchronous: classifying every `received` comment against the active list happens in one request. The worst case is `SEED_MAX_COMMENTS × active entries` substring checks.
- Hot lookups: comment list (`businessId`, `postedAt`), queue (`businessId`, `status`), active word list, classification by `commentId + wordListVersion`, audit by `businessId` and time.
- Baseline targets: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 on a throttled mid-range mobile profile; API p95 under 500 ms on pilot data (`02-STANDARDS.md §S12`).
- Alerts watch seed validation failures, classification errors, moderation conflicts, audit growth, database health (DEPLOYMENT.md).
- Staging numbers come in `70`. Local numbers must be labelled local.

## Task
(1) Generate synthetic data at the maximum seed size and 3× it. Run `EXPLAIN (ANALYZE, BUFFERS)` on each hot query and record the plan, confirming index use and no sequential scan on large tables. (2) Check for N+1 patterns on the comments, queue and history pages by counting queries per request in a test. (3) Time a full classification run, a decision, a list save and the queue page at both sizes with a small load script (a handful of concurrent users at most) and record p50 and p95. (4) Measure web vitals for the comments and queue pages on a throttled mobile profile and record bundle sizes. (5) Add any missing index through one new migration, with evidence from the plan before and after. Write `docs/engineering/PERF_EVIDENCE.md` with commands, data sizes, environment, numbers. Do not optimise anything that already meets the targets.

## Process
1. **Explore (read-only):** read the queries and the schema indexes.
2. **Plan:** at most 6 bullets: sizes, tools from the plan, what counts as a regression.
3. **Tests first:** if a target is missed, add a failing check (query-count assertion, p95 threshold script) before changing code. Show it fail.
4. **Implement:** smallest fix, such as one index or one query rewrite.
5. **Verify:** `format:check`, `lint`, `typecheck`, `test`, `test:integration`, `build`, `audit`. Re-run the measurements.
6. **Self-review the diff:** only changes backed by a measurement.

## Constraints
- Follow `01-AGENT-RULES.md`. Recap: smallest fix, no speculative caching.
- Standards: `§S12` (vitals, p95, `EXPLAIN`, smoke sized to the pilot), `§S6` (index every foreign key and hot lookup, avoid N+1, paginate with a cap), `§S5` (timeouts on database calls).
- Do not build: caching layers, queues, background workers, read replicas, CDN rules, load tests beyond pilot size, availability or recovery promises.
- No new dependencies unless the plan names a load tool.
- Never edit, skip or delete a test. New migration only, never edit an applied one.
- Run only against a disposable database with synthetic data.
- Report numbers as measured, labelled with the environment. No SLA claims.

## Acceptance (done means)
- [ ] `EXPLAIN` evidence for every hot query at both sizes
- [ ] No N+1 on comments, queue and history pages
- [ ] p50 and p95 for classify, decide, list save and queue page recorded, within the targets or listed as gaps
- [ ] LCP, INP, CLS and bundle sizes recorded on the throttled profile
- [ ] Any new index backed by before/after evidence in one migration
- [ ] Format, lint, typecheck, tests and audit pass
- [ ] Standards: `§S12` and `§S6` performance items
- [ ] `_state/PROGRESS.md` updated (`57` DONE)

## Failure budget
If the same check still fails after 3 focused attempts, or progress stalls, stop. Report what you tried, what you observed and your best hypothesis. Do not keep looping, weaken a test, widen scope or add a workaround.

## Output contract
Finish with a **verification report**: (1) files changed, (2) exact commands and results with numbers, (3) case IDs touched (none), (4) new dependencies (none), (5) assumptions (data sizes), (6) open questions, (7) human review focus: the migration and the reported gaps. Propose a Conventional Commit (`perf: add index for queue lookup`, or `docs: record performance smoke results`) and a PR description with the AI-assistance record.

## Stop and ask if
A target cannot be met without caching or a background worker · the owner asks for scale beyond one brand page · measurements would run against a non-disposable database.
