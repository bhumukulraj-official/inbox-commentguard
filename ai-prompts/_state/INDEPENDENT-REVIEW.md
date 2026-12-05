# Independent review · CommentGuard (prompt 62)

| Item | Value |
|---|---|
| Date | 2026-12-06 |
| Reviewer | AI agent in a separate, fresh thread. Not a human. Did not write any of this code. |
| Branch / base | `feat/pilot-build` / `main` |
| Commit reviewed | `a1f3eed` (`git rev-parse --short HEAD`) |
| Method | Read-only: docs first, then tests, then code. Nothing was run (no tests, servers, database or mutation scripts). Every matcher and state-machine result below is **reasoned by hand, not executed**. |
| Not read (by instruction) | `_state/SELF-REVIEW-*.md`, `_state/SECURITY-REVIEW.md`, `_state/HANDOFF.md`, `_state/SECURITY-TEST-NOTES.md` |

This review does not say the product is secure or compliant. The deep security read belongs to `61`.

## What I checked hardest (plan)

1. Matcher against ADR-004 and GAP-03, using hand-made inputs, including Unicode case edges.
2. The comment state machine and moderation rule table against PILOT_SPEC "State and action rules" and PRD's main journey.
3. Audit completeness: which state-changing paths write no audit entry, and what the audit page claims.
4. UI and API wording that could imply complete detection, a live action, or a queue/reversal that does not happen.
5. How CG-03…CG-06 assumptions are embedded and who approved them.
6. Tests that cannot fail, overclaim, or mirror the implementation.

## Ranked findings

Counts: **critical 0 · high 1 · medium 4 · low 12**.

### High

**H1. CG-03…CG-06 are treated as closed, but the docs still list them as client-owned open blockers. The person who approved them is not shown to be the named owner.**
- *Docs require:* PILOT_SPEC.md:81–84 lists CG-03/04/05 with owner "Client moderator" and CG-06 with owner "Client owner", all "**Open — blocker**". PILOT_SPEC.md:87: "Unresolved seed, list, moderation and acceptance-owner items must be closed before a development prompt is treated as build-ready." TESTING_STRATEGY.md:29: "The client approves F1–F4, seed/matching/moderation rules and the preview-only boundary."
- *Code does:* it builds on the SPEC-LOCK defaults recorded as "APPROVED ASSUMPTION — bhumukulraj, 2026-12-05" (SPEC-LOCK.md:13–16). Examples: the limits in `src/domain/seed-fixture.ts:4-7` and `prisma/migrations/20261205000000_init/migration.sql:39-44`; the CG-05 rule table in `src/domain/comment-state.ts:59-121`; the reason rule in `src/domain/comment-state.ts:137-162`; the retention placeholders in `.env.example`; and anonymise-not-delete in `src/server/retention.ts:7-9`. The assumptions are labelled (`CG-0x` comments), so they are **not silent**. But nothing in the repo shows that "bhumukulraj" is the Client moderator or Client owner. PLAN.md:3 describes the approval as an "owner instruction to run the suite end to end with all proposed defaults approved", and `internal-files/delivery.md` still has a blank "Acceptance signatory".
- *Why it matters:* if the approver is the studio and not the client, every F1–F4 acceptance result rests on rules the client never agreed. The client can reject seed limits, reason rules, appeal states or retention behaviour at M2/M3. The release gate in TESTING_STRATEGY.md:29 cannot pass without these approvals.
- *Suggested fix:* get written sign-off on CG-03…CG-06 from the named client owners, record their names in SPEC-LOCK, and propose the matching PILOT_SPEC status change in `PROPOSED-DOC-UPDATES.md`. **Needs human confirmation** of who "bhumukulraj" is before this severity is final.

### Medium

