# Handoff for a new chat · CommentGuard

Written 2026-12-06 at the end of a long build chat. Read this first, then follow `ai-prompts/92-resume-context.md`. The repo and `git log` are the source of truth; this file only saves you rediscovery.

## Paste this into the new chat

> Continue the CommentGuard build in `/home/bhumukul-raj/Desktop/workspace/inbox-commentguard`. Read `ai-prompts/_state/HANDOFF.md`, then `ai-prompts/01-AGENT-RULES.md`, `02-STANDARDS.md`, `_state/SPEC-LOCK.md`, `_state/PLAN.md`, `_state/PROGRESS.md` and `git log --oneline -30`. Recreate the disposable database as described in HANDOFF.md. Then resume at prompt `56-accessibility-and-responsive-checks.md` using the partial findings in HANDOFF.md, and carry on in order through `57`, `60`–`63` and `70`–`73`. Commit each stage locally on `feat/pilot-build`; do not push. Report at the end.

## Where the build stands

- Branch `feat/pilot-build`, working tree clean, last commit `0d36c60 docs: record test evidence for F1 to F4`. Nothing has been pushed.
- DONE: `10`–`16`, `20`–`23`, `33` (part A only, GAP-05 closed: no export), `38`, `39`, `50`–`55`.
- Skipped by design: `30`, `32`, `34`, `35`, `36`.
- Next: `56`, then `57`, `60`, `61`, `62`, `63`, `70`, `71`, `72`, `73`.
- Last full run (clean clone at `de1a071`): 314 unit, 208 integration and 26 E2E tests pass; `npm audit` reports 0 vulnerabilities; the three CI scans pass. Results are in `docs/engineering/TEST_EVIDENCE.md`.
- Findings fixed through `90-bugfix.md`:
  - F-53-1: write endpoints had no rate limit. Now 120 writes per minute per actor in `src/server/http.ts`.
  - F-54-1: racing seed imports over-reported their created counts. `createManyAndReturn` now counts only inserted rows.

## Owner decisions already given (do not ask again)

- Approver: **bhumukulraj**. All proposed defaults are approved (SPEC-LOCK records this).
- GAP-05: no export.
- Git: commit each stage locally on `feat/pilot-build`, do not push. Commits that touch protected files (AGENTS.md, workflows, lockfile, lint/format/tsconfig configs, `prisma/migrations`, `.env*`) need a `Protected-Change:` trailer.
- Still open, for the final report only (do not close them yourself):
  - Retention values (placeholders 365 and 7 days) and the acceptance signatory (CG-06, TBD).
  - Hosting target (GAP-04).
  - Commercial terms (CG-07).
  - Minors (MINORS).
  - `.cursorignore` is a human task.
  - Branch protection.
  - Human review of the security and concurrency tests.
  - Reviewer names in `TEST_EVIDENCE.md` (all `PENDING`).

## Hard rules carried over

- Never edit `docs/` or `internal-files/`. Exception: new evidence and handover files under `docs/engineering` that the prompts ask for (`A11Y_EVIDENCE.md`, `PERF_EVIDENCE.md`, and so on). Proposed doc changes go to `_state/PROPOSED-DOC-UPDATES.md`, which already has entry 1.
- Synthetic data only. No Meta or social-platform calls. No new dependencies beyond PLAN.md.
- Never log comment text, author labels, matched text, reasons, passwords or secrets.
- Never edit, skip or delete an existing test.
- Never run destructive commands against the system PostgreSQL on port 5432. Use only the disposable cluster below.
- Agents never record approvals, acceptance, payments or reviewer names. Never claim the product is secure, compliant or accepted.
- Stages `53`–`55` ran in one continuing chat; PROGRESS notes this deviation. Prompt `62` (independent review) asks for a fresh chat, so run it in a separate thread if possible.

## Disposable PostgreSQL 17 (recreate after a reboot)

`/tmp/cg` is wiped on reboot. Binaries are in `/usr/lib/postgresql/17/bin` (not on PATH).

```bash
export PATH=/usr/lib/postgresql/17/bin:$PATH
mkdir -p /tmp/cg
[ -d /tmp/cg/pgdata ] || initdb -D /tmp/cg/pgdata -U cg --auth=trust -E UTF8 --locale=C.UTF-8 > /tmp/cg/initdb.log 2>&1
pg_ctl -D /tmp/cg/pgdata status || pg_ctl -D /tmp/cg/pgdata -o "-p 54329 -k /tmp/cg -c listen_addresses=127.0.0.1" -l /tmp/cg/pg.log start
export TEST_DATABASE_ADMIN_URL=postgresql://cg@127.0.0.1:54329/postgres
```

The integration and E2E suites create and drop their own databases (E2E uses `cg_e2e`) from `TEST_DATABASE_ADMIN_URL`.

## Commands

