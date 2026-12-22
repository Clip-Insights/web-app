# Local development

Setup, configuration, build, verification, and troubleshooting instructions for the Clip Insights web app (`Clip-Insights/web-app`).

## Pinned toolchain and platform prerequisites

Verification scripts enforce exact tool versions via `scripts/toolchain` (exit code `2` on mismatch):

| Tool | Pinned version | Pin file |
| --- | --- | --- |
| Node.js | `22.24.0` | `.nvmrc`, `.tool-versions` |
| npm | `10.9.9` | `package.json` (`packageManager`) |
| prek | `0.6.1` | `.tool-versions`, `prek.toml` |
| Python | `3.9+` | Standard library only (`scripts/factory/`) |

### macOS and Linux setup

- **Node.js `22.24.0` / npm `10.9.9`:** Use `fnm`, `nvm`, `mise`, or `asdf` to install and activate `22.24.0` (bundled with npm `10.9.9`).
- **prek `0.6.1`:** Install once per machine with `uv tool install prek==0.6.1` or `pipx install prek==0.6.1`.
- **Playwright Chromium (for `npm run test:e2e`):**
  - macOS: `npx --no-install playwright install chromium`
  - Linux: `npx --no-install playwright install --with-deps chromium`

## Clean-clone bootstrap and exact CI verdict (zero credentials)

No `.env` file, backend server, or production credential is required to install dependencies and reproduce the exact CI checks (`web-app-verify` and `web-app-e2e`):

```bash
git clone https://github.com/Clip-Insights/web-app.git
cd web-app
./scripts/bootstrap     # npm ci --no-audit --no-fund + prek install (`--no-hooks` skips Git hooks)
./scripts/verify        # exact CI `web-app-verify` verdict (fast, test, build)
npm run test:e2e        # exact CI `web-app-e2e` verdict (offline synthetic API harness)
```

