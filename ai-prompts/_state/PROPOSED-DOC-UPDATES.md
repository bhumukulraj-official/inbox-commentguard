# Proposed doc updates · CommentGuard

Agents do not edit `docs/`. Each entry proposes a change for a human owner to accept or reject. Nothing here has been applied.

## 1. `docs/engineering/TESTING_STRATEGY.md` → point the register at `TEST_EVIDENCE.md` (from `55`, 2026-12-05)

- **Where:** section "Release gate / evidence register", the sentence "All current results are **NOT RUN**."
- **Why:** results now exist for a local test run, recorded in the new file `docs/engineering/TEST_EVIDENCE.md`. The strategy still says every result is NOT RUN, and `docs/handover/HANDOVER.md` says evidence is retained in `TESTING_STRATEGY.md`, so a reader would not find the register.
- **Proposed text:** replace the sentence with: "Results, fixtures, environment, timestamps and reviewers are recorded in [`TEST_EVIDENCE.md`](TEST_EVIDENCE.md). A case counts toward the release gate only when its row shows `PASS` and a named reviewer. Staging and restore evidence (`CG-X-OP1`) and the gate audit (`CG-X-RG1`) are recorded there once run."
- **Related:** `docs/handover/HANDOVER.md` "Acceptance evidence and publication" could say "retain evidence in `docs/engineering/TEST_EVIDENCE.md`" instead of `TESTING_STRATEGY.md`.
- **Owner to decide:** studio lead.

## 2. `docs/operations/DEPLOYMENT.md` → replace proposed commands with the built ones (from `70`, 2026-12-05)

- **Where:** the status line ("Exact commands and variable names below are proposed …"), "Proposed commands and deployment sequence", and the last line of "Minimal incident runbook" ("Support contact, production URL, actual commands, health path … are … not supplied").
- **Why:** the commands, env names and health paths now exist and were run on a local stand-in for staging. `docs/operations/STAGING_AND_RELEASE.md` records them. DEPLOYMENT.md still calls them proposed, and still says the health path is not supplied.
- **Proposed text:**
  - Status line: "Commands and variable names are pinned in `package.json`, `.env.example` and `STAGING_AND_RELEASE.md`. No client host, database or production URL exists yet (GAP-04)."
  - Sequence step 1: "`npm ci`, `npm run db:generate`, then `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run audit`, `npm run build`."
  - Step 2: "Back up with `pg_dump -Fc`, then `npm run db:migrate` (`prisma migrate deploy`)."
  - Step 3: "`npm run start` behind HTTPS; health `GET /api/health/live` and `GET /api/health/ready`; smoke with `npx tsx scripts/ops/staging-smoke.ts`."
  - Env list: add the optional `GRIEVANCE_CONTACT`.
  - Last line: "Support contact, production URL, observability destination and production recovery test results are required at handover and currently **not supplied**. Commands and health paths: `STAGING_AND_RELEASE.md`."
- **Owner to decide:** studio lead and client technical contact.

## 3. `docs/operations/DEPLOYMENT.md` → link the drilled runbook (from `71`, 2026-12-05)

- **Where:** "Backups, retention and recovery ownership" and "Minimal incident runbook".
- **Why:** `docs/operations/RUNBOOK.md` now holds the backup and restore procedure, the four incident playbooks with first actions, rotation steps and breach steps marked for counsel, and a restore was drilled locally (`TEST_EVIDENCE.md`, `CG-X-OP1`). DEPLOYMENT.md does not point to it.
- **Proposed text:** add at the end of "Backups, retention and recovery ownership": "Procedure and verification: `RUNBOOK.md` (`scripts/restore-verify.ts` checks a restored database read-only). A local drill passed on 2026-12-05; a restore on client infrastructure is still owed." Add at the start of "Minimal incident runbook": "Step-by-step playbooks: `RUNBOOK.md`."
- **Owner to decide:** client technical contact and studio lead.

## 4. `docs/handover/HANDOVER.md` → status from evidence, links to the handover pack (from `72`, 2026-12-06)

- **Where:** "Deliverable register", "Open integration/compliance gates", "Source and access transfer procedure", "Acceptance evidence and publication".
- **Why:** the register says F1–F4 "Not implemented" and migrations "Proposed only", but code, migrations and local test evidence now exist. It does not point to the new handover files. The banner line stays true: no delivery, payment, source transfer or acceptance has happened.
- **Proposed text (register rows; keep the banner unchanged):**
  - Source repository and licence/IP terms: "Repository on branch `feat/pilot-build` (not merged, not transferred). Dependency notices: `DEPENDENCIES_AND_LICENCES.md`. Licence and IP terms not agreed (CG-07)."
  - F1–F4 workflow: "Implemented in the pilot build; local pass/fail evidence in `../engineering/TEST_EVIDENCE.md`, reviewers PENDING. Not accepted."
  - Live/staging application: "Not deployed to a client host (GAP-04). Local production build smoke passed (`../operations/STAGING_AND_RELEASE.md`). HTTPS URL TBD — owner to supply."
  - Database/schema and migrations: "Two migrations in `prisma/migrations`; local restore drill passed (`../operations/RUNBOOK.md`). Export: not built (GAP-05 closed). Restore on client infrastructure still owed."
  - Providers and credentials: "No provider configured. Secret names and rotation: `SECRETS_AND_ROTATION.md`. Hosting billing TBD — owner to supply. No Meta connector."
  - Operational transfer: "Commands and runbooks written (`AS_BUILT.md`, `../operations/RUNBOOK.md`); backup owner and monitoring TBD — owner to supply. Not performed."
  - Final client acceptance: unchanged ("Not recorded"; signatory TBD — owner to supply).
