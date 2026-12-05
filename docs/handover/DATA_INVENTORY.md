# Data inventory — CommentGuard

Every stored field that holds information about a person or written by a person, from `prisma/schema.prisma`, the services under `src/server/` and the owner scripts. This describes the code. It is not legal advice and makes no claim of compliance with DPDP or any other law; the items marked **FOR COUNSEL** need the client's counsel.

All data is the client's (one brand per deployment). The pilot uses only the synthetic fixture `fixtures/comments.seed.json`; no data is read from Meta or any other platform, and nothing is sent anywhere.

## Fields

| Table · field | What it holds | Purpose | Who can see it | Retention | Erasure path |
|---|---|---|---|---|---|
| `Comment.text` | Comment body (≤ 2,000 characters) from the seed file | Matching and moderation | Signed-in moderator (pages and API); worker actor in-process during classification | Placeholder: `AUDIT_RETENTION_DAYS` (365, CG-06 TBD) from import | `retention:apply` or `erase-author` set it to `[erased]` |
| `Comment.authorLabel` | Display label of the commenter (≤ 100) | Showing who wrote it; finding one person's comments for erasure | Moderator | As above | Set to `[erased]` |
| `Comment.seedCommentId`, `postRef`, `postedAt`, `source` | Seed ID, post reference, time, source type | De-duplication and display | Moderator | Kept (not personal text) | Not changed |
| `Classification.matches` | Matched word-list entries with offsets | Explaining a flag | Moderator; worker actor | As the comment | Each match becomes `{ entry: "[erased]", start: 0, end: 0 }` |
| `ModerationDecision.reason` | Moderator's free-text reason (≤ 500) | Explaining a decision | Moderator | As the comment | Set to null, `redactedAt` set (the only update the append-only trigger allows) |
| `ModerationDecision.actor`, `Appeal.createdBy`, `resolvedBy`, `AuditEntry.actor` | `moderator:<uuid>`, `worker` or `owner-script` (no email or name) | Accountability | Moderator | Kept for the life of the deployment | Not changed; the UUID points to a `Moderator` row the owner can remove |
| `Appeal.reason` | Moderator's note on the appeal (≤ 500) | Explaining the appeal | Moderator | As the comment | Set to null |
| `AuditEntry.detail` | IDs, counts, statuses, `reasonGiven` flags; no text | Audit trail | Moderator | Placeholder `AUDIT_RETENTION_DAYS` (365); no code removes audit rows (append-only) | None needed (no text) |
| `WordList` / `WordEntry.value` | Words the client wants flagged | Matching | Moderator; worker actor | Kept with every version | None (business data) |
| `Moderator.email` | Moderator sign-in email | Sign-in and audit actor | Owner (database) | Until the owner removes the account | Owner deletes the row; sessions cascade |
| `Moderator.passwordHash` | Argon2id hash, never the password | Sign-in | Nobody through the app | As above | As above |
| `Session.tokenHash`, `expiresAt` | SHA-256 of the session token | Keeping the moderator signed in (12 h) | Nobody through the app | Deleted at sign-out; expired rows are **not purged** | Delete the row; `create-moderator` reset removes all of one moderator's sessions |
| `IdempotencyKey.responseBody`, `requestHash` | Stored reply (IDs, statuses, counts) and a SHA-256 of the request, which includes any reason | Safe retries | Nobody through the app | **Not purged** | None in code (see `KNOWN_LIMITATIONS.md`) |

Not stored: passwords in plain text, IP addresses, user agents, ages, contact details of commenters, or any platform token. Logs (stdout JSON) carry request IDs, routes, status codes, error names and codes, never comment text, labels, matched text, reasons or secrets (enforced by `tests/integration/security/*` and the log hygiene tests).

## Erasure and retention paths

- `npm run retention:report -- --business-id <uuid> [--days <n>]`: counts only.
- `npm run retention:apply -- --business-id <uuid> [--days <n>] [--apply]`: anonymises comments imported before the cutoff and their matches, decision reasons and appeal reasons in one transaction. Dry-run unless `--apply`. Default days is `AUDIT_RETENTION_DAYS`, a placeholder until CG-06 names a comment retention period.
- `npm run erase-author -- --business-id <uuid> --author <label> [--apply]`: the same anonymisation for every comment with that exact label.
- Each applied run writes one `retention.apply` or `privacy.erase_author` audit entry with counts only. Nothing is deleted: IDs, statuses, decision values and timestamps stay, because decisions and audit entries are append-only (ADR-002).
- No endpoint or scheduler runs these: the owner runs them by hand.
- Backups are not changed by erasure. An anonymised row stays in each backup until that backup ages out (`BACKUP_RETENTION_DAYS`, placeholder 7; retention of copies: `docs/operations/RUNBOOK.md`).

## Processors and places the data lives

| Where | What | Status |
|---|---|---|
| Hosting provider (app server) | Process memory, stdout logs | **TBD — owner to supply** (GAP-04) |
| PostgreSQL host | All tables above | **TBD — owner to supply** (GAP-04) |
| Backup storage | Full database copies | **TBD — owner to supply** |
| Log collection | stdout JSON logs | **TBD — owner to supply** |
| Email provider | — | None (the app sends no email) |
| Meta or other platforms | — | None (preview-only, ADR-001) |

## FOR COUNSEL

1. Anonymisation instead of deletion, while decisions and audit entries stay append-only.
2. Comment and audit retention periods (placeholders 365 days), and backup retention (placeholder 7 days), given anonymised rows remain in backups until they age out.
3. Whether exact-label matching is enough to find one person's comments for an erasure request.
4. Minors: no age is collected (MINORS open).
5. The grievance contact and response time (`GRIEVANCE_CONTACT` is shown to the moderator on `/comments` when set; value TBD — owner to supply).
6. Whether `retention:apply` must run on a schedule (it is manual by design).
7. Notice to commenters and the basis for processing their comments: the product has no consent screen for commenters.
8. Whether the moderator account (email) and the never-purged `Session` and `IdempotencyKey` rows need a retention period.
