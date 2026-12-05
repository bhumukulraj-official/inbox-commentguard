# SPEC-LOCK — CommentGuard

Created by `10-discovery-spec-lock.md`. Gate ledger for every open decision. Build prompts read the status column: only `CLOSED` or `APPROVED ASSUMPTION — <name, date>` lets a gated prompt proceed.

Approval record: owner bhumukulraj approved all proposed defaults on 2026-12-05 (answers to §5 Q1–Q3, Q5–Q7). Q4 retention values and the acceptance signatory remain unanswered; placeholders are used and flagged at `72`/`73`. Hosting (GAP-04) remains open.

## 1. Decision ledger

| ID | Question | Owner | Status | Conservative default | First prompt blocked |
|---|---|---|---|---|---|
| CG-01 | Seeded pilot has no live Meta gate; Meta integration is later | Studio lead + Client owner | APPROVED ASSUMPTION — bhumukulraj, 2026-12-05 (client sign-off on preview-only boundary) | Preview-only. No Meta connector, token, app review or outbound social request. UI states "Preview only". | 11 |
| CG-02 | Matching rule | Studio lead + Client moderator | CLOSED (docs: PILOT_SPEC §3, ADR-004) | Trimmed, case-insensitive, literal substring. No stemming, synonyms, translation, language detection, regex or model. | — |
| CG-03 | Seed source, ownership, labelling, size | Client moderator | APPROVED ASSUMPTION — bhumukulraj, 2026-12-05 | Server-side JSON file at `SEED_FIXTURE_PATH` with top-level `source` of `synthetic` or `client-approved`. No upload UI. `SEED_MAX_COMMENTS=500`, `SEED_MAX_TEXT_CHARS=2000`, seed comment ID ≤ 64 chars, author label ≤ 100 chars, post reference ≤ 200 chars. Synthetic data only until CG-06 retention is agreed. | 11, 12 |
| CG-04 | Word-list limits, duplicates, re-classification after edit | Client moderator | APPROVED ASSUMPTION — bhumukulraj, 2026-12-05 | `WORD_LIST_MAX_ENTRIES=200`, entry ≤ 100 chars after trim. Duplicates compared after trim + case-fold and rejected. `RECLASSIFY_ON_LIST_CHANGE=false`: explicit re-run only. A queued or decided comment keeps its status and decision after a re-run; the new classification is recorded alongside. With zero active entries, classification writes nothing and comments stay `received`. | 11, 12 |
| CG-05 | Unhide, appeal, reason rules, audit visibility | Client moderator | APPROVED ASSUMPTION — bhumukulraj, 2026-12-05 | Hide valid from `queued`; allow valid from `queued` and `appealed`; unhide only on a hidden comment (becomes allowed). Appeal only on a hidden comment, one open appeal per comment, recorded by the moderator on behalf of the brand. Appeal resolution is a `hide` (uphold) or `allow` (overturn) decision. Reason required for hide, appeal and appeal resolution; optional for allow and unhide (`MODERATION_REASON_REQUIRED=true`). The moderator may read the audit trail. | 11, 12 |
| CG-06 | Representative fixtures, acceptance signatory, retention | Client owner | APPROVED ASSUMPTION — bhumukulraj, 2026-12-05 (retention values remain placeholders; signatory TBD) | Synthetic fixture for all acceptance runs, labelled synthetic. Signatory: TBD — owner to supply. `AUDIT_RETENTION_DAYS` and `BACKUP_RETENTION_DAYS` placeholders 365 and 7, marked placeholder until the owner answers. Erasure by anonymising `text` and `authorLabel`, keeping IDs, counts and timestamps (flagged for counsel). | 11, 12 |
| CG-07 | Tax, revisions, warranty, support, IP | Studio lead + Client owner | OPEN — commercial gate | No code impact. Reported at `72` and `73`. | 72 (report only) |
| GAP-01 | Moderator auth mechanism and account provisioning | Studio lead + Client owner | APPROVED ASSUMPTION — bhumukulraj, 2026-12-05 | Email + password login with Argon2id (`@node-rs/argon2`). Server-side sessions: random 32-byte token in an `HttpOnly`, `Secure`, `SameSite=Lax` cookie, SHA-256 of the token stored in a `Session` table, rotated at login, deleted at logout, CSRF double-submit token on mutations. No hosted auth library (no email provider, no IdP). Account created by the owner with `scripts/create-moderator`, password read interactively. | 11 |
| GAP-02 | Worker identity | Studio lead | APPROVED ASSUMPTION — bhumukulraj, 2026-12-05 | In-app actor `worker` assumed by the classification service when a moderator triggers classification. Not a login, not creatable from a request. Recorded as the audit actor. | 11 |
| GAP-03 | Match positions: offset unit, case folding, overlaps | Studio lead + Client moderator | APPROVED ASSUMPTION — bhumukulraj, 2026-12-05 | Zero-based UTF-16 code-unit offsets into stored text, `end` exclusive. Matching on a lower-cased copy with the same length (a character whose lower-case form changes length, for example `İ`, is kept unchanged). Every occurrence of every entry recorded, overlaps included. | 11 |
| GAP-04 | Hosting target and Node version | Client technical contact | OPEN | Node 22 LTS (pinned in `.nvmrc`). Hosting TBD. Local "staging" (production build on the developer machine with a disposable PostgreSQL) is used for smoke evidence and labelled local, not client staging. | 70 |
| GAP-05 | Export in handover | Client owner | CLOSED — no export (bhumukulraj, 2026-12-05) | Not built. `33` builds part A only. | 33 (part B) |

