# Validation baseline

## Running the checks

Select the pinned tools, run `./scripts/bootstrap` once (`--no-hooks` skips `prek install`), then `./scripts/verify`. Pre-push runs the same command. No env file or secret is needed, and nothing is written to tracked paths.

| Command | Runs |
| --- | --- |
| `./scripts/verify` | All groups below, in order |
| `./scripts/verify --only fast` (or `--fast`) | Conflict-marker, private-key and large-file checks, HTTP contract pin, ESLint, JSDoc typecheck |
| `./scripts/verify --only test` | Vitest (half the cores) and offline release-qualification / promotion-gate negative tests (`scripts/release.test.mjs`) |
| `./scripts/verify --only build` | Production build into a temp directory with synthetic public settings, then checks that builds with a missing, malformed, path-bearing or localhost `VITE_API_URL` fail |
| `node scripts/release-qualify.mjs` | Ties a merged SHA to required verification results, runtime/contract pins, Vercel target checks, and optional built `dist/` artifact qualification (see [RELEASE_AND_RECOVERY.md](RELEASE_AND_RECOVERY.md)) |
| `./scripts/verify-live` | Scheduled / pre-release bounded read-only availability probe against `app.clipinsights.org` (never run in `./scripts/verify` or required PR checks) |

A failing group prints the command that reproduces it. A wrong Node, npm or prek version exits 2.

Tests are offline: `src/test/setup.js` fails any test that makes a `fetch`, XHR or WebSocket request it did not mock, even if the app code catches the error.

`MainLayout.test.jsx` statically imports `./Workspace`. Without that preload, Vite transforms the lazy chunk inside `waitFor`'s 1 s window and the first tests time out on a busy machine. Keep the import; do not raise timeouts instead.

## Revision and local checks

Inspected `t3/saturn-white-redesign` at `10d98d92d4dcca8c249349c6a64b4c89eec73717`. Compared with `origin/main` at `2e2b064f2b43b65f7ec5f742c50712bee247dfb0`, `git rev-list --left-right --count origin/main...HEAD` is `1 0` and the trees are identical. The public repository was checked on 17 December 2026. GitHub reported a Free organization, `main` unprotected, no rulesets, Actions disabled, and no deployment records. Repository admins are `anaswaleedtahir` and `zubayr-ahmad`.

The checkout uses `.nvmrc` for Node 22.24.0, `package.json` packageManager `npm@10.9.9`, and `.tool-versions` prek 0.6.1. Install with `npm ci`. No secret is needed for checks. For local app use, public Vite OAuth and API settings are documented in `docs/DEVELOPMENT.md`. Never put private credentials in browser variables.

Use the following commands from the repository root.

| Command | Purpose |
| --- | --- |
| `npm run lint` | ESLint |
| `npm test` or `npx --no-install vitest run` | Vitest |
| `npm run build` | Vite production bundle |
| `npm run dev` / `npm run preview` | Local app / built app preview |

Vitest uses `vitest.config.js` and `src/test/setup.js`. The `*.test.js` and `*.test.jsx` files are colocated under `src`. Main review paths include `src/context/AuthContext.test.jsx`, `src/services/authService.test.js`, `src/pages/Login/PlanFlow.test.jsx`, `src/pages/Signup/Signup.test.jsx`, `src/pages/Pricing/Pricing.test.jsx`, `src/services/paddle.test.js`, `src/services/fileService.test.js`, `src/pages/Files/Files.test.jsx`, `src/pages/Folders/Folders.test.jsx` and `src/context/AccountUsageContext.test.jsx`.

`prek.toml` runs conflict-marker, private-key and 1 MB added-file checks plus staged JS/JSX ESLint at pre-commit. Pre-push runs `./scripts/verify`. Install hooks with `prek install`. Run stages with `prek run --all-files` and `prek run --all-files --stage pre-push`. These local hooks complement the hosted CI workflow in `.github/workflows/verify.yml`, which requires Actions and branch protection to be enabled in repository settings before it acts as a merge gate.

## Measured baseline · 17 December 2026