**M1. An "allow" decision can never be reversed, yet the PRD and the queue page both say decisions can be reversed.**
- *Docs require:* PRD.md:24: "The moderator hides or allows in the preview and can reverse the decision." TESTING_STRATEGY.md:12 (CG-F4-P): "…with actor/reason/timestamp and reversible preview state."
- *Code does:* `hide` is legal only from `queued` (`src/domain/comment-state.ts:61-70`). No rule moves an allowed comment back to hidden or back to the queue. A re-run that newly flags an allowed comment does not re-queue it either (`src/domain/comment-state.ts:24-30`). PROGRESS "Decisions and deviations" (`23`) records this choice. But `src/app/queue/page.tsx:63-66` tells the moderator: "Hide and allow decisions are recorded here for review and can be reversed."
- *Why it matters:* a moderator who allows an abusive comment by mistake has no way to correct it, and the UI says they do. This is a doc/code disagreement on F4, and the UI states something untrue about an action.
- *Suggested fix:* have the client decide under CG-05 whether an allowed comment may be hidden again. Then either add that transition with an audited decision, or change the queue notice to say that only hides can be reversed.

**M2. The development seed writes a business, word list v1 and 12 comments with no audit entries and no fixture validation, and the README setup path makes that the moderator's business.**
- *Docs require:* ARCHITECTURE.md:39: "Record audit for seed import, list edits, classification, moderation and denied attempts." PILOT_SPEC F1 validation: "fixture schema, bounded text/IDs…".
- *Code does:* `prisma/seed.ts:30-62` creates `WordList` v1 (`createdBy: "seed"`) and upserts every fixture comment directly. It does not call `parseSeedFixture` or `importSeed`, and it calls `recordAudit` nowhere. It is wired as the Prisma seed (`prisma.config.ts:10`), so `prisma migrate reset`/`dev` also run it. The README tells operators to run `npm run db:seed` and then `create-moderator` (README.md:36-37). When exactly one business exists, `scripts/create-moderator.ts:46-54` attaches the moderator to it, which is the seed business. README.md:36 also says the seed creates a "synthetic business + word list only", but it also inserts the 12 comments.
- *Why it matters:* in the documented setup, the moderator's audit trail starts with an unaudited word list and 12 comments that never went through F1. "Load seed fixture" then reports 0 new comments. This is an audit-completeness gap, and the release gate lists audit loss.
- *Suggested fix:* make `prisma/seed.ts` create only the business (or go through `importSeed`/`saveWordList` with audit), and correct README.md:36.

**M3. Appeals and classifications are not protected as append-only in the database.**
- *Docs require:* ADR-002-data.md:5: "Record hide/allow/unhide/appeal as append-only decisions with actor/reason/timestamp." ARCHITECTURE.md:30 / PILOT_SPEC.md:73: "existing classifications retain their version". ARCHITECTURE.md:9: "Word-list edits … do not silently rewrite old evidence."
- *Code does:* triggers exist only for `AuditEntry` and `ModerationDecision` (`prisma/migrations/20261205000000_init/migration.sql:268-300`). `Appeal` rows are updated in place on resolution (`src/server/appeal.ts:135-142`). Any column can be changed with SQL, including `reason`, `createdBy` and `createdAt`. An open appeal with no linked decision can be deleted, which leaves the comment in `appealed` with no open appeal. In that state `applyAction` accepts no action (`src/domain/comment-state.ts:123-134`), so the comment is stuck. `Classification.matches` can also be rewritten. The only intended rewrite is CG-06 erasure (`src/server/retention.ts:164-171`).
- *Why it matters:* appeal evidence and classification evidence are the "reason for each flag" and the appeal record the docs promise. Unlike decisions, nothing at the database level prevents them being lost or altered.
- *Suggested fix:* add triggers that allow only the open→resolved update on `Appeal` and the CG-06 redaction on both tables, and add constraint tests like the existing decision ones.

**M4. After a re-run, the classification summary says comments were "queued for review" when decided and appealed comments were not queued.**
- *Docs require:* misleading-detection wording is a release-gate defect (TESTING_STRATEGY.md:29). CG-04 (SPEC-LOCK.md:14): "A queued or decided comment keeps its status and decision after a re-run."
- *Code does:* `src/app/comments/classify-panel.tsx:22` reports "`${flagged} flagged and queued for review`". `flagged` counts every flagged classification (`src/server/classify.ts:144-146`), but `statusAfterClassification` leaves `hidden_or_allowed` and `appealed` comments where they are (`src/domain/comment-state.ts:24-30`). The E2E test pins the wording only for a first run (`tests/e2e/f3-classify.spec.ts:31`).
- *Why it matters:* after adding a new word, the moderator is told that newly matching comments, including ones already allowed, are waiting for review. They are not, so they will never be reviewed under the new list.
- *Suggested fix:* return a separate `queued` count from `classifyComments` and word the summary as "N flagged, M newly queued, K already decided (status unchanged)".

