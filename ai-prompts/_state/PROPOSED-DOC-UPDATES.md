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
