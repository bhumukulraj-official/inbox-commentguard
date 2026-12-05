# Known limitations — CommentGuard

What the build does not do, what was not tested, and what is still waiting for a decision. Nothing here is a claim that the product is secure, compliant, accessible or accepted.

## Product limits (by design)

- **Preview only.** Hide, allow and unhide change a status in this app's database. Nothing is sent to Meta or any other platform, and no real comment is hidden anywhere (CG-01, ADR-001).
- **Seeded data only.** Comments come from one server-side JSON file (`SEED_FIXTURE_PATH`). There is no upload, no live comment feed and no export (GAP-05 closed: no export).
- **One business, one moderator.** Multi-brand access, a client portal and staff roles are not built (ADR-003).
- **No SLA, no on-call, no support terms.** Support and warranty are commercial terms (CG-07, open).

## Matching limits (ADR-004)

- Literal substring after trimming and case folding. No stemming, synonyms, translation, transliteration, language detection, regex or model. "scam" matches inside "scammer"; "sc4m", "s c a m" and "स्कैम" do not match "scam". False positives and false negatives are expected; every flag needs a person.
- Case folding uses JavaScript `toLowerCase` on a copy of the same length. Characters whose lower-case form changes length (for example `İ`) are compared unchanged, and a word-final Greek sigma (`ς`) does not match `Σ`/`σ` (independent review L1).
- No Unicode normalisation: a word typed with a precomposed accent does not match the same word typed with a combining accent.
- Positions are zero-based UTF-16 code-unit offsets with an exclusive end (GAP-03), not user-perceived characters; emoji and some scripts take more than one unit.
- A word-list edit does not re-classify anything until the moderator runs "Re-run all with current list" (`RECLASSIFY_ON_LIST_CHANGE=false`). A re-run never changes the status or decision of a queued, decided or appealed comment (CG-04).

## Behaviour to know about

- An allowed comment cannot be hidden again; the queue page still says decisions "can be reversed" (independent review M1, awaiting triage).
- `npm run db:seed` (development only) writes a business, a word list and 12 comments directly, with no audit entries (independent review M2).
- Appeals and classifications are not protected by an append-only trigger; only decisions and audit entries are (independent review M3).
- Rate limits and sessions: rate-limit counters are in memory, so they reset on restart and are per instance; run one instance. Sign-in is limited per email only (security review F-61-01). Sessions last 12 hours with no idle timeout (F-61-04).
- Expired `Session` rows and `IdempotencyKey` rows are never purged. They hold no comment text, but the tables grow without limit.
- **`npm run dev` rewrites `AGENTS.md`.** Next.js 16.5 appends managed blocks (agent rules and an upgrade notice) to `AGENTS.md` when the development server starts. `AGENTS.md` is a protected file: do not commit these changes; revert them with `git checkout -- AGENTS.md`. Next.js documents `agentRules: false` in `next.config.ts` to turn this off; that config change is proposed, not made (`ai-prompts/_state/PROPOSED-DOC-UPDATES.md`).

## Performance

- A full classification run takes about 6.5 to 6.9 s for 500 comments (20.7 to 23.7 s for 1,500) on the development machine, against the 500 ms budget. The cause is one database commit per comment, chosen so that one failure does not undo the others (CG-F3). Changing it needs an owner decision (`docs/engineering/PERF_EVIDENCE.md`).
- All performance numbers are local, not from client staging.

## Not run

| Item | Why | Where recorded |
|---|---|---|
| Client staging deploy and smoke | Hosting not chosen (GAP-04); a local production build was used instead, labelled local | `docs/engineering/TEST_EVIDENCE.md` (CG-X-OP1), `docs/operations/STAGING_AND_RELEASE.md` |
| HTTPS, HSTS and `Secure` cookie on a real host | No host; local runs used HTTP on 127.0.0.1 | `STAGING_AND_RELEASE.md` |
| Restore from the client's real backup | No client backup exists; a local drill was run | `docs/operations/RUNBOOK.md`, `TEST_EVIDENCE.md` |
| Manual accessibility checks (keyboard by a person, screen reader, real phone, real zoom, forced colours) | No person, screen reader or device here | `docs/engineering/A11Y_EVIDENCE.md` |
| Human reviewers on every evidence row | Agents never record reviewers | Reviewer column `PENDING` in the evidence files |
| Human review of the security and concurrency tests | Needs a person | `TEST_EVIDENCE.md` |
| Release-gate rows CG-X-OP1 and CG-X-RG1 | Human-gated | `TEST_EVIDENCE.md` |

## Open decisions

| ID | Topic | Status |
|---|---|---|
| CG-06 | Comment, audit and backup retention values (placeholders 365 and 7 days) and the acceptance signatory | Values and signatory TBD — owner to supply |
| CG-07 | Tax, revisions, warranty, support, IP; licence review of MPL-2.0, LGPL, EPL-2.0 and CC-BY-4.0 packages | Open (commercial) |
| GAP-04 | Hosting target, PostgreSQL host, backup storage | Open |
| MINORS | Whether commenters may be minors and what follows | Open (owner and counsel) |
| SPEC-LOCK `39` assumptions | Comment retention reuses `AUDIT_RETENTION_DAYS`; old audit rows are only counted, never removed | Needs owner approval |
| Independent review H1 | Whether the CG-03 to CG-06 approvals by bhumukulraj stand for the client-owned decisions | Awaiting human triage |
| Counsel items | Listed in `DATA_INVENTORY.md` › FOR COUNSEL | Open |

## Review findings awaiting human triage

- Independent review (`ai-prompts/_state/INDEPENDENT-REVIEW.md`), verdict FIXES NEEDED: H1, M1–M4, L1–L12.
- Security review (`ai-prompts/_state/SECURITY-REVIEW.md`): 1 medium (F-61-01), 9 low, 7 informational.
- Supply-chain audit (`ai-prompts/_state/SUPPLY-CHAIN-AUDIT.md`): licence flags under CG-07; Prisma downloads engines from `binaries.prisma.sh` at install; Next.js and Prisma telemetry are not turned off in CI.
- Self-review (`ai-prompts/_state/SELF-REVIEW-2026-12-05.md`): items left for a human.

## Repository housekeeping (human tasks)

- `.cursorignore` does not exist yet; it should exclude `.env*` and other secret-bearing paths from AI tools.
- Branch protection on the default branch is not configured from here.
- The `modern-web-guidance` skill used during the build is out of date (latest 2026_11_26-0b45137d).
