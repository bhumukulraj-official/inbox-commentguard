# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Handover pack: `docs/handover/AS_BUILT.md`, `DATA_INVENTORY.md`, `SECRETS_AND_ROTATION.md`, `KNOWN_LIMITATIONS.md` and this changelog.
- Operations: staging and release guide, runbook with backup, restore, incident and rotation steps (`docs/operations/STAGING_AND_RELEASE.md`, `RUNBOOK.md`).
- Executable staging smoke checklist (`scripts/ops/staging-smoke.ts`) and read-only restore verification (`scripts/restore-verify.ts`).
- Dependency and licence register (`docs/handover/DEPENDENCIES_AND_LICENCES.md`).
- Review records for human triage: self-review, security review and independent review (`ai-prompts/_state/`).
- Accessibility and performance evidence (`docs/engineering/A11Y_EVIDENCE.md`, `PERF_EVIDENCE.md`).

### Fixed

- Classification failure logs now include the request ID.
- Decision buttons are named after their comment for screen readers.
- Long unbroken words wrap in table cells and card headings.

## [0.1.0] - 2026-12-06

Version from `package.json`. Not tagged and not deployed to a client host (GAP-04 open); not accepted (CG-06 signatory TBD).

### Added

- Next.js 16.5 application scaffold, tooling and CI guardrail checks.
- PostgreSQL schema for comments, versioned word lists, classifications, append-only moderation decisions, appeals and append-only audit entries.
- Moderator sign-in with Argon2id passwords, server-side sessions, CSRF protection and role checks; owner-run `create-moderator` script.
- JSON logging with request IDs, one error envelope, and liveness and readiness routes.
- Seed import of one brand's comments from a labelled server-side JSON fixture (F1).
- Versioned, editable word list (F2).
- Flagging by trimmed, case-insensitive literal match with stored positions, and explicit re-run (F3).
- Human-only hide, allow, unhide and appeal in preview, with actor, reason and timestamp (F4).
- Empty, error, conflict and keyboard states on every screen.
- Owner-run retention report, retention apply and author erasure scripts that anonymise rather than delete.
- Unit, integration, end-to-end, security, concurrency and idempotency tests, with recorded evidence.

### Fixed

- Write endpoints are rate limited per signed-in moderator.
- Seed import reports only the rows it inserted as created.