## 2. Proposed conservative defaults

Each is `ASSUMPTION — needs owner approval` until recorded in the ledger above.

- Seed from a server-side JSON file at `SEED_FIXTURE_PATH` with top-level `source` label `synthetic` or `client-approved`; no upload UI.
- Limits: 500 comments, 2,000 characters per comment, 200 word-list entries, 100 characters per entry.
- Duplicate entries compared after trim and case-folding and rejected.
- No automatic re-classification (`RECLASSIFY_ON_LIST_CHANGE=false`); explicit re-run only; a decided comment keeps its decision until the moderator acts.
- Reason required for hide and appeal (and appeal resolution), optional for allow and unhide.
- Appeals recorded by the moderator on behalf of the brand, one open appeal per comment.
- Positions are zero-based UTF-16 offsets into stored text; matches found on a case-folded copy with the same length; overlapping matches all recorded.
- Worker is an in-app actor, not a login.
- Retention values unset (placeholders only) until the owner answers.

## 3. Risk flags and data classification

| Flag | Value | Status |
|---|---|---|
| PAYMENTS | no | CONFIRMED (SCOPE excludes; no payment flow) |
| LLM | no | CONFIRMED (ADR-004) |
| FILE_UPLOAD | open → default no (server path) | QUESTION (CG-03) |
| EXTERNAL_FETCH | no | CONFIRMED (DEPLOYMENT: no live outside provider) |
| INBOUND_WEBHOOK | no | CONFIRMED |
| PERSONAL_DATA | yes | CONFIRMED (comment text, author label, moderator login) |
| SENSITIVE_DATA | treated as yes for comment text | CONFIRMED (02-STANDARDS §S3) |
| MINORS | open | QUESTION (docs do not flag minors; product collects no age; commenters may include minors) |
| MULTI_TENANT | scoping only (one business) | CONFIRMED (ADR-003) |
| SCHEDULER | no | CONFIRMED |
| REALTIME | no | CONFIRMED |
| PDF_OR_DOCX_EXPORT | no (export format open) | CONFIRMED no PDF/DOCX; export is GAP-05 |
| PUBLIC_UI | no | CONFIRMED |
| EXTERNAL_API_EXPOSED | no | CONFIRMED |

Data inventory (02-STANDARDS §S3): (a) comment text, author display label, timestamp, optional post reference — third-party personal data; (b) matched entries and positions; (c) moderator email, password hash, session; (d) decisions, reasons, appeal reasons, audit entries. Nothing else.

Auth and role model (§S1): roles `moderator`, `worker` (service actor), anonymous. Deny by default; every query scoped by `businessId`.

## 4. Doc conflicts and gaps

