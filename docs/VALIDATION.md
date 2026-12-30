# Validation baseline

## Running the checks

Select the pinned tools (`Node 22.24.0`, `npm 10.9.9`, `prek 0.6.1`, plus Python 3.11+), run `./scripts/bootstrap` once (`--no-hooks` skips `prek install`), then `./scripts/verify`. Pre-push runs the same command. No env file, backend server, or production credential is needed to obtain the exact CI `web-app-verify` verdict locally, and nothing is written to tracked paths. Run `npm run test:e2e` (after `npx --no-install playwright install chromium`) to reproduce `web-app-e2e` locally.

| Command | Runs |
| --- | --- |
| `./scripts/verify` | All groups below, in order (exact CI `web-app-verify` verdict) |
| `./scripts/verify --only fast` (or `--fast`) | Conflict-marker, private-key and large-file checks, HTTP contract pin (`node scripts/http-contract.mjs`), ESLint, JSDoc typecheck |
| `./scripts/verify --only test` | Vitest (half the cores), offline release-qualification / promotion-gate negative tests (`scripts/release.test.mjs`), offline factory review & governance unit tests (`python3 -B -m unittest discover -s scripts/factory -p 'test_*.py'`), and governance/doc-link validation (`python3 -B scripts/factory/metrics.py validate`) |
| `./scripts/verify --only build` | Production build into a temp directory with synthetic public settings, then checks that builds with a missing, malformed, path-bearing or localhost `VITE_API_URL` fail |
| `npm run test:e2e` | Offline real-browser Playwright journeys against the built SPA with a synthetic loopback API harness (exact CI `web-app-e2e` verdict) |
| `node scripts/release-qualify.mjs` | Ties a merged SHA to required verification results, runtime/contract pins, Vercel target checks, and optional built `dist/` artifact qualification (see [RELEASE_AND_RECOVERY.md](RELEASE_AND_RECOVERY.md)) |
| `./scripts/verify-live` | Scheduled / pre-release bounded read-only availability probe against `app.clipinsights.org` (never run in `./scripts/verify` or required PR checks) |

A failing group prints the command that reproduces it. A wrong Node, npm or prek version exits 2.

Tests are offline: `src/test/setup.js` fails any test that makes a `fetch`, XHR or WebSocket request it did not mock, even if the app code catches the error.

`MainLayout.test.jsx` statically imports `./Workspace`. Without that preload, Vite transforms the lazy chunk inside `waitFor`'s 1 s window and the first tests time out on a busy machine. Keep the import; do not raise timeouts instead.

## Revision and local checks

The repository uses `.nvmrc` for Node `22.24.0`, `package.json` `packageManager` `npm@10.9.9`, and `.tool-versions` `prek 0.6.1`. Install locked dependencies with `./scripts/bootstrap` (`npm ci --no-audit --no-fund` + `prek install`). No secret is needed for verification. For interactive local app use, public Vite OAuth and API settings are documented in [DEVELOPMENT.md](DEVELOPMENT.md). Never put private credentials in browser variables.

Use the following commands from the repository root.

| Command | Purpose |
| --- | --- |
| `./scripts/bootstrap` | Locked install (`npm ci`) and `prek install` |
| `./scripts/verify` | Full local verification matching CI `web-app-verify` |
| `npm run lint` | ESLint |
| `npm run typecheck` | JSDoc type check of `src/services` against `contracts/http/schema.d.ts` |
| `npm test` or `npx --no-install vitest run` | Vitest |
| `npm run test:e2e` | Playwright browser E2E suite (offline synthetic API) |
| `npm run build` | Vite production bundle |
| `npm run dev` / `npm run preview` | Local app / built app preview |

Vitest uses `vitest.config.js` and `src/test/setup.js`. The `*.test.js` and `*.test.jsx` files are colocated under `src`. Main review paths include `src/context/AuthContext.test.jsx`, `src/services/authService.test.js`, `src/pages/Login/PlanFlow.test.jsx`, `src/pages/Signup/Signup.test.jsx`, `src/pages/Pricing/Pricing.test.jsx`, `src/pages/Pricing/Handoff.test.jsx`, `src/hooks/usePlanActivation.test.jsx`, `src/services/billingService.test.js`, `src/services/paddle.test.js`, `src/services/fileService.test.js`, `src/pages/Files/Files.test.jsx`, `src/pages/Folders/Folders.test.jsx`, `src/context/AccountUsageContext.test.jsx`, `src/services/httpContracts.test.jsx`, and `src/test/architecture.test.js`.

`prek.toml` runs conflict-marker, private-key and 1 MB added-file checks, staged ESLint, and service typecheck at pre-commit. Pre-push runs `./scripts/verify`. Install hooks with `./scripts/bootstrap` (or `prek install`). Run stages manually with `prek run --all-files` and `prek run --all-files --stage pre-push`.

## Measured baseline · 17 December 2026 (historical)