### Low

**L1. Matcher: a word-final Greek sigma breaks case-insensitivity, and the duplicate rule and the matcher fold case differently.** (reasoned, not run)
- *Docs:* ADR-004-matching.md:5: "Trim entries and perform case-insensitive literal substring matching". CG-04 (SPEC-LOCK.md:14): "Duplicates compared after trim + case-fold".
- *Code:* `foldForMatch` lower-cases one code point at a time (`src/domain/matcher.ts:17-23`), so `Σ` always becomes `σ`, never `ς`. Text `ΟΔΟΣ` therefore never matches entry `οδος`, and text `οδος` never matches entry `ΟΔΟΣ` (input 6 below). `entryKey` lower-cases the whole string (`src/domain/word-entry.ts:28-30`), which applies the final-sigma rule. So `ΟΔΟΣ` and `οδοσ` count as distinct entries, while the matcher treats them as the same needle and keeps only the first (`src/domain/matcher.ts:36-40`). *Speculative, locale-dependent:* the DB index `lower(btrim("value"))` (`migration.sql:259`) may treat those two as duplicates. The resulting unique violation is converted to a 409 "The word list changed since you loaded it" (`src/server/word-list.ts:128-131`), and refreshing will not fix it.
- *Why:* the fixtures include non-English text and the client's locale is unknown (CG-06). Today the duplicate check, the matcher and the database each use a different case rule.
- *Fix:* use one fold function for the matcher, `entryKey` and the DB index (or document the limitation under GAP-03), and add tests for Greek final sigma.

**L2. Upholding an appeal after a re-run that found no match records a new `hide` against an unflagged classification.**
- *Docs:* PILOT_SPEC.md:60: "only flagged comments can be hidden".
- *Code:* the `uphold` rule has `needsFlag: false` (`src/domain/comment-state.ts:101-110`), and `checkAction` requires the latest classification (`src/server/moderation.ts:128-131`). Sequence: hidden under v1 → re-run under v2 finds no match → appeal → uphold. The result is a `ModerationDecision{decision:"hide"}` that points at an unflagged classification (`src/server/appeal.ts:122-133`). The state table has no state with "hidden, latest unflagged" (`tests/unit/state-table.test.ts:15-58`).
- *Fix:* have CG-05 decide whether uphold needs a flag. Either way, add the "hidden, latest unflagged" state to the table test.

**L3. Audit gaps, and an audit page that claims more than it records.**
- *Docs:* ARCHITECTURE.md:39 (above). 02-STANDARDS.md:35: "Log: login failure, access denied, validation anomaly, version conflict, seed rejected."
- *Code:*
  - A classification run with no active entries returns before writing any audit entry (`src/server/classify.ts:79-81`).
  - Stale (409) and invalid-transition decisions, and stale word-list saves, are neither audited nor logged. `errorResponse` logs only status ≥ 500 (`src/server/http.ts:43`), and denials are audited only for `ForbiddenError`/`CsrfError` (`src/server/http.ts:144-147`).
  - Anonymous 401s and failed logins for unknown emails are not audited (`src/server/auth/login.ts:37-46`). Logout is not audited.
  - `src/app/audit/page.tsx:31-35` states "Every sign-in … is recorded here. Entries cannot be changed or deleted." The row triggers do not fire on `TRUNCATE` (`migration.sql:275-277`).
- *Fix:* audit or log the 409 paths and the empty classification run, and soften the audit-page wording to what is actually enforced.

**L4. Match positions are labelled "characters", but they are zero-based UTF-16 code-unit offsets with an exclusive end.**
- *Docs:* GAP-03 (SPEC-LOCK.md:20) defines the unit. PRD.md:24: "matched entries and positions".
- *Code:* `src/app/highlighted-text.tsx:19` renders "at characters {start}–{end}". For `😀scam` it shows "at characters 2–6". A person counting characters from 1 would say 2–5.
- *Fix:* label the offsets as zero-based offsets, or show a 1-based character range computed with `Array.from`.

