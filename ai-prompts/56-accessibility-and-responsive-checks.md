# 56 — Accessibility and responsive checks · CommentGuard

**Stage:** Test
**Mode:** Agent  ·  **Fresh chat:** yes
**Run after:** `55-test-evidence-register.md`, and `38-ui-states-and-a11y.md` done.
**Attach / @-reference:** `docs/product/PRD.md` ("Non-functional baseline"), `ai-prompts/01-AGENT-RULES.md`, `02-STANDARDS.md` (§S4, §S12), `docs/engineering/TEST_EVIDENCE.md`, `_state/PROGRESS.md`
**Anchor:** the axe and keyboard tests from `38`.
**Gate:** none.
**Human inputs needed:** a human repeats the keyboard pass and views the screens on a real phone, then initials the notes.
**Produces:** `tests/e2e/a11y-*` additions, `docs/engineering/A11Y_EVIDENCE.md` (new file). Fixes only for defects found, listed separately.

## Role
A senior accessibility engineer verifying a small moderation UI against WCAG 2.2 AA.

## Context
- Key screens: login, comments (seed load, classification run), word list, moderation queue (hide, allow, unhide, appeal), per-comment history.
- Moderator is the only user and may work from a phone. The PRD requires keyboard-accessible controls and mobile-readable moderation screens.
- Status words (`received`, `classified`, `queued`, hidden, allowed, `appealed`) must be text, not colour only.
- Conflict, saved and error messages must be announced. Login must allow paste and password managers.
- Comment text may be long, contain no spaces, or be right-to-left or non-English: the layout must not break.
- The queue is the busiest screen and needs the strongest checks.
- Targets from the standards: contrast 4.5:1 body and 3:1 large text and UI parts; target size at least 24×24 px; reflow at 320 px and 200% zoom.

## Task
Run axe-core on every key screen in each state that exists (empty, populated, error, conflict) and record counts by impact. Do a manual keyboard-only pass of the main journey and record each step. Check at 320 px width and 200% zoom for two-dimensional scrolling, clipped text and hidden focus. Use long unbroken text, Devanagari text and an RTL string as fixtures. Check contrast of status badges, focus ring and disabled controls with a contrast tool or computed styles. Check `prefers-reduced-motion`. Check that each decision button has an accessible name that identifies its comment (the author label or comment ID), and that live-region announcements stay short and do not repeat full comment text. Write `docs/engineering/A11Y_EVIDENCE.md` with screen, state, tool or method, result, command, date, reviewer `PENDING`. Fix only confirmed defects in a separate commit and rerun. If more than about 15 files change, split by screen.

## Process
1. **Explore (read-only):** run the app with synthetic data, list screens and states.
2. **Plan:** at most 6 bullets with the checks per screen.
3. **Tests first:** add automated axe and keyboard tests for each defect found, show them failing, then fix.
4. **Implement:** smallest fixes. Record anything you cannot automate as manual.
5. **Verify:** `format:check`, `lint`, `typecheck`, `test`, `test:e2e`, `audit`.
6. **Self-review the diff:** fixes only for recorded defects.

## Constraints
- Follow `01-AGENT-RULES.md`. Recap: mirror existing components, no new abstractions.
- Standards: `§S4` (keyboard, contrast, labels, live regions, target size, reflow, reduced motion, no colour-only state, login without cognitive test), `§S12` (layout shift on slow mobile).
- Anti-cheating: no `aria-hidden` or `axe` rule disabling to silence a report, no `skip`, `only`, `xfail`, no deleted tests, no editing results to match expectations.
- Do not build: new features, redesigns, a design system, extra pages.
- No new dependencies unless `_state/PLAN.md` names the axe tool.
- Never edit, skip or delete an existing test.
- Synthetic data only.
- Do not change protected files.

## Acceptance (done means)
- [ ] axe-core run on every key screen and state, counts recorded
- [ ] No serious or critical violation left, or each one listed with an owner
- [ ] Keyboard-only pass recorded step by step
- [ ] 320 px and 200% zoom checked, no two-dimensional scroll
- [ ] Long, Devanagari and RTL comment text do not break the layout
- [ ] Evidence file lists commands, numbers and dates, reviewer `PENDING`
- [ ] Format, lint, typecheck, tests and audit pass
- [ ] Standards: `§S4` verification items
- [ ] `_state/PROGRESS.md` updated (`56` DONE)

## Failure budget
If the same check still fails after 3 focused attempts, or progress stalls, stop. Report what you tried, what you observed and your best hypothesis. Do not keep looping, weaken a test, widen scope or add a workaround.

## Output contract
Finish with a **verification report**: (1) files changed, (2) exact commands and results, (3) case IDs touched (UI halves of `CG-F1`…`CG-F4`), (4) new dependencies (none), (5) assumptions, (6) open questions, (7) human review focus: manual keyboard notes and any rule you could not automate. Propose Conventional Commits (`test(a11y): record axe and keyboard evidence`, `fix(ui): ...` for each defect) and a PR description with the AI-assistance record.

## Stop and ask if
A fix would change F1–F4 behaviour · a violation needs a design change the owner has not approved · a required tool is missing.
