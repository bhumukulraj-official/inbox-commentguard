# Dependencies and licences — CommentGuard

This is the dependency and licence register for the source handover (`HANDOVER.md`, "Source and access transfer procedure"). It was written by an AI agent for prompt `63`. It is a list of facts with sources, not legal advice. **CG-07 (IP and licence terms) is open**, so licence questions below are flagged for the studio lead and the client owner and are not decided here.

- Repository state: branch `feat/pilot-build`, `package-lock.json` as committed (lockfile version 3).
- Collected: 2026-12-06. Registry metadata from `https://registry.npmjs.org/<name>` (`time.created`, last version time, version publish time, `maintainers`). Weekly downloads from `https://api.npmjs.org/downloads/point/last-week/<name>` (window 2026-11-28 to 2026-12-04). Licence from the lockfile `license` field, or the installed `package.json` where the lockfile omits it.
- Audit: `npm audit --audit-level=moderate` on 2026-12-06 reported **0 vulnerabilities** (info 0, low 0, moderate 0, high 0, critical 0). The "Audit" column is therefore `none` for every row.
- Install: `npm ci` from the lockfile succeeded on 2026-12-06 (Node 22, Linux x64).

## Summary

| Measure | Value |
|---|---|
| Lockfile entries (direct and transitive) | 663 (628 distinct names) |
| Direct dependencies | 8 runtime, 14 dev — all named in `_state/PLAN.md` |
| Entries marked dev / runtime in the lockfile | 425 / 238 |
| Optional platform binaries (only one set installs per OS) | 139 |
| Resolved URL not on `registry.npmjs.org` | 0 |
| Entries without an integrity hash | 0 |
| `npm audit` findings | 0 |
| Packages imported by `src/`, `tests/`, `scripts/`, `prisma/` and configs but missing from the lockfile | 0 |

The "Scope" column copies the lockfile's `dev` flag. A few dev tools appear as runtime because a runtime package names them as a peer: for example `@prisma/client` names `prisma`, so the Prisma CLI tree (including `elkjs`, `mysql2`, `postgres` and `lodash` from Prisma Studio and its database drivers) is marked runtime even though `prisma` is a dev dependency in `package.json`.

## Licences

| Licence | Entries |
|---|---|
| MIT | 515 |
| Apache-2.0 | 59 |
| ISC | 38 |
| MPL-2.0 | 14 |
| LGPL-3.0-or-later (alone or combined with Apache-2.0 / MIT) | 14 |
| BSD-2-Clause | 8 |
| BSD-3-Clause | 4 |
| BlueOak-1.0.0 | 3 |
| Unlicense | 2 |
| MIT and ISC | 1 |
| Python-2.0 | 1 |
| CC-BY-4.0 | 1 |
| EPL-2.0 | 1 |
| CC0-1.0 | 1 |
| 0BSD | 1 |

No GPL, AGPL, SSPL, BUSL, non-commercial or unlicensed package is in the tree.

### Licences flagged for the CG-07 decision (not decided here)

| Package(s) | Licence | Scope and how it arrives | Why flagged |
|---|---|---|---|
| `axe-core` 4.14.1, `@axe-core/playwright` 4.14.1 | MPL-2.0 | Dev only, accessibility tests (`@axe-core/playwright` is a direct dev dependency in PLAN). Not in the built app. | File-level copyleft: changes to MPL files that are distributed must be published under MPL. No CommentGuard file is MPL-licensed or modified. |
| `lightningcss` 1.33.0 and 11 platform binaries | MPL-2.0 | Dev only, via `vitest`. | Same as above. Not shipped. |
| `@img/sharp-libvips-*` 1.3.5 and `@img/sharp-*` (Windows, wasm) 0.35.6 | LGPL-3.0-or-later (some combined with Apache-2.0 / MIT) | Runtime optional, via `next` → `sharp`. Installs the libvips native library for the host. CommentGuard does not use `next/image`, so it is installed but not exercised. | Weak copyleft on a native library. Relevant if the client ships a container or server image that contains it (notice and relinking terms). |
| `elkjs` 0.11.1 | EPL-2.0 | Via the Prisma CLI (`@prisma/studio-core`); marked runtime only through the peer link described above. | Weak copyleft. Used by Prisma Studio, not by the app. |
| `caniuse-lite` 1.0.30001830 | CC-BY-4.0 | Via `next` and `eslint-config-next` (browser support data). | Data licence that requires attribution. |
| `argparse` 2.0.1 | Python-2.0 | Dev only, via `eslint`. | Permissive, but not a common OSS licence; listed for completeness. |

## Install scripts

| Package | Script | What it runs | Network |
|---|---|---|---|
| `prisma` 7.10.1 | `preinstall` | `node scripts/preinstall-entry.js` → `preinstall/index.js`: checks the environment and prints a message; no network or file-download code found. | None found. |
| `@prisma/engines` 7.10.1 | `postinstall` | `node scripts/postinstall.js` → `dist/scripts/postinstall.js`: downloads the Prisma schema-engine binary for the host. | **Yes: `https://binaries.prisma.sh`** (the host can be changed with `PRISMA_ENGINES_MIRROR`, and a local binary path can be given with `PRISMA_SCHEMA_ENGINE_BINARY`). Install time only, not app runtime. |
| `esbuild` (via `tsx` and `vite`) | `postinstall` | `node install.js`: checks for the platform binary package and, if missing, fetches it. | Only `https://registry.npmjs.org/` as a fallback. |
| `fsevents` 2.3.3 | native build | macOS-only optional package (`"os": ["darwin"]`); not installed on Linux. | None on Linux. |

## Telemetry in build tools

No analytics, error-tracking, Meta or other social-platform SDK is in the tree (a search of `package-lock.json` for Sentry, Segment, Mixpanel, PostHog, Datadog and Facebook found nothing). Two build tools phone home at build or CLI time. The running app does not.

- Next.js sends anonymous build telemetry to `telemetry.nextjs.org`. Turn it off with `NEXT_TELEMETRY_DISABLED=1`.
- The Prisma CLI makes "checkpoint" calls to `checkpoint.prisma.io`. Turn them off with `CHECKPOINT_DISABLE=1`.

Neither variable is set in `.github/workflows/ci.yml` today. Setting them is proposed in `ai-prompts/_state/SUPPLY-CHAIN-AUDIT.md` and needs approval, because the workflow is a protected file.

## CI actions

`.github/workflows/ci.yml` sets `permissions: contents: read` at workflow level. Both actions are pinned by full commit SHA: `actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1` (v7.0.1) and `actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce` (v7.2.0).

## Full register

"Pulled in by" names the direct dependencies whose tree contains the entry (first three, then a count). Registry page links go to `npmjs.com`; every resolved tarball is on `https://registry.npmjs.org/` with an integrity hash.