**L5. The reason label is hard-coded as required, whatever `MODERATION_REASON_REQUIRED` says.**
- *Code:* `src/app/queue/moderation-card.tsx:157-159` always says "Reason (required to hide, record an appeal or resolve one)". The server makes reasons optional when the flag is `false` (`src/domain/comment-state.ts:141-155`).
- *Fix:* pass the flag to the card and word the label from it.

**L6. History does not show that an appeal was resolved, or how.**
- *Docs:* CG-05 includes "audit visibility" (PILOT_SPEC.md:83).
- *Code:* an uphold or overturn shows only as "Hidden" or "Allowed" (`src/app/queue/moderation-card.tsx:57-62`). `summarise` drops the appeal status and `appealId` (`src/server/moderation.ts:252-286`).
- *Fix:* label a decision that has an `appealId` as "Appeal upheld" or "Appeal overturned".

**L7. Weak tests (details in the weak-tests section).**
- `tests/integration/moderation/moderation.test.ts:430` is titled "…during hide, unhide, appeal and resolution" but runs only hide and unhide.
- The static no-outbound scan matches only `node:`-prefixed imports (`tests/integration/security/input-and-payload.test.ts:455-462`). `from "https"`, `require("http")` or an `undici` import would pass.
- *Fix:* exercise appeal and resolve in the spy test, and widen the scan patterns.

**L8. The test evidence is for an earlier commit than the one reviewed.**
- *Docs:* TEST_EVIDENCE.md:9 records commit `de1a071`.
- *Code:* HEAD is `a1f3eed`. Since then, `src/server/classify.ts`, `src/app/api/classify/route.ts`, `src/app/queue/moderation-card.tsx` and `globals.css` have changed (small diffs), and tests have been added.
- *Fix:* re-run the register at the release candidate commit (planned for `73`).

**L9. The F2 input says the active flag is optional, but the API requires it.**
- *Docs:* PILOT_SPEC.md:38: "word/phrase, optional active flag and list version."
- *Code:* `active: z.boolean(...)` is required (`src/domain/word-entry.ts:44`).
- *Fix:* default `active` to `true` when it is omitted, or record the deviation.

**L10. Small scope widening beyond "one business, one moderator".**
- *Docs:* SCOPE.md:11 "One business, one operator". 01-AGENT-RULES "Do not build … multi-moderator, multi-brand".
- *Code:* `scripts/create-moderator.ts:41-45, 62-66` can create additional businesses (`--create-business`) and additional moderators (upsert by email). The classify API takes a `commentIds` selection that no UI uses (`src/app/api/classify/route.ts:9`, `src/server/classify.ts:85-90`).
- *Fix:* have the script refuse a second business or moderator unless explicitly forced, and drop `commentIds` or record why it is kept.

**L11. `SEED_MAX_TEXT_CHARS` looks configurable, but the database caps text at 2,000 characters.**
- *Code:* the env allows up to 1,000,000 (`src/server/env.ts:3-7,16`), while `Comment.text` is `VARCHAR(2000)` (`migration.sql:42`). A larger value passes validation and then fails on insert as a 500, not as a field error.
- *Fix:* cap the env value at 2000 or derive the column size from CG-03.

**L12. Dead code and noise** (listed in the section below). None of it is harmful, but it is unrequested surface ("No abstraction for one use, no config option nobody asked for", 01-AGENT-RULES).

## F1–F4 conformance

**F1 — Seeded comments.** Mostly conformant.
- The fixture comes only from a server-side path inside `fixtures/`, with realpath containment, a size cap before reading, strict UTF-8 and a nesting pre-scan (`src/server/seed-source.ts`).
- The schema allow-lists `synthetic`/`client-approved` and rejects anything else with "Live platform data is not accepted" (`src/domain/seed-fixture.ts:76-82`).
- Duplicate seed IDs inside one fixture are rejected. Across imports, `createManyAndReturn({skipDuplicates})` returns the existing row untouched (`src/server/seed-import.ts:59-104`).
- An invalid fixture is rejected before the transaction and audited as `failed`. The empty state shows fixture instructions (`src/app/comments/page.tsx:44-52`). Anonymous users are redirected or get 401; the worker is denied `seed.import`.
- Gaps: the dev seed bypasses F1 and its audit (M2), and the limits rest on CG-03 approval (H1).

