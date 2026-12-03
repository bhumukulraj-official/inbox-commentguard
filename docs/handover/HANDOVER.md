# Handover — CommentGuard

**Handover checklist. No delivery, payment, source transfer or client acceptance has occurred.** Budget: ₹29,500 provisional, not proof of paid work.

## Deliverable register

| Item | Current status | Evidence required |
|---|---|---|
| Approved request/quote/agreement | Not supplied | Signed scope, price/tax, revisions, support and schedule |
| Source repository and license/IP terms | Not built / not agreed | Real repository/archive, version/commit, dependency notices |
| F1–F4 workflow | Not implemented | Sanitized demonstration and pass/fail evidence for seeded comments, word list, literal flags and preview moderation |
| Live/staging application | Not deployed | HTTPS URL, moderator access owner and smoke result |
| Database/schema and migrations | Proposed only | Migration files, export and tested isolated restore |
| Providers and credentials | Not configured | Client-owned hosting billing and rotated secrets; no Meta connector |
| Operational transfer | Not performed | Commands, backup owner, monitoring and incident runbook |
| Final client acceptance | Not recorded | Named moderator/owner signatory and approval date |

## Product-specific artifacts to verify

- Approved synthetic/client-labelled seed fixture with stable comment IDs and safe text rendering.
- Versioned word list and hand-checked literal case-insensitive matches with positions/reasons.
- Preview hide/allow/unhide/appeal evidence with actor, reason and timestamp; no live Meta action or claim.
- Re-classification behavior after word-list edits, including preservation of prior classification versions.
- Permission evidence: worker/anonymous/cross-brand users cannot edit lists or moderate.

## Open integration/compliance gates

- CG-01: seeded pilot has no live Meta gate — Studio lead + Client owner — **Resolved for this pilot, client sign-off required**.
- CG-02: trimmed case-insensitive literal substring matching — Studio lead + Client moderator — **Resolved for this pilot**.
- CG-03: seed source, fixture ownership and synthetic/client-approved labelling — Client moderator — **Open — blocker**.
- CG-04: word-list limits, duplicate handling and re-classification after edits — Client moderator — **Open — blocker**.
- CG-05: unhide/appeal states, reason requirements and audit visibility — Client moderator — **Open — blocker**.
- CG-06: representative comments/word list, acceptance signatory and retention — Client owner — **Open — blocker**.
- CG-07: tax, revisions, warranty/support/cancellation and IP terms — Studio lead + Client owner — **Open — commercial gate**.

## Source and access transfer procedure

Transfer the actual source, lockfile, proposed commands, redacted `.env.example`, migrations, seed fixture, word-list/classification versions, moderation samples and known limitations. Invite the client to its own hosting/database rather than emailing passwords. Rotate temporary secrets and remove developer access only after the client verifies seed, matching, moderation and restore. Confirm comment/word-list/audit export, retention and deletion obligations.

## Acceptance evidence and publication

Retain sanitized F1–F4 pass/fail records, fixture IDs, word-list/classification versions, hand-check results, environment and reviewer/timestamp in `../engineering/TESTING_STRATEGY.md`. Current truthful description: **proposed CommentGuard seeded moderation pilot for one brand/creator**. Do not call it built, Meta-connected or delivered until real evidence and client acceptance exist. A public case study needs explicit consent, scrubbed comments, licensed assets and real links; publish a curated draft, not this private handover bundle.

## Required decisions before contract

Name the acceptance owner; confirm seed/matching/word-list/moderation rules, retention, supported environment, exclusions and tax; agree warranty/support/revision count, final IP/license terms and payment release criteria. Document unresolved limitations before acceptance instead of treating unchecked tasks as delivered.