Run a single verification group with `./scripts/verify --only fast|test|build` (or `./scripts/verify --fast`). See [VALIDATION.md](VALIDATION.md#running-the-checks).

## Interactive development against a backend

To run the interactive Vite dev server (`npm run dev`), point it at a running [Clip Insights backend](https://github.com/Clip-Insights/backend) (default dev origin `http://localhost:8000`) and create `.env.local` with a public Google OAuth client ID if testing Google sign-in. For local production-style builds without editing committed placeholders, use `.env.production.local`.

| Variable | Purpose |
| --- | --- |
| `VITE_API_URL` | Production backend origin (`https://host`), without `/api` or a trailing slash. A production build fails if it is missing, malformed, or a localhost or test origin. Development uses `http://localhost:8000`. |
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth **Web application** client ID for Google sign-in. |

Vite embeds `VITE_*` values in the browser bundle. Use public configuration only; backend secrets belong on the server. See [ARCHITECTURE.md](../ARCHITECTURE.md) for session handling and API configuration.

## Commands

```bash
./scripts/bootstrap                                               # locked install + prek hooks
./scripts/verify                                                  # fast + test + build checks (runs on pre-push and CI)
./scripts/verify --only fast|test|build                           # run one verification group
npm run dev                                                       # Vite dev server (http://localhost:5173)
npm run build                                                     # production build -> dist/
npm run preview                                                   # preview the production build locally
npm run lint                                                      # ESLint over the project
npm run typecheck                                                 # JSDoc type check of src/services (tsconfig.services.json)
npm test                                                          # Vitest unit/component test suite
npm run test:e2e                                                  # Playwright browser journeys against built SPA (offline)
node scripts/http-contract.mjs                                    # verify pinned backend HTTP contracts offline
python3 -B -m unittest discover -s scripts/factory -p 'test_*.py' # offline PR review & L3 governance tests
python3 -B scripts/factory/metrics.py validate                    # validate governance.json, expiries, scenarios, and doc links
```

## Project structure

```text
src/
  pages/        # route screens: Dashboard, Files, Folders, Login, Signup,
                # ResetPassword, VerifyEmail, Pricing, Settings, Static
  components/   # reusable UI by area (Auth, Brand, Cards, CommandPalette, Dashboard,
                # Feedback, Header, Library, Loading, Sidebar, Usage) + ui/ (shadcn)
  layouts/      # MainLayout.jsx and lazy Workspace.jsx shell
  context/      # AuthContext, AccountUsageContext, LibraryContext + hooks
  hooks/        # useLibrary, useAsyncResource, useFileSelection, usePlanActivation
  services/     # apiService.js (axios client + getApiUrl) and per-feature HTTP services
  lib/          # pure helpers (allowance, library, pricing, theme, videoLength)
  utils/        # pageTitle, planSelection, route metadata
  config/       # buildEnv.js production env validation
  styles/       # theme.css design tokens (Tailwind CSS v4)
  routes/       # routes.jsx (react-router v7)
  test/         # setup.js (offline network guard) and architecture.test.js
contracts/http/ # pinned backend OpenAPI schema, fixtures, lock.json, and schema.d.ts
e2e/            # Playwright real-browser journeys (dashboard-files.spec.js)
scripts/        # bootstrap, verify, check, test-e2e, http-contract.mjs, release-qualify.mjs, factory/
```

**Conventions worth knowing** (full standards in [AGENTS.md](../AGENTS.md)):

- All HTTP goes through `src/services/*` (`getApiUrl` in `src/services/apiService.js` and `authRequest` from `useAuth()`).
- Auth is centralized in `src/context/AuthContext.jsx` — read auth state/actions via `useAuth()`; never duplicate token logic.
- Styling uses **Tailwind CSS v4** utilities in `src/index.css` and brand CSS variables in `src/styles/theme.css` (there is no `tailwind.config.js`).
- Surface user feedback and API errors via **`sonner`** (`src/services/Utils.jsx`) — never fail silently and never use `alert()`.

## Common failures and reproduction commands

| Failure symptom | Cause | Reproduction / fix |
| --- | --- | --- |
| Exit code `2`: `Expected Node v22.24.0...` (or npm / prek mismatch) | Wrong active toolchain version | Activate Node `22.24.0`, npm `10.9.9`, and `prek 0.6.1`, then rerun `./scripts/bootstrap` |
| Vitest fails with unmocked `fetch` / XHR / WebSocket error | `src/test/setup.js` blocks live network calls in tests | Mock the service or `authRequest` and rerun `npx --no-install vitest run <test-file>` |
| HTTP contract pin or typecheck fails | Local drift in `contracts/http/` or service JSDoc mismatch | Run `node scripts/http-contract.mjs` and `npm run typecheck` (or `./scripts/verify --only fast`) |
| ESLint / architecture test rejects `axios`, `fetch`, or `getApiUrl` | Component or hook bypassed `src/services/*` | Move HTTP logic into `src/services/*` and rerun `npm run lint && npx --no-install vitest run src/test/architecture.test.js` |
| `./scripts/verify --only build` rejects `VITE_API_URL` | Missing, malformed, path-bearing, or localhost origin in production build | Reproduce with `./scripts/verify --only build` and check `src/config/buildEnv.js` |
| `npm run test:e2e` fails with missing Chromium binary or UI failure | Browser binary not installed or browser regression | Run `npx --no-install playwright install chromium` then `npm run test:e2e`; inspect traces in `test-results/` |
| `metrics.py validate` fails in `./scripts/verify --only test` | Broken markdown link, missing scenario test file, or expired exception/flake | Reproduce with `python3 -B scripts/factory/metrics.py validate` and inspect `scripts/factory/governance.json` |

## Build output

The app builds to a static SPA in `dist/`. `vercel.json` rewrites SPA routes to `index.html` and sets immutable cache headers on `/assets/*`. Build-time configuration supplies `VITE_API_URL` and `VITE_GOOGLE_CLIENT_ID`.

```bash
npm run build    # outputs a static bundle to dist/
```

## Ownership and operations

- **Confirmed release approvers (recorded 21 December 2026):** `@anaswaleedtahir` (Auth, Files, Dashboard UI) and `@zubayr-ahmad` (Billing, CI/verification, Vercel deployment & recovery).
- **Scheduled live qualification policy:** Existing approved test accounts where configured, with **no paid calls** (never trigger real checkouts or paid AI calls).
- See [VALIDATION.md](VALIDATION.md), [RELEASE_AND_RECOVERY.md](RELEASE_AND_RECOVERY.md), and [OPERATIONS.md](OPERATIONS.md) for full CI, promotion, rollback, and L3 weekly metrics procedures.
