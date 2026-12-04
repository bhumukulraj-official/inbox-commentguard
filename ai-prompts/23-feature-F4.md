# 23 — Feature F4: human hide, allow, unhide and appeal · CommentGuard

**Stage:** Build
**Mode:** Plan then Agent  ·  **Fresh chat:** yes
**Run after:** `22-feature-F3.md`. Flagged comments reach `queued` with a classification.
**Attach / @-reference:** `docs/product/PILOT_SPEC.md` §F4 and "State and action rules", `docs/architecture/ARCHITECTURE.md` ("State flow and invariants"), `docs/architecture/adr/ADR-002-data.md`, `docs/engineering/TESTING_STRATEGY.md` (CG-F4-P/F), `ai-prompts/01-AGENT-RULES.md`, `02-STANDARDS.md` (§S1, §S4, §S6), `_state/SPEC-LOCK.md`, `_state/PLAN.md`
**Anchor:** F1 to F3 files. Imitate the pure-transition module, thin service and page layout from `22`.
**Gate:** CG-05 (unhide and appeal states, reason rules, audit visibility) and CG-01 (preview-only sign-off) closed or approved assumptions.
**Human inputs needed:** none beyond the gates.
**Produces:** `src/domain/comment-state.*` (decision and appeal transitions), `src/server/moderation.*`, `src/server/appeal.*`, the queue page and decision controls `src/app/queue/*`, audit view if CG-05 grants it, tests under `tests/unit/transitions*`, `tests/integration/moderation*`.

## Role
A senior engineer implementing human-only moderation with append-only decisions and a stale-version guard.

## Context
- Actor: moderator. Input: flagged comment, decision `hide`, `allow` or `unhide`, optional reason, classification version. Output: comment `hidden_or_allowed` with decision, actor, timestamp and audit, or the `appealed` marker (`docs/product/PILOT_SPEC.md` §F4).
- Transitions: `queued → hidden_or_allowed` by hide or allow; unhide reverses a hidden comment to allowed with audit; `hidden_or_allowed → appealed` records an appeal; a moderator decision returns it to `hidden_or_allowed` with a new audit entry.
- Only flagged comments can be hidden. Unflagged `classified` comments never enter the queue.
- Effective preview state (hidden or allowed) is derived from the latest decision. Decisions and audit rows are append-only; nothing is updated or deleted.
- Error: a stale classification or stale decision leaves state unchanged, returns 409 and tells the moderator to refresh. Success is never shown as "published".
- Defaults pending CG-05 approval: allow is valid from `queued` and from `appealed`; unhide only from a hidden comment; appeal only on a hidden comment, one open appeal per comment, recorded by the moderator; appeal resolution is a `hide` (uphold) or `allow` (overturn) decision; reason required for hide, appeal and appeal resolution, optional for allow and unhide (`MODERATION_REASON_REQUIRED`).
- No external Meta call happens. Worker and anonymous cannot decide. Cross-business moderation is denied. Idempotency key on every decision and appeal.
- Cases: `CG-F4-P`, `CG-F4-F`, `CG-X-ST1`, `CG-X-AU1`.

## Task
Add: a pure `applyAction(state, effective, action)` returning the next state or a typed illegal-transition error, covering every row of the table above; a `decide` service that in one transaction checks permission, idempotency key, classification-version match and transition, inserts a `ModerationDecision`, updates comment status, writes an audit entry; a `recordAppeal` and `resolveAppeal` pair using the same pattern with an `Appeal` row; a queue page listing `queued` comments with matched entries and positions, reason field, hide and allow controls, unhide on hidden items, an appeal action, empty state ("no flagged comments"), stale-conflict message, and the text "Preview only: this does not change anything on Meta". Per-comment history shows decisions in order. Match F1 to F3 layout and error handling. If more than about 15 files change, do transitions, decide, appeal, UI.

## Process
1. **Explore (read-only):** read the anchors and docs. Confirm the CG-05 status.
2. **Plan:** at most 6 bullets with the transition table you will implement. Stop on an open gate. Write the table into the plan reply.
3. **Tests first:** failing unit tests over the full matrix: every legal transition, every illegal one (hide on `received`, `classified`, `appealed`; unhide on allowed; appeal on `queued`; decision on a comment with no classification) (`CG-X-ST1`). Failing integration tests: hide, allow, unhide and appeal each store actor, reason and timestamp (`CG-F4-P`); append-only: decisions and audit cannot be changed (`CG-X-AU1`); stale classification returns 409 and changes nothing (`CG-F4-F`); same idempotency key twice creates one decision; worker 403; anonymous 401; other business denied; no outbound HTTP request is made during any decision (fake at the HTTP boundary); reason rules. Show them fail.
4. **Implement:** smallest change that passes.
5. **Verify:** `format:check`, `lint`, `typecheck`, `test`, `test:integration`, `build`, `audit`.
6. **Self-review the diff:** compare against F1 to F3 style. List files not in *Produces*.

## Constraints
- Follow `01-AGENT-RULES.md`. Recap: pure transitions, thin handlers, domain vocabulary (`decision`, `appeal`), no narration comments.
- Standards: `§S1` (`decision.create` and `appeal.record` moderator-only on the server, `businessId` scope, escape reasons on output, audit of denied attempts), `§S6` (409 stale version, idempotency, transaction, append-only), `§S4` (hidden, allowed, appealed shown as text, live-region conflict message, keyboard-operable controls).
- Do not build: automatic or bulk hide, rule-based auto-allow, any Meta or platform call, notifications to commenters, public appeal form, multi-moderator assignment, undo by deleting rows.
- No new dependencies unless the plan names them.
- Never edit, skip or delete an existing test.
- Reasons and comment text are untrusted text: never log them.
- No protected files change.

## Acceptance (done means)
- [ ] `CG-F4-P`: hide, allow, unhide and appeal record actor, reason, timestamp; preview state reversible
- [ ] `CG-F4-F`: stale classification leaves state unchanged; worker and anonymous cannot decide; no Meta request; cross-business denied
- [ ] `CG-X-ST1`: full transition matrix tested, including unflagged, unhide and appeal
- [ ] `CG-X-AU1`: decisions and audit entries append-only and attributable
- [ ] Format, lint, typecheck, tests, build and audit pass
- [ ] Standards: `§S1`, `§S6`, `§S4` checks for this feature
- [ ] Diff contains only F4 work
- [ ] UI and API text never says "published" or "sent to Meta"
- [ ] `_state/PROGRESS.md` updated (`23` DONE, cases covered)

## Failure budget
If the same check still fails after 3 focused attempts, or progress stalls, stop. Report what you tried, what you observed and your best hypothesis. Do not keep looping, weaken a test, widen scope or add a workaround.

## Output contract
Finish with a **verification report**: (1) files changed, (2) exact commands and results, (3) case IDs covered, (4) new dependencies (none), (5) assumptions (CG-05 defaults used), (6) open questions, (7) human review focus: transition table, `decide` transaction, version guard, append-only enforcement. Propose a Conventional Commit (`feat(moderation): add human hide, allow, unhide and appeal`) and a PR description (summary, case IDs, test plan, security and privacy impact, AI-assistance record).

## Stop and ask if
CG-05 or CG-01 is open · the owner wants automatic hiding, notifications or any platform call · a transition is needed that the docs do not list · audit visibility for the moderator is undefined.