**F2 — Versioned word list.** Conformant.
- Every save creates a new version, supersedes the old one, is guarded by `baseVersion` (409 when stale), is idempotent per key, is audited, and never classifies (`src/server/word-list.ts:43-133`).
- Old versions stay readable. Empty, overlong, NUL and duplicate entries are rejected with field errors and the list is left unchanged. The empty state and add action are present.
- Gaps: duplicate folding differs from the matcher and the DB index (L1); the "optional active flag" is required (L9).

**F3 — Literal flagging.** Conformant with ADR-004 for the inputs I reasoned through, except the Unicode case edge in L1.
- No regex, stemming, normalisation or model. Each comment is classified in its own transaction as the `worker` actor. Results are idempotent per `commentId + wordListVersion` (unique index plus a skip). A failed comment stays unclassified and counts as `failed`. With no active entries nothing is written and comments stay `received` (CG-04).
- Entries, positions and the list version are stored and shown. Older classification versions are kept in the database, but no screen shows them (the pages read `take: 1`). That is acceptable under the docs ("preserved"), but the reason for an earlier flag cannot be shown in the UI.
- Gap: the re-run summary wording (M4).

**F4 — Human hide/allow/unhide/appeal in the preview.** Mostly conformant.
- Decisions lock the comment row, check both the latest classification ID and the last decision ID (409 `stale_version` when either is stale), and write the decision, status change and audit entry in one transaction. They are idempotent and append-only by trigger.
- Appeals are recorded by the moderator; uphold and overturn are `hide`/`allow` decisions linked to the appeal.
- No outbound call exists in the code. Every success message ends with "Nothing was changed on Meta."
- Gaps: an allow cannot be reversed even though the PRD and UI say it can (M1); appeal rows are not append-only (M3); uphold on an unflagged latest classification (L2); appeal resolution is not visible in history (L6).

## Matcher vs ADR-004 — ten hand-made inputs (reasoned, not executed)

Rule used: trim entries; fold both sides with `foldForMatch` (lower-case each code point only when its UTF-16 length stays the same); `indexOf` from `start + 1` so overlaps are found; zero-based UTF-16 offsets with exclusive end (GAP-03).

| # | Text | Active entries | Code result (traced through `src/domain/matcher.ts:33-51`) | ADR-004 expectation | Agrees |
|---|---|---|---|---|---|
| 1 | `Buy CHEAP pills` | `cheap` | `cheap` [4,9) | case-insensitive hit | yes |
| 2 | `Scamming again` | `"  scam  "` | `scam` [0,4), entry reported trimmed | trimmed entry, substring inside a word | yes |
| 3 | `f.r.e.e stuff` | `free` | no match | literal; no normalisation of punctuation | yes |
| 4 | `a+b=c` | `a+b` | `a+b` [0,3) | metacharacters literal (no regex) | yes |
| 5 | `SPAM and spam` | `spam` | [0,4) and [9,13) | every occurrence | yes |
| 6 | `ΟΔΟΣ` (capitals) | `οδος` (typed with final `ς`) | no match: the text folds to `οδοσ`, and `ς` ≠ `σ` | case-insensitive should match | **no — L1** |
| 7 | `İstanbul` | `istanbul` | no match: `İ` is kept as is (lower-casing would make it 2 units) | case-insensitive would arguably match | documented limitation (GAP-03, approved assumption), not a defect |
| 8 | `free\u00a0followers` | `"\u00a0free followers "` | no match: the entry trims to `free followers`; the NBSP inside the text is not a space | trim the entry only; whitespace inside is literal | yes |
| 9 | `😀scam😀` | `SCAM` | `SCAM` [2,6) | UTF-16 offsets per GAP-03 | yes (the UI label "characters 2–6" is L4) |
| 10 | `aaa` | `aa`, `a` | `a` [0,1), `aa` [0,2), `a` [1,2), `aa` [1,3), `a` [2,3) | overlaps included (GAP-03) | yes |