- Checks: `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:integration`, `npm run build`, `npm run audit`.
- E2E: `npm run build && npx playwright test`. Playwright starts `next start` on port 3100 and a second server on port 3101 for the invalid-fixture journey.
- CI scans: `npx tsx scripts/ci/secret-scan.ts`, `npx tsx scripts/ci/unicode-scan.ts`, `npx tsx scripts/ci/forbidden-hosts.ts`.
- Mutation checks: apply one small break to the production code, run the target tests, confirm they fail, then `git checkout -- <file>`. Earlier stages recorded their mutation tables in PROGRESS and `SECURITY-TEST-NOTES.md`.

## Helper scripts for PROGRESS.md (lost with /tmp; recreate if wanted)

`/tmp/cg/progress.py <prompt-prefix> <STATUS> "<note>"` sets a prompt row:

```python
import sys
p='ai-prompts/_state/PROGRESS.md'
prompt,status,note=sys.argv[1],sys.argv[2],(sys.argv[3] if len(sys.argv)>3 else '')
s=open(p).read().split('\n')
for i,l in enumerate(s):
    if l.startswith('| '+prompt):
        c=l.split('|'); c[3]=' '+status+' '
        if note: c[5]=' '+note+' '
        s[i]='|'.join(c); break
else: sys.exit('row not found')
open(p,'w').write('\n'.join(s))
```

`/tmp/cg/case.py "<STATUS>" CASE_ID...` sets the last cell of case rows in the same file with the same split-and-replace approach.

## Stage 56 partial state (nothing changed in the repo yet)

Read `56-accessibility-and-responsive-checks.md`. The existing `tests/e2e/a11y.spec.ts` (from `38`) already covers:

- axe (WCAG 2.2 AA tags, serious and critical) on login, home, and the empty and filled screens;
- 320 px overflow and 24 px targets on filled screens;
- paste into the login password field;
- the skip link;
- a keyboard-only journey.

Gaps to add as new `tests/e2e/a11y-*.spec.ts` files (do not edit the existing spec):

1. axe on error and conflict states: login error, word-list duplicate error and stale-save conflict, invalid fixture on port 3101, stale decision on the queue.
2. 200% zoom, emulated as a 640×400 viewport (1280×800 at 200%): no horizontal scroll, focus visible.
3. Long unbroken text, Devanagari (seed `c-007`) and a right-to-left string. Insert synthetic comments through `tests/e2e/support.ts` helpers or the database, then check for no overflow at 320 px.
4. Contrast from computed styles:
   - focus ring at least 3:1 against the background;
   - status text and badges at least 4.5:1;
   - disabled controls are exempt, so record them as informational.
5. `prefers-reduced-motion: reduce`: transitions and animations are effectively off.
6. Live-region text stays short and has no comment text. Current text: `"<authorLabel>: <done message> Nothing was changed on Meta."`. Check it.

**Confirmed defect A11Y-1:** the decision buttons in `src/app/queue/moderation-card.tsx` have accessible names that do not identify the comment ("Hide in preview", "Allow", and so on, repeated on every card).

- **Planned fix:** give each button `id={`${id}-${action}`}` and `aria-labelledby={`${id}-${action} ${id}-heading`}`. The name becomes, for example, "Hide in preview Synthetic Author · date".
- **Why this approach:** it keeps the visible text and keeps the existing keyboard test helper `focusedName` working, because that helper reads `label[for]`, then `aria-label`, then `textContent`. Do not use `aria-label`; it would break that helper.
- **First:** check existing E2E tests for `exact: true` or anchored-regex button names before changing anything. That check was interrupted.
- **Order:** write a failing test, then fix in a separate commit `fix(ui): name decision buttons after their comment`, then rerun everything.

Then write `docs/engineering/A11Y_EVIDENCE.md`. Columns: screen, state, tool or method, result, command, date, reviewer `PENDING`. Record what cannot be automated as manual: a real phone and a human keyboard pass. Set PROGRESS `56` DONE and commit `test(a11y): record axe and keyboard evidence`.

## Remaining stages, in brief

- `57` performance smoke: write `docs/engineering/PERF_EVIDENCE.md` with local numbers labelled local.
- `60`–`63` reviews and supply chain. `63` writes `DEPENDENCIES_AND_LICENCES.md` and flags `@axe-core/playwright` as MPL-2.0 (a dev dependency).
- `70` local "staging": a production build plus the disposable database, labelled local and not client staging (GAP-04 is open). `71` runbook and a restore drill on the disposable cluster.
- `72` handover docs: AS_BUILT, DATA_INVENTORY, SECRETS_AND_ROTATION, KNOWN_LIMITATIONS, CHANGELOG. `73` release-gate audit: CG-X-OP1 and CG-X-RG1 stay human-gated where approvals are needed.
- Final report to the owner: the open items listed under "Owner decisions" above. Also note that the modern-web-guidance skill is out of date (latest version 2026_11_26-0b45137d).
