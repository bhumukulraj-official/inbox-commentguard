# Proposed doc updates · CommentGuard

Agents do not edit `docs/`. Each entry proposes a change for a human owner to accept or reject. Nothing here has been applied.

## 1. `docs/engineering/TESTING_STRATEGY.md` → point the register at `TEST_EVIDENCE.md` (from `55`, 2026-12-05)

- **Where:** section "Release gate / evidence register", the sentence "All current results are **NOT RUN**."
- **Why:** results now exist for a local test run, recorded in the new file `docs/engineering/TEST_EVIDENCE.md`. The strategy still says every result is NOT RUN, and `docs/handover/HANDOVER.md` says evidence is retained in `TESTING_STRATEGY.md`, so a reader would not find the register.
- **Proposed text:** replace the sentence with: "Results, fixtures, environment, timestamps and reviewers are recorded in [`TEST_EVIDENCE.md`](TEST_EVIDENCE.md). A case counts toward the release gate only when its row shows `PASS` and a named reviewer. Staging and restore evidence (`CG-X-OP1`) and the gate audit (`CG-X-RG1`) are recorded there once run."
- **Related:** `docs/handover/HANDOVER.md` "Acceptance evidence and publication" could say "retain evidence in `docs/engineering/TEST_EVIDENCE.md`" instead of `TESTING_STRATEGY.md`.
- **Owner to decide:** studio lead.
