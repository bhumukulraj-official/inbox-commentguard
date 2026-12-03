# Architecture — CommentGuard

Status: proposed minimal design for the ₹29,500 bounded seeded pilot. No source code, migrations or runtime behavior is claimed to exist. Decision records are in `adr/`.

## Deployment shape and modules

**One Next.js full-stack application with server-side domain modules.** Modules: moderator identity → approved seed import → word-list versioning → literal classification → human moderation queue → preview hide/allow/unhide/appeal → audit. Every mutation passes server-side validation and business-scope authorization. No Meta connector, model moderation or live publishing module exists.

Data flow: approved seed fixture → comments → active word-list version → deterministic classification/matched entries → moderator decision → preview state/audit. Classification and moderation are synchronous and idempotent. Word-list edits create a version and do not silently rewrite old evidence.

## Conceptual data model and access

- `Comment(id,businessId,seedCommentId,authorLabel,text,postedAt,status)` — Moderator read/import; Worker read; unique business + seed comment ID.
- `WordList(id,businessId,version,status,createdBy)` and `WordEntry(id,wordListId,value,active)` — Moderator read/write; Worker read active.
- `Classification(id,commentId,wordListVersion,status,matches,positions,createdAt)` — Moderator read; Worker create; unique comment + word-list version.
- `ModerationDecision(id,commentId,classificationId,decision,reason,actor,createdAt)` — Moderator read/create; Worker read.
- `Appeal(id,commentId,status,reason,createdAt,resolvedBy)` — Moderator read/write.
- `AuditEntry(actor,action,resource,timestamp,outcome)` — Moderator read; service append.

All entities carry stable IDs, business scope and created/updated timestamps. Classifications retain word-list version and match evidence. Decisions are append-only. Exact constraints/retention are implemented after CG-03 to CG-06 close.

## State flow and invariants

`received → classified → queued → hidden_or_allowed → appealed`

- Seed import creates `received`; duplicate seed IDs return the existing comment.
- Classification: `received → classified`; flagged items enter `queued`, unflagged items remain classified with no queue action.
- Moderator hide/allow: `queued → hidden_or_allowed` with actor/reason; unhide reverses to the allowed preview state with audit.
- Appeal marker: `hidden_or_allowed → appealed`; moderator resolution returns to `hidden_or_allowed` with a new audit entry.
- Word-list edits create a new version; existing classifications retain their version and may be explicitly re-run. No action calls Meta.

Reject invalid transitions and stale decisions. Re-running the same comment/list version is idempotent. A failed save leaves the prior state unchanged and visible for retry.

## Security and privacy model

- Single-business scope. Every comment, word list, classification, decision and audit query checks business ownership; anonymous access is denied.
- Use one maintained moderator auth mechanism with secure sessions. Worker may classify but cannot edit lists or moderate. No public comment submission exists.
- Validate seed schema, word entries, comment text and decision versions; parameterize database access. Escape rendered comment/match text.
- Record audit for seed import, list edits, classification, moderation and denied attempts. Keep seed data labelled and avoid unnecessary personal data in logs.
- Use synthetic/client-approved comments until any later live integration is separately approved. Agree retention/backup and offboarding before real comments.

## Product-specific safety / design decisions

- Matching is trimmed, case-insensitive literal substring matching; no stemming, synonyms, translation, language detection, regex or model.
- A person must hide/allow/unhide; false positives are reversible and audited.
- Hide/allow is preview-only and is never represented as a live Meta action.
- The seeded pilot does not require Meta permission/app review; live integration is a later scope/contract decision.

These decisions are recorded with Status, Context, Decision and Consequences in `adr/`.