| # | Package | Version | Scope | Licence (SPDX) | In PLAN | Pulled in by | First published | Last published | This version published | Weekly downloads | Maintainers | Audit |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | [`@axe-core/playwright`](https://www.npmjs.com/package/@axe-core/playwright) | 4.14.1 | dev | MPL-2.0 | yes (direct) | — | 2021-06-02 | 2026-11-24 | 2026-11-24 | 29,812,032 | 5 | none |
| 2 | [`@babel/code-frame`](https://www.npmjs.com/package/@babel/code-frame) | 7.29.17 | dev | MIT | transitive | `eslint-config-next` | 2017-10-30 | 2026-12-02 | 2026-12-02 | 368,345,858 | 4 | none |
| 3 | [`@babel/compat-data`](https://www.npmjs.com/package/@babel/compat-data) | 7.29.17 | dev | MIT | transitive | `eslint-config-next` | 2020-01-12 | 2026-12-02 | 2026-12-02 | 264,219,065 | 4 | none |
| 4 | [`@babel/core`](https://www.npmjs.com/package/@babel/core) | 7.29.17 | dev | MIT | transitive | `eslint-config-next` | 2017-10-30 | 2026-12-02 | 2026-12-02 | 279,537,132 | 4 | none |
| 5 | [`@babel/generator`](https://www.npmjs.com/package/@babel/generator) | 7.29.17 | dev | MIT | transitive | `eslint-config-next` | 2017-10-30 | 2026-12-02 | 2026-12-02 | 336,291,053 | 4 | none |
| 6 | [`@babel/helper-compilation-targets`](https://www.npmjs.com/package/@babel/helper-compilation-targets) | 7.29.17 | dev | MIT | transitive | `eslint-config-next` | 2020-01-12 | 2026-12-02 | 2026-12-02 | 268,938,576 | 4 | none |
| 7 | [`@babel/helper-globals`](https://www.npmjs.com/package/@babel/helper-globals) | 7.29.17 | dev | MIT | transitive | `eslint-config-next` | 2025-07-02 | 2026-12-02 | 2026-12-02 | 262,293,445 | 4 | none |
| 8 | [`@babel/helper-module-imports`](https://www.npmjs.com/package/@babel/helper-module-imports) | 7.29.17 | dev | MIT | transitive | `eslint-config-next` | 2017-10-30 | 2026-12-02 | 2026-12-02 | 264,321,788 | 4 | none |
| 9 | [`@babel/helper-module-transforms`](https://www.npmjs.com/package/@babel/helper-module-transforms) | 7.29.17 | dev | MIT | transitive | `eslint-config-next` | 2017-10-30 | 2026-12-02 | 2026-12-02 | 263,378,796 | 4 | none |
| 10 | [`@babel/helper-string-parser`](https://www.npmjs.com/package/@babel/helper-string-parser) | 7.29.17 | dev | MIT | transitive | `@vitest/coverage-v8`, `eslint-config-next` | 2022-08-01 | 2026-12-02 | 2026-12-02 | 358,411,967 | 4 | none |
| 11 | [`@babel/helper-validator-identifier`](https://www.npmjs.com/package/@babel/helper-validator-identifier) | 7.29.17 | dev | MIT | transitive | `@vitest/coverage-v8`, `eslint-config-next` | 2020-03-20 | 2026-12-02 | 2026-12-02 | 385,664,477 | 4 | none |
| 12 | [`@babel/helper-validator-option`](https://www.npmjs.com/package/@babel/helper-validator-option) | 7.29.17 | dev | MIT | transitive | `eslint-config-next` | 2020-10-14 | 2026-12-02 | 2026-12-02 | 261,881,787 | 4 | none |
| 13 | [`@babel/helpers`](https://www.npmjs.com/package/@babel/helpers) | 7.29.17 | dev | MIT | transitive | `eslint-config-next` | 2017-10-30 | 2026-12-02 | 2026-12-02 | 271,085,993 | 4 | none |
| 14 | [`@babel/parser`](https://www.npmjs.com/package/@babel/parser) | 7.29.17 | dev | MIT | transitive | `@vitest/coverage-v8`, `eslint-config-next` | 2018-05-24 | 2026-12-02 | 2026-12-02 | 413,083,778 | 4 | none |
| 15 | [`@babel/template`](https://www.npmjs.com/package/@babel/template) | 7.29.17 | dev | MIT | transitive | `eslint-config-next` | 2017-10-30 | 2026-12-02 | 2026-12-02 | 295,567,540 | 4 | none |
| 16 | [`@babel/traverse`](https://www.npmjs.com/package/@babel/traverse) | 7.29.17 | dev | MIT | transitive | `eslint-config-next` | 2017-10-30 | 2026-12-02 | 2026-12-02 | 331,258,570 | 4 | none |
| 17 | [`@babel/types`](https://www.npmjs.com/package/@babel/types) | 7.29.17 | dev | MIT | transitive | `@vitest/coverage-v8`, `eslint-config-next` | 2017-10-30 | 2026-12-02 | 2026-12-02 | 417,859,043 | 4 | none |
| 18 | [`@bcoe/v8-coverage`](https://www.npmjs.com/package/@bcoe/v8-coverage) | 1.0.2 | dev | MIT | transitive | `@vitest/coverage-v8` | 2019-01-20 | 2025-01-15 | 2025-01-15 | 125,992,653 | 1 | none |
| 19 | [`@electric-sql/pglite`](https://www.npmjs.com/package/@electric-sql/pglite) | 0.4.3 | runtime | Apache-2.0 | transitive | `prisma` | 2024-02-22 | 2026-11-27 | 2026-04-02 | 44,378,580 | 4 | none |
| 20 | [`@electric-sql/pglite-socket`](https://www.npmjs.com/package/@electric-sql/pglite-socket) | 0.1.3 | runtime | Apache-2.0 | transitive | `prisma` | 2025-05-12 | 2026-11-27 | 2026-04-02 | 14,362,076 | 4 | none |
| 21 | [`@electric-sql/pglite-tools`](https://www.npmjs.com/package/@electric-sql/pglite-tools) | 0.3.3 | runtime | Apache-2.0 | transitive | `prisma` | 2024-11-26 | 2026-11-27 | 2026-04-02 | 16,597,194 | 4 | none |
| 22 | [`@emnapi/runtime`](https://www.npmjs.com/package/@emnapi/runtime) | 1.11.3 | runtime, optional | MIT | transitive | `next` | 2023-02-14 | 2026-11-27 | 2026-07-25 | 147,061,232 | 1 | none |
| 23 | [`@esbuild/aix-ppc64`](https://www.npmjs.com/package/@esbuild/aix-ppc64) | 0.28.2 | dev, optional | MIT | transitive | `tsx` | 2023-12-18 | 2026-08-08 | 2026-08-08 | 10,901,230 | 1 | none |
| 24 | [`@esbuild/android-arm`](https://www.npmjs.com/package/@esbuild/android-arm) | 0.28.2 | dev, optional | MIT | transitive | `tsx` | 2022-09-12 | 2026-08-08 | 2026-08-08 | 12,228,106 | 1 | none |
| 25 | [`@esbuild/android-arm64`](https://www.npmjs.com/package/@esbuild/android-arm64) | 0.28.2 | dev, optional | MIT | transitive | `tsx` | 2022-12-05 | 2026-08-08 | 2026-08-08 | 12,202,941 | 1 | none |
| 26 | [`@esbuild/android-x64`](https://www.npmjs.com/package/@esbuild/android-x64) | 0.28.2 | dev, optional | MIT | transitive | `tsx` | 2022-12-05 | 2026-08-08 | 2026-08-08 | 12,138,455 | 1 | none |
| 27 | [`@esbuild/darwin-arm64`](https://www.npmjs.com/package/@esbuild/darwin-arm64) | 0.28.2 | dev, optional | MIT | transitive | `tsx` | 2022-12-05 | 2026-08-08 | 2026-08-08 | 20,815,275 | 1 | none |
| 28 | [`@esbuild/darwin-x64`](https://www.npmjs.com/package/@esbuild/darwin-x64) | 0.28.2 | dev, optional | MIT | transitive | `tsx` | 2022-12-05 | 2026-08-08 | 2026-08-08 | 15,034,320 | 1 | none |
| 29 | [`@esbuild/freebsd-arm64`](https://www.npmjs.com/package/@esbuild/freebsd-arm64) | 0.28.2 | dev, optional | MIT | transitive | `tsx` | 2022-12-05 | 2026-08-08 | 2026-08-08 | 12,183,486 | 1 | none |
| 30 | [`@esbuild/freebsd-x64`](https://www.npmjs.com/package/@esbuild/freebsd-x64) | 0.28.2 | dev, optional | MIT | transitive | `tsx` | 2022-12-05 | 2026-08-08 | 2026-08-08 | 12,188,432 | 1 | none |
| 31 | [`@esbuild/linux-arm`](https://www.npmjs.com/package/@esbuild/linux-arm) | 0.28.2 | dev, optional | MIT | transitive | `tsx` | 2022-12-05 | 2026-08-08 | 2026-08-08 | 12,226,549 | 1 | none |
| 32 | [`@esbuild/linux-arm64`](https://www.npmjs.com/package/@esbuild/linux-arm64) | 0.28.2 | dev, optional | MIT | transitive | `tsx` | 2022-12-05 | 2026-08-08 | 2026-08-08 | 45,245,043 | 1 | none |
| 33 | [`@esbuild/linux-ia32`](https://www.npmjs.com/package/@esbuild/linux-ia32) | 0.28.2 | dev, optional | MIT | transitive | `tsx` | 2022-12-05 | 2026-08-08 | 2026-08-08 | 12,219,905 | 1 | none |
| 34 | [`@esbuild/linux-loong64`](https://www.npmjs.com/package/@esbuild/linux-loong64) | 0.28.2 | dev, optional | MIT | transitive | `tsx` | 2022-08-02 | 2026-08-08 | 2026-08-08 | 12,471,083 | 1 | none |
| 35 | [`@esbuild/linux-mips64el`](https://www.npmjs.com/package/@esbuild/linux-mips64el) | 0.28.2 | dev, optional | MIT | transitive | `tsx` | 2022-12-05 | 2026-08-08 | 2026-08-08 | 12,125,322 | 1 | none |
| 36 | [`@esbuild/linux-ppc64`](https://www.npmjs.com/package/@esbuild/linux-ppc64) | 0.28.2 | dev, optional | MIT | transitive | `tsx` | 2022-12-05 | 2026-08-08 | 2026-08-08 | 12,190,599 | 1 | none |
| 37 | [`@esbuild/linux-riscv64`](https://www.npmjs.com/package/@esbuild/linux-riscv64) | 0.28.2 | dev, optional | MIT | transitive | `tsx` | 2022-12-05 | 2026-08-08 | 2026-08-08 | 12,125,912 | 1 | none |
| 38 | [`@esbuild/linux-s390x`](https://www.npmjs.com/package/@esbuild/linux-s390x) | 0.28.2 | dev, optional | MIT | transitive | `tsx` | 2022-12-05 | 2026-08-08 | 2026-08-08 | 12,189,885 | 1 | none |
| 39 | [`@esbuild/linux-x64`](https://www.npmjs.com/package/@esbuild/linux-x64) | 0.28.2 | dev, optional | MIT | transitive | `tsx` | 2022-12-05 | 2026-08-08 | 2026-08-08 | 404,914,945 | 1 | none |
| 40 | [`@esbuild/netbsd-arm64`](https://www.npmjs.com/package/@esbuild/netbsd-arm64) | 0.28.2 | dev, optional | MIT | transitive | `tsx` | 2024-12-19 | 2026-08-08 | 2026-08-08 | 8,937,191 | 1 | none |
| 41 | [`@esbuild/netbsd-x64`](https://www.npmjs.com/package/@esbuild/netbsd-x64) | 0.28.2 | dev, optional | MIT | transitive | `tsx` | 2022-12-05 | 2026-08-08 | 2026-08-08 | 12,125,501 | 1 | none |
| 42 | [`@esbuild/openbsd-arm64`](https://www.npmjs.com/package/@esbuild/openbsd-arm64) | 0.28.2 | dev, optional | MIT | transitive | `tsx` | 2024-06-30 | 2026-08-08 | 2026-08-08 | 9,252,381 | 1 | none |
| 43 | [`@esbuild/openbsd-x64`](https://www.npmjs.com/package/@esbuild/openbsd-x64) | 0.28.2 | dev, optional | MIT | transitive | `tsx` | 2022-12-05 | 2026-08-08 | 2026-08-08 | 12,182,627 | 1 | none |
| 44 | [`@esbuild/openharmony-arm64`](https://www.npmjs.com/package/@esbuild/openharmony-arm64) | 0.28.2 | dev, optional | MIT | transitive | `tsx` | 2025-07-07 | 2026-08-08 | 2026-08-08 | 8,080,601 | 1 | none |
| 45 | [`@esbuild/sunos-x64`](https://www.npmjs.com/package/@esbuild/sunos-x64) | 0.28.2 | dev, optional | MIT | transitive | `tsx` | 2022-12-05 | 2026-08-08 | 2026-08-08 | 12,111,657 | 1 | none |
| 46 | [`@esbuild/win32-arm64`](https://www.npmjs.com/package/@esbuild/win32-arm64) | 0.28.2 | dev, optional | MIT | transitive | `tsx` | 2022-12-05 | 2026-08-08 | 2026-08-08 | 12,982,457 | 1 | none |
| 47 | [`@esbuild/win32-ia32`](https://www.npmjs.com/package/@esbuild/win32-ia32) | 0.28.2 | dev, optional | MIT | transitive | `tsx` | 2022-12-05 | 2026-08-08 | 2026-08-08 | 12,210,342 | 1 | none |
| 48 | [`@esbuild/win32-x64`](https://www.npmjs.com/package/@esbuild/win32-x64) | 0.28.2 | dev, optional | MIT | transitive | `tsx` | 2022-12-06 | 2026-08-08 | 2026-08-08 | 19,194,059 | 1 | none |
| 49 | [`@eslint-community/eslint-utils`](https://www.npmjs.com/package/@eslint-community/eslint-utils) | 4.10.1 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2022-11-20 | 2026-07-22 | 2026-07-22 | 216,207,017 | 2 | none |
| 50 | [`@eslint-community/eslint-utils`](https://www.npmjs.com/package/@eslint-community/eslint-utils) | 4.9.1 | dev | MIT | transitive | `eslint-config-next` | 2022-11-20 | 2026-07-22 | 2025-12-31 | 216,207,017 | 2 | none |
| 51 | [`@eslint-community/regexpp`](https://www.npmjs.com/package/@eslint-community/regexpp) | 4.12.4 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2022-11-28 | 2026-11-27 | 2026-11-27 | 198,686,524 | 2 | none |
| 52 | [`@eslint/config-array`](https://www.npmjs.com/package/@eslint/config-array) | 0.21.2 | dev | Apache-2.0 | transitive | `eslint`, `eslint-config-next` | 2024-05-30 | 2026-11-27 | 2026-03-06 | 166,727,805 | 2 | none |
| 53 | [`@eslint/config-helpers`](https://www.npmjs.com/package/@eslint/config-helpers) | 0.4.2 | dev | Apache-2.0 | transitive | `eslint`, `eslint-config-next` | 2025-03-06 | 2026-07-21 | 2025-10-29 | 164,077,958 | 2 | none |
| 54 | [`@eslint/core`](https://www.npmjs.com/package/@eslint/core) | 0.17.0 | dev | Apache-2.0 | transitive | `eslint`, `eslint-config-next` | 2024-06-26 | 2026-04-08 | 2025-10-29 | 180,573,272 | 2 | none |
| 55 | [`@eslint/eslintrc`](https://www.npmjs.com/package/@eslint/eslintrc) | 3.3.7 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2020-08-24 | 2026-09-01 | 2026-09-01 | 154,452,120 | 2 | none |
| 56 | [`@eslint/js`](https://www.npmjs.com/package/@eslint/js) | 9.39.5 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2023-01-31 | 2026-07-10 | 2026-07-10 | 184,961,519 | 2 | none |
| 57 | [`@eslint/object-schema`](https://www.npmjs.com/package/@eslint/object-schema) | 2.1.7 | dev | Apache-2.0 | transitive | `eslint`, `eslint-config-next` | 2024-05-30 | 2026-04-08 | 2025-10-17 | 163,468,824 | 2 | none |
| 58 | [`@eslint/plugin-kit`](https://www.npmjs.com/package/@eslint/plugin-kit) | 0.4.1 | dev | Apache-2.0 | transitive | `eslint`, `eslint-config-next` | 2024-08-27 | 2026-09-03 | 2025-10-29 | 168,088,741 | 2 | none |
| 59 | [`@humanfs/core`](https://www.npmjs.com/package/@humanfs/core) | 0.19.2 | dev | Apache-2.0 | transitive | `eslint`, `eslint-config-next` | 2024-01-30 | 2026-09-10 | 2026-04-17 | 162,668,150 | 1 | none |
| 60 | [`@humanfs/node`](https://www.npmjs.com/package/@humanfs/node) | 0.16.8 | dev | Apache-2.0 | transitive | `eslint`, `eslint-config-next` | 2024-01-30 | 2026-09-10 | 2026-04-17 | 162,872,440 | 1 | none |
| 61 | [`@humanfs/types`](https://www.npmjs.com/package/@humanfs/types) | 0.15.0 | dev | Apache-2.0 | transitive | `eslint`, `eslint-config-next` | 2024-01-30 | 2026-09-10 | 2024-09-09 | 130,544,461 | 1 | none |
| 62 | [`@humanwhocodes/module-importer`](https://www.npmjs.com/package/@humanwhocodes/module-importer) | 1.0.1 | dev | Apache-2.0 | transitive | `eslint`, `eslint-config-next` | 2022-08-17 | 2022-08-18 | 2022-08-18 | 185,289,935 | 1 | none |
| 63 | [`@humanwhocodes/retry`](https://www.npmjs.com/package/@humanwhocodes/retry) | 0.4.3 | dev | Apache-2.0 | transitive | `eslint`, `eslint-config-next` | 2024-01-17 | 2025-05-07 | 2025-05-07 | 166,945,565 | 1 | none |
| 64 | [`@img/colour`](https://www.npmjs.com/package/@img/colour) | 1.1.0 | runtime, optional | MIT | transitive | `next` | 2025-09-09 | 2026-03-01 | 2026-03-01 | 146,473,591 | 1 | none |
| 65 | [`@img/sharp-darwin-arm64`](https://www.npmjs.com/package/@img/sharp-darwin-arm64) | 0.35.6 | runtime, optional | Apache-2.0 | transitive | `next` | 2023-10-13 | 2026-11-28 | 2026-11-28 | 7,434,729 | 1 | none |
| 66 | [`@img/sharp-darwin-x64`](https://www.npmjs.com/package/@img/sharp-darwin-x64) | 0.35.6 | runtime, optional | Apache-2.0 | transitive | `next` | 2023-10-13 | 2026-11-28 | 2026-11-28 | 4,737,887 | 1 | none |
| 67 | [`@img/sharp-freebsd-wasm32`](https://www.npmjs.com/package/@img/sharp-freebsd-wasm32) | 0.35.6 | runtime, optional | Apache-2.0 | transitive | `next` | 2026-04-04 | 2026-11-28 | 2026-11-28 | 2,158,765 | 1 | none |
| 68 | [`@img/sharp-libvips-darwin-arm64`](https://www.npmjs.com/package/@img/sharp-libvips-darwin-arm64) | 1.3.5 | runtime, optional | LGPL-3.0-or-later | transitive | `next` | 2023-10-12 | 2026-12-05 | 2026-11-28 | 7,506,207 | 1 | none |
| 69 | [`@img/sharp-libvips-darwin-x64`](https://www.npmjs.com/package/@img/sharp-libvips-darwin-x64) | 1.3.5 | runtime, optional | LGPL-3.0-or-later | transitive | `next` | 2023-10-12 | 2026-12-05 | 2026-11-28 | 4,783,627 | 1 | none |
| 70 | [`@img/sharp-libvips-linux-arm`](https://www.npmjs.com/package/@img/sharp-libvips-linux-arm) | 1.3.5 | runtime, optional | LGPL-3.0-or-later | transitive | `next` | 2023-10-12 | 2026-11-28 | 2026-11-28 | 3,681,646 | 1 | none |
| 71 | [`@img/sharp-libvips-linux-arm64`](https://www.npmjs.com/package/@img/sharp-libvips-linux-arm64) | 1.3.5 | runtime, optional | LGPL-3.0-or-later | transitive | `next` | 2023-10-12 | 2026-12-05 | 2026-11-28 | 15,484,552 | 1 | none |
| 72 | [`@img/sharp-libvips-linux-ppc64`](https://www.npmjs.com/package/@img/sharp-libvips-linux-ppc64) | 1.3.5 | runtime, optional | LGPL-3.0-or-later | transitive | `next` | 2024-08-12 | 2026-12-05 | 2026-11-28 | 3,307,557 | 1 | none |
| 73 | [`@img/sharp-libvips-linux-riscv64`](https://www.npmjs.com/package/@img/sharp-libvips-linux-riscv64) | 1.3.5 | runtime, optional | LGPL-3.0-or-later | transitive | `next` | 2025-06-12 | 2026-12-05 | 2026-11-28 | 3,133,850 | 1 | none |
| 74 | [`@img/sharp-libvips-linux-s390x`](https://www.npmjs.com/package/@img/sharp-libvips-linux-s390x) | 1.3.5 | runtime, optional | LGPL-3.0-or-later | transitive | `next` | 2023-10-19 | 2026-12-05 | 2026-11-28 | 3,654,141 | 1 | none |
| 75 | [`@img/sharp-libvips-linux-x64`](https://www.npmjs.com/package/@img/sharp-libvips-linux-x64) | 1.3.5 | runtime, optional | LGPL-3.0-or-later | transitive | `next` | 2023-10-12 | 2026-12-05 | 2026-11-28 | 151,062,538 | 1 | none |
| 76 | [`@img/sharp-libvips-linuxmusl-arm64`](https://www.npmjs.com/package/@img/sharp-libvips-linuxmusl-arm64) | 1.3.5 | runtime, optional | LGPL-3.0-or-later | transitive | `next` | 2023-10-12 | 2026-12-05 | 2026-11-28 | 8,737,316 | 1 | none |
| 77 | [`@img/sharp-libvips-linuxmusl-x64`](https://www.npmjs.com/package/@img/sharp-libvips-linuxmusl-x64) | 1.3.5 | runtime, optional | LGPL-3.0-or-later | transitive | `next` | 2023-10-12 | 2026-12-05 | 2026-11-28 | 80,082,680 | 1 | none |
| 78 | [`@img/sharp-linux-arm`](https://www.npmjs.com/package/@img/sharp-linux-arm) | 0.35.6 | runtime, optional | Apache-2.0 | transitive | `next` | 2023-10-13 | 2026-11-28 | 2026-11-28 | 3,641,326 | 1 | none |
| 79 | [`@img/sharp-linux-arm64`](https://www.npmjs.com/package/@img/sharp-linux-arm64) | 0.35.6 | runtime, optional | Apache-2.0 | transitive | `next` | 2023-10-13 | 2026-11-28 | 2026-11-28 | 15,436,362 | 1 | none |
| 80 | [`@img/sharp-linux-ppc64`](https://www.npmjs.com/package/@img/sharp-linux-ppc64) | 0.35.6 | runtime, optional | Apache-2.0 | transitive | `next` | 2025-03-16 | 2026-11-28 | 2026-11-28 | 3,227,897 | 1 | none |
| 81 | [`@img/sharp-linux-riscv64`](https://www.npmjs.com/package/@img/sharp-linux-riscv64) | 0.35.6 | runtime, optional | Apache-2.0 | transitive | `next` | 2025-11-05 | 2026-11-28 | 2026-11-28 | 3,102,302 | 1 | none |
| 82 | [`@img/sharp-linux-s390x`](https://www.npmjs.com/package/@img/sharp-linux-s390x) | 0.35.6 | runtime, optional | Apache-2.0 | transitive | `next` | 2023-11-04 | 2026-11-28 | 2026-11-28 | 3,614,123 | 1 | none |
| 83 | [`@img/sharp-linux-x64`](https://www.npmjs.com/package/@img/sharp-linux-x64) | 0.35.6 | runtime, optional | Apache-2.0 | transitive | `next` | 2023-10-13 | 2026-11-28 | 2026-11-28 | 150,720,414 | 1 | none |
| 84 | [`@img/sharp-linuxmusl-arm64`](https://www.npmjs.com/package/@img/sharp-linuxmusl-arm64) | 0.35.6 | runtime, optional | Apache-2.0 | transitive | `next` | 2023-10-13 | 2026-11-28 | 2026-11-28 | 8,690,722 | 1 | none |
| 85 | [`@img/sharp-linuxmusl-x64`](https://www.npmjs.com/package/@img/sharp-linuxmusl-x64) | 0.35.6 | runtime, optional | Apache-2.0 | transitive | `next` | 2023-10-13 | 2026-11-28 | 2026-11-28 | 79,845,822 | 1 | none |
| 86 | [`@img/sharp-wasm32`](https://www.npmjs.com/package/@img/sharp-wasm32) | 0.35.6 | runtime, optional | Apache-2.0 AND LGPL-3.0-or-later AND MIT | transitive | `next` | 2023-11-10 | 2026-11-28 | 2026-11-28 | 45,535,614 | 1 | none |
| 87 | [`@img/sharp-webcontainers-wasm32`](https://www.npmjs.com/package/@img/sharp-webcontainers-wasm32) | 0.35.6 | runtime, optional | Apache-2.0 | transitive | `next` | 2026-04-04 | 2026-11-28 | 2026-11-28 | 2,267,640 | 1 | none |
| 88 | [`@img/sharp-win32-arm64`](https://www.npmjs.com/package/@img/sharp-win32-arm64) | 0.35.6 | runtime, optional | Apache-2.0 AND LGPL-3.0-or-later | transitive | `next` | 2025-05-14 | 2026-11-28 | 2026-11-28 | 3,641,458 | 1 | none |
| 89 | [`@img/sharp-win32-ia32`](https://www.npmjs.com/package/@img/sharp-win32-ia32) | 0.35.6 | runtime, optional | Apache-2.0 AND LGPL-3.0-or-later | transitive | `next` | 2023-10-13 | 2026-11-28 | 2026-11-28 | 3,627,230 | 1 | none |
| 90 | [`@img/sharp-win32-x64`](https://www.npmjs.com/package/@img/sharp-win32-x64) | 0.35.6 | runtime, optional | Apache-2.0 AND LGPL-3.0-or-later | transitive | `next` | 2023-10-13 | 2026-11-28 | 2026-11-28 | 6,768,260 | 1 | none |
| 91 | [`@isaacs/nonrecursive-glob-match`](https://www.npmjs.com/package/@isaacs/nonrecursive-glob-match) | 1.1.0 | dev | BlueOak-1.0.0 | transitive | `eslint-config-next` | 2026-10-26 | 2026-11-05 | 2026-11-05 | 96,715,244 | 1 | none |
| 92 | [`@jridgewell/gen-mapping`](https://www.npmjs.com/package/@jridgewell/gen-mapping) | 0.3.13 | dev | MIT | transitive | `eslint-config-next` | 2022-04-27 | 2026-05-18 | 2025-08-12 | 308,804,341 | 1 | none |
| 93 | [`@jridgewell/remapping`](https://www.npmjs.com/package/@jridgewell/remapping) | 2.3.5 | dev | MIT | transitive | `eslint-config-next` | 2025-06-29 | 2025-08-12 | 2025-08-12 | 233,454,109 | 1 | none |
| 94 | [`@jridgewell/resolve-uri`](https://www.npmjs.com/package/@jridgewell/resolve-uri) | 3.1.3 | dev | MIT | transitive | `@vitest/coverage-v8`, `eslint-config-next`, `vitest` | 2019-07-14 | 2026-11-13 | 2026-11-13 | 324,186,797 | 1 | none |
| 95 | [`@jridgewell/sourcemap-codec`](https://www.npmjs.com/package/@jridgewell/sourcemap-codec) | 1.6.0 | dev | MIT | transitive | `@vitest/coverage-v8`, `eslint-config-next`, `vitest` | 2022-02-05 | 2026-08-28 | 2026-08-28 | 371,044,825 | 1 | none |
| 96 | [`@jridgewell/trace-mapping`](https://www.npmjs.com/package/@jridgewell/trace-mapping) | 0.3.31 | dev | MIT | transitive | `@vitest/coverage-v8`, `eslint-config-next`, `vitest` | 2022-01-18 | 2025-09-10 | 2025-09-10 | 401,811,892 | 1 | none |
| 97 | [`@next/env`](https://www.npmjs.com/package/@next/env) | 16.5.0 | runtime | MIT | transitive | `next` | 2020-09-25 | 2026-12-04 | 2026-12-02 | 99,320,196 | 2 | none |
| 98 | [`@next/eslint-plugin-next`](https://www.npmjs.com/package/@next/eslint-plugin-next) | 16.5.0 | dev | MIT | transitive | `eslint-config-next` | 2020-05-07 | 2026-12-04 | 2026-12-02 | 51,506,920 | 2 | none |
| 99 | [`@next/safe-image-optimization`](https://www.npmjs.com/package/@next/safe-image-optimization) | 0.0.5 | runtime | MIT | transitive | `next` | 2026-10-30 | 2026-11-30 | 2026-11-30 | 1,740,230 | 2 | none |
| 100 | [`@next/safe-image-optimization-darwin-arm64`](https://www.npmjs.com/package/@next/safe-image-optimization-darwin-arm64) | 0.0.5 | runtime, optional | MIT | transitive | `next` | 2026-10-30 | 2026-11-30 | 2026-11-30 | 103,639 | 2 | none |
| 101 | [`@next/safe-image-optimization-darwin-x64`](https://www.npmjs.com/package/@next/safe-image-optimization-darwin-x64) | 0.0.5 | runtime, optional | MIT | transitive | `next` | 2026-10-30 | 2026-11-30 | 2026-11-30 | 27,343 | 2 | none |
| 102 | [`@next/safe-image-optimization-freebsd-wasm`](https://www.npmjs.com/package/@next/safe-image-optimization-freebsd-wasm) | 0.0.5 | runtime, optional | MIT | transitive | `next` | 2026-11-16 | 2026-11-30 | 2026-11-30 | 20,379 | 2 | none |
| 103 | [`@next/safe-image-optimization-linux-arm64-gnu`](https://www.npmjs.com/package/@next/safe-image-optimization-linux-arm64-gnu) | 0.0.5 | runtime, optional | MIT | transitive | `next` | 2026-10-30 | 2026-11-30 | 2026-11-30 | 247,103 | 2 | none |
| 104 | [`@next/safe-image-optimization-linux-arm64-musl`](https://www.npmjs.com/package/@next/safe-image-optimization-linux-arm64-musl) | 0.0.5 | runtime, optional | MIT | transitive | `next` | 2026-10-30 | 2026-11-30 | 2026-11-30 | 64,986 | 2 | none |
| 105 | [`@next/safe-image-optimization-linux-riscv64-gnu`](https://www.npmjs.com/package/@next/safe-image-optimization-linux-riscv64-gnu) | 0.0.5 | runtime, optional | MIT | transitive | `next` | 2026-10-30 | 2026-11-30 | 2026-11-30 | 21,101 | 2 | none |
| 106 | [`@next/safe-image-optimization-linux-x64-gnu`](https://www.npmjs.com/package/@next/safe-image-optimization-linux-x64-gnu) | 0.0.5 | runtime, optional | MIT | transitive | `next` | 2026-10-30 | 2026-11-30 | 2026-11-30 | 1,247,940 | 2 | none |
| 107 | [`@next/safe-image-optimization-linux-x64-musl`](https://www.npmjs.com/package/@next/safe-image-optimization-linux-x64-musl) | 0.0.5 | runtime, optional | MIT | transitive | `next` | 2026-10-30 | 2026-11-30 | 2026-11-30 | 417,791 | 2 | none |
| 108 | [`@next/safe-image-optimization-webcontainers-wasm`](https://www.npmjs.com/package/@next/safe-image-optimization-webcontainers-wasm) | 0.0.5 | runtime, optional | MIT | transitive | `next` | 2026-11-16 | 2026-11-30 | 2026-11-30 | 20,454 | 2 | none |
| 109 | [`@next/safe-image-optimization-win32-arm64-msvc`](https://www.npmjs.com/package/@next/safe-image-optimization-win32-arm64-msvc) | 0.0.5 | runtime, optional | MIT | transitive | `next` | 2026-10-30 | 2026-11-30 | 2026-11-30 | 33,156 | 2 | none |
| 110 | [`@next/safe-image-optimization-win32-x64-msvc`](https://www.npmjs.com/package/@next/safe-image-optimization-win32-x64-msvc) | 0.0.5 | runtime, optional | MIT | transitive | `next` | 2026-10-30 | 2026-11-30 | 2026-11-30 | 142,765 | 2 | none |
| 111 | [`@next/swc-darwin-arm64`](https://www.npmjs.com/package/@next/swc-darwin-arm64) | 16.5.0 | runtime, optional | MIT | transitive | `next` | 2021-08-13 | 2026-12-04 | 2026-12-02 | 4,673,795 | 2 | none |
| 112 | [`@next/swc-darwin-x64`](https://www.npmjs.com/package/@next/swc-darwin-x64) | 16.5.0 | runtime, optional | MIT | transitive | `next` | 2021-08-13 | 2026-12-04 | 2026-12-02 | 3,388,665 | 2 | none |
| 113 | [`@next/swc-linux-arm64-gnu`](https://www.npmjs.com/package/@next/swc-linux-arm64-gnu) | 16.5.0 | runtime, optional | MIT | transitive | `next` | 2021-10-26 | 2026-12-04 | 2026-12-02 | 8,688,772 | 2 | none |
| 114 | [`@next/swc-linux-arm64-musl`](https://www.npmjs.com/package/@next/swc-linux-arm64-musl) | 16.5.0 | runtime, optional | MIT | transitive | `next` | 2021-10-26 | 2026-12-04 | 2026-12-02 | 5,249,655 | 2 | none |
| 115 | [`@next/swc-linux-x64-gnu`](https://www.npmjs.com/package/@next/swc-linux-x64-gnu) | 16.5.0 | runtime, optional | MIT | transitive | `next` | 2021-08-13 | 2026-12-04 | 2026-12-02 | 78,602,534 | 2 | none |
| 116 | [`@next/swc-linux-x64-musl`](https://www.npmjs.com/package/@next/swc-linux-x64-musl) | 16.5.0 | runtime, optional | MIT | transitive | `next` | 2021-10-26 | 2026-12-04 | 2026-12-02 | 40,453,086 | 2 | none |
| 117 | [`@next/swc-win32-arm64-msvc`](https://www.npmjs.com/package/@next/swc-win32-arm64-msvc) | 16.5.0 | runtime, optional | MIT | transitive | `next` | 2021-10-26 | 2026-12-04 | 2026-12-02 | 3,057,254 | 2 | none |
| 118 | [`@next/swc-win32-x64-msvc`](https://www.npmjs.com/package/@next/swc-win32-x64-msvc) | 16.5.0 | runtime, optional | MIT | transitive | `next` | 2021-08-13 | 2026-12-04 | 2026-12-02 | 4,089,544 | 2 | none |
| 119 | [`@node-rs/argon2`](https://www.npmjs.com/package/@node-rs/argon2) | 2.2.2 | runtime | MIT | yes (direct) | — | 2021-12-29 | 2026-10-06 | 2026-10-06 | 3,369,908 | 1 | none |
| 120 | [`@node-rs/argon2-android-arm-eabi`](https://www.npmjs.com/package/@node-rs/argon2-android-arm-eabi) | 2.2.2 | runtime, optional | MIT | transitive | `@node-rs/argon2` | 2021-12-29 | 2026-10-06 | 2026-10-06 | 20,306 | 1 | none |
| 121 | [`@node-rs/argon2-android-arm64`](https://www.npmjs.com/package/@node-rs/argon2-android-arm64) | 2.2.2 | runtime, optional | MIT | transitive | `@node-rs/argon2` | 2021-12-29 | 2026-10-06 | 2026-10-06 | 20,296 | 1 | none |
| 122 | [`@node-rs/argon2-darwin-arm64`](https://www.npmjs.com/package/@node-rs/argon2-darwin-arm64) | 2.2.2 | runtime, optional | MIT | transitive | `@node-rs/argon2` | 2021-12-29 | 2026-10-06 | 2026-10-06 | 60,151 | 1 | none |
| 123 | [`@node-rs/argon2-darwin-x64`](https://www.npmjs.com/package/@node-rs/argon2-darwin-x64) | 2.2.2 | runtime, optional | MIT | transitive | `@node-rs/argon2` | 2021-12-29 | 2026-10-06 | 2026-10-06 | 28,000 | 1 | none |
| 124 | [`@node-rs/argon2-freebsd-x64`](https://www.npmjs.com/package/@node-rs/argon2-freebsd-x64) | 2.2.2 | runtime, optional | MIT | transitive | `@node-rs/argon2` | 2021-12-29 | 2026-10-06 | 2026-10-06 | 20,261 | 1 | none |
| 125 | [`@node-rs/argon2-linux-arm-gnueabihf`](https://www.npmjs.com/package/@node-rs/argon2-linux-arm-gnueabihf) | 2.2.2 | runtime, optional | MIT | transitive | `@node-rs/argon2` | 2021-12-29 | 2026-10-06 | 2026-10-06 | 20,757 | 1 | none |
| 126 | [`@node-rs/argon2-linux-arm64-gnu`](https://www.npmjs.com/package/@node-rs/argon2-linux-arm64-gnu) | 2.2.2 | runtime, optional | MIT | transitive | `@node-rs/argon2` | 2021-12-29 | 2026-10-06 | 2026-10-06 | 433,231 | 1 | none |
| 127 | [`@node-rs/argon2-linux-arm64-musl`](https://www.npmjs.com/package/@node-rs/argon2-linux-arm64-musl) | 2.2.2 | runtime, optional | MIT | transitive | `@node-rs/argon2` | 2021-12-29 | 2026-10-06 | 2026-10-06 | 163,728 | 1 | none |
| 128 | [`@node-rs/argon2-linux-x64-gnu`](https://www.npmjs.com/package/@node-rs/argon2-linux-x64-gnu) | 2.2.2 | runtime, optional | MIT | transitive | `@node-rs/argon2` | 2021-12-29 | 2026-10-06 | 2026-10-06 | 2,667,117 | 1 | none |
| 129 | [`@node-rs/argon2-linux-x64-musl`](https://www.npmjs.com/package/@node-rs/argon2-linux-x64-musl) | 2.2.2 | runtime, optional | MIT | transitive | `@node-rs/argon2` | 2021-12-29 | 2026-10-06 | 2026-10-06 | 1,631,606 | 1 | none |
| 130 | [`@node-rs/argon2-win32-arm64-msvc`](https://www.npmjs.com/package/@node-rs/argon2-win32-arm64-msvc) | 2.2.2 | runtime, optional | MIT | transitive | `@node-rs/argon2` | 2021-12-29 | 2026-10-06 | 2026-10-06 | 21,574 | 1 | none |
| 131 | [`@node-rs/argon2-win32-ia32-msvc`](https://www.npmjs.com/package/@node-rs/argon2-win32-ia32-msvc) | 2.2.2 | runtime, optional | MIT | transitive | `@node-rs/argon2` | 2021-12-29 | 2026-10-06 | 2026-10-06 | 20,281 | 1 | none |
| 132 | [`@node-rs/argon2-win32-x64-msvc`](https://www.npmjs.com/package/@node-rs/argon2-win32-x64-msvc) | 2.2.2 | runtime, optional | MIT | transitive | `@node-rs/argon2` | 2021-12-29 | 2026-10-06 | 2026-10-06 | 55,463 | 1 | none |
| 133 | [`@nodelib/fs.scandir`](https://www.npmjs.com/package/@nodelib/fs.scandir) | 2.1.5 | dev | MIT | transitive | `eslint-config-next` | 2018-05-14 | 2024-12-01 | 2021-06-04 | 173,829,988 | 1 | none |
| 134 | [`@nodelib/fs.stat`](https://www.npmjs.com/package/@nodelib/fs.stat) | 2.0.5 | dev | MIT | transitive | `eslint-config-next` | 2018-05-07 | 2024-12-01 | 2021-06-04 | 176,734,029 | 1 | none |
| 135 | [`@nodelib/fs.walk`](https://www.npmjs.com/package/@nodelib/fs.walk) | 1.2.8 | dev | MIT | transitive | `eslint-config-next` | 2019-05-12 | 2024-12-01 | 2021-07-08 | 173,895,710 | 1 | none |
| 136 | [`@nolyfill/is-core-module`](https://www.npmjs.com/package/@nolyfill/is-core-module) | 1.0.39 | dev | MIT | transitive | `eslint-config-next` | 2024-06-26 | 2024-07-22 | 2024-07-22 | 47,658,834 | 1 | none |
| 137 | [`@oxc-project/types`](https://www.npmjs.com/package/@oxc-project/types) | 0.160.0 | dev | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2024-10-25 | 2026-11-30 | 2026-11-23 | 324,106,495 | 1 | none |
| 138 | [`@playwright/test`](https://www.npmjs.com/package/@playwright/test) | 1.65.2 | runtime | Apache-2.0 | yes (direct) | — | 2020-09-24 | 2026-12-05 | 2026-12-01 | 144,167,434 | 5 | none |
| 139 | [`@prisma/adapter-pg`](https://www.npmjs.com/package/@prisma/adapter-pg) | 7.10.1 | runtime | Apache-2.0 | yes (direct) | — | 2023-09-20 | 2026-12-01 | 2026-10-15 | 11,064,985 | 4 | none |
| 140 | [`@prisma/client`](https://www.npmjs.com/package/@prisma/client) | 7.10.1 | runtime | Apache-2.0 | yes (direct) | — | 2020-01-15 | 2026-12-01 | 2026-10-15 | 25,047,466 | 4 | none |
| 141 | [`@prisma/client-runtime-utils`](https://www.npmjs.com/package/@prisma/client-runtime-utils) | 7.10.1 | runtime | Apache-2.0 | transitive | `@prisma/client` | 2025-10-06 | 2026-12-01 | 2026-10-15 | 11,744,568 | 4 | none |
| 142 | [`@prisma/config`](https://www.npmjs.com/package/@prisma/config) | 7.10.1 | runtime | Apache-2.0 | transitive | `prisma` | 2025-02-11 | 2026-12-01 | 2026-10-15 | 22,704,857 | 4 | none |
| 143 | [`@prisma/debug`](https://www.npmjs.com/package/@prisma/debug) | 7.10.1 | runtime | Apache-2.0 | transitive | `@prisma/adapter-pg`, `prisma` | 2020-05-13 | 2026-12-01 | 2026-10-15 | 41,169,727 | 4 | none |
| 144 | [`@prisma/debug`](https://www.npmjs.com/package/@prisma/debug) | 7.2.0 | runtime | Apache-2.0 | transitive | `prisma` | 2020-05-13 | 2026-12-01 | 2025-12-17 | 41,169,727 | 4 | none |
| 145 | [`@prisma/dev`](https://www.npmjs.com/package/@prisma/dev) | 0.24.17 | runtime | ISC | transitive | `prisma` | 2025-05-06 | 2026-12-02 | 2026-07-27 | 12,392,003 | 4 | none |
| 146 | [`@prisma/driver-adapter-utils`](https://www.npmjs.com/package/@prisma/driver-adapter-utils) | 7.10.1 | runtime | Apache-2.0 | transitive | `@prisma/adapter-pg` | 2023-09-20 | 2026-12-01 | 2026-10-15 | 13,420,129 | 4 | none |
| 147 | [`@prisma/engines`](https://www.npmjs.com/package/@prisma/engines) | 7.10.1 | runtime | Apache-2.0 | transitive | `prisma` | 2020-10-15 | 2026-12-01 | 2026-10-15 | 26,895,892 | 4 | none |
| 148 | [`@prisma/engines-version`](https://www.npmjs.com/package/@prisma/engines-version) | 8.1.0-1.d1b3f377ca835d73fd50954a5e22128b9ebdd6b8 | runtime | Apache-2.0 | transitive | `prisma` | 2020-10-15 | 2026-09-01 | 2026-09-01 | 25,869,811 | 4 | none |
| 149 | [`@prisma/fetch-engine`](https://www.npmjs.com/package/@prisma/fetch-engine) | 7.10.1 | runtime | Apache-2.0 | transitive | `prisma` | 2019-05-13 | 2026-12-01 | 2026-10-15 | 26,158,605 | 4 | none |
| 150 | [`@prisma/get-platform`](https://www.npmjs.com/package/@prisma/get-platform) | 7.10.1 | runtime | Apache-2.0 | transitive | `prisma` | 2019-07-24 | 2026-12-01 | 2026-10-15 | 42,095,739 | 4 | none |
| 151 | [`@prisma/get-platform`](https://www.npmjs.com/package/@prisma/get-platform) | 7.10.1 | runtime | Apache-2.0 | transitive | `prisma` | 2019-07-24 | 2026-12-01 | 2026-10-15 | 42,095,739 | 4 | none |
| 152 | [`@prisma/get-platform`](https://www.npmjs.com/package/@prisma/get-platform) | 7.2.0 | runtime | Apache-2.0 | transitive | `prisma` | 2019-07-24 | 2026-12-01 | 2025-12-17 | 42,095,739 | 4 | none |
| 153 | [`@prisma/query-plan-executor`](https://www.npmjs.com/package/@prisma/query-plan-executor) | 7.2.0 | runtime | Apache-2.0 | transitive | `prisma` | 2025-08-28 | 2026-12-01 | 2025-12-17 | 12,110,562 | 4 | none |
| 154 | [`@prisma/streams-local`](https://www.npmjs.com/package/@prisma/streams-local) | 0.1.11 | runtime | Apache-2.0 | transitive | `prisma` | 2026-03-17 | 2026-06-12 | 2026-06-12 | 10,897,821 | 4 | none |
| 155 | [`@prisma/studio-core`](https://www.npmjs.com/package/@prisma/studio-core) | 0.33.0 | runtime | Apache-2.0 | transitive | `prisma` | 2025-03-14 | 2026-12-03 | 2026-07-14 | 11,880,446 | 4 | none |
| 156 | [`@radix-ui/primitive`](https://www.npmjs.com/package/@radix-ui/primitive) | 1.1.3 | runtime | MIT | transitive | `prisma` | 2021-03-03 | 2026-12-04 | 2025-08-13 | 160,845,524 | 4 | none |
| 157 | [`@radix-ui/react-compose-refs`](https://www.npmjs.com/package/@radix-ui/react-compose-refs) | 1.1.2 | runtime | MIT | transitive | `prisma` | 2021-03-03 | 2026-12-04 | 2025-04-08 | 191,434,245 | 4 | none |
| 158 | [`@radix-ui/react-primitive`](https://www.npmjs.com/package/@radix-ui/react-primitive) | 2.1.3 | runtime | MIT | transitive | `prisma` | 2021-01-22 | 2026-12-04 | 2025-05-20 | 220,661,477 | 4 | none |
| 159 | [`@radix-ui/react-slot`](https://www.npmjs.com/package/@radix-ui/react-slot) | 1.2.3 | runtime | MIT | transitive | `prisma` | 2021-01-29 | 2026-12-04 | 2025-05-20 | 240,746,368 | 4 | none |
| 160 | [`@radix-ui/react-toggle`](https://www.npmjs.com/package/@radix-ui/react-toggle) | 1.1.10 | runtime | MIT | transitive | `prisma` | 2021-03-22 | 2026-12-04 | 2025-08-13 | 70,820,715 | 4 | none |
| 161 | [`@radix-ui/react-use-controllable-state`](https://www.npmjs.com/package/@radix-ui/react-use-controllable-state) | 1.2.2 | runtime | MIT | transitive | `prisma` | 2021-03-03 | 2026-12-04 | 2025-04-18 | 151,987,765 | 4 | none |
| 162 | [`@radix-ui/react-use-effect-event`](https://www.npmjs.com/package/@radix-ui/react-use-effect-event) | 0.0.2 | runtime | MIT | transitive | `prisma` | 2025-04-13 | 2026-12-04 | 2025-04-18 | 127,294,820 | 4 | none |
| 163 | [`@radix-ui/react-use-layout-effect`](https://www.npmjs.com/package/@radix-ui/react-use-layout-effect) | 1.1.1 | runtime | MIT | transitive | `prisma` | 2021-03-03 | 2026-12-04 | 2025-04-08 | 155,203,891 | 4 | none |
| 164 | [`@rolldown/binding-android-arm-eabi`](https://www.npmjs.com/package/@rolldown/binding-android-arm-eabi) | 1.3.4 | dev, optional | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2024-03-24 | 2026-12-02 | 2026-11-26 | 2,299,880 | 4 | none |
| 165 | [`@rolldown/binding-android-arm64`](https://www.npmjs.com/package/@rolldown/binding-android-arm64) | 1.3.4 | dev, optional | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2024-03-24 | 2026-12-02 | 2026-11-26 | 3,650,187 | 4 | none |
| 166 | [`@rolldown/binding-darwin-arm64`](https://www.npmjs.com/package/@rolldown/binding-darwin-arm64) | 1.3.4 | dev, optional | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2024-03-24 | 2026-12-02 | 2026-11-26 | 8,268,619 | 4 | none |
| 167 | [`@rolldown/binding-darwin-x64`](https://www.npmjs.com/package/@rolldown/binding-darwin-x64) | 1.3.4 | dev, optional | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2024-03-24 | 2026-12-02 | 2026-11-26 | 5,019,863 | 4 | none |
| 168 | [`@rolldown/binding-freebsd-x64`](https://www.npmjs.com/package/@rolldown/binding-freebsd-x64) | 1.3.4 | dev, optional | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2024-03-24 | 2026-12-02 | 2026-11-26 | 3,645,684 | 4 | none |
| 169 | [`@rolldown/binding-linux-arm-gnueabihf`](https://www.npmjs.com/package/@rolldown/binding-linux-arm-gnueabihf) | 1.3.4 | dev, optional | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2024-03-24 | 2026-12-02 | 2026-11-26 | 3,653,049 | 4 | none |
| 170 | [`@rolldown/binding-linux-arm64-gnu`](https://www.npmjs.com/package/@rolldown/binding-linux-arm64-gnu) | 1.3.4 | dev, optional | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2024-03-24 | 2026-12-02 | 2026-11-26 | 18,944,342 | 4 | none |
| 171 | [`@rolldown/binding-linux-arm64-musl`](https://www.npmjs.com/package/@rolldown/binding-linux-arm64-musl) | 1.3.4 | dev, optional | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2024-03-24 | 2026-12-02 | 2026-11-26 | 9,765,528 | 4 | none |
| 172 | [`@rolldown/binding-linux-ppc64-gnu`](https://www.npmjs.com/package/@rolldown/binding-linux-ppc64-gnu) | 1.3.4 | dev, optional | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2026-02-28 | 2026-12-02 | 2026-11-26 | 3,337,742 | 4 | none |
| 173 | [`@rolldown/binding-linux-s390x-gnu`](https://www.npmjs.com/package/@rolldown/binding-linux-s390x-gnu) | 1.3.4 | dev, optional | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2026-02-28 | 2026-12-02 | 2026-11-26 | 3,336,391 | 4 | none |
| 174 | [`@rolldown/binding-linux-x64-gnu`](https://www.npmjs.com/package/@rolldown/binding-linux-x64-gnu) | 1.3.4 | dev, optional | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2024-03-24 | 2026-12-02 | 2026-11-26 | 166,761,503 | 4 | none |
| 175 | [`@rolldown/binding-linux-x64-musl`](https://www.npmjs.com/package/@rolldown/binding-linux-x64-musl) | 1.3.4 | dev, optional | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2024-03-24 | 2026-12-02 | 2026-11-26 | 80,174,740 | 4 | none |
| 176 | [`@rolldown/binding-openharmony-arm64`](https://www.npmjs.com/package/@rolldown/binding-openharmony-arm64) | 1.3.4 | dev, optional | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2025-08-10 | 2026-12-02 | 2026-11-26 | 3,567,445 | 4 | none |
| 177 | [`@rolldown/binding-wasm32-wasi`](https://www.npmjs.com/package/@rolldown/binding-wasm32-wasi) | 1.3.4 | dev, optional | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2024-04-16 | 2026-12-02 | 2026-11-26 | 6,476,362 | 4 | none |
| 178 | [`@rolldown/binding-win32-arm64-msvc`](https://www.npmjs.com/package/@rolldown/binding-win32-arm64-msvc) | 1.3.4 | dev, optional | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2024-03-24 | 2026-12-02 | 2026-11-26 | 4,000,564 | 4 | none |
| 179 | [`@rolldown/binding-win32-x64-msvc`](https://www.npmjs.com/package/@rolldown/binding-win32-x64-msvc) | 1.3.4 | dev, optional | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2024-03-24 | 2026-12-02 | 2026-11-26 | 7,714,423 | 4 | none |
| 180 | [`@rolldown/pluginutils`](https://www.npmjs.com/package/@rolldown/pluginutils) | 1.1.1 | dev | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2025-05-09 | 2026-11-13 | 2026-11-13 | 254,794,372 | 4 | none |
| 181 | [`@rtsao/scc`](https://www.npmjs.com/package/@rtsao/scc) | 1.1.0 | dev | MIT | transitive | `eslint-config-next` | 2019-04-15 | 2022-04-06 | 2022-04-06 | 69,029,488 | 1 | none |
| 182 | [`@standard-schema/spec`](https://www.npmjs.com/package/@standard-schema/spec) | 1.1.0 | runtime | MIT | transitive | `prisma` | 2024-09-27 | 2025-12-15 | 2025-12-15 | 201,993,341 | 2 | none |
| 183 | [`@swc/helpers`](https://www.npmjs.com/package/@swc/helpers) | 0.5.24 | runtime | Apache-2.0 | transitive | `next` | 2019-02-16 | 2026-11-04 | 2026-11-04 | 151,086,848 | 1 | none |
| 184 | [`@types/chai`](https://www.npmjs.com/package/@types/chai) | 5.2.3 | dev | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2016-05-17 | 2025-10-20 | 2025-10-20 | 176,775,243 | 1 | none |
| 185 | [`@types/d3-array`](https://www.npmjs.com/package/@types/d3-array) | 3.0.3 | runtime | MIT | transitive | `prisma` | 2016-08-08 | 2025-09-12 | 2022-05-22 | 100,878,363 | 1 | none |
| 186 | [`@types/d3-color`](https://www.npmjs.com/package/@types/d3-color) | 3.1.0 | runtime | MIT | transitive | `prisma` | 2016-08-08 | 2023-11-07 | 2022-05-22 | 109,499,169 | 1 | none |
| 187 | [`@types/d3-delaunay`](https://www.npmjs.com/package/@types/d3-delaunay) | 6.0.1 | runtime | MIT | transitive | `prisma` | 2018-09-10 | 2023-11-07 | 2022-05-24 | 47,474,410 | 1 | none |
| 188 | [`@types/d3-format`](https://www.npmjs.com/package/@types/d3-format) | 3.0.1 | runtime | MIT | transitive | `prisma` | 2016-08-08 | 2023-11-07 | 2021-07-06 | 49,074,326 | 1 | none |
| 189 | [`@types/d3-geo`](https://www.npmjs.com/package/@types/d3-geo) | 3.1.0 | runtime | MIT | transitive | `prisma` | 2016-08-22 | 2026-07-31 | 2023-11-12 | 50,602,637 | 1 | none |
| 190 | [`@types/d3-interpolate`](https://www.npmjs.com/package/@types/d3-interpolate) | 3.0.1 | runtime | MIT | transitive | `prisma` | 2016-08-08 | 2023-11-07 | 2021-07-01 | 108,920,836 | 1 | none |
| 191 | [`@types/d3-path`](https://www.npmjs.com/package/@types/d3-path) | 3.1.1 | runtime | MIT | transitive | `prisma` | 2016-08-08 | 2025-02-04 | 2025-02-04 | 103,731,759 | 1 | none |
| 192 | [`@types/d3-scale`](https://www.npmjs.com/package/@types/d3-scale) | 4.0.2 | runtime | MIT | transitive | `prisma` | 2016-08-08 | 2025-02-05 | 2021-10-19 | 103,815,798 | 1 | none |
| 193 | [`@types/d3-shape`](https://www.npmjs.com/package/@types/d3-shape) | 3.1.7 | runtime | MIT | transitive | `prisma` | 2016-08-08 | 2026-08-21 | 2025-01-06 | 110,439,230 | 1 | none |
| 194 | [`@types/d3-time`](https://www.npmjs.com/package/@types/d3-time) | 3.0.0 | runtime | MIT | transitive | `prisma` | 2016-08-08 | 2024-11-25 | 2021-06-26 | 105,600,865 | 1 | none |
| 195 | [`@types/d3-time-format`](https://www.npmjs.com/package/@types/d3-time-format) | 2.1.0 | runtime | MIT | transitive | `prisma` | 2016-08-08 | 2023-11-07 | 2017-10-11 | 50,468,164 | 1 | none |
| 196 | [`@types/deep-eql`](https://www.npmjs.com/package/@types/deep-eql) | 4.0.2 | dev | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2022-06-27 | 2023-11-07 | 2023-11-07 | 169,953,252 | 1 | none |
| 197 | [`@types/estree`](https://www.npmjs.com/package/@types/estree) | 1.0.11 | dev | MIT | transitive | `@vitest/coverage-v8`, `eslint`, `eslint-config-next` +1 | 2016-05-17 | 2026-11-25 | 2026-11-25 | 354,041,530 | 1 | none |
| 198 | [`@types/geojson`](https://www.npmjs.com/package/@types/geojson) | 7946.0.16 | runtime | MIT | transitive | `prisma` | 2016-05-17 | 2025-01-23 | 2025-01-23 | 74,675,000 | 1 | none |
| 199 | [`@types/json-schema`](https://www.npmjs.com/package/@types/json-schema) | 7.0.15 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2017-04-18 | 2023-11-07 | 2023-11-07 | 218,086,906 | 1 | none |
| 200 | [`@types/json5`](https://www.npmjs.com/package/@types/json5) | 0.0.29 | dev | MIT | transitive | `eslint-config-next` | 2016-05-17 | 2021-02-01 | 2016-09-19 | 77,483,954 | 1 | none |
| 201 | [`@types/lodash`](https://www.npmjs.com/package/@types/lodash) | 4.17.28 | runtime | MIT | transitive | `prisma` | 2016-05-17 | 2026-11-27 | 2026-11-27 | 74,244,093 | 1 | none |
| 202 | [`@types/node`](https://www.npmjs.com/package/@types/node) | 22.20.7 | runtime | MIT | yes (direct) | — | 2016-05-17 | 2026-11-26 | 2026-11-25 | 705,220,506 | 1 | none |
| 203 | [`@types/pg`](https://www.npmjs.com/package/@types/pg) | 8.23.1 | runtime | MIT | yes (direct) | — | 2016-05-17 | 2026-08-17 | 2026-08-17 | 107,993,840 | 1 | none |
| 204 | [`@types/react`](https://www.npmjs.com/package/@types/react) | 19.3.3 | runtime | MIT | yes (direct) | — | 2016-05-17 | 2026-11-25 | 2026-11-25 | 256,188,131 | 1 | none |
| 205 | [`@types/react-dom`](https://www.npmjs.com/package/@types/react-dom) | 19.3.0 | dev | MIT | yes (direct) | — | 2016-05-17 | 2026-09-09 | 2026-09-09 | 214,369,464 | 1 | none |
| 206 | [`@typescript-eslint/eslint-plugin`](https://www.npmjs.com/package/@typescript-eslint/eslint-plugin) | 8.74.0 | dev | MIT | transitive | `eslint-config-next` | 2019-01-19 | 2026-12-04 | 2026-11-23 | 183,945,163 | 2 | none |
| 207 | [`@typescript-eslint/parser`](https://www.npmjs.com/package/@typescript-eslint/parser) | 8.74.0 | dev | MIT | transitive | `eslint-config-next` | 2019-01-19 | 2026-12-04 | 2026-11-23 | 193,353,196 | 2 | none |
| 208 | [`@typescript-eslint/project-service`](https://www.npmjs.com/package/@typescript-eslint/project-service) | 8.74.0 | dev | MIT | transitive | `eslint-config-next` | 2025-05-27 | 2026-12-04 | 2026-11-23 | 187,418,833 | 2 | none |
| 209 | [`@typescript-eslint/scope-manager`](https://www.npmjs.com/package/@typescript-eslint/scope-manager) | 8.74.0 | dev | MIT | transitive | `eslint-config-next` | 2020-06-29 | 2026-12-04 | 2026-11-23 | 230,289,522 | 2 | none |
| 210 | [`@typescript-eslint/tsconfig-utils`](https://www.npmjs.com/package/@typescript-eslint/tsconfig-utils) | 8.74.0 | dev | MIT | transitive | `eslint-config-next` | 2025-05-27 | 2026-12-04 | 2026-11-23 | 188,960,187 | 2 | none |
| 211 | [`@typescript-eslint/type-utils`](https://www.npmjs.com/package/@typescript-eslint/type-utils) | 8.74.0 | dev | MIT | transitive | `eslint-config-next` | 2022-01-03 | 2026-12-04 | 2026-11-23 | 184,025,104 | 2 | none |
| 212 | [`@typescript-eslint/types`](https://www.npmjs.com/package/@typescript-eslint/types) | 8.74.0 | dev | MIT | transitive | `eslint-config-next` | 2020-06-29 | 2026-12-04 | 2026-11-23 | 252,231,845 | 2 | none |
| 213 | [`@typescript-eslint/typescript-estree`](https://www.npmjs.com/package/@typescript-eslint/typescript-estree) | 8.74.0 | dev | MIT | transitive | `eslint-config-next` | 2019-01-19 | 2026-12-04 | 2026-11-23 | 239,511,108 | 2 | none |
| 214 | [`@typescript-eslint/utils`](https://www.npmjs.com/package/@typescript-eslint/utils) | 8.74.0 | dev | MIT | transitive | `eslint-config-next` | 2022-01-14 | 2026-12-04 | 2026-11-23 | 216,052,164 | 2 | none |
| 215 | [`@typescript-eslint/visitor-keys`](https://www.npmjs.com/package/@typescript-eslint/visitor-keys) | 8.74.0 | dev | MIT | transitive | `eslint-config-next` | 2020-06-29 | 2026-12-04 | 2026-11-23 | 238,204,025 | 2 | none |
| 216 | [`@unrs/resolver-binding-android-arm-eabi`](https://www.npmjs.com/package/@unrs/resolver-binding-android-arm-eabi) | 1.13.0 | dev, optional | MIT | transitive | `eslint-config-next` | 2025-06-11 | 2026-10-31 | 2026-10-31 | 3,926,391 | 1 | none |
| 217 | [`@unrs/resolver-binding-android-arm64`](https://www.npmjs.com/package/@unrs/resolver-binding-android-arm64) | 1.13.0 | dev, optional | MIT | transitive | `eslint-config-next` | 2025-06-11 | 2026-10-31 | 2026-10-31 | 3,925,591 | 1 | none |
| 218 | [`@unrs/resolver-binding-darwin-arm64`](https://www.npmjs.com/package/@unrs/resolver-binding-darwin-arm64) | 1.13.0 | dev, optional | MIT | transitive | `eslint-config-next` | 2025-03-26 | 2026-10-31 | 2026-10-31 | 5,976,128 | 1 | none |
| 219 | [`@unrs/resolver-binding-darwin-x64`](https://www.npmjs.com/package/@unrs/resolver-binding-darwin-x64) | 1.13.0 | dev, optional | MIT | transitive | `eslint-config-next` | 2025-03-26 | 2026-10-31 | 2026-10-31 | 4,711,755 | 1 | none |
| 220 | [`@unrs/resolver-binding-freebsd-x64`](https://www.npmjs.com/package/@unrs/resolver-binding-freebsd-x64) | 1.13.0 | dev, optional | MIT | transitive | `eslint-config-next` | 2025-03-26 | 2026-10-31 | 2026-10-31 | 4,059,290 | 1 | none |
| 221 | [`@unrs/resolver-binding-linux-arm-gnueabihf`](https://www.npmjs.com/package/@unrs/resolver-binding-linux-arm-gnueabihf) | 1.13.0 | dev, optional | MIT | transitive | `eslint-config-next` | 2025-03-26 | 2026-10-31 | 2026-10-31 | 4,068,799 | 1 | none |
| 222 | [`@unrs/resolver-binding-linux-arm-musleabihf`](https://www.npmjs.com/package/@unrs/resolver-binding-linux-arm-musleabihf) | 1.13.0 | dev, optional | MIT | transitive | `eslint-config-next` | 2025-03-26 | 2026-10-31 | 2026-10-31 | 4,068,929 | 1 | none |
| 223 | [`@unrs/resolver-binding-linux-arm64-gnu`](https://www.npmjs.com/package/@unrs/resolver-binding-linux-arm64-gnu) | 1.13.0 | dev, optional | MIT | transitive | `eslint-config-next` | 2025-03-26 | 2026-10-31 | 2026-10-31 | 10,184,952 | 1 | none |
| 224 | [`@unrs/resolver-binding-linux-arm64-musl`](https://www.npmjs.com/package/@unrs/resolver-binding-linux-arm64-musl) | 1.13.0 | dev, optional | MIT | transitive | `eslint-config-next` | 2025-03-26 | 2026-10-31 | 2026-10-31 | 6,541,099 | 1 | none |
| 225 | [`@unrs/resolver-binding-linux-loong64-gnu`](https://www.npmjs.com/package/@unrs/resolver-binding-linux-loong64-gnu) | 1.13.0 | dev, optional | MIT | transitive | `eslint-config-next` | 2026-05-19 | 2026-10-31 | 2026-10-31 | 2,159,203 | 1 | none |
| 226 | [`@unrs/resolver-binding-linux-loong64-musl`](https://www.npmjs.com/package/@unrs/resolver-binding-linux-loong64-musl) | 1.13.0 | dev, optional | MIT | transitive | `eslint-config-next` | 2026-05-19 | 2026-10-31 | 2026-10-31 | 2,159,175 | 1 | none |
| 227 | [`@unrs/resolver-binding-linux-ppc64-gnu`](https://www.npmjs.com/package/@unrs/resolver-binding-linux-ppc64-gnu) | 1.13.0 | dev, optional | MIT | transitive | `eslint-config-next` | 2025-03-26 | 2026-10-31 | 2026-10-31 | 4,061,594 | 1 | none |
| 228 | [`@unrs/resolver-binding-linux-riscv64-gnu`](https://www.npmjs.com/package/@unrs/resolver-binding-linux-riscv64-gnu) | 1.13.0 | dev, optional | MIT | transitive | `eslint-config-next` | 2025-04-11 | 2026-10-31 | 2026-10-31 | 4,001,085 | 1 | none |
| 229 | [`@unrs/resolver-binding-linux-riscv64-musl`](https://www.npmjs.com/package/@unrs/resolver-binding-linux-riscv64-musl) | 1.13.0 | dev, optional | MIT | transitive | `eslint-config-next` | 2025-04-24 | 2026-10-31 | 2026-10-31 | 3,989,456 | 1 | none |
| 230 | [`@unrs/resolver-binding-linux-s390x-gnu`](https://www.npmjs.com/package/@unrs/resolver-binding-linux-s390x-gnu) | 1.13.0 | dev, optional | MIT | transitive | `eslint-config-next` | 2025-03-26 | 2026-10-31 | 2026-10-31 | 4,061,885 | 1 | none |
| 231 | [`@unrs/resolver-binding-linux-x64-gnu`](https://www.npmjs.com/package/@unrs/resolver-binding-linux-x64-gnu) | 1.13.0 | dev, optional | MIT | transitive | `eslint-config-next` | 2025-03-26 | 2026-10-31 | 2026-10-31 | 73,156,631 | 1 | none |
| 232 | [`@unrs/resolver-binding-linux-x64-musl`](https://www.npmjs.com/package/@unrs/resolver-binding-linux-x64-musl) | 1.13.0 | dev, optional | MIT | transitive | `eslint-config-next` | 2025-03-26 | 2026-10-31 | 2026-10-31 | 42,332,228 | 1 | none |
| 233 | [`@unrs/resolver-binding-openharmony-arm64`](https://www.npmjs.com/package/@unrs/resolver-binding-openharmony-arm64) | 1.13.0 | dev, optional | MIT | transitive | `eslint-config-next` | 2026-05-18 | 2026-10-31 | 2026-10-31 | 2,162,282 | 1 | none |
| 234 | [`@unrs/resolver-binding-win32-arm64-msvc`](https://www.npmjs.com/package/@unrs/resolver-binding-win32-arm64-msvc) | 1.13.0 | dev, optional | MIT | transitive | `eslint-config-next` | 2025-03-26 | 2026-10-31 | 2026-10-31 | 4,204,245 | 1 | none |
| 235 | [`@unrs/resolver-binding-win32-ia32-msvc`](https://www.npmjs.com/package/@unrs/resolver-binding-win32-ia32-msvc) | 1.13.0 | dev, optional | MIT | transitive | `eslint-config-next` | 2025-03-26 | 2026-10-31 | 2026-10-31 | 4,064,154 | 1 | none |
| 236 | [`@unrs/resolver-binding-win32-x64-msvc`](https://www.npmjs.com/package/@unrs/resolver-binding-win32-x64-msvc) | 1.13.0 | dev, optional | MIT | transitive | `eslint-config-next` | 2025-03-26 | 2026-10-31 | 2026-10-31 | 5,061,075 | 1 | none |
| 237 | [`@visx/curve`](https://www.npmjs.com/package/@visx/curve) | 4.0.1-alpha.0 | runtime | MIT | transitive | `prisma` | 2020-09-16 | 2026-06-11 | 2025-11-11 | 12,198,214 | 3 | none |
| 238 | [`@visx/event`](https://www.npmjs.com/package/@visx/event) | 4.0.1-alpha.0 | runtime | MIT | transitive | `prisma` | 2020-09-16 | 2026-06-11 | 2025-11-11 | 11,172,923 | 3 | none |
| 239 | [`@visx/grid`](https://www.npmjs.com/package/@visx/grid) | 4.0.1-alpha.0 | runtime | MIT | transitive | `prisma` | 2020-09-16 | 2026-06-11 | 2025-11-11 | 10,927,858 | 3 | none |
| 240 | [`@visx/group`](https://www.npmjs.com/package/@visx/group) | 4.0.1-alpha.0 | runtime | MIT | transitive | `prisma` | 2020-09-16 | 2026-06-11 | 2025-11-11 | 12,381,079 | 3 | none |
| 241 | [`@visx/point`](https://www.npmjs.com/package/@visx/point) | 4.0.1-alpha.0 | runtime | MIT | transitive | `prisma` | 2020-09-16 | 2026-06-11 | 2025-11-11 | 11,851,981 | 3 | none |
| 242 | [`@visx/responsive`](https://www.npmjs.com/package/@visx/responsive) | 4.0.1-alpha.0 | runtime | MIT | transitive | `prisma` | 2020-09-16 | 2026-06-11 | 2025-11-11 | 11,123,029 | 3 | none |
| 243 | [`@visx/scale`](https://www.npmjs.com/package/@visx/scale) | 4.0.1-alpha.0 | runtime | MIT | transitive | `prisma` | 2020-09-16 | 2026-06-11 | 2025-11-11 | 12,346,917 | 3 | none |
| 244 | [`@visx/shape`](https://www.npmjs.com/package/@visx/shape) | 4.0.1-alpha.0 | runtime | MIT | transitive | `prisma` | 2020-09-16 | 2026-06-11 | 2025-11-11 | 12,201,640 | 3 | none |
| 245 | [`@visx/vendor`](https://www.npmjs.com/package/@visx/vendor) | 4.0.0-alpha.0 | runtime | MIT and ISC | transitive | `prisma` | 2023-06-28 | 2026-06-11 | 2025-11-10 | 12,124,468 | 3 | none |
| 246 | [`@vitest/coverage-v8`](https://www.npmjs.com/package/@vitest/coverage-v8) | 5.1.2 | dev | MIT | yes (direct) | — | 2023-06-06 | 2026-11-30 | 2026-11-25 | 71,442,683 | 5 | none |
| 247 | [`@vitest/istanbul-lib-coverage`](https://www.npmjs.com/package/@vitest/istanbul-lib-coverage) | 2.1.1 | dev | MIT | transitive | `@vitest/coverage-v8` | 2026-08-24 | 2026-11-19 | 2026-11-19 | 27,481,788 | 5 | none |
| 248 | [`@vitest/istanbul-lib-report`](https://www.npmjs.com/package/@vitest/istanbul-lib-report) | 2.1.1 | dev | MIT | transitive | `@vitest/coverage-v8` | 2026-08-24 | 2026-11-19 | 2026-11-19 | 27,416,234 | 5 | none |
| 249 | [`@vitest/mocker`](https://www.npmjs.com/package/@vitest/mocker) | 5.1.2 | dev | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2024-09-09 | 2026-11-30 | 2026-11-25 | 196,400,160 | 5 | none |
| 250 | [`@vitest/spy`](https://www.npmjs.com/package/@vitest/spy) | 5.1.2 | dev | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2023-01-09 | 2026-11-30 | 2026-11-25 | 238,665,767 | 5 | none |
| 251 | [`acorn`](https://www.npmjs.com/package/acorn) | 8.19.0 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2012-09-24 | 2026-10-05 | 2026-10-05 | 358,960,607 | 3 | none |
| 252 | [`acorn-jsx`](https://www.npmjs.com/package/acorn-jsx) | 5.3.2 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2014-07-11 | 2021-07-09 | 2021-07-09 | 202,862,612 | 3 | none |
| 253 | [`ajv`](https://www.npmjs.com/package/ajv) | 6.15.0 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2015-05-29 | 2026-04-24 | 2026-04-23 | 558,675,938 | 2 | none |
| 254 | [`ajv`](https://www.npmjs.com/package/ajv) | 8.20.0 | runtime | MIT | transitive | `prisma` | 2015-05-29 | 2026-04-24 | 2026-04-24 | 558,675,938 | 2 | none |
| 255 | [`ansi-styles`](https://www.npmjs.com/package/ansi-styles) | 4.3.0 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2013-07-31 | 2026-07-26 | 2020-10-04 | 977,327,302 | 1 | none |
| 256 | [`argparse`](https://www.npmjs.com/package/argparse) | 2.0.1 | dev | Python-2.0 | transitive | `eslint`, `eslint-config-next` | 2012-05-16 | 2026-10-24 | 2020-08-28 | 395,075,272 | 1 | none |
| 257 | [`aria-query`](https://www.npmjs.com/package/aria-query) | 5.3.2 | dev | Apache-2.0 | transitive | `eslint-config-next` | 2017-01-24 | 2024-09-20 | 2024-09-20 | 249,830,037 | 5 | none |
| 258 | [`array-buffer-byte-length`](https://www.npmjs.com/package/array-buffer-byte-length) | 1.0.2 | dev | MIT | transitive | `eslint-config-next` | 2023-02-28 | 2024-12-20 | 2024-12-20 | 127,951,060 | 1 | none |
| 259 | [`array-includes`](https://www.npmjs.com/package/array-includes) | 3.2.0 | dev | MIT | transitive | `eslint-config-next` | 2015-01-04 | 2026-09-09 | 2026-09-09 | 99,698,113 | 1 | none |
| 260 | [`array.prototype.findlast`](https://www.npmjs.com/package/array.prototype.findlast) | 1.2.5 | dev | MIT | transitive | `eslint-config-next` | 2021-07-14 | 2024-03-19 | 2024-03-19 | 73,625,013 | 1 | none |
| 261 | [`array.prototype.findlastindex`](https://www.npmjs.com/package/array.prototype.findlastindex) | 1.2.6 | dev | MIT | transitive | `eslint-config-next` | 2021-07-14 | 2025-03-14 | 2025-03-14 | 73,040,048 | 1 | none |
| 262 | [`array.prototype.flat`](https://www.npmjs.com/package/array.prototype.flat) | 1.3.3 | dev | MIT | transitive | `eslint-config-next` | 2018-05-22 | 2024-12-15 | 2024-12-15 | 96,821,543 | 1 | none |
| 263 | [`array.prototype.flatmap`](https://www.npmjs.com/package/array.prototype.flatmap) | 1.3.3 | dev | MIT | transitive | `eslint-config-next` | 2017-10-01 | 2024-12-16 | 2024-12-16 | 96,289,004 | 1 | none |
| 264 | [`array.prototype.tosorted`](https://www.npmjs.com/package/array.prototype.tosorted) | 1.1.4 | dev | MIT | transitive | `eslint-config-next` | 2022-03-31 | 2024-06-03 | 2024-06-03 | 75,863,967 | 1 | none |
| 265 | [`arraybuffer.prototype.slice`](https://www.npmjs.com/package/arraybuffer.prototype.slice) | 1.0.4 | dev | MIT | transitive | `eslint-config-next` | 2023-07-09 | 2024-12-15 | 2024-12-15 | 122,641,735 | 1 | none |
| 266 | [`assertion-error`](https://www.npmjs.com/package/assertion-error) | 2.0.1 | dev | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2013-04-07 | 2023-10-18 | 2023-10-18 | 190,596,224 | 1 | none |
| 267 | [`ast-types-flow`](https://www.npmjs.com/package/ast-types-flow) | 0.0.8 | dev | MIT | transitive | `eslint-config-next` | 2015-09-14 | 2023-04-15 | 2023-04-15 | 64,983,973 | 1 | none |
| 268 | [`ast-v8-to-istanbul`](https://www.npmjs.com/package/ast-v8-to-istanbul) | 1.0.8 | dev | MIT | transitive | `@vitest/coverage-v8` | 2025-02-18 | 2026-11-08 | 2026-11-08 | 65,333,309 | 1 | none |
| 269 | [`async-function`](https://www.npmjs.com/package/async-function) | 1.0.0 | dev | MIT | transitive | `eslint-config-next` | 2016-09-15 | 2025-01-23 | 2025-01-23 | 114,024,297 | 1 | none |
| 270 | [`available-typed-arrays`](https://www.npmjs.com/package/available-typed-arrays) | 1.0.7 | dev | MIT | transitive | `eslint-config-next` | 2020-01-24 | 2024-02-19 | 2024-02-19 | 149,125,890 | 1 | none |
| 271 | [`aws-ssl-profiles`](https://www.npmjs.com/package/aws-ssl-profiles) | 1.1.2 | runtime | MIT | transitive | `prisma` | 2024-04-17 | 2024-08-30 | 2024-08-30 | 24,665,126 | 2 | none |
| 272 | [`axe-core`](https://www.npmjs.com/package/axe-core) | 4.14.1 | dev | MPL-2.0 | transitive | `@axe-core/playwright`, `eslint-config-next` | 2015-06-08 | 2026-12-05 | 2026-11-16 | 123,696,850 | 4 | none |
| 273 | [`axobject-query`](https://www.npmjs.com/package/axobject-query) | 4.1.0 | dev | Apache-2.0 | transitive | `eslint-config-next` | 2017-04-11 | 2024-07-15 | 2024-07-15 | 89,493,518 | 2 | none |
| 274 | [`balanced-match`](https://www.npmjs.com/package/balanced-match) | 1.0.2 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2013-10-13 | 2026-10-16 | 2021-04-06 | 608,876,177 | 1 | none |
| 275 | [`balanced-match`](https://www.npmjs.com/package/balanced-match) | 4.0.4 | dev | MIT | transitive | `eslint-config-next` | 2013-10-13 | 2026-10-16 | 2026-02-22 | 608,876,177 | 1 | none |
| 276 | [`baseline-browser-mapping`](https://www.npmjs.com/package/baseline-browser-mapping) | 2.11.42 | runtime | Apache-2.0 | transitive | `eslint-config-next`, `next` | 2024-11-29 | 2026-12-03 | 2026-12-03 | 273,760,841 | 1 | none |
| 277 | [`better-result`](https://www.npmjs.com/package/better-result) | 2.10.0 | runtime | MIT | transitive | `prisma` | 2026-01-09 | 2026-08-11 | 2026-07-16 | 12,204,128 | 1 | none |
| 278 | [`brace-expansion`](https://www.npmjs.com/package/brace-expansion) | 1.1.22 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2013-10-13 | 2026-11-30 | 2026-11-11 | 891,099,013 | 2 | none |
| 279 | [`brace-expansion`](https://www.npmjs.com/package/brace-expansion) | 5.1.2 | dev | MIT | transitive | `eslint-config-next` | 2013-10-13 | 2026-11-30 | 2026-11-30 | 891,099,013 | 2 | none |
| 280 | [`braces`](https://www.npmjs.com/package/braces) | 3.0.3 | dev | MIT | transitive | `eslint-config-next` | 2014-10-20 | 2024-05-21 | 2024-05-21 | 229,294,673 | 2 | none |
| 281 | [`browserslist`](https://www.npmjs.com/package/browserslist) | 4.29.6 | dev | MIT | transitive | `eslint-config-next` | 2014-12-15 | 2026-11-16 | 2026-11-16 | 289,699,649 | 1 | none |
| 282 | [`c12`](https://www.npmjs.com/package/c12) | 3.3.4 | runtime | MIT | transitive | `prisma` | 2022-01-27 | 2026-10-27 | 2026-04-01 | 40,695,454 | 1 | none |
| 283 | [`call-bind`](https://www.npmjs.com/package/call-bind) | 1.0.9 | dev | MIT | transitive | `eslint-config-next` | 2020-10-30 | 2026-04-09 | 2026-04-09 | 171,421,276 | 1 | none |
| 284 | [`call-bind-apply-helpers`](https://www.npmjs.com/package/call-bind-apply-helpers) | 1.0.2 | dev | MIT | transitive | `eslint-config-next` | 2024-12-06 | 2025-02-12 | 2025-02-12 | 301,115,732 | 1 | none |
| 285 | [`call-bound`](https://www.npmjs.com/package/call-bound) | 1.0.4 | dev | MIT | transitive | `eslint-config-next` | 2024-12-05 | 2025-03-03 | 2025-03-03 | 256,080,598 | 1 | none |
| 286 | [`callsites`](https://www.npmjs.com/package/callsites) | 3.1.0 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2014-04-19 | 2024-06-29 | 2019-04-06 | 199,913,400 | 1 | none |
| 287 | [`caniuse-lite`](https://www.npmjs.com/package/caniuse-lite) | 1.0.30001830 | runtime | CC-BY-4.0 | transitive | `eslint-config-next`, `next` | 2017-01-27 | 2026-12-04 | 2026-12-04 | 309,441,249 | 1 | none |
| 288 | [`chai`](https://www.npmjs.com/package/chai) | 6.3.0 | dev | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2011-12-07 | 2026-09-30 | 2026-09-30 | 228,916,818 | 1 | none |
| 289 | [`chalk`](https://www.npmjs.com/package/chalk) | 4.1.2 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2013-08-03 | 2026-09-27 | 2021-07-30 | 681,874,469 | 1 | none |
| 290 | [`chokidar`](https://www.npmjs.com/package/chokidar) | 5.0.0 | runtime | MIT | transitive | `prisma` | 2012-04-26 | 2026-10-19 | 2025-11-25 | 301,495,643 | 1 | none |
| 291 | [`classnames`](https://www.npmjs.com/package/classnames) | 2.5.1 | runtime | MIT | transitive | `prisma` | 2014-11-05 | 2023-12-29 | 2023-12-29 | 51,500,004 | 2 | none |
| 292 | [`client-only`](https://www.npmjs.com/package/client-only) | 0.0.1 | runtime | MIT | transitive | `next` | 2022-09-03 | 2022-09-03 | 2022-09-03 | 94,197,569 | 1 | none |
| 293 | [`color-convert`](https://www.npmjs.com/package/color-convert) | 2.0.1 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2011-06-10 | 2025-11-14 | 2019-08-19 | 470,071,884 | 1 | none |
| 294 | [`color-name`](https://www.npmjs.com/package/color-name) | 1.1.4 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2014-11-23 | 2026-07-22 | 2018-09-21 | 484,937,673 | 3 | none |
| 295 | [`concat-map`](https://www.npmjs.com/package/concat-map) | 0.0.1 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2012-06-08 | 2022-10-12 | 2014-01-30 | 200,831,621 | 1 | none |
| 296 | [`confbox`](https://www.npmjs.com/package/confbox) | 0.2.4 | runtime | MIT | transitive | `prisma` | 2024-02-20 | 2026-10-29 | 2026-02-06 | 119,096,485 | 1 | none |
| 297 | [`confbox`](https://www.npmjs.com/package/confbox) | 0.3.2 | runtime | MIT | transitive | `prisma` | 2024-02-20 | 2026-10-29 | 2026-10-29 | 119,096,485 | 1 | none |
| 298 | [`convert-source-map`](https://www.npmjs.com/package/convert-source-map) | 2.0.0 | dev | MIT | transitive | `eslint-config-next` | 2013-03-13 | 2022-10-17 | 2022-10-17 | 322,295,803 | 2 | none |
| 299 | [`cross-spawn`](https://www.npmjs.com/package/cross-spawn) | 7.1.2 | runtime | MIT | transitive | `eslint`, `eslint-config-next`, `prisma` | 2014-06-30 | 2026-11-29 | 2026-11-29 | 385,777,109 | 1 | none |
| 300 | [`csstype`](https://www.npmjs.com/package/csstype) | 3.2.4 | runtime | MIT | transitive | `@types/react`, `@types/react-dom`, `prisma` | 2017-09-24 | 2026-11-17 | 2026-11-17 | 266,607,999 | 2 | none |
| 301 | [`d3-array`](https://www.npmjs.com/package/d3-array) | 3.2.1 | runtime | ISC | transitive | `prisma` | 2015-12-09 | 2026-11-03 | 2022-12-03 | 161,371,870 | 2 | none |
| 302 | [`d3-array`](https://www.npmjs.com/package/d3-array) | 3.2.4 | runtime | ISC | transitive | `prisma` | 2015-12-09 | 2026-11-03 | 2023-05-30 | 161,371,870 | 2 | none |
| 303 | [`d3-color`](https://www.npmjs.com/package/d3-color) | 3.1.0 | runtime | ISC | transitive | `prisma` | 2014-03-29 | 2026-11-03 | 2022-03-28 | 117,641,019 | 2 | none |
| 304 | [`d3-delaunay`](https://www.npmjs.com/package/d3-delaunay) | 6.0.2 | runtime | ISC | transitive | `prisma` | 2018-03-21 | 2026-11-03 | 2021-06-05 | 52,125,323 | 3 | none |
| 305 | [`d3-format`](https://www.npmjs.com/package/d3-format) | 3.1.0 | runtime | ISC | transitive | `prisma` | 2014-03-29 | 2026-11-03 | 2021-12-04 | 116,045,405 | 2 | none |
| 306 | [`d3-geo`](https://www.npmjs.com/package/d3-geo) | 3.1.0 | runtime | ISC | transitive | `prisma` | 2014-03-29 | 2026-11-03 | 2022-12-20 | 61,279,653 | 2 | none |
| 307 | [`d3-interpolate`](https://www.npmjs.com/package/d3-interpolate) | 3.0.1 | runtime | ISC | transitive | `prisma` | 2014-03-29 | 2026-11-03 | 2021-06-05 | 118,600,029 | 2 | none |
| 308 | [`d3-path`](https://www.npmjs.com/package/d3-path) | 3.1.0 | runtime | ISC | transitive | `prisma` | 2015-11-11 | 2026-11-03 | 2022-12-19 | 141,939,975 | 2 | none |
| 309 | [`d3-scale`](https://www.npmjs.com/package/d3-scale) | 4.0.2 | runtime | ISC | transitive | `prisma` | 2014-03-29 | 2026-11-03 | 2021-09-24 | 108,887,338 | 2 | none |
| 310 | [`d3-shape`](https://www.npmjs.com/package/d3-shape) | 3.2.0 | runtime | ISC | transitive | `prisma` | 2015-11-11 | 2026-11-03 | 2022-12-20 | 141,371,840 | 2 | none |
| 311 | [`d3-time`](https://www.npmjs.com/package/d3-time) | 3.1.0 | runtime | ISC | transitive | `prisma` | 2014-03-29 | 2026-11-03 | 2022-12-02 | 113,282,287 | 2 | none |
| 312 | [`d3-time-format`](https://www.npmjs.com/package/d3-time-format) | 4.1.0 | runtime | ISC | transitive | `prisma` | 2014-04-03 | 2026-11-03 | 2021-12-04 | 110,876,622 | 2 | none |
| 313 | [`damerau-levenshtein`](https://www.npmjs.com/package/damerau-levenshtein) | 1.0.8 | dev | BSD-2-Clause | transitive | `eslint-config-next` | 2013-08-29 | 2022-01-06 | 2022-01-06 | 64,913,446 | 1 | none |
| 314 | [`data-view-buffer`](https://www.npmjs.com/package/data-view-buffer) | 1.0.2 | dev | MIT | transitive | `eslint-config-next` | 2024-02-02 | 2024-12-20 | 2024-12-20 | 119,350,974 | 1 | none |
| 315 | [`data-view-byte-length`](https://www.npmjs.com/package/data-view-byte-length) | 1.0.2 | dev | MIT | transitive | `eslint-config-next` | 2024-03-04 | 2024-12-20 | 2024-12-20 | 119,352,445 | 1 | none |
| 316 | [`data-view-byte-offset`](https://www.npmjs.com/package/data-view-byte-offset) | 1.0.1 | dev | MIT | transitive | `eslint-config-next` | 2024-03-04 | 2024-12-19 | 2024-12-19 | 119,346,259 | 1 | none |
| 317 | [`debug`](https://www.npmjs.com/package/debug) | 3.2.7 | dev | MIT | transitive | `eslint-config-next` | 2011-11-29 | 2025-09-13 | 2020-11-19 | 997,836,994 | 2 | none |
| 318 | [`debug`](https://www.npmjs.com/package/debug) | 3.2.7 | dev | MIT | transitive | `eslint-config-next` | 2011-11-29 | 2025-09-13 | 2020-11-19 | 997,836,994 | 2 | none |
| 319 | [`debug`](https://www.npmjs.com/package/debug) | 3.2.7 | dev | MIT | transitive | `eslint-config-next` | 2011-11-29 | 2025-09-13 | 2020-11-19 | 997,836,994 | 2 | none |
| 320 | [`debug`](https://www.npmjs.com/package/debug) | 4.4.3 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2011-11-29 | 2025-09-13 | 2025-09-13 | 997,836,994 | 2 | none |
| 321 | [`deep-is`](https://www.npmjs.com/package/deep-is) | 0.1.4 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2013-04-11 | 2021-09-04 | 2021-09-04 | 197,146,573 | 1 | none |
| 322 | [`deepmerge-ts`](https://www.npmjs.com/package/deepmerge-ts) | 8.0.2 | runtime | BSD-3-Clause | transitive | `prisma` | 2021-08-25 | 2026-08-21 | 2026-08-21 | 38,188,736 | 1 | none |
| 323 | [`define-data-property`](https://www.npmjs.com/package/define-data-property) | 1.1.4 | dev | MIT | transitive | `eslint-config-next` | 2023-09-12 | 2024-02-13 | 2024-02-13 | 166,620,858 | 1 | none |
| 324 | [`define-properties`](https://www.npmjs.com/package/define-properties) | 1.2.1 | dev | MIT | transitive | `eslint-config-next` | 2015-01-04 | 2023-09-13 | 2023-09-13 | 153,165,112 | 1 | none |
| 325 | [`defu`](https://www.npmjs.com/package/defu) | 6.1.7 | runtime | MIT | transitive | `prisma` | 2019-02-07 | 2026-04-07 | 2026-04-07 | 75,535,622 | 1 | none |
| 326 | [`delaunator`](https://www.npmjs.com/package/delaunator) | 5.1.0 | runtime | ISC | transitive | `prisma` | 2017-05-16 | 2026-03-23 | 2026-03-23 | 50,818,786 | 29 | none |
| 327 | [`destr`](https://www.npmjs.com/package/destr) | 2.0.5 | runtime | MIT | transitive | `prisma` | 2020-05-20 | 2025-04-03 | 2025-04-03 | 53,711,560 | 1 | none |
| 328 | [`detect-libc`](https://www.npmjs.com/package/detect-libc) | 2.1.2 | runtime | Apache-2.0 | transitive | `@vitest/coverage-v8`, `next`, `vitest` | 2017-07-03 | 2025-10-05 | 2025-10-05 | 343,447,956 | 1 | none |
| 329 | [`doctrine`](https://www.npmjs.com/package/doctrine) | 2.1.0 | dev | Apache-2.0 | transitive | `eslint-config-next` | 2012-05-10 | 2018-11-10 | 2018-01-06 | 169,491,499 | 5 | none |
| 330 | [`dotenv`](https://www.npmjs.com/package/dotenv) | 17.4.2 | runtime | BSD-2-Clause | transitive | `prisma` | 2013-07-05 | 2026-11-09 | 2026-04-12 | 301,911,185 | 3 | none |
| 331 | [`dunder-proto`](https://www.npmjs.com/package/dunder-proto) | 1.0.1 | dev | MIT | transitive | `eslint-config-next` | 2024-12-06 | 2024-12-17 | 2024-12-17 | 298,965,475 | 1 | none |
| 332 | [`effect`](https://www.npmjs.com/package/effect) | 3.22.6 | runtime | MIT | transitive | `prisma` | 2022-11-23 | 2026-12-02 | 2026-12-02 | 61,883,706 | 2 | none |
| 333 | [`electron-to-chromium`](https://www.npmjs.com/package/electron-to-chromium) | 1.5.501 | dev | ISC | transitive | `eslint-config-next` | 2017-01-15 | 2026-12-04 | 2026-12-04 | 289,404,168 | 1 | none |
| 334 | [`elkjs`](https://www.npmjs.com/package/elkjs) | 0.11.1 | runtime | EPL-2.0 | transitive | `prisma` | 2017-07-18 | 2026-11-25 | 2026-03-03 | 23,490,684 | 5 | none |
| 335 | [`emoji-regex`](https://www.npmjs.com/package/emoji-regex) | 9.2.2 | dev | MIT | transitive | `eslint-config-next` | 2014-09-28 | 2026-09-15 | 2021-03-02 | 619,595,111 | 2 | none |
| 336 | [`empathic`](https://www.npmjs.com/package/empathic) | 2.0.0 | runtime | MIT | transitive | `prisma` | 2024-08-29 | 2026-09-18 | 2025-06-20 | 67,291,961 | 1 | none |
| 337 | [`env-paths`](https://www.npmjs.com/package/env-paths) | 3.0.0 | runtime | MIT | transitive | `prisma` | 2016-06-21 | 2026-01-24 | 2021-08-27 | 151,705,413 | 1 | none |
| 338 | [`es-abstract`](https://www.npmjs.com/package/es-abstract) | 1.24.2 | dev | MIT | transitive | `eslint-config-next` | 2015-01-11 | 2026-04-07 | 2026-04-07 | 138,799,961 | 1 | none |
| 339 | [`es-abstract-get`](https://www.npmjs.com/package/es-abstract-get) | 1.0.0 | dev | MIT | transitive | `eslint-config-next` | 2026-06-16 | 2026-06-16 | 2026-06-16 | 63,950,421 | 1 | none |
| 340 | [`es-define-property`](https://www.npmjs.com/package/es-define-property) | 1.0.1 | dev | MIT | transitive | `eslint-config-next` | 2024-02-13 | 2024-12-06 | 2024-12-06 | 306,172,941 | 1 | none |
| 341 | [`es-errors`](https://www.npmjs.com/package/es-errors) | 1.3.0 | dev | MIT | transitive | `eslint-config-next` | 2024-02-03 | 2024-02-05 | 2024-02-05 | 321,243,957 | 1 | none |
| 342 | [`es-iterator-helpers`](https://www.npmjs.com/package/es-iterator-helpers) | 1.4.0 | dev | MIT | transitive | `eslint-config-next` | 2023-02-05 | 2026-07-10 | 2026-07-10 | 77,243,904 | 1 | none |
| 343 | [`es-module-lexer`](https://www.npmjs.com/package/es-module-lexer) | 2.3.2 | dev | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2019-08-08 | 2026-11-16 | 2026-08-17 | 324,799,492 | 1 | none |
| 344 | [`es-object-atoms`](https://www.npmjs.com/package/es-object-atoms) | 1.1.2 | dev | MIT | transitive | `eslint-config-next` | 2024-03-17 | 2026-05-22 | 2026-05-22 | 318,984,445 | 1 | none |
| 345 | [`es-set-tostringtag`](https://www.npmjs.com/package/es-set-tostringtag) | 2.1.0 | dev | MIT | transitive | `eslint-config-next` | 2022-12-21 | 2025-01-02 | 2025-01-02 | 232,157,192 | 1 | none |
| 346 | [`es-shim-unscopables`](https://www.npmjs.com/package/es-shim-unscopables) | 1.1.0 | dev | MIT | transitive | `eslint-config-next` | 2022-04-11 | 2025-02-12 | 2025-02-12 | 99,291,685 | 1 | none |
| 347 | [`es-to-primitive`](https://www.npmjs.com/package/es-to-primitive) | 1.3.4 | dev | MIT | transitive | `eslint-config-next` | 2015-03-19 | 2026-06-26 | 2026-06-26 | 130,550,010 | 1 | none |
| 348 | [`esbuild`](https://www.npmjs.com/package/esbuild) | 0.28.2 | dev | MIT | transitive | `tsx` | 2017-11-26 | 2026-08-08 | 2026-08-08 | 454,599,069 | 1 | none |
| 349 | [`escalade`](https://www.npmjs.com/package/escalade) | 3.2.0 | dev | MIT | transitive | `eslint-config-next` | 2020-06-19 | 2024-08-29 | 2024-08-29 | 300,774,986 | 1 | none |
| 350 | [`escape-string-regexp`](https://www.npmjs.com/package/escape-string-regexp) | 4.0.0 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2014-06-24 | 2021-04-17 | 2020-04-23 | 524,275,492 | 1 | none |
| 351 | [`eslint`](https://www.npmjs.com/package/eslint) | 9.39.5 | dev | MIT | yes (direct) | — | 2013-07-04 | 2026-11-27 | 2026-07-10 | 218,617,244 | 2 | none |
| 352 | [`eslint-config-next`](https://www.npmjs.com/package/eslint-config-next) | 16.5.0 | dev | MIT | yes (direct) | — | 2015-09-21 | 2026-12-04 | 2026-12-02 | 44,812,726 | 3 | none |
| 353 | [`eslint-import-resolver-node`](https://www.npmjs.com/package/eslint-import-resolver-node) | 0.3.10 | dev | MIT | transitive | `eslint-config-next` | 2015-11-28 | 2026-05-15 | 2026-04-02 | 82,520,991 | 3 | none |
| 354 | [`eslint-import-resolver-typescript`](https://www.npmjs.com/package/eslint-import-resolver-typescript) | 3.10.1 | dev | ISC | transitive | `eslint-config-next` | 2017-10-10 | 2026-12-04 | 2025-04-21 | 64,271,491 | 3 | none |
| 355 | [`eslint-module-utils`](https://www.npmjs.com/package/eslint-module-utils) | 2.14.0 | dev | MIT | transitive | `eslint-config-next` | 2016-03-29 | 2026-07-03 | 2026-07-03 | 82,605,332 | 3 | none |
| 356 | [`eslint-plugin-import`](https://www.npmjs.com/package/eslint-plugin-import) | 2.32.0 | dev | MIT | transitive | `eslint-config-next` | 2015-03-19 | 2025-06-20 | 2025-06-20 | 80,125,990 | 3 | none |
| 357 | [`eslint-plugin-jsx-a11y`](https://www.npmjs.com/package/eslint-plugin-jsx-a11y) | 6.10.2 | dev | MIT | transitive | `eslint-config-next` | 2016-02-29 | 2024-10-26 | 2024-10-26 | 64,815,635 | 4 | none |
| 358 | [`eslint-plugin-react`](https://www.npmjs.com/package/eslint-plugin-react) | 7.37.5 | dev | MIT | transitive | `eslint-config-next` | 2014-12-16 | 2025-04-03 | 2025-04-03 | 81,278,294 | 2 | none |
| 359 | [`eslint-plugin-react-hooks`](https://www.npmjs.com/package/eslint-plugin-react-hooks) | 7.1.1 | dev | MIT | transitive | `eslint-config-next` | 2018-10-25 | 2026-12-04 | 2026-04-17 | 121,987,329 | 1 | none |
| 360 | [`eslint-scope`](https://www.npmjs.com/package/eslint-scope) | 8.4.0 | dev | BSD-2-Clause | transitive | `eslint`, `eslint-config-next` | 2017-03-17 | 2026-03-06 | 2025-06-09 | 280,522,844 | 2 | none |
| 361 | [`eslint-visitor-keys`](https://www.npmjs.com/package/eslint-visitor-keys) | 3.4.3 | dev | Apache-2.0 | transitive | `eslint`, `eslint-config-next` | 2017-11-17 | 2026-02-20 | 2023-08-11 | 541,945,965 | 2 | none |
| 362 | [`eslint-visitor-keys`](https://www.npmjs.com/package/eslint-visitor-keys) | 3.4.3 | dev | Apache-2.0 | transitive | `eslint-config-next` | 2017-11-17 | 2026-02-20 | 2023-08-11 | 541,945,965 | 2 | none |
| 363 | [`eslint-visitor-keys`](https://www.npmjs.com/package/eslint-visitor-keys) | 4.2.1 | dev | Apache-2.0 | transitive | `eslint`, `eslint-config-next` | 2017-11-17 | 2026-02-20 | 2025-06-09 | 541,945,965 | 2 | none |
| 364 | [`eslint-visitor-keys`](https://www.npmjs.com/package/eslint-visitor-keys) | 5.0.1 | dev | Apache-2.0 | transitive | `eslint-config-next` | 2017-11-17 | 2026-02-20 | 2026-02-20 | 541,945,965 | 2 | none |
| 365 | [`espree`](https://www.npmjs.com/package/espree) | 10.4.0 | dev | BSD-2-Clause | transitive | `eslint`, `eslint-config-next` | 2014-12-06 | 2026-03-06 | 2025-06-09 | 233,879,221 | 2 | none |
| 366 | [`esquery`](https://www.npmjs.com/package/esquery) | 1.7.0 | dev | BSD-3-Clause | transitive | `eslint`, `eslint-config-next` | 2013-07-24 | 2025-12-31 | 2025-12-31 | 201,471,181 | 2 | none |
| 367 | [`esrecurse`](https://www.npmjs.com/package/esrecurse) | 4.3.0 | dev | BSD-2-Clause | transitive | `eslint`, `eslint-config-next` | 2014-12-02 | 2020-08-31 | 2020-08-31 | 202,857,121 | 3 | none |
| 368 | [`estraverse`](https://www.npmjs.com/package/estraverse) | 5.3.0 | dev | BSD-2-Clause | transitive | `eslint`, `eslint-config-next` | 2012-10-09 | 2021-10-25 | 2021-10-25 | 303,201,588 | 3 | none |
| 369 | [`estree-walker`](https://www.npmjs.com/package/estree-walker) | 3.0.3 | dev | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2015-04-09 | 2023-01-20 | 2023-01-20 | 321,121,464 | 1 | none |
| 370 | [`esutils`](https://www.npmjs.com/package/esutils) | 2.0.3 | dev | BSD-2-Clause | transitive | `eslint`, `eslint-config-next` | 2013-11-25 | 2019-07-31 | 2019-07-31 | 224,091,303 | 2 | none |
| 371 | [`expect-type`](https://www.npmjs.com/package/expect-type) | 1.4.0 | dev | Apache-2.0 | transitive | `@vitest/coverage-v8`, `vitest` | 2020-03-03 | 2026-06-25 | 2026-06-25 | 176,333,656 | 1 | none |
| 372 | [`exsolve`](https://www.npmjs.com/package/exsolve) | 1.2.0 | runtime | MIT | transitive | `prisma` | 2025-02-24 | 2026-10-27 | 2026-10-27 | 76,394,231 | 1 | none |
| 373 | [`fast-check`](https://www.npmjs.com/package/fast-check) | 3.23.2 | runtime | MIT | transitive | `prisma` | 2017-12-28 | 2026-11-27 | 2024-12-13 | 71,213,830 | 1 | none |
| 374 | [`fast-decode-uri-component`](https://www.npmjs.com/package/fast-decode-uri-component) | 1.0.1 | runtime | MIT | transitive | `prisma` | 2018-03-19 | 2019-03-15 | 2019-03-15 | 36,497,526 | 1 | none |
| 375 | [`fast-deep-equal`](https://www.npmjs.com/package/fast-deep-equal) | 3.1.3 | runtime | MIT | transitive | `eslint`, `eslint-config-next`, `prisma` | 2017-06-15 | 2020-06-08 | 2020-06-08 | 324,533,287 | 1 | none |
| 376 | [`fast-glob`](https://www.npmjs.com/package/fast-glob) | 3.3.1 | dev | MIT | transitive | `eslint-config-next` | 2016-12-28 | 2025-01-05 | 2023-07-22 | 210,695,946 | 1 | none |
| 377 | [`fast-json-stable-stringify`](https://www.npmjs.com/package/fast-json-stable-stringify) | 2.1.0 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2017-10-24 | 2019-12-14 | 2019-12-14 | 223,003,312 | 1 | none |
| 378 | [`fast-levenshtein`](https://www.npmjs.com/package/fast-levenshtein) | 2.0.6 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2013-04-18 | 2020-07-22 | 2016-12-27 | 201,224,631 | 1 | none |
| 379 | [`fast-querystring`](https://www.npmjs.com/package/fast-querystring) | 1.1.2 | runtime | MIT | transitive | `prisma` | 2022-09-03 | 2023-06-05 | 2023-06-05 | 34,596,316 | 1 | none |
| 380 | [`fast-uri`](https://www.npmjs.com/package/fast-uri) | 3.1.9 | runtime | BSD-3-Clause | transitive | `prisma` | 2021-12-12 | 2026-11-24 | 2026-10-19 | 243,325,959 | 6 | none |
| 381 | [`fastq`](https://www.npmjs.com/package/fastq) | 1.20.3 | dev | ISC | transitive | `eslint-config-next` | 2015-06-14 | 2026-08-29 | 2026-08-29 | 196,800,565 | 1 | none |
| 382 | [`fdir`](https://www.npmjs.com/package/fdir) | 6.5.0 | dev | MIT | transitive | `@vitest/coverage-v8`, `eslint-config-next`, `vitest` | 2020-03-13 | 2025-08-14 | 2025-08-14 | 315,741,444 | 1 | none |
| 383 | [`file-entry-cache`](https://www.npmjs.com/package/file-entry-cache) | 8.0.0 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2015-03-02 | 2026-08-04 | 2023-12-18 | 214,175,426 | 1 | none |
| 384 | [`fill-range`](https://www.npmjs.com/package/fill-range) | 7.1.1 | dev | MIT | transitive | `eslint-config-next` | 2014-11-25 | 2024-05-21 | 2024-05-21 | 229,167,131 | 3 | none |
| 385 | [`find-my-way`](https://www.npmjs.com/package/find-my-way) | 9.7.0 | runtime | MIT | transitive | `prisma` | 2017-04-16 | 2026-11-19 | 2026-07-21 | 34,715,798 | 2 | none |
| 386 | [`find-up`](https://www.npmjs.com/package/find-up) | 5.0.0 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2015-09-01 | 2025-09-16 | 2020-08-11 | 448,714,964 | 1 | none |
| 387 | [`flat-cache`](https://www.npmjs.com/package/flat-cache) | 4.0.1 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2015-02-26 | 2026-08-04 | 2024-03-02 | 217,142,355 | 1 | none |
| 388 | [`flatted`](https://www.npmjs.com/package/flatted) | 3.6.1 | dev | ISC | transitive | `eslint`, `eslint-config-next` | 2018-04-26 | 2026-12-04 | 2026-12-04 | 220,559,370 | 1 | none |
| 389 | [`for-each`](https://www.npmjs.com/package/for-each) | 0.3.5 | dev | MIT | transitive | `eslint-config-next` | 2012-09-29 | 2025-02-11 | 2025-02-11 | 151,537,917 | 2 | none |
| 390 | [`foreground-child`](https://www.npmjs.com/package/foreground-child) | 3.3.1 | runtime | ISC | transitive | `prisma` | 2015-05-15 | 2026-02-06 | 2025-02-24 | 141,073,719 | 3 | none |
| 391 | [`fsevents`](https://www.npmjs.com/package/fsevents) | 2.3.3 | dev, optional | MIT | transitive | `@vitest/coverage-v8`, `tsx`, `vitest` | 2013-07-06 | 2023-08-21 | 2023-08-21 | 39,562,697 | 2 | none |
| 392 | [`function-bind`](https://www.npmjs.com/package/function-bind) | 1.1.2 | dev | MIT | transitive | `eslint-config-next` | 2013-06-16 | 2023-10-12 | 2023-10-12 | 336,097,903 | 2 | none |
| 393 | [`function.prototype.name`](https://www.npmjs.com/package/function.prototype.name) | 1.2.0 | dev | MIT | transitive | `eslint-config-next` | 2016-02-27 | 2026-06-11 | 2026-06-11 | 128,125,005 | 1 | none |
| 394 | [`functions-have-names`](https://www.npmjs.com/package/functions-have-names) | 1.2.3 | dev | MIT | transitive | `eslint-config-next` | 2019-07-23 | 2022-04-19 | 2022-04-19 | 128,589,835 | 1 | none |
| 395 | [`generate-function`](https://www.npmjs.com/package/generate-function) | 2.3.1 | runtime | MIT | transitive | `prisma` | 2014-07-30 | 2018-08-31 | 2018-08-31 | 27,585,822 | 1 | none |
| 396 | [`generator-function`](https://www.npmjs.com/package/generator-function) | 2.0.1 | dev | MIT | transitive | `eslint-config-next` | 2015-10-11 | 2025-09-30 | 2025-09-30 | 116,116,772 | 1 | none |
| 397 | [`gensync`](https://www.npmjs.com/package/gensync) | 1.0.0-beta.2 | dev | MIT | transitive | `eslint-config-next` | 2015-11-23 | 2020-10-27 | 2020-10-27 | 219,505,480 | 1 | none |
| 398 | [`get-intrinsic`](https://www.npmjs.com/package/get-intrinsic) | 1.3.0 | dev | MIT | transitive | `eslint-config-next` | 2020-10-30 | 2025-09-29 | 2025-02-22 | 317,643,418 | 1 | none |
| 399 | [`get-port-please`](https://www.npmjs.com/package/get-port-please) | 3.2.0 | runtime | MIT | transitive | `prisma` | 2020-06-16 | 2025-07-11 | 2025-07-11 | 18,408,055 | 1 | none |
| 400 | [`get-proto`](https://www.npmjs.com/package/get-proto) | 1.0.1 | dev | MIT | transitive | `eslint-config-next` | 2025-01-02 | 2025-01-02 | 2025-01-02 | 297,924,745 | 1 | none |
| 401 | [`get-symbol-description`](https://www.npmjs.com/package/get-symbol-description) | 1.1.0 | dev | MIT | transitive | `eslint-config-next` | 2021-08-17 | 2024-12-17 | 2024-12-17 | 126,353,688 | 1 | none |
| 402 | [`get-tsconfig`](https://www.npmjs.com/package/get-tsconfig) | 4.14.6 | dev | MIT | transitive | `eslint-config-next` | 2019-02-22 | 2026-12-04 | 2026-12-04 | 174,352,179 | 1 | none |
| 403 | [`giget`](https://www.npmjs.com/package/giget) | 3.3.1 | runtime | MIT | transitive | `prisma` | 2022-09-07 | 2026-07-24 | 2026-07-24 | 43,355,400 | 1 | none |
| 404 | [`glob-parent`](https://www.npmjs.com/package/glob-parent) | 5.1.2 | dev | ISC | transitive | `eslint-config-next` | 2015-01-12 | 2026-11-17 | 2021-03-06 | 444,321,157 | 2 | none |
| 405 | [`glob-parent`](https://www.npmjs.com/package/glob-parent) | 6.0.2 | dev | ISC | transitive | `eslint`, `eslint-config-next` | 2015-01-12 | 2026-11-17 | 2021-09-29 | 444,321,157 | 2 | none |
| 406 | [`globals`](https://www.npmjs.com/package/globals) | 14.0.0 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2012-11-03 | 2026-12-01 | 2024-02-10 | 328,275,282 | 4 | none |
| 407 | [`globals`](https://www.npmjs.com/package/globals) | 16.4.0 | dev | MIT | transitive | `eslint-config-next` | 2012-11-03 | 2026-12-01 | 2025-09-09 | 328,275,282 | 4 | none |
| 408 | [`globalthis`](https://www.npmjs.com/package/globalthis) | 1.0.4 | dev | MIT | transitive | `eslint-config-next` | 2018-08-10 | 2024-04-30 | 2024-04-30 | 135,306,555 | 1 | none |
| 409 | [`gopd`](https://www.npmjs.com/package/gopd) | 1.2.0 | dev | MIT | transitive | `eslint-config-next` | 2022-11-02 | 2024-12-04 | 2024-12-04 | 310,057,668 | 1 | none |
| 410 | [`graceful-fs`](https://www.npmjs.com/package/graceful-fs) | 4.2.12 | runtime | BlueOak-1.0.0 | transitive | `prisma` | 2011-07-20 | 2026-11-12 | 2026-11-12 | 323,368,475 | 1 | none |
| 411 | [`grammex`](https://www.npmjs.com/package/grammex) | 3.1.13 | runtime | MIT | transitive | `prisma` | 2023-02-07 | 2026-07-11 | 2026-07-11 | 12,308,236 | 1 | none |
| 412 | [`graphmatch`](https://www.npmjs.com/package/graphmatch) | 1.1.1 | runtime | MIT | transitive | `prisma` | 2025-10-11 | 2026-02-14 | 2026-02-14 | 12,029,627 | 1 | none |
| 413 | [`has-bigints`](https://www.npmjs.com/package/has-bigints) | 1.1.0 | dev | MIT | transitive | `eslint-config-next` | 2019-08-11 | 2024-12-18 | 2024-12-18 | 129,736,556 | 1 | none |
| 414 | [`has-flag`](https://www.npmjs.com/package/has-flag) | 4.0.0 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2015-07-07 | 2021-07-19 | 2019-04-06 | 422,226,920 | 1 | none |
| 415 | [`has-property-descriptors`](https://www.npmjs.com/package/has-property-descriptors) | 1.0.2 | dev | MIT | transitive | `eslint-config-next` | 2022-04-15 | 2024-02-13 | 2024-02-13 | 169,491,499 | 1 | none |
| 416 | [`has-proto`](https://www.npmjs.com/package/has-proto) | 1.2.0 | dev | MIT | transitive | `eslint-config-next` | 2022-12-13 | 2024-12-06 | 2024-12-06 | 127,339,857 | 1 | none |
| 417 | [`has-symbols`](https://www.npmjs.com/package/has-symbols) | 1.1.0 | dev | MIT | transitive | `eslint-config-next` | 2016-09-19 | 2024-12-02 | 2024-12-02 | 314,667,846 | 1 | none |
| 418 | [`has-tostringtag`](https://www.npmjs.com/package/has-tostringtag) | 1.0.2 | dev | MIT | transitive | `eslint-config-next` | 2021-08-05 | 2024-02-01 | 2024-02-01 | 247,088,656 | 1 | none |
| 419 | [`hasown`](https://www.npmjs.com/package/hasown) | 2.0.4 | dev | MIT | transitive | `eslint-config-next` | 2014-09-03 | 2026-05-28 | 2026-05-28 | 364,022,069 | 1 | none |
| 420 | [`hermes-estree`](https://www.npmjs.com/package/hermes-estree) | 0.25.1 | dev | MIT | transitive | `eslint-config-next` | 2021-12-03 | 2026-07-14 | 2024-11-12 | 121,281,623 | 1 | none |
| 421 | [`hermes-parser`](https://www.npmjs.com/package/hermes-parser) | 0.25.1 | dev | MIT | transitive | `eslint-config-next` | 2021-01-08 | 2026-07-14 | 2024-11-12 | 121,419,041 | 3 | none |
| 422 | [`iconv-lite`](https://www.npmjs.com/package/iconv-lite) | 0.7.3 | runtime | MIT | transitive | `prisma` | 2011-11-09 | 2026-11-08 | 2026-07-03 | 464,978,518 | 3 | none |
| 423 | [`ignore`](https://www.npmjs.com/package/ignore) | 5.3.2 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2013-09-02 | 2026-11-25 | 2024-08-12 | 463,264,874 | 1 | none |
| 424 | [`ignore`](https://www.npmjs.com/package/ignore) | 7.0.17 | dev | MIT | transitive | `eslint-config-next` | 2013-09-02 | 2026-11-25 | 2026-11-25 | 463,264,874 | 1 | none |
| 425 | [`import-fresh`](https://www.npmjs.com/package/import-fresh) | 3.3.1 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2017-05-21 | 2026-09-25 | 2025-02-02 | 193,324,685 | 1 | none |
| 426 | [`imurmurhash`](https://www.npmjs.com/package/imurmurhash) | 0.1.4 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2013-07-31 | 2013-08-24 | 2013-08-24 | 218,392,455 | 1 | none |
| 427 | [`internal-slot`](https://www.npmjs.com/package/internal-slot) | 1.1.0 | dev | MIT | transitive | `eslint-config-next` | 2019-10-21 | 2024-12-13 | 2024-12-13 | 131,773,450 | 1 | none |
| 428 | [`internmap`](https://www.npmjs.com/package/internmap) | 2.0.3 | runtime | ISC | transitive | `prisma` | 2021-01-21 | 2021-09-20 | 2021-09-20 | 137,776,032 | 1 | none |
| 429 | [`is-array-buffer`](https://www.npmjs.com/package/is-array-buffer) | 3.0.5 | dev | MIT | transitive | `eslint-config-next` | 2015-11-11 | 2024-12-16 | 2024-12-16 | 128,566,266 | 1 | none |
| 430 | [`is-async-function`](https://www.npmjs.com/package/is-async-function) | 2.1.1 | dev | MIT | transitive | `eslint-config-next` | 2015-06-05 | 2025-01-23 | 2025-01-23 | 117,517,975 | 1 | none |
| 431 | [`is-bigint`](https://www.npmjs.com/package/is-bigint) | 1.1.0 | dev | MIT | transitive | `eslint-config-next` | 2018-09-21 | 2024-12-02 | 2024-12-02 | 130,838,827 | 1 | none |
| 432 | [`is-boolean-object`](https://www.npmjs.com/package/is-boolean-object) | 1.2.2 | dev | MIT | transitive | `eslint-config-next` | 2015-04-28 | 2025-02-05 | 2025-02-05 | 131,363,337 | 1 | none |
| 433 | [`is-bun-module`](https://www.npmjs.com/package/is-bun-module) | 2.0.0 | dev | MIT | transitive | `eslint-config-next` | 2024-06-03 | 2025-03-23 | 2025-03-23 | 58,483,564 | 1 | none |
| 434 | [`is-callable`](https://www.npmjs.com/package/is-callable) | 1.2.7 | dev | MIT | transitive | `eslint-config-next` | 2015-01-29 | 2022-09-23 | 2022-09-23 | 151,700,808 | 1 | none |
| 435 | [`is-core-module`](https://www.npmjs.com/package/is-core-module) | 2.18.0 | dev | MIT | transitive | `eslint-config-next` | 2014-09-29 | 2026-11-03 | 2026-11-03 | 230,974,681 | 1 | none |
| 436 | [`is-data-view`](https://www.npmjs.com/package/is-data-view) | 1.0.2 | dev | MIT | transitive | `eslint-config-next` | 2024-01-31 | 2024-12-12 | 2024-12-12 | 119,245,334 | 1 | none |
| 437 | [`is-date-object`](https://www.npmjs.com/package/is-date-object) | 1.1.0 | dev | MIT | transitive | `eslint-config-next` | 2015-01-28 | 2024-12-13 | 2024-12-13 | 134,925,173 | 1 | none |
| 438 | [`is-document.all`](https://www.npmjs.com/package/is-document.all) | 1.0.0 | dev | MIT | transitive | `eslint-config-next` | 2026-06-11 | 2026-06-11 | 2026-06-11 | 63,759,013 | 1 | none |
| 439 | [`is-extglob`](https://www.npmjs.com/package/is-extglob) | 2.1.1 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2015-03-06 | 2016-12-11 | 2016-12-11 | 261,020,047 | 2 | none |
| 440 | [`is-finalizationregistry`](https://www.npmjs.com/package/is-finalizationregistry) | 1.1.1 | dev | MIT | transitive | `eslint-config-next` | 2020-08-02 | 2024-12-17 | 2024-12-17 | 117,607,281 | 1 | none |
| 441 | [`is-generator-function`](https://www.npmjs.com/package/is-generator-function) | 1.1.2 | dev | MIT | transitive | `eslint-config-next` | 2014-02-10 | 2025-09-30 | 2025-09-30 | 137,680,795 | 1 | none |
| 442 | [`is-glob`](https://www.npmjs.com/package/is-glob) | 4.0.3 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2014-12-18 | 2021-09-29 | 2021-09-29 | 270,828,828 | 3 | none |
| 443 | [`is-map`](https://www.npmjs.com/package/is-map) | 2.0.3 | dev | MIT | transitive | `eslint-config-next` | 2015-02-18 | 2024-03-08 | 2024-03-08 | 123,558,458 | 1 | none |
| 444 | [`is-negative-zero`](https://www.npmjs.com/package/is-negative-zero) | 2.0.3 | dev | MIT | transitive | `eslint-config-next` | 2014-01-20 | 2024-02-19 | 2024-02-19 | 123,055,729 | 1 | none |
| 445 | [`is-number`](https://www.npmjs.com/package/is-number) | 7.0.0 | dev | MIT | transitive | `eslint-config-next` | 2014-09-22 | 2018-07-04 | 2018-07-04 | 236,775,488 | 3 | none |
| 446 | [`is-number-object`](https://www.npmjs.com/package/is-number-object) | 1.1.1 | dev | MIT | transitive | `eslint-config-next` | 2015-01-28 | 2024-12-16 | 2024-12-16 | 131,196,205 | 1 | none |
| 447 | [`is-property`](https://www.npmjs.com/package/is-property) | 1.0.2 | runtime | MIT | transitive | `prisma` | 2013-07-18 | 2014-12-25 | 2014-12-25 | 28,055,311 | 1 | none |
| 448 | [`is-regex`](https://www.npmjs.com/package/is-regex) | 1.2.1 | dev | MIT | transitive | `eslint-config-next` | 2014-01-15 | 2024-12-12 | 2024-12-12 | 153,053,363 | 1 | none |
| 449 | [`is-set`](https://www.npmjs.com/package/is-set) | 2.0.3 | dev | MIT | transitive | `eslint-config-next` | 2015-02-18 | 2024-03-08 | 2024-03-08 | 123,201,324 | 1 | none |
| 450 | [`is-shared-array-buffer`](https://www.npmjs.com/package/is-shared-array-buffer) | 1.0.4 | dev | MIT | transitive | `eslint-config-next` | 2021-03-05 | 2024-12-18 | 2024-12-18 | 130,852,344 | 1 | none |
| 451 | [`is-string`](https://www.npmjs.com/package/is-string) | 1.1.1 | dev | MIT | transitive | `eslint-config-next` | 2015-01-29 | 2024-12-16 | 2024-12-16 | 131,743,425 | 1 | none |
| 452 | [`is-symbol`](https://www.npmjs.com/package/is-symbol) | 1.1.1 | dev | MIT | transitive | `eslint-config-next` | 2015-01-24 | 2024-12-13 | 2024-12-13 | 133,489,749 | 1 | none |
| 453 | [`is-typed-array`](https://www.npmjs.com/package/is-typed-array) | 1.1.15 | dev | MIT | transitive | `eslint-config-next` | 2015-05-07 | 2024-12-18 | 2024-12-18 | 148,729,519 | 1 | none |
| 454 | [`is-weakmap`](https://www.npmjs.com/package/is-weakmap) | 2.0.2 | dev | MIT | transitive | `eslint-config-next` | 2015-02-18 | 2024-03-08 | 2024-03-08 | 123,116,764 | 1 | none |
| 455 | [`is-weakref`](https://www.npmjs.com/package/is-weakref) | 1.1.1 | dev | MIT | transitive | `eslint-config-next` | 2020-08-02 | 2025-02-03 | 2025-02-03 | 126,300,820 | 1 | none |
| 456 | [`is-weakset`](https://www.npmjs.com/package/is-weakset) | 2.0.4 | dev | MIT | transitive | `eslint-config-next` | 2015-02-18 | 2024-12-17 | 2024-12-17 | 123,487,409 | 1 | none |
| 457 | [`isarray`](https://www.npmjs.com/package/isarray) | 2.0.5 | dev | MIT | transitive | `eslint-config-next` | 2013-05-22 | 2019-07-08 | 2019-07-08 | 382,499,448 | 1 | none |
| 458 | [`isexe`](https://www.npmjs.com/package/isexe) | 2.0.0 | runtime | ISC | transitive | `eslint`, `eslint-config-next`, `prisma` | 2016-01-17 | 2026-02-09 | 2017-03-23 | 442,788,869 | 1 | none |
| 459 | [`iterator.prototype`](https://www.npmjs.com/package/iterator.prototype) | 1.1.5 | dev | MIT | transitive | `eslint-config-next` | 2022-12-06 | 2025-01-02 | 2025-01-02 | 75,197,955 | 1 | none |
| 460 | [`jiti`](https://www.npmjs.com/package/jiti) | 2.7.0 | runtime | MIT | transitive | `prisma` | 2020-06-06 | 2026-05-05 | 2026-05-05 | 276,463,350 | 1 | none |
| 461 | [`js-tokens`](https://www.npmjs.com/package/js-tokens) | 10.0.2 | dev | MIT | transitive | `@vitest/coverage-v8` | 2014-03-08 | 2026-11-26 | 2026-11-26 | 401,837,020 | 1 | none |
| 462 | [`js-tokens`](https://www.npmjs.com/package/js-tokens) | 4.0.0 | dev | MIT | transitive | `eslint-config-next` | 2014-03-08 | 2026-11-26 | 2018-01-28 | 401,837,020 | 1 | none |
| 463 | [`js-tokens`](https://www.npmjs.com/package/js-tokens) | 4.0.0 | dev | MIT | transitive | `eslint-config-next` | 2014-03-08 | 2026-11-26 | 2018-01-28 | 401,837,020 | 1 | none |
| 464 | [`js-yaml`](https://www.npmjs.com/package/js-yaml) | 4.3.2 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2011-11-02 | 2026-10-15 | 2026-08-26 | 417,367,408 | 1 | none |
| 465 | [`jsesc`](https://www.npmjs.com/package/jsesc) | 3.1.0 | dev | MIT | transitive | `eslint-config-next` | 2013-07-27 | 2024-12-11 | 2024-12-11 | 261,112,501 | 1 | none |
| 466 | [`json-buffer`](https://www.npmjs.com/package/json-buffer) | 3.0.1 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2013-05-20 | 2018-09-10 | 2018-09-10 | 162,405,743 | 1 | none |
| 467 | [`json-schema-traverse`](https://www.npmjs.com/package/json-schema-traverse) | 0.4.1 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2017-06-04 | 2020-12-13 | 2018-06-10 | 500,160,622 | 1 | none |
| 468 | [`json-schema-traverse`](https://www.npmjs.com/package/json-schema-traverse) | 1.0.0 | runtime | MIT | transitive | `prisma` | 2017-06-04 | 2020-12-13 | 2020-12-13 | 500,160,622 | 1 | none |
| 469 | [`json-stable-stringify-without-jsonify`](https://www.npmjs.com/package/json-stable-stringify-without-jsonify) | 1.0.1 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2016-12-15 | 2016-12-15 | 2016-12-15 | 191,127,094 | 1 | none |
| 470 | [`json5`](https://www.npmjs.com/package/json5) | 1.0.2 | dev | MIT | transitive | `eslint-config-next` | 2012-05-27 | 2022-12-31 | 2022-12-30 | 334,902,811 | 2 | none |
| 471 | [`json5`](https://www.npmjs.com/package/json5) | 2.2.3 | dev | MIT | transitive | `eslint-config-next` | 2012-05-27 | 2022-12-31 | 2022-12-31 | 334,902,811 | 2 | none |
| 472 | [`jsx-ast-utils`](https://www.npmjs.com/package/jsx-ast-utils) | 3.3.5 | dev | MIT | transitive | `eslint-config-next` | 2016-06-09 | 2023-07-29 | 2023-07-29 | 83,639,783 | 3 | none |
| 473 | [`keyv`](https://www.npmjs.com/package/keyv) | 4.5.4 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2017-07-07 | 2026-10-06 | 2023-10-07 | 236,797,673 | 2 | none |
| 474 | [`language-subtag-registry`](https://www.npmjs.com/package/language-subtag-registry) | 0.3.23 | dev | CC0-1.0 | transitive | `eslint-config-next` | 2013-09-29 | 2025-12-09 | 2024-05-21 | 64,701,148 | 1 | none |
| 475 | [`language-tags`](https://www.npmjs.com/package/language-tags) | 1.0.9 | dev | MIT | transitive | `eslint-config-next` | 2013-05-22 | 2025-05-13 | 2023-08-16 | 64,767,857 | 1 | none |
| 476 | [`levn`](https://www.npmjs.com/package/levn) | 0.4.1 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2013-10-04 | 2020-04-04 | 2020-04-04 | 203,046,170 | 1 | none |
| 477 | [`lightningcss`](https://www.npmjs.com/package/lightningcss) | 1.33.0 | dev | MPL-2.0 | transitive | `@vitest/coverage-v8`, `vitest` | 2022-08-22 | 2026-07-20 | 2026-07-20 | 266,506,654 | 1 | none |
| 478 | [`lightningcss-android-arm64`](https://www.npmjs.com/package/lightningcss-android-arm64) | 1.33.0 | dev, optional | MPL-2.0 | transitive | `@vitest/coverage-v8`, `vitest` | 2025-09-29 | 2026-07-20 | 2026-07-20 | 5,043,489 | 1 | none |
| 479 | [`lightningcss-darwin-arm64`](https://www.npmjs.com/package/lightningcss-darwin-arm64) | 1.33.0 | dev, optional | MPL-2.0 | transitive | `@vitest/coverage-v8`, `vitest` | 2022-09-08 | 2026-07-20 | 2026-07-20 | 11,596,648 | 1 | none |
| 480 | [`lightningcss-darwin-x64`](https://www.npmjs.com/package/lightningcss-darwin-x64) | 1.33.0 | dev, optional | MPL-2.0 | transitive | `@vitest/coverage-v8`, `vitest` | 2022-09-08 | 2026-07-20 | 2026-07-20 | 7,568,652 | 1 | none |
| 481 | [`lightningcss-freebsd-x64`](https://www.npmjs.com/package/lightningcss-freebsd-x64) | 1.33.0 | dev, optional | MPL-2.0 | transitive | `@vitest/coverage-v8`, `vitest` | 2023-08-20 | 2026-07-20 | 2026-07-20 | 5,671,245 | 1 | none |
| 482 | [`lightningcss-linux-arm-gnueabihf`](https://www.npmjs.com/package/lightningcss-linux-arm-gnueabihf) | 1.33.0 | dev, optional | MPL-2.0 | transitive | `@vitest/coverage-v8`, `vitest` | 2022-09-08 | 2026-07-20 | 2026-07-20 | 5,738,866 | 1 | none |
| 483 | [`lightningcss-linux-arm64-gnu`](https://www.npmjs.com/package/lightningcss-linux-arm64-gnu) | 1.33.0 | dev, optional | MPL-2.0 | transitive | `@vitest/coverage-v8`, `vitest` | 2022-09-08 | 2026-07-20 | 2026-07-20 | 24,897,279 | 1 | none |
| 484 | [`lightningcss-linux-arm64-musl`](https://www.npmjs.com/package/lightningcss-linux-arm64-musl) | 1.33.0 | dev, optional | MPL-2.0 | transitive | `@vitest/coverage-v8`, `vitest` | 2022-09-08 | 2026-07-20 | 2026-07-20 | 14,990,796 | 1 | none |
| 485 | [`lightningcss-linux-x64-gnu`](https://www.npmjs.com/package/lightningcss-linux-x64-gnu) | 1.33.0 | dev, optional | MPL-2.0 | transitive | `@vitest/coverage-v8`, `vitest` | 2022-09-08 | 2026-07-20 | 2026-07-20 | 231,559,489 | 1 | none |
| 486 | [`lightningcss-linux-x64-musl`](https://www.npmjs.com/package/lightningcss-linux-x64-musl) | 1.33.0 | dev, optional | MPL-2.0 | transitive | `@vitest/coverage-v8`, `vitest` | 2022-09-08 | 2026-07-20 | 2026-07-20 | 132,334,437 | 1 | none |
| 487 | [`lightningcss-win32-arm64-msvc`](https://www.npmjs.com/package/lightningcss-win32-arm64-msvc) | 1.33.0 | dev, optional | MPL-2.0 | transitive | `@vitest/coverage-v8`, `vitest` | 2024-08-06 | 2026-07-20 | 2026-07-20 | 6,141,982 | 1 | none |
| 488 | [`lightningcss-win32-x64-msvc`](https://www.npmjs.com/package/lightningcss-win32-x64-msvc) | 1.33.0 | dev, optional | MPL-2.0 | transitive | `@vitest/coverage-v8`, `vitest` | 2022-09-08 | 2026-07-20 | 2026-07-20 | 9,876,856 | 1 | none |
| 489 | [`locate-path`](https://www.npmjs.com/package/locate-path) | 6.0.0 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2016-11-20 | 2025-09-15 | 2020-08-10 | 441,153,173 | 1 | none |
| 490 | [`lodash`](https://www.npmjs.com/package/lodash) | 4.18.1 | runtime | MIT | transitive | `prisma` | 2012-04-23 | 2026-04-01 | 2026-04-01 | 215,011,557 | 1 | none |
| 491 | [`lodash.merge`](https://www.npmjs.com/package/lodash.merge) | 4.6.2 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2013-09-23 | 2019-07-10 | 2019-07-10 | 155,363,493 | 2 | none |
| 492 | [`long`](https://www.npmjs.com/package/long) | 5.3.2 | runtime | Apache-2.0 | transitive | `prisma` | 2013-03-12 | 2025-04-17 | 2025-04-17 | 147,734,867 | 1 | none |
| 493 | [`loose-envify`](https://www.npmjs.com/package/loose-envify) | 1.4.0 | dev | MIT | transitive | `eslint-config-next` | 2015-09-21 | 2018-07-10 | 2018-07-10 | 166,388,400 | 1 | none |
| 494 | [`lru-cache`](https://www.npmjs.com/package/lru-cache) | 5.1.1 | dev | ISC | transitive | `eslint-config-next` | 2011-07-16 | 2026-11-29 | 2018-11-21 | 850,306,335 | 1 | none |
| 495 | [`lru.min`](https://www.npmjs.com/package/lru.min) | 1.1.5 | runtime | MIT | transitive | `prisma` | 2024-08-23 | 2026-09-01 | 2026-09-01 | 25,539,557 | 1 | none |
| 496 | [`magic-string`](https://www.npmjs.com/package/magic-string) | 1.4.5 | dev | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2014-11-04 | 2026-10-27 | 2026-10-27 | 411,281,962 | 4 | none |
| 497 | [`magicast`](https://www.npmjs.com/package/magicast) | 0.5.5 | dev | MIT | transitive | `@vitest/coverage-v8` | 2023-02-15 | 2026-09-11 | 2026-09-11 | 91,435,411 | 2 | none |
| 498 | [`math-intrinsics`](https://www.npmjs.com/package/math-intrinsics) | 1.1.0 | dev | MIT | transitive | `eslint-config-next` | 2024-12-11 | 2024-12-19 | 2024-12-19 | 298,121,393 | 1 | none |
| 499 | [`merge2`](https://www.npmjs.com/package/merge2) | 1.4.1 | dev | MIT | transitive | `eslint-config-next` | 2014-10-19 | 2020-06-03 | 2020-06-03 | 168,878,524 | 1 | none |
| 500 | [`micromatch`](https://www.npmjs.com/package/micromatch) | 4.0.8 | dev | MIT | transitive | `eslint-config-next` | 2014-11-25 | 2024-08-23 | 2024-08-23 | 220,696,091 | 3 | none |
| 501 | [`minimatch`](https://www.npmjs.com/package/minimatch) | 11.0.10 | dev | BlueOak-1.0.0 | transitive | `eslint-config-next` | 2011-07-16 | 2026-11-30 | 2026-11-30 | 1,040,691,620 | 1 | none |
| 502 | [`minimatch`](https://www.npmjs.com/package/minimatch) | 3.1.5 | dev | ISC | transitive | `eslint`, `eslint-config-next` | 2011-07-16 | 2026-11-30 | 2026-02-25 | 1,040,691,620 | 1 | none |
| 503 | [`minimist`](https://www.npmjs.com/package/minimist) | 1.2.8 | dev | MIT | transitive | `eslint-config-next` | 2013-06-25 | 2023-02-25 | 2023-02-09 | 245,646,837 | 3 | none |
| 504 | [`ms`](https://www.npmjs.com/package/ms) | 2.1.3 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2011-12-21 | 2025-08-27 | 2020-12-08 | 803,415,966 | 6 | none |
| 505 | [`mysql2`](https://www.npmjs.com/package/mysql2) | 3.24.4 | runtime | MIT | transitive | `prisma` | 2013-04-17 | 2026-12-03 | 2026-09-08 | 26,952,802 | 1 | none |
| 506 | [`named-placeholders`](https://www.npmjs.com/package/named-placeholders) | 1.1.6 | runtime | MIT | transitive | `prisma` | 2014-08-30 | 2025-12-15 | 2025-12-15 | 23,702,458 | 1 | none |
| 507 | [`nanoid`](https://www.npmjs.com/package/nanoid) | 3.3.20 | runtime | MIT | transitive | `@vitest/coverage-v8`, `next`, `vitest` | 2017-08-06 | 2026-10-05 | 2026-10-05 | 410,477,616 | 1 | none |
| 508 | [`napi-postinstall`](https://www.npmjs.com/package/napi-postinstall) | 0.3.8 | dev | MIT | transitive | `eslint-config-next` | 2025-04-19 | 2026-11-03 | 2026-11-03 | 82,553,447 | 1 | none |
| 509 | [`napi-windows-process-start-time`](https://www.npmjs.com/package/napi-windows-process-start-time) | 0.1.0 | dev, optional | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2026-11-13 | 2026-11-13 | 2026-11-13 | 1,465,510 | 1 | none |
| 510 | [`natural-compare`](https://www.npmjs.com/package/natural-compare) | 1.4.0 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2014-11-18 | 2016-07-22 | 2016-07-22 | 201,473,441 | 1 | none |
| 511 | [`next`](https://www.npmjs.com/package/next) | 16.5.0 | runtime | MIT | yes (direct) | — | 2011-07-11 | 2026-12-04 | 2026-12-02 | 91,130,957 | 4 | none |
| 512 | [`node-exports-info`](https://www.npmjs.com/package/node-exports-info) | 1.6.2 | dev | MIT | transitive | `eslint-config-next` | 2022-03-21 | 2026-06-23 | 2026-06-22 | 63,376,548 | 1 | none |
| 513 | [`node-releases`](https://www.npmjs.com/package/node-releases) | 2.0.67 | dev | MIT | transitive | `eslint-config-next` | 2016-11-15 | 2026-12-01 | 2026-12-01 | 284,735,073 | 1 | none |
| 514 | [`object-assign`](https://www.npmjs.com/package/object-assign) | 4.1.1 | dev | MIT | transitive | `eslint-config-next` | 2014-02-02 | 2017-01-16 | 2017-01-16 | 247,934,076 | 3 | none |
| 515 | [`object-inspect`](https://www.npmjs.com/package/object-inspect) | 1.14.0 | dev | MIT | transitive | `eslint-config-next` | 2013-07-26 | 2026-11-18 | 2026-11-18 | 275,224,469 | 1 | none |
| 516 | [`object-keys`](https://www.npmjs.com/package/object-keys) | 1.1.1 | dev | MIT | transitive | `eslint-config-next` | 2013-03-29 | 2019-04-07 | 2019-04-07 | 156,590,803 | 1 | none |
| 517 | [`object.assign`](https://www.npmjs.com/package/object.assign) | 4.1.7 | dev | MIT | transitive | `eslint-config-next` | 2014-03-14 | 2024-12-18 | 2024-12-18 | 141,473,727 | 1 | none |
| 518 | [`object.entries`](https://www.npmjs.com/package/object.entries) | 1.1.9 | dev | MIT | transitive | `eslint-config-next` | 2015-09-02 | 2025-03-15 | 2025-03-15 | 89,471,092 | 1 | none |
| 519 | [`object.fromentries`](https://www.npmjs.com/package/object.fromentries) | 2.0.8 | dev | MIT | transitive | `eslint-config-next` | 2018-04-04 | 2024-03-18 | 2024-03-18 | 93,831,732 | 1 | none |
| 520 | [`object.groupby`](https://www.npmjs.com/package/object.groupby) | 1.0.3 | dev | MIT | transitive | `eslint-config-next` | 2023-07-11 | 2024-03-18 | 2024-03-18 | 72,563,419 | 1 | none |
| 521 | [`object.values`](https://www.npmjs.com/package/object.values) | 1.2.1 | dev | MIT | transitive | `eslint-config-next` | 2015-09-02 | 2024-12-19 | 2024-12-19 | 98,190,937 | 1 | none |
| 522 | [`obug`](https://www.npmjs.com/package/obug) | 3.0.0 | dev | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2025-11-11 | 2026-09-09 | 2026-09-09 | 189,278,778 | 1 | none |
| 523 | [`ohash`](https://www.npmjs.com/package/ohash) | 2.0.12 | runtime | MIT | transitive | `prisma` | 2022-03-17 | 2026-08-14 | 2026-08-14 | 54,882,176 | 1 | none |
| 524 | [`optionator`](https://www.npmjs.com/package/optionator) | 0.9.4 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2013-11-02 | 2024-04-26 | 2024-04-26 | 204,323,140 | 1 | none |
| 525 | [`own-keys`](https://www.npmjs.com/package/own-keys) | 1.0.2 | dev | MIT | transitive | `eslint-config-next` | 2024-12-29 | 2026-07-21 | 2026-07-21 | 116,634,410 | 1 | none |
| 526 | [`p-limit`](https://www.npmjs.com/package/p-limit) | 3.1.0 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2016-10-21 | 2026-09-18 | 2020-11-25 | 479,898,355 | 1 | none |
| 527 | [`p-locate`](https://www.npmjs.com/package/p-locate) | 5.0.0 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2016-11-20 | 2026-02-03 | 2020-08-10 | 439,206,436 | 1 | none |
| 528 | [`parent-module`](https://www.npmjs.com/package/parent-module) | 1.0.1 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2016-01-22 | 2025-09-15 | 2019-03-28 | 182,557,340 | 1 | none |
| 529 | [`path-exists`](https://www.npmjs.com/package/path-exists) | 4.0.0 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2015-05-02 | 2021-08-12 | 2019-04-04 | 321,802,638 | 1 | none |
| 530 | [`path-key`](https://www.npmjs.com/package/path-key) | 3.1.1 | runtime | MIT | transitive | `eslint`, `eslint-config-next`, `prisma` | 2015-12-28 | 2021-04-09 | 2019-11-22 | 439,273,541 | 1 | none |
| 531 | [`path-parse`](https://www.npmjs.com/package/path-parse) | 1.0.7 | dev | MIT | transitive | `eslint-config-next` | 2015-04-17 | 2021-05-25 | 2021-05-25 | 202,259,214 | 1 | none |
| 532 | [`pathe`](https://www.npmjs.com/package/pathe) | 2.0.3 | runtime | MIT | transitive | `prisma` | 2021-09-22 | 2025-02-11 | 2025-02-11 | 215,563,778 | 2 | none |
| 533 | [`perfect-debounce`](https://www.npmjs.com/package/perfect-debounce) | 2.1.0 | runtime | MIT | transitive | `prisma` | 2022-03-14 | 2026-01-21 | 2026-01-21 | 49,319,141 | 1 | none |
| 534 | [`pg`](https://www.npmjs.com/package/pg) | 8.23.1 | runtime | MIT | yes (direct) | — | 2010-12-19 | 2026-09-30 | 2026-09-30 | 110,054,753 | 1 | none |
| 535 | [`pg-cloudflare`](https://www.npmjs.com/package/pg-cloudflare) | 1.4.1 | runtime, optional | MIT | transitive | `@prisma/adapter-pg`, `pg` | 2023-05-15 | 2026-09-30 | 2026-09-30 | 103,544,440 | 1 | none |
| 536 | [`pg-connection-string`](https://www.npmjs.com/package/pg-connection-string) | 2.14.1 | runtime | MIT | transitive | `@prisma/adapter-pg`, `pg` | 2014-07-05 | 2026-09-30 | 2026-09-30 | 115,263,933 | 4 | none |
| 537 | [`pg-int8`](https://www.npmjs.com/package/pg-int8) | 1.0.1 | runtime | ISC | transitive | `@prisma/adapter-pg`, `@types/pg`, `pg` | 2017-11-14 | 2017-11-14 | 2017-11-14 | 112,070,747 | 1 | none |
| 538 | [`pg-pool`](https://www.npmjs.com/package/pg-pool) | 3.14.0 | runtime | MIT | transitive | `@prisma/adapter-pg`, `pg` | 2016-06-02 | 2026-05-18 | 2026-05-18 | 103,666,719 | 1 | none |
| 539 | [`pg-protocol`](https://www.npmjs.com/package/pg-protocol) | 1.16.1 | runtime | MIT | transitive | `@prisma/adapter-pg`, `@types/pg`, `pg` | 2020-04-09 | 2026-09-30 | 2026-09-30 | 125,946,549 | 1 | none |
| 540 | [`pg-types`](https://www.npmjs.com/package/pg-types) | 2.2.0 | runtime | MIT | transitive | `@prisma/adapter-pg`, `@types/pg`, `pg` | 2014-03-15 | 2025-07-30 | 2019-08-07 | 118,243,768 | 2 | none |
| 541 | [`pgpass`](https://www.npmjs.com/package/pgpass) | 1.0.5 | runtime | MIT | transitive | `@prisma/adapter-pg`, `pg` | 2013-12-17 | 2026-06-20 | 2021-12-19 | 100,785,397 | 1 | none |
| 542 | [`picocolors`](https://www.npmjs.com/package/picocolors) | 1.1.1 | runtime | ISC | transitive | `@vitest/coverage-v8`, `eslint-config-next`, `next` +1 | 2021-09-27 | 2024-10-16 | 2024-10-16 | 366,113,121 | 1 | none |
| 543 | [`picomatch`](https://www.npmjs.com/package/picomatch) | 2.3.2 | dev | MIT | transitive | `eslint-config-next` | 2018-11-05 | 2026-08-24 | 2026-03-23 | 754,418,198 | 4 | none |
| 544 | [`picomatch`](https://www.npmjs.com/package/picomatch) | 4.0.7 | dev | MIT | transitive | `@vitest/coverage-v8`, `eslint-config-next`, `vitest` | 2018-11-05 | 2026-08-24 | 2026-08-24 | 754,418,198 | 4 | none |
| 545 | [`picomatch`](https://www.npmjs.com/package/picomatch) | 4.0.7 | dev | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2018-11-05 | 2026-08-24 | 2026-08-24 | 754,418,198 | 4 | none |
| 546 | [`picomatch`](https://www.npmjs.com/package/picomatch) | 4.0.7 | dev | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2018-11-05 | 2026-08-24 | 2026-08-24 | 754,418,198 | 4 | none |
| 547 | [`pkg-types`](https://www.npmjs.com/package/pkg-types) | 2.4.0 | runtime | MIT | transitive | `prisma` | 2021-10-13 | 2026-10-20 | 2026-10-20 | 100,337,140 | 2 | none |
| 548 | [`playwright`](https://www.npmjs.com/package/playwright) | 1.65.2 | runtime | Apache-2.0 | transitive | `@playwright/test` | 2015-01-23 | 2026-12-05 | 2026-12-01 | 189,520,723 | 5 | none |
| 549 | [`playwright-core`](https://www.npmjs.com/package/playwright-core) | 1.65.2 | runtime | Apache-2.0 | transitive | `@axe-core/playwright`, `@playwright/test` | 2020-01-17 | 2026-12-05 | 2026-12-01 | 213,532,731 | 5 | none |
| 550 | [`possible-typed-array-names`](https://www.npmjs.com/package/possible-typed-array-names) | 1.1.0 | dev | MIT | transitive | `eslint-config-next` | 2024-02-19 | 2025-02-07 | 2025-02-07 | 144,336,443 | 1 | none |
| 551 | [`postcss`](https://www.npmjs.com/package/postcss) | 8.5.23 | runtime | MIT | transitive | `next` | 2013-11-04 | 2026-11-27 | 2026-07-24 | 450,061,396 | 1 | none |
| 552 | [`postcss`](https://www.npmjs.com/package/postcss) | 8.5.34 | dev | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2013-11-04 | 2026-11-27 | 2026-11-27 | 450,061,396 | 1 | none |
| 553 | [`postgres`](https://www.npmjs.com/package/postgres) | 3.4.7 | runtime | Unlicense | transitive | `prisma` | 2015-01-01 | 2026-11-30 | 2025-05-21 | 40,316,235 | 1 | none |
| 554 | [`postgres-array`](https://www.npmjs.com/package/postgres-array) | 2.0.0 | runtime | MIT | transitive | `@prisma/adapter-pg`, `@types/pg`, `pg` | 2015-06-12 | 2025-03-06 | 2018-10-22 | 131,154,341 | 1 | none |
| 555 | [`postgres-array`](https://www.npmjs.com/package/postgres-array) | 3.0.4 | runtime | MIT | transitive | `@prisma/adapter-pg` | 2015-06-12 | 2025-03-06 | 2025-03-06 | 131,154,341 | 1 | none |
| 556 | [`postgres-bytea`](https://www.npmjs.com/package/postgres-bytea) | 1.0.1 | runtime | MIT | transitive | `@prisma/adapter-pg`, `@types/pg`, `pg` | 2015-06-14 | 2025-12-17 | 2025-12-17 | 118,673,461 | 1 | none |
| 557 | [`postgres-date`](https://www.npmjs.com/package/postgres-date) | 1.0.7 | runtime | MIT | transitive | `@prisma/adapter-pg`, `@types/pg`, `pg` | 2015-06-13 | 2021-12-08 | 2020-08-28 | 119,337,620 | 1 | none |
| 558 | [`postgres-interval`](https://www.npmjs.com/package/postgres-interval) | 1.2.0 | runtime | MIT | transitive | `@prisma/adapter-pg`, `@types/pg`, `pg` | 2015-06-14 | 2026-06-30 | 2019-02-23 | 119,797,569 | 1 | none |
| 559 | [`prelude-ls`](https://www.npmjs.com/package/prelude-ls) | 1.2.1 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2012-05-29 | 2020-04-02 | 2020-04-02 | 203,066,227 | 1 | none |
| 560 | [`prettier`](https://www.npmjs.com/package/prettier) | 3.10.2 | dev | MIT | yes (direct) | — | 2017-01-10 | 2026-12-03 | 2026-12-03 | 201,263,272 | 11 | none |
| 561 | [`prisma`](https://www.npmjs.com/package/prisma) | 7.10.1 | runtime | Apache-2.0 | yes (direct) | — | 2016-06-03 | 2026-12-04 | 2026-10-15 | 26,447,252 | 1 | none |
| 562 | [`prop-types`](https://www.npmjs.com/package/prop-types) | 15.8.1 | dev | MIT | transitive | `eslint-config-next` | 2015-02-20 | 2022-01-05 | 2022-01-05 | 135,833,823 | 3 | none |
| 563 | [`proper-lockfile`](https://www.npmjs.com/package/proper-lockfile) | 4.1.2 | runtime | MIT | transitive | `prisma` | 2014-07-13 | 2021-01-25 | 2021-01-25 | 53,811,818 | 2 | none |
| 564 | [`punycode`](https://www.npmjs.com/package/punycode) | 2.3.1 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2011-09-07 | 2023-10-30 | 2023-10-30 | 311,588,705 | 2 | none |
| 565 | [`pure-rand`](https://www.npmjs.com/package/pure-rand) | 6.1.0 | runtime | MIT | transitive | `prisma` | 2018-03-01 | 2026-07-10 | 2024-03-20 | 121,995,282 | 1 | none |
| 566 | [`queue-microtask`](https://www.npmjs.com/package/queue-microtask) | 1.2.3 | dev | MIT | transitive | `eslint-config-next` | 2019-09-07 | 2021-03-22 | 2021-03-22 | 172,980,648 | 1 | none |
| 567 | [`rc9`](https://www.npmjs.com/package/rc9) | 3.1.0 | runtime | MIT | transitive | `prisma` | 2020-05-27 | 2026-09-02 | 2026-09-02 | 41,792,134 | 1 | none |
| 568 | [`react`](https://www.npmjs.com/package/react) | 19.3.1 | runtime | MIT | yes (direct) | — | 2011-10-26 | 2026-12-04 | 2026-10-14 | 280,898,137 | 2 | none |
| 569 | [`react-dom`](https://www.npmjs.com/package/react-dom) | 19.3.1 | runtime | MIT | yes (direct) | — | 2014-05-06 | 2026-12-04 | 2026-10-14 | 265,669,912 | 2 | none |
| 570 | [`react-is`](https://www.npmjs.com/package/react-is) | 16.13.1 | dev | MIT | transitive | `eslint-config-next` | 2017-10-19 | 2026-12-04 | 2020-03-19 | 509,584,533 | 2 | none |
| 571 | [`readdirp`](https://www.npmjs.com/package/readdirp) | 5.1.1 | runtime | MIT | transitive | `prisma` | 2012-07-18 | 2026-08-06 | 2026-08-06 | 294,860,633 | 2 | none |
| 572 | [`reflect.getprototypeof`](https://www.npmjs.com/package/reflect.getprototypeof) | 1.0.10 | dev | MIT | transitive | `eslint-config-next` | 2021-01-12 | 2025-01-02 | 2025-01-02 | 117,817,138 | 1 | none |
| 573 | [`regexp.prototype.flags`](https://www.npmjs.com/package/regexp.prototype.flags) | 1.5.4 | dev | MIT | transitive | `eslint-config-next` | 2014-12-10 | 2025-01-03 | 2025-01-03 | 134,256,552 | 1 | none |
| 574 | [`remeda`](https://www.npmjs.com/package/remeda) | 2.33.4 | runtime | MIT | transitive | `prisma` | 2018-05-07 | 2026-11-24 | 2026-01-15 | 18,540,873 | 3 | none |
| 575 | [`require-from-string`](https://www.npmjs.com/package/require-from-string) | 2.0.2 | runtime | MIT | transitive | `prisma` | 2015-07-18 | 2018-04-09 | 2018-04-09 | 244,687,091 | 1 | none |
| 576 | [`resolve`](https://www.npmjs.com/package/resolve) | 2.0.0-next.7 | dev | MIT | transitive | `eslint-config-next` | 2011-06-18 | 2026-11-03 | 2026-05-15 | 325,319,324 | 1 | none |
| 577 | [`resolve-from`](https://www.npmjs.com/package/resolve-from) | 4.0.0 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2014-07-20 | 2019-04-15 | 2017-09-23 | 325,909,191 | 1 | none |
| 578 | [`resolve-pkg-maps`](https://www.npmjs.com/package/resolve-pkg-maps) | 1.0.0 | dev | MIT | transitive | `eslint-config-next` | 2022-12-14 | 2022-12-14 | 2022-12-14 | 146,324,948 | 1 | none |
| 579 | [`ret`](https://www.npmjs.com/package/ret) | 0.5.1 | runtime | MIT | transitive | `prisma` | 2011-12-21 | 2026-11-26 | 2026-10-17 | 64,782,804 | 1 | none |
| 580 | [`retry`](https://www.npmjs.com/package/retry) | 0.12.0 | runtime | MIT | transitive | `prisma` | 2011-05-13 | 2021-06-21 | 2018-04-09 | 176,290,512 | 1 | none |
| 581 | [`reusify`](https://www.npmjs.com/package/reusify) | 1.1.0 | dev | MIT | transitive | `eslint-config-next` | 2015-09-11 | 2025-02-25 | 2025-02-25 | 189,691,388 | 1 | none |
| 582 | [`robust-predicates`](https://www.npmjs.com/package/robust-predicates) | 3.0.3 | runtime | Unlicense | transitive | `prisma` | 2019-09-01 | 2026-03-22 | 2026-03-22 | 57,546,627 | 1 | none |
| 583 | [`rolldown`](https://www.npmjs.com/package/rolldown) | 1.3.4 | dev | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2017-01-01 | 2026-12-02 | 2026-11-26 | 196,300,555 | 4 | none |
| 584 | [`run-parallel`](https://www.npmjs.com/package/run-parallel) | 1.2.0 | dev | MIT | transitive | `eslint-config-next` | 2014-04-12 | 2021-02-10 | 2021-02-10 | 173,489,669 | 1 | none |
| 585 | [`safe-array-concat`](https://www.npmjs.com/package/safe-array-concat) | 1.1.4 | dev | MIT | transitive | `eslint-config-next` | 2023-04-20 | 2026-04-20 | 2026-04-20 | 124,835,406 | 1 | none |
| 586 | [`safe-push-apply`](https://www.npmjs.com/package/safe-push-apply) | 1.0.0 | dev | MIT | transitive | `eslint-config-next` | 2024-12-29 | 2024-12-29 | 2024-12-29 | 114,342,909 | 1 | none |
| 587 | [`safe-regex-test`](https://www.npmjs.com/package/safe-regex-test) | 1.1.0 | dev | MIT | transitive | `eslint-config-next` | 2022-09-22 | 2024-12-12 | 2024-12-12 | 143,955,994 | 1 | none |
| 588 | [`safe-regex2`](https://www.npmjs.com/package/safe-regex2) | 5.1.2 | runtime | MIT | transitive | `prisma` | 2019-02-18 | 2026-10-10 | 2026-10-10 | 37,048,152 | 2 | none |
| 589 | [`safer-buffer`](https://www.npmjs.com/package/safer-buffer) | 2.1.2 | runtime | MIT | transitive | `prisma` | 2018-03-19 | 2018-04-08 | 2018-04-08 | 267,110,200 | 1 | none |
| 590 | [`scheduler`](https://www.npmjs.com/package/scheduler) | 0.28.0 | runtime | MIT | transitive | `next`, `prisma`, `react-dom` | 2011-01-11 | 2026-12-04 | 2026-09-09 | 291,879,966 | 2 | none |
| 591 | [`semver`](https://www.npmjs.com/package/semver) | 6.3.2 | dev | ISC | transitive | `eslint-config-next` | 2011-02-12 | 2026-11-02 | 2026-11-02 | 1,245,418,609 | 4 | none |
| 592 | [`semver`](https://www.npmjs.com/package/semver) | 6.3.2 | dev | ISC | transitive | `eslint-config-next` | 2011-02-12 | 2026-11-02 | 2026-11-02 | 1,245,418,609 | 4 | none |
| 593 | [`semver`](https://www.npmjs.com/package/semver) | 6.3.2 | dev | ISC | transitive | `eslint-config-next` | 2011-02-12 | 2026-11-02 | 2026-11-02 | 1,245,418,609 | 4 | none |
| 594 | [`semver`](https://www.npmjs.com/package/semver) | 6.3.2 | dev | ISC | transitive | `eslint-config-next` | 2011-02-12 | 2026-11-02 | 2026-11-02 | 1,245,418,609 | 4 | none |
| 595 | [`semver`](https://www.npmjs.com/package/semver) | 6.3.2 | dev | ISC | transitive | `eslint-config-next` | 2011-02-12 | 2026-11-02 | 2026-11-02 | 1,245,418,609 | 4 | none |
| 596 | [`semver`](https://www.npmjs.com/package/semver) | 7.8.6 | runtime | ISC | transitive | `eslint-config-next`, `next` | 2011-02-12 | 2026-11-02 | 2026-11-02 | 1,245,418,609 | 4 | none |
| 597 | [`set-function-length`](https://www.npmjs.com/package/set-function-length) | 1.2.2 | dev | MIT | transitive | `eslint-config-next` | 2023-10-13 | 2024-03-09 | 2024-03-09 | 155,079,162 | 1 | none |
| 598 | [`set-function-name`](https://www.npmjs.com/package/set-function-name) | 2.0.2 | dev | MIT | transitive | `eslint-config-next` | 2017-09-14 | 2024-02-20 | 2024-02-20 | 126,379,199 | 2 | none |
| 599 | [`set-proto`](https://www.npmjs.com/package/set-proto) | 1.0.0 | dev | MIT | transitive | `eslint-config-next` | 2024-12-30 | 2024-12-30 | 2024-12-30 | 114,260,136 | 1 | none |
| 600 | [`sharp`](https://www.npmjs.com/package/sharp) | 0.35.6 | runtime, optional | Apache-2.0 | transitive | `next` | 2013-08-20 | 2026-11-28 | 2026-11-28 | 174,943,669 | 1 | none |
| 601 | [`shebang-command`](https://www.npmjs.com/package/shebang-command) | 2.0.0 | runtime | MIT | transitive | `eslint`, `eslint-config-next`, `prisma` | 2015-12-04 | 2019-09-06 | 2019-09-06 | 355,589,951 | 1 | none |
| 602 | [`shebang-regex`](https://www.npmjs.com/package/shebang-regex) | 3.0.0 | runtime | MIT | transitive | `eslint`, `eslint-config-next`, `prisma` | 2015-02-17 | 2021-08-13 | 2019-04-27 | 355,156,150 | 1 | none |
| 603 | [`side-channel`](https://www.npmjs.com/package/side-channel) | 1.1.1 | dev | MIT | transitive | `eslint-config-next` | 2019-12-02 | 2026-06-08 | 2026-06-08 | 276,335,174 | 1 | none |
| 604 | [`side-channel-list`](https://www.npmjs.com/package/side-channel-list) | 1.0.1 | dev | MIT | transitive | `eslint-config-next` | 2024-12-10 | 2026-04-08 | 2026-04-08 | 259,219,855 | 1 | none |
| 605 | [`side-channel-map`](https://www.npmjs.com/package/side-channel-map) | 1.0.1 | dev | MIT | transitive | `eslint-config-next` | 2024-12-10 | 2024-12-11 | 2024-12-11 | 245,710,887 | 1 | none |
| 606 | [`side-channel-weakmap`](https://www.npmjs.com/package/side-channel-weakmap) | 1.0.2 | dev | MIT | transitive | `eslint-config-next` | 2024-12-10 | 2024-12-11 | 2024-12-11 | 245,710,306 | 1 | none |
| 607 | [`signal-exit`](https://www.npmjs.com/package/signal-exit) | 3.0.7 | runtime | ISC | transitive | `prisma` | 2015-05-16 | 2023-07-29 | 2022-02-03 | 438,973,793 | 2 | none |
| 608 | [`signal-exit`](https://www.npmjs.com/package/signal-exit) | 4.1.0 | runtime | ISC | transitive | `prisma` | 2015-05-16 | 2023-07-29 | 2023-07-29 | 438,973,793 | 2 | none |
| 609 | [`source-map-js`](https://www.npmjs.com/package/source-map-js) | 1.3.0 | runtime | BSD-3-Clause | transitive | `@vitest/coverage-v8`, `next`, `vitest` | 2021-02-07 | 2026-11-29 | 2026-11-29 | 336,664,356 | 1 | none |
| 610 | [`split2`](https://www.npmjs.com/package/split2) | 4.2.0 | runtime | ISC | transitive | `@prisma/adapter-pg`, `pg` | 2014-03-12 | 2023-03-26 | 2023-03-26 | 158,291,988 | 1 | none |
| 611 | [`sql-escaper`](https://www.npmjs.com/package/sql-escaper) | 1.10.3 | runtime | MIT | transitive | `prisma` | 2026-02-04 | 2026-12-03 | 2026-12-03 | 20,009,317 | 2 | none |
| 612 | [`stable-hash`](https://www.npmjs.com/package/stable-hash) | 0.0.5 | dev | MIT | transitive | `eslint-config-next` | 2021-09-17 | 2025-06-02 | 2025-03-13 | 47,760,938 | 1 | none |
| 613 | [`std-env`](https://www.npmjs.com/package/std-env) | 3.10.0 | runtime | MIT | transitive | `prisma` | 2018-03-30 | 2026-09-29 | 2025-10-14 | 215,641,733 | 1 | none |
| 614 | [`std-env`](https://www.npmjs.com/package/std-env) | 4.3.0 | dev | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2018-03-30 | 2026-09-29 | 2026-09-29 | 215,641,733 | 1 | none |
| 615 | [`stop-iteration-iterator`](https://www.npmjs.com/package/stop-iteration-iterator) | 1.1.0 | dev | MIT | transitive | `eslint-config-next` | 2023-01-13 | 2024-12-13 | 2024-12-13 | 119,156,324 | 1 | none |
| 616 | [`string.prototype.includes`](https://www.npmjs.com/package/string.prototype.includes) | 2.0.1 | dev | MIT | transitive | `eslint-config-next` | 2014-11-20 | 2024-10-15 | 2024-10-15 | 59,913,638 | 2 | none |
| 617 | [`string.prototype.matchall`](https://www.npmjs.com/package/string.prototype.matchall) | 4.1.0 | dev | MIT | transitive | `eslint-config-next` | 2017-09-28 | 2026-08-28 | 2026-08-28 | 87,162,584 | 1 | none |
| 618 | [`string.prototype.repeat`](https://www.npmjs.com/package/string.prototype.repeat) | 1.0.0 | dev | MIT | transitive | `eslint-config-next` | 2013-12-20 | 2020-05-21 | 2020-05-21 | 73,216,161 | 2 | none |
| 619 | [`string.prototype.trim`](https://www.npmjs.com/package/string.prototype.trim) | 1.2.11 | dev | MIT | transitive | `eslint-config-next` | 2015-08-09 | 2026-06-05 | 2026-06-05 | 126,455,449 | 1 | none |
| 620 | [`string.prototype.trimend`](https://www.npmjs.com/package/string.prototype.trimend) | 1.0.10 | dev | MIT | transitive | `eslint-config-next` | 2017-12-19 | 2026-06-06 | 2026-06-06 | 130,677,300 | 2 | none |
| 621 | [`string.prototype.trimstart`](https://www.npmjs.com/package/string.prototype.trimstart) | 1.0.8 | dev | MIT | transitive | `eslint-config-next` | 2017-12-19 | 2024-03-21 | 2024-03-21 | 127,491,328 | 2 | none |
| 622 | [`strip-bom`](https://www.npmjs.com/package/strip-bom) | 3.0.0 | dev | MIT | transitive | `eslint-config-next` | 2014-04-04 | 2021-04-16 | 2016-04-30 | 222,143,420 | 1 | none |
| 623 | [`strip-json-comments`](https://www.npmjs.com/package/strip-json-comments) | 3.1.1 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2013-11-17 | 2026-11-14 | 2020-07-12 | 290,389,451 | 1 | none |
| 624 | [`styled-jsx`](https://www.npmjs.com/package/styled-jsx) | 5.1.6 | runtime | MIT | transitive | `next` | 2016-12-05 | 2025-04-30 | 2024-05-24 | 84,644,888 | 3 | none |
| 625 | [`supports-color`](https://www.npmjs.com/package/supports-color) | 7.2.0 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2014-06-14 | 2026-07-26 | 2020-08-28 | 699,885,362 | 1 | none |
| 626 | [`supports-preserve-symlinks-flag`](https://www.npmjs.com/package/supports-preserve-symlinks-flag) | 1.0.0 | dev | MIT | transitive | `eslint-config-next` | 2022-01-03 | 2022-01-03 | 2022-01-03 | 198,998,852 | 1 | none |
| 627 | [`tinybench`](https://www.npmjs.com/package/tinybench) | 6.2.5 | dev | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2022-04-29 | 2026-11-23 | 2026-11-23 | 183,190,149 | 3 | none |
| 628 | [`tinyexec`](https://www.npmjs.com/package/tinyexec) | 1.4.0 | dev | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2024-07-01 | 2026-12-05 | 2026-11-24 | 252,982,893 | 1 | none |
| 629 | [`tinyglobby`](https://www.npmjs.com/package/tinyglobby) | 0.2.17 | dev | MIT | transitive | `@vitest/coverage-v8`, `eslint-config-next`, `vitest` | 2024-07-22 | 2026-05-30 | 2026-05-30 | 325,755,049 | 1 | none |
| 630 | [`tinyrainbow`](https://www.npmjs.com/package/tinyrainbow) | 3.2.0 | dev | MIT | transitive | `@vitest/coverage-v8` | 2023-04-13 | 2026-12-05 | 2026-09-30 | 189,564,426 | 2 | none |
| 631 | [`to-regex-range`](https://www.npmjs.com/package/to-regex-range) | 5.0.1 | dev | MIT | transitive | `eslint-config-next` | 2015-08-07 | 2019-04-07 | 2019-04-07 | 222,918,992 | 2 | none |
| 632 | [`ts-api-utils`](https://www.npmjs.com/package/ts-api-utils) | 2.5.0 | dev | MIT | transitive | `eslint-config-next` | 2023-02-07 | 2026-03-21 | 2026-03-19 | 178,881,733 | 1 | none |
| 633 | [`tsconfig-paths`](https://www.npmjs.com/package/tsconfig-paths) | 3.15.0 | dev | MIT | transitive | `eslint-config-next` | 2016-12-30 | 2023-12-14 | 2023-12-14 | 162,569,286 | 4 | none |
| 634 | [`tslib`](https://www.npmjs.com/package/tslib) | 2.9.1 | runtime, optional | 0BSD | transitive | `next` | 2014-12-30 | 2026-10-30 | 2026-10-30 | 707,683,737 | 7 | none |
| 635 | [`tsx`](https://www.npmjs.com/package/tsx) | 4.23.15 | dev | MIT | yes (direct) | — | 2015-08-20 | 2026-09-20 | 2026-09-20 | 149,872,516 | 1 | none |
| 636 | [`type-check`](https://www.npmjs.com/package/type-check) | 0.4.0 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2013-09-29 | 2020-04-03 | 2020-04-03 | 203,043,072 | 1 | none |
| 637 | [`typed-array-buffer`](https://www.npmjs.com/package/typed-array-buffer) | 1.0.3 | dev | MIT | transitive | `eslint-config-next` | 2023-06-05 | 2024-12-18 | 2024-12-18 | 133,740,503 | 1 | none |
| 638 | [`typed-array-byte-length`](https://www.npmjs.com/package/typed-array-byte-length) | 1.0.3 | dev | MIT | transitive | `eslint-config-next` | 2023-07-14 | 2024-12-17 | 2024-12-17 | 122,615,461 | 1 | none |
| 639 | [`typed-array-byte-offset`](https://www.npmjs.com/package/typed-array-byte-offset) | 1.0.5 | dev | MIT | transitive | `eslint-config-next` | 2023-06-06 | 2026-09-17 | 2026-09-17 | 125,536,685 | 1 | none |
| 640 | [`typed-array-length`](https://www.npmjs.com/package/typed-array-length) | 1.0.8 | dev | MIT | transitive | `eslint-config-next` | 2020-01-19 | 2026-05-28 | 2026-05-28 | 126,083,893 | 1 | none |
| 641 | [`typescript`](https://www.npmjs.com/package/typescript) | 6.0.3 | runtime | Apache-2.0 | yes (direct) | — | 2012-10-01 | 2026-12-05 | 2026-04-16 | 464,400,185 | 7 | none |
| 642 | [`typescript-eslint`](https://www.npmjs.com/package/typescript-eslint) | 8.74.0 | dev | MIT | transitive | `eslint-config-next` | 2019-08-13 | 2026-12-04 | 2026-11-23 | 124,128,322 | 2 | none |
| 643 | [`unbox-primitive`](https://www.npmjs.com/package/unbox-primitive) | 1.1.0 | dev | MIT | transitive | `eslint-config-next` | 2019-08-11 | 2024-12-16 | 2024-12-16 | 126,465,087 | 1 | none |
| 644 | [`undici-types`](https://www.npmjs.com/package/undici-types) | 6.21.0 | runtime | MIT | transitive | `@prisma/adapter-pg`, `@types/node`, `@types/pg` +1 | 2023-09-19 | 2026-12-04 | 2024-11-13 | 552,584,678 | 2 | none |
| 645 | [`unrs-resolver`](https://www.npmjs.com/package/unrs-resolver) | 1.13.0 | dev | MIT | transitive | `eslint-config-next` | 2025-03-26 | 2026-10-31 | 2026-10-31 | 84,231,063 | 1 | none |
| 646 | [`update-browserslist-db`](https://www.npmjs.com/package/update-browserslist-db) | 1.4.0 | dev | MIT | transitive | `eslint-config-next` | 2022-06-21 | 2026-11-16 | 2026-11-16 | 275,468,185 | 1 | none |
| 647 | [`uri-js`](https://www.npmjs.com/package/uri-js) | 4.4.1 | dev | BSD-2-Clause | transitive | `eslint`, `eslint-config-next` | 2012-03-13 | 2021-01-10 | 2021-01-10 | 214,912,952 | 1 | none |
| 648 | [`valibot`](https://www.npmjs.com/package/valibot) | 1.4.2 | runtime | MIT | transitive | `prisma` | 2023-07-12 | 2026-12-04 | 2026-06-28 | 37,786,837 | 1 | none |
| 649 | [`vite`](https://www.npmjs.com/package/vite) | 8.4.1 | dev | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2020-04-21 | 2026-12-02 | 2026-12-02 | 301,346,015 | 3 | none |
| 650 | [`vitest`](https://www.npmjs.com/package/vitest) | 5.1.2 | dev | MIT | yes (direct) | — | 2021-12-03 | 2026-11-30 | 2026-11-25 | 199,262,790 | 5 | none |
| 651 | [`which`](https://www.npmjs.com/package/which) | 2.0.2 | runtime | ISC | transitive | `eslint`, `eslint-config-next`, `prisma` | 2011-08-07 | 2026-05-08 | 2019-11-18 | 508,708,087 | 4 | none |
| 652 | [`which-boxed-primitive`](https://www.npmjs.com/package/which-boxed-primitive) | 1.1.1 | dev | MIT | transitive | `eslint-config-next` | 2019-08-10 | 2024-12-16 | 2024-12-16 | 130,849,650 | 1 | none |
| 653 | [`which-builtin-type`](https://www.npmjs.com/package/which-builtin-type) | 1.2.1 | dev | MIT | transitive | `eslint-config-next` | 2020-01-25 | 2024-12-13 | 2024-12-13 | 117,698,054 | 1 | none |
| 654 | [`which-collection`](https://www.npmjs.com/package/which-collection) | 1.0.2 | dev | MIT | transitive | `eslint-config-next` | 2019-11-13 | 2024-03-08 | 2024-03-08 | 123,115,080 | 1 | none |
| 655 | [`which-typed-array`](https://www.npmjs.com/package/which-typed-array) | 1.1.24 | dev | MIT | transitive | `eslint-config-next` | 2015-10-05 | 2026-09-18 | 2026-09-18 | 160,035,622 | 1 | none |
| 656 | [`why-is-node-running`](https://www.npmjs.com/package/why-is-node-running) | 3.2.1 | dev | MIT | transitive | `@vitest/coverage-v8`, `vitest` | 2016-02-09 | 2026-10-09 | 2024-10-29 | 181,059,955 | 2 | none |
| 657 | [`word-wrap`](https://www.npmjs.com/package/word-wrap) | 1.2.5 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2014-03-30 | 2023-07-22 | 2023-07-22 | 189,373,080 | 2 | none |
| 658 | [`xtend`](https://www.npmjs.com/package/xtend) | 4.0.2 | runtime | MIT | transitive | `@prisma/adapter-pg`, `@types/pg`, `pg` | 2012-05-23 | 2019-07-08 | 2019-07-08 | 149,008,964 | 1 | none |
| 659 | [`yallist`](https://www.npmjs.com/package/yallist) | 3.1.1 | dev | ISC | transitive | `eslint-config-next` | 2015-12-18 | 2024-04-09 | 2019-09-30 | 447,398,558 | 1 | none |
| 660 | [`yocto-queue`](https://www.npmjs.com/package/yocto-queue) | 0.1.0 | dev | MIT | transitive | `eslint`, `eslint-config-next` | 2020-11-24 | 2025-11-11 | 2020-11-24 | 284,678,445 | 1 | none |
| 661 | [`zeptomatch`](https://www.npmjs.com/package/zeptomatch) | 2.1.0 | runtime | MIT | transitive | `prisma` | 2023-02-06 | 2025-10-19 | 2025-10-19 | 12,308,329 | 1 | none |
| 662 | [`zod`](https://www.npmjs.com/package/zod) | 4.6.7 | runtime | MIT | yes (direct) | — | 2020-03-07 | 2026-10-12 | 2026-10-12 | 466,324,467 | 1 | none |
| 663 | [`zod-validation-error`](https://www.npmjs.com/package/zod-validation-error) | 4.0.2 | dev | MIT | transitive | `eslint-config-next` | 2022-08-30 | 2025-11-03 | 2025-09-19 | 80,689,372 | 3 | none |