Initial baseline captured on `t3/saturn-white-redesign` at `10d98d92d4dcca8c249349c6a64b4c89eec73717` (tree identical to `origin/main` at `2e2b064f2b43b65f7ec5f742c50712bee247dfb0`), Linux x86-64, UTC, clean source export, `npm ci --no-audit --no-fund --prefer-offline`, synthetic build settings and no developer environment files. The baseline build used `VITE_API_URL=http://127.0.0.1:1`, which production builds now reject; `./scripts/verify` supplies its own synthetic settings. Never publish these artifacts. Times include command startup and depend on cache and machine load.

A clean install took 3.96 s. ESLint passed in 1.81 s and the production build in 4.08 s. npm warned about the deprecated transitive dependency `whatwg-encoding@3.1.1`. Vite ignored module-level `use client` directives.

The default suite passed 191 tests in 6.44 s on the first run. A repeat during concurrent verification passed 190 and failed one in 6.31 s. [MainLayout.test.jsx](../src/layouts/MainLayout.test.jsx#L50) timed out waiting for the lazy workspace loading state to disappear. Three subsequent runs of `npm test -- --maxWorkers=2` each passed all 191 tests across 28 files in 20.06–20.33 s with no skips. The cause was loading synchronization and has since been fixed; see [Running the checks](#running-the-checks).

## CI

[.github/workflows/verify.yml](../.github/workflows/verify.yml) defines the required `web-app-verify` and `web-app-e2e` jobs (enforced by ruleset `29739029`) on `ubuntu-24.04` (20-minute timeout) triggered on `pull_request` to `main`, `push` to `main`, `merge_group`, and `workflow_dispatch`, with `permissions: contents: read` and no secrets exposed to PR code.

If CI fails, reproduce the failing group locally using the printed command:

```bash
./scripts/verify --only <group>
# or for browser E2E failures:
npm run test:e2e
```

[Vercel supports Node 22.x](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions) with managed patch updates. Confirm the actual project runtime in deployment logs.

## Compatibility and ownership

Keep legacy `/api/userspace/files/` and `/api/userspace/storage-info/` aliases alongside canonical `/api/files/files/` and `/api/files/storage-info/` until client adoption is measured. Auth errors can arrive as `{errors: {non_field_errors: [...]}}`, field-level `errors`, `{message}`, `{error}` or `{msg}`. Preserve status codes, field errors and nested verification-required 403 details. Auth refreshes on 401 and migrates legacy encrypted tokens. No client compatibility expiry has been set. Preserve duplicate-checkout protection across active, trialing, `paused`, `past_due`, and `checkout_pending` states as well as delayed billing activation status retry so an uncertain payment never invites a duplicate charge.

**Confirmed release approvers (recorded 21 December 2026):** `@anaswaleedtahir` and `@zubayr-ahmad`. Ownership of verification, release, and operations files is enforced via [.github/CODEOWNERS](../.github/CODEOWNERS).

| Area | Owner | Review paths |
| --- | --- | --- |
| Auth | `@anaswaleedtahir` | `src/context/`, `src/services/authService.js`, login and signup tests |
| Billing | `@zubayr-ahmad` | `src/pages/Pricing/`, `src/services/billingService.js`, `src/services/paddle.js`, `src/hooks/usePlanActivation.js` and tests |
| Files | `@anaswaleedtahir` | `src/services/fileService.js`, `src/context/LibraryContext.jsx`, Files and Folders tests |
| CI, release & operations | `@zubayr-ahmad`, `@anaswaleedtahir` | `.github/`, `scripts/`, `prek.toml`, `docs/VALIDATION.md`, `docs/RELEASE_AND_RECOVERY.md`, `docs/OPERATIONS.md`, `ENGINEERING.md` |

## Deployment, recovery, and operations

The app links to `app.clipinsights.org`. `vercel.json` configures SPA rewrites. [.github/workflows/verify.yml](../.github/workflows/verify.yml) records `release-evidence.json` on `main`, [.github/workflows/sync-vercel.yml](../.github/workflows/sync-vercel.yml) gates mirroring to `zubayr-ahmad/clip-insights-fe` on green `web-app-verify` and `web-app-e2e` check runs for the exact resolved SHA, and [.github/workflows/scheduled-advisory.yml](../.github/workflows/scheduled-advisory.yml) separates scheduled read-only availability, dependency advisories, and seeded randomized Vitest runs from required PR checks.

**Scheduled live qualification policy (confirmed 21 December 2026):** Existing approved test accounts may be used where configured, with **no paid calls** (never initiate real payments or paid AI usage). Because no test-account secrets are configured in Actions for `Clip-Insights/web-app`, scheduled live runs execute read-only public GET probes only.

See [RELEASE_AND_RECOVERY.md](RELEASE_AND_RECOVERY.md) for the distinct target inventory, executable release qualification command, open release risks, and rollback rehearsal procedure, and [OPERATIONS.md](OPERATIONS.md) for L3 weekly rollout metrics, flake/exception governance, dependency update policy, and escaped incident response.

## Pull request review

The [factory review guide](../scripts/factory/README.md) explains the acceptance criteria, risk report and optional AI review. Fill out [.github/pull_request_template.md](../.github/pull_request_template.md) and keep the repository verifier and manual review in place.
