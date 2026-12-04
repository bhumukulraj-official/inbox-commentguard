# 38 — UI states and accessibility · CommentGuard

**Stage:** Build
**Mode:** Agent  ·  **Fresh chat:** yes
**Run after:** `33-files-and-storage.md`. F1–F4 pages exist (comments, word list, queue, login).
**Attach / @-reference:** `docs/product/PRD.md` ("Non-functional baseline"), `docs/product/PILOT_SPEC.md` (empty, error and permission states per feature), `ai-prompts/01-AGENT-RULES.md`, `02-STANDARDS.md` (§S4, §S1 output encoding), `_state/PLAN.md`
**Anchor:** the comments page from `20` and the queue page from `23`.
**Gate:** none.
**Human inputs needed:** none.
**Produces:** UI edits under `src/app/**` and shared UI components, `tests/e2e/a11y-*` or component tests, no new screens.

## Role
A senior front-end engineer making a small moderation UI usable by keyboard and on a low-end phone.

## Context
- Screens: login, comments (seed load and classification run), word list, moderation queue with decisions and appeal, history.
- The PRD requires empty, loading and error states, keyboard-accessible controls and mobile-readable moderation screens.
- State labels in the UI: `received`, `classified`, `queued`, `hidden_or_allowed` (shown as hidden or allowed), `appealed`. They must be text, not colour alone.
- Empty states from the docs: no seeded comments (fixture instructions), no words (add action), no flagged comments (empty queue).
- Error states from the docs: invalid fixture, invalid or duplicate entry, stale classification or decision ("refresh"), save failure leaving previous state visible and retryable.
- Permission failure: a signed-out visitor sees only the login page. There is no public view.
- Comment text, matched text and reasons are untrusted and rendered as text. Positions are highlighted using offsets, not HTML.
- Preview-only wording must appear on seed, queue and decision screens.
- The product is used by one moderator, often on a phone.

## Task
Audit every screen against the states above and fix gaps: loading skeleton or text with a live region; empty state with the specific next action; field-level error text tied to inputs with `aria-describedby`; a polite live region for saved, conflict and refresh messages; focus moved to the error summary after a failed submit and returned sensibly after a decision; visible focus ring; 24×24 px minimum targets; labelled form fields; semantic landmarks and headings; no layout shift when lists load; reflow at 320 px and 200% zoom; `prefers-reduced-motion` respected; login allows paste and password managers; no colour-only status; small client bundle (no new UI kit). Add component or e2e checks with axe-core for each screen and a keyboard walkthrough test of the main journey if the plan has the tools. Do not redesign.

## Process
1. **Explore (read-only):** open each page's source and run the app locally with synthetic data. List gaps per screen.
2. **Plan:** at most 6 bullets grouped by screen. Ask before adding any dependency.
3. **Tests first:** write failing axe and keyboard tests for the gaps found. Show them fail.
4. **Implement:** smallest UI changes.
5. **Verify:** `format:check`, `lint`, `typecheck`, `test`, `test:integration`, `test:e2e`, `build`, `audit`.
6. **Self-review the diff:** no style churn on untouched components.

## Constraints
- Follow `01-AGENT-RULES.md`. Recap: mirror existing components, no new abstractions for single use.
- Standards: `§S4` (keyboard, contrast, labels, live regions, target size, reflow, reduced motion, text state labels, paste allowed on login), `§S1` (no raw HTML for comment text), `§S12` (bundle and layout shift).
- Do not build: new pages, dark mode, settings, dashboards or charts, notifications, bulk actions, animations, a design system.
- No new dependencies unless `_state/PLAN.md` names them (axe tooling is expected there).
- Never edit, skip or delete an existing test.
- Do not weaken the preview-only wording. Never say "published", "synced" or "live".
- No protected files change.

## Acceptance (done means)
- [ ] Every screen has loading, empty, error and permission-failure behaviour from the docs
- [ ] axe-core reports no serious or critical issue on each screen
- [ ] Main journey (login, load seed, edit list, classify, decide, appeal) works by keyboard alone
- [ ] No horizontal scroll at 320 px; text states readable without colour
- [ ] Contrast and target size checks documented per screen
- [ ] Format, lint, typecheck, tests, build and audit pass
- [ ] Diff contains only UI state and a11y work
- [ ] `_state/PROGRESS.md` updated (`38` DONE)

## Failure budget
If the same check still fails after 3 focused attempts, or progress stalls, stop. Report what you tried, what you observed and your best hypothesis. Do not keep looping, weaken a test, widen scope or add a workaround.

## Output contract
Finish with a **verification report**: (1) files changed, (2) exact commands and results with axe counts per screen, (3) case IDs touched (UI halves of `CG-F1`–`CG-F4`), (4) new dependencies (none), (5) assumptions, (6) open questions, (7) human review focus: focus management after decisions, live regions, phone layout. Propose a Conventional Commit (`feat(ui): complete empty, error and keyboard states`) and a PR description with the AI-assistance record.

## Stop and ask if
A fix needs a UI library · a screen contradicts the preview-only wording · a state from the docs has no matching screen · an a11y fix would change F1–F4 behaviour.
