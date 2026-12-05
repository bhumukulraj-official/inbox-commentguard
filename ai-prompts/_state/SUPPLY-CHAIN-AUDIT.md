# Supply-chain and licence audit — 2026-12-06

Prompt `63`. Auditor: the build agent (AI). This is not a legal opinion and decides no licence question. CG-07 (IP and licence terms) is **open**, so every licence that could restrict transfer is flagged for the studio lead and client owner.

The full per-package register (663 lockfile entries, with version, scope, licence, plan status, the direct dependencies that pull each one in, first, last and version publish dates, weekly downloads, maintainers and audit result) is in `docs/handover/DEPENDENCIES_AND_LICENCES.md`.

## Method and sources

1. Read `package.json`, `package-lock.json` (lockfile v3), `.github/workflows/ci.yml` and `_state/PLAN.md` §1.
2. For each of the 628 distinct names: `https://registry.npmjs.org/<name>` for `time.created`, last version time, the installed version's publish time and `maintainers`; `https://api.npmjs.org/downloads/point/last-week/<name>` for weekly downloads (2026-11-28 to 2026-12-04). All 628 names resolved on the official registry; none failed.
3. Licence from the lockfile `license` field, falling back to the installed `package.json`.
4. "Pulled in by": walked the lockfile dependency graph (Node resolution: nested `node_modules` first, then parents) from each direct dependency. Every entry traces back to a planned direct dependency.
5. Install scripts: read the `preinstall`, `install`, `postinstall` and `prepare` scripts of each `hasInstallScript` entry and the files they call.
6. Typosquatting: compared every name against every other name in the tree and a list of popular names, flagging pairs one edit apart.
7. Imports: listed every bare import in `src/`, `tests/`, `scripts/`, `prisma/` and the root config files, and compared with the lockfile.
8. Telemetry and SDKs: searched the lockfile for analytics, error-tracking and social-platform SDK names; searched `next` and `prisma` builds for telemetry endpoints.

## Results by check

| Check | Result |
|---|---|
| Packages not named in the plan | **None among direct dependencies.** All 22 direct packages appear in `_state/PLAN.md` §1. 641 transitive entries arrive through them (see register). `package.json` also has `overrides.effect = 3.22.6`, which pins a transitive of the Prisma CLI to fix GHSA-7589-6fvf-x4pw (high, `effect` ≤3.22.0), recorded in `PROGRESS.md` at stage `12`. |
| Packages under 30 days old | 3 names were first published in the last 30 days, all optional platform packages: `@next/safe-image-optimization-freebsd-wasm` and `-webcontainers-wasm` 0.0.5 (2026-11-16, via `next`; the parent `@next/safe-image-optimization` dates from 2026-10-30), and `napi-windows-process-start-time` 0.1.0 (2026-11-13, an optional Windows-only dependency of `vite` via `vitest`; one maintainer, `sapphi-red`; repository `github.com/sapphi-red/napi-windows-process-start-time`; no install scripts; about 1.47 M weekly downloads). None installs on Linux x64. In addition, 141 entries are versions published in the last 30 days (for example `next` 16.5.0, `vitest` 5.1.2, `@babel/*` 7.29.17, `@typescript-eslint/*` 8.74.0, `@axe-core/playwright` 4.14.1); they are new releases of established packages and are listed in the register's "This version published" column. |
| Names one character from another | 3 pairs, all established packages with over 100 M weekly downloads each: `get-proto` / `set-proto`, `object-assign` / `object.assign`, `pg-types` / `pkg-types`. No suspicious name found. |
| Low adoption | Lowest weekly downloads in the tree are about 20,000, all optional platform binaries of `@node-rs/argon2` and `@next/safe-image-optimization`. No entry is below 10,000 a week. |
| Single-maintainer packages | 409 entries list one maintainer, including direct dependencies `zod`, `pg`, `prisma`, `tsx`, `@node-rs/argon2` and the `@types/*` packages (these are published by organisations or bots under one npm account). Informational. |
| Install scripts | 4 entries. `prisma` (`preinstall`: environment check and message; no network or download code found). `@prisma/engines` (`postinstall`: **downloads the schema-engine binary from `https://binaries.prisma.sh`**; the host can be changed with `PRISMA_ENGINES_MIRROR`). `esbuild` (`postinstall`: verifies the platform binary, falling back to `https://registry.npmjs.org/`). `fsevents` (macOS only, not installed here). No script does anything beyond fetching or checking its own binary. |
| Telemetry or social-platform SDKs | None in the dependency tree. Build-time only: Next.js telemetry (`telemetry.nextjs.org`, off with `NEXT_TELEMETRY_DISABLED=1`) and Prisma CLI checkpoint calls (`checkpoint.prisma.io`, off with `CHECKPOINT_DISABLE=1`). Neither is disabled in CI today. |
| Copyleft, network-copyleft, non-commercial, unlicensed | No GPL, AGPL, SSPL, BUSL, non-commercial or unlicensed entry. Weak copyleft present: MPL-2.0 (14 entries, all dev), LGPL-3.0-or-later (14 entries, the optional `sharp`/libvips native binaries via `next`), EPL-2.0 (`elkjs`, via Prisma Studio). Attribution data licence: CC-BY-4.0 (`caniuse-lite`). |
| Lockfile anomalies | 0 resolved URLs outside `https://registry.npmjs.org/`; 0 entries without an integrity hash. |
| Duplicate versions | 23 names have more than one version, for example `semver` 6/7, `minimatch` 3/11, `debug` 3/4, `ajv` 6/8, `eslint-visitor-keys` 3/4/5, `@prisma/debug` 7.2.0/7.10.1. Each older copy is required by a parent's version range (mostly `eslint-plugin-*` and Prisma internals); consolidating would need upstream updates, not a lockfile edit. |
| Imports vs lockfile | 13 packages are imported (`@axe-core/playwright`, `@node-rs/argon2`, `@playwright/test`, `@prisma/adapter-pg`, `eslint`, `eslint-config-next`, `next`, `pg`, `prisma`, `react`, `react-dom`, `vitest`, `zod`). All are direct dependencies with lockfile entries. Direct dependencies never imported are tools or types used by name (`typescript`, `prettier`, `tsx`, `@vitest/coverage-v8`, `@types/*`) and `@prisma/client` (used by the generated client in `src/generated`). |
| CI actions | `permissions: contents: read`; `actions/checkout` and `actions/setup-node` pinned by full commit SHA with the version in a comment. |
| `npm audit` | 0 vulnerabilities at every severity. |
| `npm ci` | Succeeds from the lockfile. |

