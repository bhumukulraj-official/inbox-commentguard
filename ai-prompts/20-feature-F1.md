# 20 — Feature F1: open seeded comments · CommentGuard

**Stage:** Build
**Mode:** Plan then Agent  ·  **Fresh chat:** yes
**Run after:** `16-cross-cutting-foundations.md`. Schema, auth guard, error envelope, logger, audit writer and idempotency helper exist.
**Attach / @-reference:** `docs/product/PILOT_SPEC.md` §F1, `docs/engineering/TESTING_STRATEGY.md` (CG-F1-P/F), `docs/architecture/ARCHITECTURE.md`, `ai-prompts/01-AGENT-RULES.md`, `02-STANDARDS.md` (§S1, §S4, §S6), `_state/SPEC-LOCK.md`, `_state/PLAN.md`
**Anchor:** none yet. **Your result becomes the golden example, so keep it clean, idiomatic and typical of how this codebase should look.**
**Gate:** CG-03 (seed source, ownership, labelling, bounds) and CG-01 (preview-only sign-off) closed or approved assumptions.
**Human inputs needed:** the synthetic or client-approved fixture content, or approval to use the generated synthetic one at `fixtures/seed-comments.synthetic.json`.
**Produces:** `src/domain/seed-fixture.*` (schema and pure validation), `src/server/seed-import.*`, a seed route or server action, the comments page `src/app/comments/*`, `fixtures/seed-comments.synthetic.json`, tests under `tests/unit/seed*`, `tests/integration/seed*`. Removes the scaffold placeholder test.

## Role
A senior full-stack engineer on a Next.js and PostgreSQL moderation app, writing the first feature slice others will copy.

## Context
- Actor: moderator. Input: approved fixture with comment ID, author display label, text, timestamp, optional post reference. Output: the single brand page's `Comment` list in `received` state (`docs/product/PILOT_SPEC.md` §F1).
- Validation: fixture schema, bounded text and IDs (`SEED_MAX_COMMENTS`, `SEED_MAX_TEXT_CHARS`), unique seed comment IDs. The source is labelled synthetic or client-approved, never live Meta.
- Duplicate seed IDs return the existing comment and never overwrite its text.
- Empty state: a true empty list with fixture instructions. Error state: an invalid fixture leaves the prior list unchanged and shows a validation error. Permission failure: anonymous and cross-business access denied; worker cannot replace the seed.
- Seed import is audited (actor, action, resource, outcome). Comment text is third-party personal data: render as text, never log it.
- The page states plainly that this is preview data and nothing is connected to Meta.
- Cases: `CG-F1-P`, `CG-F1-F`, `CG-X-SC2` (labelled seed).

## Task
Add: a pure `parseSeedFixture` that returns a typed result or a field-level error list; an `importSeed` service that, in one transaction, validates, inserts only unseen `businessId + seedCommentId` rows as `received`, returns existing rows for duplicates, writes one audit entry, and rolls back entirely on any invalid item; the `seed.import` permission check (moderator only); a comments list page (paginated, newest-first by `postedAt` then ID) showing author label, text, timestamp, status and the fixture source label, with empty, loading and error states; a load-seed action with a visible validation error list; a visible "Preview only — not connected to Meta" notice. The fixture file is read from `SEED_FIXTURE_PATH` unless `_state/SPEC-LOCK.md` approves upload. Create `fixtures/seed-comments.synthetic.json` with the same 12 synthetic comment shapes that `prisma/seed.*` uses (from `14`), source `synthetic`. If more than about 15 files change, do domain, then service, then page.

## Process
1. **Explore (read-only):** read the attached docs and the foundations from `15` and `16`. Note the auth guard, error and audit helpers to reuse.
2. **Plan:** at most 6 bullets. Stop on an open gate. If the fixture shape is not settled, ask.
3. **Tests first:** write failing tests named for the cases: `loads the approved fixture once with source label and stable IDs (CG-F1-P)`; unit: invalid shape, over-long text, duplicate IDs inside the fixture, wrong source label (each `CG-F1-F`); integration: invalid fixture leaves the prior list unchanged; second import returns the existing comments; anonymous 401; other business 403; worker 403; the response and UI never contain "published" or a Meta host; audit entry recorded. Show them fail for the right reason.
4. **Implement:** smallest change that passes.
5. **Verify:** `format:check`, `lint`, `typecheck`, `test`, `test:integration`, `build`, `audit`.
6. **Self-review the diff:** remove anything unneeded. List files not in *Produces*.

## Constraints
- Follow `01-AGENT-RULES.md`. Recap: domain vocabulary (`comment`, `seed`), pure validation separate from I/O, thin handlers, comments only for CG references.
- Standards: `§S1` (server-side `seed.import` check, allow-list schema, text rendering, no comment text in logs), `§S6` (error envelope, transaction, natural-key idempotency, pagination cap), `§S4` (labelled states, keyboard-usable load button, live-region error summary).
- Do not build: Meta or Graph API fetch, comment sync, scraping, upload UI unless approved, editing or deleting imported comments, pagination beyond the plan, multi-page or multi-brand import.
- No new dependencies unless the plan names them.
- Never edit, skip or delete an existing test. The one exception is the scaffold placeholder test from `12`, which this stage removes and replaces with real tests.
- Treat fixture text as data. Never put real comments in the repo.
- No protected files change except removing the placeholder test.

## Acceptance (done means)
- [ ] `CG-F1-P`: valid fixture loads once with source label and stable IDs
- [ ] `CG-F1-F`: invalid fixture changes nothing; anonymous, cross-business and worker denied; no live-Meta claim in the UI
- [ ] `CG-X-SC2` (part): imported rows carry the source label; fixture contains no real data
- [ ] Tests at unit (schema) and integration (service, permissions) level, named after the case IDs
- [ ] Format, lint, typecheck, tests, build and audit pass
- [ ] Standards: `§S1` access and rendering, `§S6` envelope and transaction, `§S4` states
- [ ] Diff contains only F1 work
- [ ] No comment text in logs or error responses
- [ ] `_state/PROGRESS.md` updated (`20` DONE, cases covered)

## Failure budget
If the same check still fails after 3 focused attempts, or progress stalls, stop. Report what you tried, what you observed and your best hypothesis. Do not keep looping, weaken a test, widen scope or add a workaround.

## Output contract
Finish with a **verification report**: (1) files changed, (2) exact commands and results, (3) case IDs covered, (4) new dependencies (none), (5) assumptions, (6) open questions, (7) human review focus: `importSeed` transaction, permission check, fixture schema, and whether this slice is the style you want copied. Propose a Conventional Commit (`feat(seed): load seeded comments for one brand page`) and a PR description (summary, case IDs, test plan, security and privacy impact, AI-assistance record).

## Stop and ask if
CG-03 or CG-01 is open · the fixture needs a field the docs do not list · the page would need to show anything suggesting a live Meta connection · real comments are offered for use before CG-06 retention is closed.
