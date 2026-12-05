# Secrets and rotation — CommentGuard

Names, owners and rotation steps only. This file contains no secret values and none must be added. Real values live in the host's secret store (TBD — owner to supply, GAP-04) and never in git, tickets, chat or screenshots. The repository has a secret scan (`scripts/ci/secret-scan.ts`) in CI; `.env.example` holds fake values only.

| Secret | Used for | Where it lives | Owner | Rotate when | How |
|---|---|---|---|---|---|
| `SESSION_SECRET` | HMAC key for CSRF tokens (at least 32 characters, checked at start-up by `src/server/env.ts`) | Host secret store | Client (TBD — owner to supply) | Suspected leak, staff change with host access, or on a schedule the client chooses (TBD) | `docs/operations/RUNBOOK.md` › `SESSION_SECRET` |
| `DATABASE_URL` credentials | App role password for PostgreSQL | Host secret store; backup job | Client (TBD) | Suspected leak, staff change, host move | `RUNBOOK.md` › Database credentials |
| Moderator password | Sign-in (stored only as an Argon2id hash, minimum 12 characters) | The moderator's own password manager | The moderator; account created by the client owner | Suspected leak, moderator leaves, on request | `RUNBOOK.md` › Moderator password (`npm run create-moderator`) |
| Backup storage credentials | Writing and reading database copies | Backup tool configuration | Client (TBD) | As for database credentials | Provider console (TBD — owner to supply) |
| `TEST_DATABASE_ADMIN_URL` (CI) | Superuser URL for throwaway test databases | CI workflow env; in this repository it points at the CI job's own PostgreSQL service container with a fixed test-only password | Client / maintainer | If CI ever points at a real server, move it to a CI secret first | Change the service container password and the workflow env together (protected-file change) |

## What rotation does and does not do

- Rotating `SESSION_SECRET` invalidates CSRF tokens on open pages; it does **not** end sessions. To sign everyone out, delete the rows in `"Session"` (exposure playbook in `RUNBOOK.md`).
- `create-moderator` for an existing email replaces the password and deletes that moderator's sessions.
- There is no API key, OAuth client, platform token, email or payment credential in this build (preview-only, no external calls).

## Transfer to the client

1. The client creates its own hosting account and database (GAP-04) and invites the developer, rather than sending passwords by email.
2. Generate fresh `SESSION_SECRET` and database credentials on the client's host; never reuse values from local runs or staging.
3. The client creates its moderator with `npm run create-moderator` and sets its own password.
4. Remove developer access, then rotate every credential the developer knew, only after the client has verified seed, matching, moderation and restore (`docs/operations/STAGING_AND_RELEASE.md`, `RUNBOOK.md`).

## Offboarding a moderator

1. Reset their password with `create-moderator` (ends their sessions), or delete the `Moderator` row (sessions cascade; their audit actor `moderator:<uuid>` stays in the append-only audit trail).
2. Rotate any host or database credential they knew.
3. Record the change in the client's own access log (TBD — owner to supply).

## Never

- Print, log, commit or copy a secret value. The app logs never include `SESSION_SECRET`, `DATABASE_URL`, passwords, session tokens or CSRF tokens.
- Reuse the staging `SESSION_SECRET` or database password in production.
- Put a real value in `.env.example`.