## Findings

| # | Severity | Finding | Blocks handover? | Proposed action (not applied) |
|---|---|---|---|---|
| SC-1 | Decision | Weak-copyleft and attribution licences in the tree: MPL-2.0 (`axe-core`, `@axe-core/playwright`, `lightningcss`; dev only), LGPL-3.0-or-later (`@img/sharp-libvips-*`, optional runtime via `next`, not used because the app has no `next/image`), EPL-2.0 (`elkjs`, Prisma Studio), CC-BY-4.0 (`caniuse-lite`). | **Open under CG-07.** The studio lead and client owner decide whether these are acceptable for transfer. | If LGPL in a shipped image is unwanted, the human can evaluate installing with `--omit=optional` for production or configuring Next.js image optimisation off; both need testing and approval. |
| SC-2 | Low | `@prisma/engines` `postinstall` downloads a native binary from `binaries.prisma.sh` during `npm ci`. Installs on a locked-down host need that host allowed or a mirror. | No | Document in the runbook (`71`); optionally set `PRISMA_ENGINES_MIRROR` in the target environment. |
| SC-3 | Low | Build-time telemetry from Next.js and the Prisma CLI is not disabled in CI or in the deployment docs. | No | Add `NEXT_TELEMETRY_DISABLED: "1"` and `CHECKPOINT_DISABLE: "1"` to the job `env` in `.github/workflows/ci.yml` (protected file: needs a `Protected-Change:` trailer and approval) and to the runbook. |
| SC-4 | Info | 141 lockfile versions were published in the last 30 days, and 3 optional platform packages were first published in that window. Provenance checked (official registry, integrity hashes, known publishers); none installs on Linux x64. | No | None now; re-run this audit before release if the lockfile changes. |
| SC-5 | Info | CI has no check that every bare import resolves to a declared dependency. Today the manual check finds none missing. | No | Proposed failing check (not added): a `scripts/ci/imports.ts` that lists bare imports under `src/`, `tests/`, `scripts/` and `prisma/` and fails when a package is not in `package.json` `dependencies` or `devDependencies`; test it by planting an import of an undeclared package. |
| SC-6 | Info | 23 duplicate versions. | No | None; they follow upstream ranges. |

No blocking supply-chain finding besides the open licence decision (SC-1, CG-07). No dependency was removed, updated or added.

## Verification

| Command | Result |
|---|---|
| `NEXT_TELEMETRY_DISABLED=1 CHECKPOINT_DISABLE=1 npm ci` | exit 0, "found 0 vulnerabilities"; `git status` clean afterwards |
| `npm audit --audit-level=moderate` and `npm audit --json` | 0 vulnerabilities (info 0, low 0, moderate 0, high 0, critical 0) |
| Registry and downloads fetch (script outside the repo) | 628 names, 0 errors, 0 missing download counts |
| Lockfile scan (resolved host, integrity, `hasInstallScript`) | 0 non-registry, 0 missing integrity, 4 install-script entries |
| Import scan | 13 imported packages, 0 missing from the lockfile |
| `.github/workflows/ci.yml` read | SHA-pinned actions, `contents: read` |