- **Open gates:** CG-03 to CG-06 show "APPROVED ASSUMPTION — bhumukulraj, 2026-12-05" in `_state/SPEC-LOCK.md`, with CG-06 retention values and signatory still TBD. Whether that approval stands for the client-owned decisions is the independent review's H1 and needs a human answer before this section changes. Proposed wording only after that answer: "CG-03…CG-05: approved assumption (owner, date). CG-06: approach approved, retention values and signatory TBD. CG-07: open."
- **Source transfer:** replace "Confirm comment/word-list/audit export, retention and deletion obligations" with "No export is built (GAP-05). Retention and erasure: `DATA_INVENTORY.md`; counsel items listed there."
- **Acceptance evidence:** replace the `TESTING_STRATEGY.md` path with `../engineering/TEST_EVIDENCE.md` (same point as item 1), and add: "Limitations to accept: `KNOWN_LIMITATIONS.md`. Changes: `/CHANGELOG.md`."
- **Owner to decide:** studio lead and client owner.

## 5. `docs/engineering/TESTING_STRATEGY.md` → status line and the "reversible" wording (from `72`, 2026-12-06)

- **Where:** the opening "Status:" line, and CG-F4-P "reversible preview state".
- **Why:** execution is now recorded (local only) in `TEST_EVIDENCE.md`. The CG-F4-P pass case says the preview state is reversible; as built, hide can be undone with unhide, but an allow cannot be turned back into a hide (independent review M1). The wording or the code needs a decision; this proposal only covers the wording if the code stays.
- **Proposed text:**
  - Status: "Status: **cases defined; local execution recorded in `TEST_EVIDENCE.md`; reviewers, client staging (GAP-04) and manual accessibility checks pending**."
  - CG-F4-P, if allow stays final: "… with actor/reason/timestamp; a hide can be undone (unhide) and appealed; an allow is final in this pilot."
- **Owner to decide:** studio lead and client moderator (CG-05).

## 6. `docs/architecture/adr/` → ADR-005 for built-in authentication (from `72`, 2026-12-06)

- **Why:** ADR-003 and `02-STANDARDS.md` §S1 say "one maintained auth library". The build uses built-in sessions and CSRF (`node:crypto`) with Argon2id from `@node-rs/argon2`, approved as GAP-01 in `_state/SPEC-LOCK.md`. §S13 asks for an ADR for each approved deviation; agents may not add files under `docs/architecture/`.
- **Proposed text:** "ADR-005 — Built-in moderator sessions. Status: Proposed. Context: one moderator, no email provider or IdP (GAP-01). Decision: email and password sign-in, Argon2id hashes, random 32-byte session token in an `HttpOnly`, `Secure`, `SameSite=Lax` cookie with only its SHA-256 stored, 12-hour lifetime, HMAC CSRF token, owner-run `create-moderator`. Consequences: no password reset by email, no MFA, no idle timeout; the client owns account changes; security review findings F-61-01, F-61-03 to F-61-05 and F-61-07 apply. A hosted auth library or IdP needs a new ADR."
- **Owner to decide:** studio lead.

## 7. `next.config.ts` → stop `next dev` editing `AGENTS.md` (from `72`, 2026-12-06; config, not a doc)

- **Why:** Next.js 16.5 appends managed blocks to `AGENTS.md` (a protected file) each time `npm run dev` starts; the start-up log says "Set `agentRules: false` in next.config to disable" (`node_modules/next/dist/server/lib/start-server.js`). The change was reverted and not committed. The upgrade notice block is controlled separately by `experimental.agentUpgrade` (default `"security"`).
- **Proposed change:** add `agentRules: false` to `next.config.ts`, then run `npm run dev` once and confirm `git status` shows `AGENTS.md` unchanged. Not applied: the code is final for this release.
- **Owner to decide:** studio lead.

## 8. `docs/handover/HANDOVER.md`, `internal-files/delivery.md` and `docs/product/SCOPE.md` → status lines and the Go / no-go conflict (from `73`, 2026-12-06)

- **Why:** the release gate audit (`_state/RELEASE-GATE-AUDIT.md`) found every locally runnable check passing, but no client approval, review, client staging or client restore evidenced, and one unresolved high finding (independent review H1). The status lines should say that without implying acceptance.
- **`HANDOVER.md` banner, proposed addition after the existing sentence:** "Release gate audit (`ai-prompts/_state/RELEASE-GATE-AUDIT.md`, 2026-12-06): local evidence only; gate not passed. Outstanding: client sign-off on CG-01 and CG-03…CG-06, signatory, retention values, hosting (GAP-04), client staging and restore, named reviewers, CG-07." Register rows: see item 4.
- **`internal-files/delivery.md` gate table:** keep every Status cell `pending`. Proposed note under the table: "Evidence so far (2026-12-06, local only): F1–F4 tests pass, local staging smoke and local restore drill pass (`docs/engineering/TEST_EVIDENCE.md`). No client approval, review, signatory or payment recorded." Leave "Fill in after completion" blank.
- **Go / no-go conflict (choose one; not chosen here):** `SCOPE.md` "Go / no-go conditions" and `delivery.md` "Go / no-go" say "Meta permissions and app review required"; `PRD.md`, ADR-001 and CG-01 say the seeded pilot needs none, and the build has no Meta call.
  - Option A, keep the seeded pilot: replace the line with "Seeded pilot: no Meta permissions or app review (CG-01, ADR-001). A live Meta integration needs a new scope, ADR and app review."
  - Option B, keep the line: the pilot as built does not meet go, and live integration becomes a new scope and price.
- **"False positives require reversible actions and audit history":** met for hide and audit; not for allow (independent review M1). Either change the code so an allowed comment can be hidden again, or reword to "hide decisions are reversible; an allow is final in this pilot" (see item 5).
- **Owner to decide:** studio lead and client owner.