Also checked: inactive entries never reach the matcher, because `classify.ts:76` selects `active: true` only. A blank entry never matches (`matcher.ts:39`). `STRASSE` vs `straße` does not match under simple lower-casing; ADR-004 does not say otherwise.

## State machine vs PILOT_SPEC "State and action rules"

| Doc rule | Code | Verdict |
|---|---|---|
| Seed import creates `received`; a duplicate returns the existing comment | `seed-import.ts:68-73` | matches |
| `received → classified`; flagged items go to `queued`; unflagged stay `classified` | `statusAfterClassification` (`comment-state.ts:24-30`), guarded by `updateMany where status` (`classify.ts:121-128`) | matches. A flagged comment goes from `received` to `queued` in one write and is never stored as `classified`. |
| `queued → hidden_or_allowed` by hide/allow, with actor and reason | `RULES.hide`/`allow` (`comment-state.ts:61-80`) | matches. Hide needs the latest classification to be flagged. |
| Unhide reverses to the allowed preview state, with audit | `RULES.unhide`: `hidden_or_allowed`(hidden) → `hidden_or_allowed`(allowed) | matches (it is a self-loop on status) |
| `hidden_or_allowed → appealed` | `RULES.appeal`, only from **hidden** and only with no open appeal | narrower than the docs; CG-05 assumption, labelled |
| A moderator decision returns `appealed → hidden_or_allowed` with a new audit entry | `uphold`/`overturn` only; plain `hide`/`allow` on `appealed` are rejected | narrower; CG-05, labelled |
| "allow/unhide reverses a prior decision" (PILOT_SPEC.md:60); "can reverse the decision" (PRD.md:24) | An allowed comment cannot be hidden, appealed or re-queued | **docs allow, code rejects (M1)** |
| Re-run after a word-list edit | A new classification row; status unchanged for `queued`, `hidden_or_allowed` and `appealed` | CG-04 assumption, labelled. Wording in M4. |

Transitions the code allows that the docs do not: none on status. The only addition is the `hidden_or_allowed → hidden_or_allowed` self-loop that unhide needs. Edge: uphold on an unflagged latest classification (L2). Invalid transitions return 409 `invalid_transition` and change nothing. Stale input returns 409 `stale_version`.

## Cross-business and role gaps

- Every service query filters by `actor.businessId`. Moderation locks the comment with `id AND businessId` (`moderation.ts:78-81`). Appeal resolution can only update `input.appealId` after it is checked against the comment's open appeal (`appeal.ts:117-120`). A `businessId` in the query or body that differs from the session's gets a 403 and an audit entry (`http.ts:132-133`). I found no cross-business read or write path.
- `authorize()` always receives `actor.businessId` as the resource business, so its business check is tautological at every call site. The real protection is the query filtering, which `tests/integration/security/cross-business.test.ts` does exercise.
- The worker is never built from a request (`actor.ts:9-12`), and `resolveSession` only ever returns a moderator. The worker read permissions exist for the domain table but are never used at runtime.

## Audit completeness

| Action | Audit entry | Note |
|---|---|---|
| Seed import (success / invalid / unreadable file) | yes / yes / yes (ValidationError only) | `seed-import.ts` |
| Dev seed (`prisma/seed.ts`) | **no** | M2 |
| Word-list save (success / validation fail) | yes / yes | |
| Word-list save, stale 409 | **no** | L3 |
| Classification per comment and per run | yes | |
| Classification run with no active entries | **no** | L3 |
| Hide / allow / unhide / appeal record / appeal resolve | yes, in the same transaction | rollback tested in the journey test |
| Stale or invalid-transition decision attempt | **no** (and not logged) | L3 |
| Forbidden / CSRF denial (signed-in) | yes | |
| Anonymous denial; failed login for an unknown email; logout | **no** | L3 (no business to scope to) |
| Login success / known-account failure | yes | |
| create-moderator, retention-apply, erase-author | yes | |

