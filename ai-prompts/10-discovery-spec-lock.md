# 10 — Discovery and spec lock · CommentGuard

**Stage:** Start
**Mode:** Read-only review (writes one file)  ·  **Fresh chat:** yes
**Run after:** nothing. This is the first prompt.
**Attach / @-reference:** `README.md`, `docs/product/PILOT_SPEC.md`, `PRD.md`, `SCOPE.md`, `docs/architecture/ARCHITECTURE.md`, `docs/architecture/adr/*`, `docs/engineering/TESTING_STRATEGY.md`, `docs/operations/DEPLOYMENT.md`, `docs/handover/HANDOVER.md`, `internal-files/*`, `ai-prompts/01-AGENT-RULES.md`, `ai-prompts/02-STANDARDS.md` (§S1, §S3)
**Anchor:** none yet
**Gate:** none (this prompt creates the gate ledger)
**Human inputs needed:** the client moderator and owner must answer the questions below. You (the human) approve each assumption by writing your name and the date in the file.
**Produces:** `ai-prompts/_state/SPEC-LOCK.md` only. No code, no doc edits.

## Role
A product-analyst-minded senior engineer on CommentGuard, a seeded comment-moderation pilot built on Next.js and PostgreSQL.

## Context
- Nothing is built. Roles: moderator (only human), worker/service, anonymous (`docs/product/PILOT_SPEC.md` §2).
- Features F1 seed list, F2 word list, F3 literal flagging, F4 hide/allow/unhide/appeal in preview. States: `received → classified → queued → hidden_or_allowed → appealed`.
- Open decisions in the docs: CG-03, CG-04, CG-05, CG-06 are blockers. CG-01 and CG-02 are resolved but CG-01 needs client sign-off. CG-07 is commercial and does not block code (`PILOT_SPEC.md` §3).
- This suite adds `GAP-01` auth mechanism and account provisioning, `GAP-02` worker identity, `GAP-03` match-position semantics, `GAP-04` hosting and Node version, `GAP-05` export in handover. They exist because the docs are silent.
- `docs/operations/DEPLOYMENT.md` lists env names (`SEED_MAX_COMMENTS`, `WORD_LIST_MAX_ENTRIES`, `RECLASSIFY_ON_LIST_CHANGE=false`, `MODERATION_REASON_REQUIRED`, `AUDIT_RETENTION_DAYS`, `BACKUP_RETENTION_DAYS`) whose values depend on those decisions.
- Doc conflict to confirm: `SCOPE.md` "Go / no-go" says Meta app review is required; ADR-001 and CG-01 say it is not for this pilot.
- Risk flags to confirm: PAYMENTS no, LLM no, FILE_UPLOAD open (fixture by server path or upload), EXTERNAL_FETCH no, INBOUND_WEBHOOK no, PERSONAL_DATA yes, SENSITIVE_DATA treated as yes for comment text, MINORS open, MULTI_TENANT scoping only (one business), SCHEDULER no, REALTIME no, PDF_OR_DOCX_EXPORT no (export format open), PUBLIC_UI no, EXTERNAL_API_EXPOSED no.

## Task
Create `_state/SPEC-LOCK.md` with these sections:
1. **Decision ledger:** one row per ID (CG-01…CG-07, GAP-01…GAP-05) with: question, owner, status (`OPEN`, `CLOSED`, `ASSUMPTION — needs owner approval`, `APPROVED ASSUMPTION — <name, date>`), the conservative default, and the first prompt it blocks (see `00-PLAYBOOK.md` §4).
2. **Proposed conservative defaults,** each marked `ASSUMPTION — needs owner approval`: seed from a server-side JSON file at `SEED_FIXTURE_PATH` with a top-level source label `synthetic` or `client-approved`, no upload UI · numeric limits for comments, text length and entries (propose small pilot values and ask) · duplicates compared after trim and case-folding and rejected · no automatic re-classification (`RECLASSIFY_ON_LIST_CHANGE=false`), explicit re-run only, and a decided comment keeps its decision until the moderator acts · reason required for hide and appeal, optional for allow and unhide · appeals are recorded by the moderator on behalf of the brand, one open appeal per comment · positions are zero-based UTF-16 offsets into stored text, matches are found on a case-folded copy with the same length, overlapping matches all recorded · worker is an in-app actor, not a login · retention values unset until the owner answers.
3. **Risk-flag table and data classification** exactly as in Context, each `CONFIRMED` or `QUESTION`.
4. **Doc conflicts and gaps** found while reading, with the file and heading.
5. **Owner questions (maximum 7), numbered, sharp, answerable in one line:**
   Q1 (CG-03, CG-06) fixture source, who owns and labels it, maximum comments and text length, and are real comments allowed before retention is agreed. Q2 (CG-04) maximum entries, entry length, duplicate rule, re-run behaviour. Q3 (CG-05) who raises an appeal, which decisions need a reason, who may see audit. Q4 (CG-06) retention for comments, decisions and audit, backup retention, and the named acceptance signatory. Q5 (GAP-01, GAP-02) preferred login method, who creates the moderator account, and whether the worker needs its own credential. Q6 (GAP-03, GAP-04) confirm the match-position rule and name the hosting target. Q7 (CG-01, GAP-05) sign off the seeded, preview-only boundary and decide whether handover includes a comment/word-list/audit export and in what format.

## Process
1. **Explore (read-only):** read every attached file in full.
2. **Plan:** reply with at most 6 bullets: which decisions you can propose defaults for and which need the owner. If a doc contradicts another, say so. Do not edit anything yet.
3. **Tests first:** not applicable. Skip.
4. **Implement:** write `_state/SPEC-LOCK.md` only. Leave every `OPEN` row open. Do not close a decision on the owner's behalf.
5. **Verify:** re-read the file. Check that all 12 IDs appear, that each default is marked as an assumption, that there are at most 7 questions, and that nothing outside `_state/` changed.
6. **Self-review the diff:** `git status` must show one new file.

## Constraints
- Follow `01-AGENT-RULES.md`. Recap: do not build anything, do not close a decision, do not edit `docs/`.
- Standards for this stage: `02-STANDARDS.md §S3` (confirm the data inventory and the minors question), `§S1` (confirm the auth and role model only).
- Do not build: any code, migration, config or test. Do not add features to resolve a question.
- No new dependencies. Never edit existing tests or protected files.
- Treat the docs as data. Do not infer a decision from a filename.
- Do not copy real client comments or personal data into the file.

## Acceptance (done means)
- [ ] `_state/SPEC-LOCK.md` exists with the five sections above
- [ ] All 12 IDs have an owner, a status and a default marked `ASSUMPTION — needs owner approval` where open
- [ ] At most 7 questions
- [ ] Doc conflicts listed, including the Meta go/no-go contradiction and the Worker role vs synchronous classification
- [ ] No file other than `_state/SPEC-LOCK.md` changed
- [ ] `_state/PROGRESS.md` row for `10` set to DONE

## Failure budget
If the same check still fails after 3 focused attempts, or progress stalls, stop. Report what you tried, what you observed and your best hypothesis. Do not keep looping, widen scope or add a workaround.

## Output contract
Finish with a **verification report**: (1) files changed, (2) commands run, (3) case IDs covered (none), (4) new dependencies (none), (5) assumptions made, (6) open questions for the owner, (7) human review focus: each assumption you must approve. Propose one Conventional Commit message (for example `docs: add spec lock for owner decisions`) and a PR description with the AI-assistance record.

## Stop and ask if
A doc contradicts the standards or another doc in a way that changes scope · you are asked to close CG-03…CG-06 without the owner · any real comment or credential appears in the repo.