1. `docs/product/SCOPE.md` "Go / no-go conditions" and `internal-files/delivery.md` "Go / no-go" say "Meta permissions and app review required"; `PRD.md` "Dependencies and launch constraints", `ADR-001` and CG-01 say the seeded pilot needs none. Prompts follow CG-01.
2. `SCOPE.md` "Proposed delivery gates" M1 mentions "provider sandbox success"; `DEPLOYMENT.md` "Provider-specific readiness" says there is no provider.
3. `PILOT_SPEC.md` §2 "Roles and permissions" defines a Worker/service role, but `ARCHITECTURE.md` says classification is synchronous; no process is specified (GAP-02).
4. `ADR-002` records appeal as an append-only decision; `ARCHITECTURE.md` "Conceptual data model" has a separate `Appeal` entity with `resolvedBy`; F4 input lists only `hide`, `allow`, `unhide` (CG-05).
5. Who raises an appeal is undefined (`PILOT_SPEC.md` F4) (CG-05).
6. State of an already decided comment after a re-run is undefined (`PILOT_SPEC.md` "State and action rules") (CG-04).
7. "Positions" and "case-insensitive" have no offset unit or Unicode folding rule (`ADR-004`) (GAP-03).
8. `DEPLOYMENT.md` "Environment separation" shows `MATCHING_MODE` as config while ADR-004 fixes one mode; validated as a single allowed value.
9. `TESTING_STRATEGY.md` keeps the evidence register inline; agents may not edit docs, so evidence goes to `docs/engineering/TEST_EVIDENCE.md`.
10. `AUDIT_RETENTION_DAYS`, `BACKUP_RETENTION_DAYS`, hosting, health path and support contact are not supplied (`DEPLOYMENT.md`).

## 5. Owner questions

1. (CG-03, CG-06) Fixture source: confirm a server-side synthetic JSON file labelled `synthetic`, max 500 comments × 2,000 chars, and no real comments before retention is agreed?
2. (CG-04) Confirm max 200 entries × 100 chars, duplicates rejected after trim + case-fold, explicit re-run only, decided comments keep their decision after re-run?
3. (CG-05) Confirm appeals are recorded by the moderator, reason required for hide/appeal/resolution, and the moderator may read the audit trail?
4. (CG-06) Retention for comments, decisions and audit, backup retention, and the named acceptance signatory?
5. (GAP-01, GAP-02) Confirm email + password login with owner-run `create-moderator` script, and the worker as an in-app actor with no credential?
6. (GAP-03, GAP-04) Confirm UTF-16 offsets with same-length folding and overlaps recorded; name the hosting target?
7. (CG-01, GAP-05) Sign off the seeded, preview-only boundary; should handover include an export, and in what format?

## Assumptions added at `22` (F3)

- Classification run selection: "Classify new comments" takes every `received` comment; "Re-run all with current list" takes every comment in the business. Both skip comments that already have a classification for the active list version (counted as skipped). Per-comment failures are counted, logged by comment ID only, and retried by running again. APPROVED ASSUMPTION — bhumukulraj, 2026-12-05 (covered by the CG-04 approval).
- A duplicate entry cannot exist in a saved list (CG-04), so the matcher also collapses entries that are equal after trim and fold and records each occurrence once.

## Assumptions added at `39` (privacy hooks)

- Erasure and retention anonymise rather than delete (CG-06 approved approach): comment `text` and `authorLabel` become `[erased]`; each stored match becomes `{entry: "[erased]", start: 0, end: 0}` so the match count survives; decision reasons are set to NULL with `redactedAt` (the only update the append-only trigger allows); appeal reasons are set to NULL. IDs, statuses, decision values, word-list versions and timestamps are kept. Audit entries are never altered (append-only, no comment text). Flagged for the client's counsel.
- ASSUMPTION — needs owner approval: no comment retention period is named in the docs, so `retention-apply` uses `AUDIT_RETENTION_DAYS` (placeholder 365) unless `--days` is passed. Age is measured from when the comment was stored (`createdAt`), not when it was posted.
- ASSUMPTION — needs owner approval: audit rows older than `AUDIT_RETENTION_DAYS` are only counted by `retention-report`. Removing them would need a migration that relaxes the append-only trigger; not built.
- MINORS stays open: the product collects no age and cannot tell whether a commenter is a minor. Author erasure works the same for any author. Question for the owner and counsel.