Every action that changes a comment's moderation state writes an audit entry atomically. The gaps are on rejected attempts and on the dev seed.

## Wording (misleading detection or live action)

- Good: "Preview only — not connected to Meta. Nothing here is hidden or removed on any social platform." (`app-header.tsx:31-34`). "…can include false positives and will miss abuse written with other words. Nothing is hidden automatically." (`classify-panel.tsx:58-61`). Every decision message ends with "Nothing was changed on Meta." No text claims complete detection, publishing or sending.
- Misleading: "Hide and allow decisions … can be reversed" (M1); "flagged and queued for review" after a re-run (M4); "at characters x–y" (L4); "Every sign-in … is recorded", "cannot be changed or deleted" (L3); the reason label always saying "required" (L5).

## Scope creep

Nothing the docs exclude was built: no Meta connector or token, no model, no regex or stemming, no automatic hiding, no FAQ replies, no public submission, no upload UI, no export (GAP-05 closed). Minor widening is in L10 (create-moderator can add businesses and moderators; the unused `commentIds` API option). The retention and erasure scripts come from 02-STANDARDS §S3 rather than the product docs. They are owner-run, dry-run by default and flagged for counsel. That is acceptable, but the behaviour rests on CG-06 (H1).

## Missing or weak tests

- `moderation.test.ts:430` overclaims its scope: appeal and resolution are not run (L7).
- The no-outbound checks spy on `fetch`, `http.request`, `https.request` and `Socket.connect`, and do a regex source scan. They cannot fail with today's code, which is fine as a guard, but the scan misses non-`node:` imports (L7).
- `tests/integration/permissions/route-guard.test.ts:56` ("denies %s on another business for both roles") tests an `authorize()` branch that no production caller can reach. It mirrors the implementation; cross-business safety is really proven elsewhere.
- `tests/unit/permissions.test.ts:5-18` uses implementation action names (`classification.run`, `classification.create`, `classification.read`) that the docs do not name, so "covers exactly the documented actions" restates the implementation table. It is still useful as a change detector.
- The state table (`tests/unit/state-table.test.ts`) has no "hidden/appealed with latest unflagged" state (L2), no "hidden after an upheld appeal, then appealed again" state, and no test that pins the M1 decision to the PRD.
- Missing: a Greek final-sigma matcher test and a test that `entryKey` and `foldForMatch` agree (L1); a test that `prisma/seed.ts` writes audit entries or is dev-only (M2); append-only tests for `Appeal`/`Classification` (M3); a re-run summary test with a decided comment (M4).
- No snapshot-only tests were found (`rg toMatchSnapshot` finds nothing), and no `.skip`/`.only`. The matcher property test uses an independent direct-scan reference, which is good. The hand-counted offsets in `matcher.test.ts` come from the rule, not from the code.

## Open decisions CG-03…CG-06

| ID | What the code embeds | Silent? |
|---|---|---|
| CG-03 | A server path only; source `synthetic`/`client-approved`; 500 comments × 2,000 chars, ID 64, author 100, post reference 200, hard-coded in the domain and the DB (L11) | Labelled (`seed-fixture.ts:3`, schema comments) |
| CG-04 | 200 entries × 100 chars; duplicates rejected after trim + lower-case; explicit re-run only (`RECLASSIFY_ON_LIST_CHANGE` can only be `"false"`, `env.ts:20-21`); decided comments keep their status | Labelled. The duplicate fold differs from the matcher fold (L1), which is not stated anywhere. |
| CG-05 | Hide only from queued; allow only from queued; unhide only on hidden; appeal only on hidden, one open, recorded by the moderator; uphold/overturn as decisions; reason required for hide, appeal and resolve; moderator reads the audit | Labelled. "Allowed is final" is recorded only in PROGRESS and conflicts with PRD.md:24 (M1). |
| CG-06 | Retention placeholders 365/7; comment retention reuses `AUDIT_RETENTION_DAYS` (`scripts/retention-apply.ts:18`, marked "ASSUMPTION — needs owner approval" in SPEC-LOCK); anonymise, don't delete; signatory TBD | Labelled and flagged for counsel |

