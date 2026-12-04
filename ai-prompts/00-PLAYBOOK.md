# 00 — Playbook (for the human) · CommentGuard

## 1. Product, stack, gates
- **Product:** CommentGuard, a ₹29,500 bounded pilot for one D2C brand or creator. A moderator loads an approved seeded comment list, edits a versioned word list, sees comments flagged by literal case-insensitive substring match, and hides, allows, unhides or records an appeal in a preview. No live Meta action, no model, no auto-hiding (`docs/product/SCOPE.md`, ADR-004).
- **Stack:** one Next.js full-stack app, PostgreSQL, Prisma (proposed), npm, synchronous classification, one moderator login (`docs/architecture/ARCHITECTURE.md`, ADR-001…003).
- **Gates:** M1 scope feasibility (F1 inputs, sample data, access, baseline fixtures approved by owner) · M2 reviewable pilot (F1–F4 and failure handling on staging) · M3 handover (acceptance tests, repo, deploy instructions, restore evidence, named signatory acceptance). Payments are separate from gates and are never marked received by an agent.

## 2. Run list (numeric order, one exception)
**Exception: `16` runs before any `20+` prompt.** `10` runs first and its questions must be answered by the owner before any gated prompt.
Use one chat per prompt. Commit after each green stage. Plan Mode for `10`, `11`, `91` and review prompts.

| Prompt | Mode · fresh chat | Attach | Artifact | Checkpoint question for you |
|---|---|---|---|---|
| `10-discovery-spec-lock` | Read-only plan · yes | all `docs/`, `internal-files/` | `_state/SPEC-LOCK.md` | Have the owners answered the 7 questions and approved each assumption by name? |
| `11-plan` | Plan then Agent · yes | + SPEC-LOCK | `_state/PLAN.md` | Approve the slices and every named dependency before `12` |
| `12-scaffold` | Agent · yes | + PLAN | tooling, README, first commit | Do `format:check`, `lint`, `typecheck`, `test` all run green on an empty app? |
| `13-ci-guardrails` | Agent · yes | + PLAN | CI, CODEOWNERS, PR template | Is branch protection switched on by you (human task)? |
| `14-data-model` | Agent · yes | + SPEC-LOCK | schema, migration, synthetic seed | Do constraints match ADR-002? |
| `15-auth-permissions` | Plan then Agent · yes | + SPEC-LOCK | login, roles, denial tests | Is the account provisioning method one you can operate? |
| `16-cross-cutting-foundations` | Agent · yes | + PLAN | logger, errors, headers, helpers | Check no comment text can reach logs |
| `20-feature-F1` | Plan then Agent · yes | + F1 docs | seed import + UI (golden example) | Is this the code style you want copied? |
| `21`, `22`, `23` | Plan then Agent · yes | + anchor F1 | F2, F3, F4 | Review the matcher and transition tables by hand |
| `33-files-and-storage` | Agent · yes | + SPEC-LOCK | fixture hardening, optional export | Did you approve export (GAP-05)? |
| `38-ui-states-and-a11y` | Agent · yes | + F1–F4 | state and keyboard pass | Open each screen on a phone |
| `39-privacy-consent-retention` | Plan then Agent · yes | + SPEC-LOCK (CG-06) | retention/erasure scripts, data inventory | Has counsel seen the erasure approach? |
| `50`–`52` | Agent · yes | + PLAN | tests | Do tests fail when you break the code? |
| `53-negative-security-privacy-tests` | Agent · **fresh chat, docs only** | docs, not source | denial tests, report | Read every test |
| `54`, `55`, `56`, `57` | Agent · yes | + PROGRESS | tests, `docs/engineering/TEST_EVIDENCE.md`, a11y and perf notes | Is anything `NOT RUN`? |
| `60`, `61` | Read then fix · no | diff | cleaned diff, findings | Approve fixes |
| `62-independent-review` | **Read-only · fresh chat** | repo | ranked findings | Triage findings |
| `63-supply-chain-and-license-audit` | Agent · yes | lockfile | audit report | Any licence that blocks client handover? |
| `70`–`73` | Agent · yes | + docs | staging deploy, runbook, as-built docs, gate report | You perform the human-only tasks in §5 |
| `90`–`93` | on demand | see file | | |

## 3. Traceability (case → prompt → level)
IDs `CG-X-*` are derived by this suite from `docs/engineering/TESTING_STRATEGY.md` bullets and the release gate.

| Case | Feature prompt | Other prompts | Level |
|---|---|---|---|
| CG-F1-P / CG-F1-F | 20 | 15, 52 | unit (schema), integration, e2e |
| CG-F2-P / CG-F2-F | 21 | 52 | unit, integration, e2e |
| CG-F3-P / CG-F3-F | 22 | 50, 54 | unit, integration, e2e |
| CG-F4-P / CG-F4-F | 23 | 53, 54 | unit, integration, e2e |
| CG-X-ST1 transitions | 23 | 22, 50 | unit, integration |
| CG-X-MT1 matching edge cases | 22 | 50 | unit |
| CG-X-VR1 version preservation | 22 | 21, 51 | integration |
| CG-X-AU1 append-only audit | 23 | 51 | integration |
| CG-X-SC1 cross-business and role denial | 15 | 53 | integration |
| CG-X-SC2 labelled seed, no Meta call | 20 | 13, 53 | integration, static scan |
| CG-X-OP1 staging, restore | 70 | 71 | ops evidence |
| CG-X-RG1 release gate | 73 | | audit |