Linux x86-64, UTC, clean source export, `npm ci --no-audit --no-fund --prefer-offline`, synthetic build settings and no developer environment files. The baseline build used `VITE_API_URL=http://127.0.0.1:1`, which production builds now reject; `./scripts/verify` supplies its own synthetic settings. Never publish these artifacts. Times include command startup and depend on cache and machine load. Both prek stages were registered through Git configuration. On this checkout, `git hook list pre-commit` and `git hook list pre-push` show them even when the hooks directory contains only samples.

A clean install took 3.96 s. ESLint passed in 1.81 s and the production build in 4.08 s. npm warned about the deprecated transitive dependency `whatwg-encoding@3.1.1`. Vite ignored module-level `use client` directives.

The default suite passed 191 tests in 6.44 s on the first run. A repeat during concurrent verification passed 190 and failed one in 6.31 s. [MainLayout.test.jsx](../src/layouts/MainLayout.test.jsx#L50) timed out waiting for the lazy workspace loading state to disappear. Three subsequent runs of `npm test -- --maxWorkers=2` each passed all 191 tests across 28 files in 20.06–20.33 s with no skips. The cause was loading synchronization and has since been fixed; see [Running the checks](#running-the-checks).

## CI

`.github/workflows/verify.yml` defines the `web-app-verify` job on `ubuntu-24.04` (20-minute timeout) triggered on `pull_request` to `main`, `push` to `main`, `merge_group`, and `workflow_dispatch`. It runs `./scripts/bootstrap --no-hooks` and `./scripts/verify` with `permissions: contents: read` and no secrets exposed to PR code.

If CI fails, reproduce the failing group locally using the printed command:

```bash
./scripts/verify --only <group>
```

GitHub Actions must be enabled by an authorized operator before the workflow runs on GitHub. GitHub returned no combined commit status on the inspected main tip. [Vercel supports Node 22.x](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions) with managed patch updates. Confirm the actual project runtime in deployment logs.

## Compatibility and review

Keep legacy `/api/userspace/files/` and `/api/userspace/storage-info/` aliases alongside canonical `/api/files/files/` and `/api/files/storage-info/` until client adoption is measured. Auth errors can arrive as `{errors: {non_field_errors: [...]}}`, field-level `errors`, `{message}`, `{error}` or `{msg}`. Preserve status codes, field errors and nested verification-required 403 details. Auth refreshes on 401 and migrates legacy encrypted tokens. No client compatibility expiry has been set. Preserve delayed billing activation and retry states so an uncertain payment does not invite a duplicate charge.

| Area | Proposed admin owner | Review paths |
| --- | --- | --- |
| Auth | `anaswaleedtahir` | `src/context/`, `src/services/authService.js`, login and signup tests |
| Billing | `zubayr-ahmad` | `src/pages/Pricing/`, `src/services/billingService.js`, `src/services/paddle.js` and tests |
| Files | `anaswaleedtahir` | `src/services/fileService.js`, `src/context/LibraryContext.jsx`, Files and Folders tests |
| CI policy | `zubayr-ahmad` | `prek.toml`, package scripts and any proposed workflow or branch rules |

The two admins are suggested reviewers. No owner policy was changed.

## Deployment and recovery

The app links to `app.clipinsights.org`. `vercel.json` configures SPA rewrites. `.github/workflows/verify.yml` records `release-evidence.json` on `main`, `.github/workflows/sync-vercel.yml` gates mirroring to `zubayr-ahmad/clip-insights-fe` on green `web-app-verify` and `web-app-e2e` check runs for the exact resolved SHA, and `.github/workflows/scheduled-advisory.yml` separates scheduled read-only availability, dependency advisories, and seeded randomized Vitest runs from required PR checks.

Vercel project ID, production `VITE_*` values in Vercel, deployed SHA, operator permissions, and rollback deployment ID remain unverified until confirmed by an authorized operator. See [RELEASE_AND_RECOVERY.md](RELEASE_AND_RECOVERY.md) for the distinct target inventory, executable release qualification command, open release risks, and rollback rehearsal procedure.

## Pull request review

The [factory review guide](../scripts/factory/README.md) explains the acceptance criteria, risk report and optional AI review. Keep the repository verifier and manual review in place.