All four are approved only by "bhumukulraj", not demonstrably by the named client owners (H1).

## Dead code and noise

- The `classification.read` permission is defined but never checked (`src/domain/permissions.ts:10,24`).
- `getModerationState` is used only by perf scripts and tests; no route or page calls it (`src/server/moderation.ts:288-297`).
- `ClassifyDependencies.matcher` is a test-only seam (`src/server/classify.ts:22-24,69`).
- `IdempotencyKey.responseStatus` is always 200 (`src/server/idempotency.ts:70`).
- `options.commentIds?.slice(0, MAX_SELECTED_COMMENTS)` repeats the zod `max` (`classify.ts:85`).
- `actor.role === "moderator"` checks in pages can never be false, because there is no worker session (`comments/page.tsx:41-42`, `word-list/page.tsx:38`, `queue/page.tsx:85`).
- `version-guard.ts` is a one-function module with one production caller.
- `return { ...outcome }` copies in `moderation.ts:195` and `appeal.ts:87,167`.
- README.md:36 describes the seed inaccurately (M2).

## Verdict: **FIXES NEEDED**

Reasons:
- No critical finding. No cross-business access path found. No text claims complete detection or a live Meta action.
- One **high**: the CG-03…CG-06 assumptions were approved by someone the repo does not show to be the named client owner (H1). If a human confirms the approver is the client, H1 drops to a documentation update (PILOT_SPEC status). If not, the release gate in TESTING_STRATEGY.md:29 cannot pass until the client signs off.
- Four **medium**:
  - an irreversible allow that the PRD and UI say is reversible (M1);
  - unaudited dev-seed data in the documented setup path (M2, audit loss);
  - appeal and classification evidence not protected as append-only (M3);
  - a misleading re-run "queued for review" summary (M4, close to misleading detection).
  M2 and M4 touch release-gate categories and should be fixed before `73`.
- Every evidence row is still reviewer `PENDING`, and the evidence was run at `de1a071`, not the reviewed commit (L8). A human reviewer and a re-run at the release-candidate commit are needed in any case.

## Verification report

1. **Files changed:** one new file, `ai-prompts/_state/INDEPENDENT-REVIEW.md`. Nothing else was edited. `PROGRESS.md` was not updated, by the parent's instruction.
2. **Commands run (read-only):** `git rev-parse --short HEAD`, `git branch --show-current`, `git status --short`, `git log --oneline`, `git ls-files`, `git diff --stat de1a071..HEAD`, `git diff de1a071..HEAD -- src/server/classify.ts`, `find` (file list), `rg` searches, `wc -l`, `cat`/`sed` to read files. No tests, servers, database or mutation scripts.
3. **Case IDs reviewed:** CG-F1-P/F, CG-F2-P/F, CG-F3-P/F, CG-F4-P/F, CG-X-ST1, CG-X-MT1, CG-X-VR1, CG-X-AU1, CG-X-SC1, CG-X-SC2 (CG-X-OP1 and CG-X-RG1 are not run, by design).
4. **New dependencies:** none.
5. **Assumptions:** matcher and state results are reasoned by hand from the code, not executed. The PostgreSQL `lower()` behaviour in L1 is locale-dependent and labelled speculative.
6. **Open questions:** Is "bhumukulraj" the Client moderator/Client owner for CG-03…CG-06 (H1)? Should an allowed comment be re-hideable (M1, a PRD vs CG-05 disagreement I cannot settle)?
7. **Human review focus:** H1, M1, M2, M3, M4 and the verdict.

Proposed commit: `docs: add independent review findings`

PR description (draft):
- **Summary:** independent read-only review of `feat/pilot-build` at `a1f3eed`. Verdict: FIXES NEEDED (0 critical, 1 high, 4 medium, 12 low).
- **Case IDs:** CG-F1…CG-F4 (P/F), CG-X-ST1, MT1, VR1, AU1, SC1, SC2.
- **Test plan:** none run; review only.
- **Security/privacy impact:** none (documentation only).
- **AI assistance:** written by an AI agent in a fresh, separate thread at the parent agent's request; a human must triage the findings.
- **Protected files changed:** no.