## 4. Open-decision register (all gated; `10` records status in `_state/SPEC-LOCK.md`)
`CG-` IDs are in the docs. `GAP-` IDs are created by this suite for points the docs leave undecided.

| ID | Decision | Owner | First prompt blocked |
|---|---|---|---|
| CG-01 | Seeded pilot has no live Meta gate (client sign-off pending) | Studio lead + Client owner | 11 |
| CG-02 | Literal matching rule (resolved) | Studio lead + Client moderator | 22 (it is the rule implemented; already resolved) |
| CG-03 | Seed source, ownership, labelling, size | Client moderator | 11, 12 |
| CG-04 | Word-list limits, duplicates, re-classification after edit | Client moderator | 11, 12 |
| CG-05 | Unhide, appeal, reason rules, audit visibility | Client moderator | 11, 12 |
| CG-06 | Representative fixtures, acceptance signatory, retention | Client owner | 11, 12 |
| CG-07 | Tax, revisions, warranty, support, IP (commercial) | Studio lead + Client owner | 72 (reports only; does not block code) |
| GAP-01 | Moderator auth library and how the account is provisioned | Studio lead + Client owner | 11 |
| GAP-02 | Worker/service identity: in-app actor or separate credential | Studio lead | 11 |
| GAP-03 | Match positions: offset unit, case folding, overlaps | Studio lead + Client moderator | 11 |
| GAP-04 | Hosting target and Node version | Client technical contact | 70 |
| GAP-05 | Export in handover (format) | Client owner | 33 |

## 5. Human-only tasks
Client approvals and sign-offs (CG-01, M1–M3 gates, acceptance) · supplying the real or client-approved seed and word list · creating hosting, database and backup storage in the client's account · production credentials and DNS · branch protection and reviewer assignment · provisioning the moderator account · payment receipt · legal review (§9) · licence-terms and IP agreement (CG-07) · deciding retention (CG-06).

## 6. Operating the agent safely
Run in a sandbox or dev container. No auto-accept for destructive commands. No production credentials and no real comments in any session. Keep `.env*` out of agent context with `.cursorignore`. Read every changed file before committing. Record tool and model in each PR description. Never let an agent edit `docs/` or `internal-files/`.

## 7. Working rules
One stage per chat for long stages. Commit after each green stage. Run `53` and `62` in fresh chats. If the agent drifts, revert and refine the prompt instead of patching with follow-ups. Saved rules: copy `01-AGENT-RULES.md` to the built repo as `AGENTS.md` during `12`.

## 8. Skipped prompts
| Prompt | Reason |
|---|---|
| `30-integration-*` | No `INTEGRATION_CONTRACT*.md`. `docs/operations/DEPLOYMENT.md`: "There is no live outside provider" |
| `32-payments` | No payment flow in the product |
| `34-llm-features` | ADR-004 excludes any model |
| `35-background-work` | Classification and moderation are synchronous (ARCHITECTURE). No worker process or scheduler is specified. Retention is a one-off script in `39` |
| `36-realtime-or-live-updates` | No realtime requirement. The moderator refreshes on a stale-decision conflict |

## 9. Known doc gaps and standards conflicts
1. `SCOPE.md` and `internal-files/delivery.md` "Go / no-go" say "Meta permissions and app review required", while PRD, ADR-001 and CG-01 say the seeded pilot needs none. The prompts follow CG-01 and ADR-001.
2. M1 gate text mentions "provider sandbox success"; no provider exists. `73` treats M1 as: F1 inputs, sample data, access and permissions, plus fixtures approved.
3. "Worker/service" is a role, but classification is synchronous and no process is specified (`GAP-02`). Default: a worker actor inside the app, triggered by a moderator action, recorded as the audit actor.
4. `ADR-002` records appeal as an append-only decision, `ARCHITECTURE.md` models `Appeal` as its own entity with `resolvedBy`, and F4 input lists only `hide`, `allow`, `unhide`. Default under CG-05: an `Appeal` row plus append-only audit and decision rows.
5. Who raises an appeal is undefined. The only human role is the moderator (`CG-05`).
6. State of an already decided comment after a word-list re-run is undefined (`CG-04`).
7. "Positions" and "case-insensitive" lack an offset unit and Unicode folding rule (`GAP-03`).
8. `MATCHING_MODE` is shown as a config value, while ADR-004 fixes one mode. Prompts validate it as a single allowed value.
9. `TESTING_STRATEGY.md` holds the evidence register inline, and `HANDOVER.md` says to retain evidence there. Agents may not edit docs, so `55` writes `docs/engineering/TEST_EVIDENCE.md` (new file) and proposes the doc update.
10. Baseline S6 asks for idempotency keys on create operations. Docs use natural keys for import and classification. The prompts use natural keys there and idempotency keys on decisions, appeals and word-list saves.
11. Baseline S3 erasure vs append-only decisions and audit (`ADR-002`). Default: anonymise comment text and author label, keep IDs and timestamps (`CG-06`, legal review).
12. `AUDIT_RETENTION_DAYS`, `BACKUP_RETENTION_DAYS`, hosting, health path and support contact are not supplied.

## 10. For the client's counsel (not decided by prompts)
Whether the client may store third-party comments pulled from a social platform and under what notice or basis (DPDP, platform terms) · retention periods and erasure approach for append-only records · security-log retention · whether minors' comments need special handling · breach-reporting contacts · IP, licence and warranty terms (CG-07). The product is described only as a technical pilot.
