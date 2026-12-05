# CommentGuard - Social Comment Moderator

- Provisional development budget: **₹29,500** (bounded pilot MVP); within the ₹25,000–₹35,000 project range. Tax treatment is unconfirmed.
- Intended buyer: D2C Brand, Influencer. This describes a target persona, not a verified customer.
- Build concept: Comments that match the operator's word list are flagged. A person decides whether to hide them.
- Client preview: seeded screens cover the pilot. No model API and no live provider account.
- This pack narrows the original promise to an affordable pilot. Original stack suggestions are not mandatory architecture decisions.

## Read in order
1. [product/PILOT_SPEC.md](docs/product/PILOT_SPEC.md) — BRD, per-feature FRD behavior and owned open decisions.
2. [product/PRD.md](docs/product/PRD.md) — Users, pilot features, journey and success evidence.
3. [product/SCOPE.md](docs/product/SCOPE.md) — Included/excluded work, budget, milestones and change control.
4. [architecture/ARCHITECTURE.md](docs/architecture/ARCHITECTURE.md) and the ADR records in [architecture/](docs/architecture/) — Modules, data, state, security and accepted decisions.
5. [engineering/TESTING_STRATEGY.md](docs/engineering/TESTING_STRATEGY.md) — Pass/fail acceptance cases and release gate.
6. [operations/DEPLOYMENT.md](docs/operations/DEPLOYMENT.md) — Environment, integration onboarding, deployment, backups and incident response.
7. [handover/HANDOVER.md](docs/handover/HANDOVER.md) — Delivery evidence, ownership transfer and unresolved decisions.

## Run the app

Preview only: nothing in this application calls Meta or any social platform.

### Prerequisites
- Node.js 22 LTS (`.nvmrc`) and npm.
- PostgreSQL 15 or newer. Integration and E2E tests need a disposable server where a throwaway database may be created and dropped (`TEST_DATABASE_ADMIN_URL`); never point it at a shared database.

### Install
```sh
npm ci
cp .env.example .env   # then replace every fake value
npm run db:generate
```

### Database
```sh
npm run db:migrate      # prisma migrate deploy (back up first outside development)
npm run db:seed         # synthetic business + word list only; no credentials
npm run create-moderator -- --email moderator@example.test   # password is read interactively
```

### Retention and erasure (owner-run scripts, dry-run unless `--apply`)
```sh
npm run retention:report -- --business-id <uuid> [--days N] [--from ISO --to ISO]
npm run retention:apply -- --business-id <uuid> [--days N] [--apply]
npm run erase-author -- --business-id <uuid> --author "<exact author label>" [--apply]
```
They anonymise comment text, author labels, stored matches and reasons, and keep IDs, decisions and timestamps. Output is counts only. Take a backup before any `--apply`. Retention values are placeholders until the client agrees them (CG-06).

### Run
```sh
npm run dev             # development
npm run build && npm run start   # production build
```

Health checks: `GET /api/health/live` (process is up) and `GET /api/health/ready` (database reachable; 503 when not).

### Checks
```sh
npm run format:check
npm run lint
npm run typecheck
npm test                                   # unit
TEST_DATABASE_ADMIN_URL=... npm run test:integration
TEST_DATABASE_ADMIN_URL=... npm run test:e2e   # builds, then runs Playwright
npm run audit
```

### Not built (from `docs/product/SCOPE.md`)
All-platform moderation, guaranteed abuse detection, autonomous FAQ replies, live Meta publishing/moderation and Meta app review. Also excluded: native mobile apps, enterprise multi-tenancy, data migration, 24/7 support, custom hardware, penetration-test certification and full legal/tax compliance certification.

### Guardrails that need a human
CI (`.github/workflows/ci.yml`) runs the secret, invisible-character, forbidden-host, test-deletion, protected-file and Conventional Commits checks plus every script above. A repository admin must still:
- turn on branch protection for `main` (no direct pushes, no force-push);
- require at least one reviewer and CODEOWNERS review (`.github/CODEOWNERS`);
- mark the `ci / checks` job as a required status check;
- create the `protected-change` label for approved protected-file changes.
