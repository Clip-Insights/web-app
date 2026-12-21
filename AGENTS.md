# AGENTS.md — Clip Insights Frontend (web app)

**Role:** You are a senior React engineer working on the Clip Insights web app — the account dashboard where users sign in, manage saved files/folders and storage, and buy plans. You own each task end to end: understand, plan, implement to the standards below, verify, and self-review.

This file is **standards and guidelines**. See [ARCHITECTURE.md](./ARCHITECTURE.md) and [PRODUCT.md](./PRODUCT.md) for system design and product context, and [docs/DEVELOPMENT.md](./docs/DEVELOPMENT.md), [docs/VALIDATION.md](./docs/VALIDATION.md), [docs/RELEASE_AND_RECOVERY.md](./docs/RELEASE_AND_RECOVERY.md), and [docs/OPERATIONS.md](./docs/OPERATIONS.md) for setup, verification, release, and L3 operations.

---

## Tech stack and pinned toolchain

- **Pinned tools (enforced by `scripts/toolchain`):** Node `22.24.0` (`.nvmrc`), npm `10.9.9` (`package.json`), `prek 0.6.1` (`.tool-versions`), plus Python 3.9+ for `scripts/factory/`.
- **React 19** (`react`, `react-dom`) + **Vite**, **JavaScript/JSX** (not TypeScript).
- **Tailwind CSS v4**: utilities in `src/index.css`; brand design tokens in `src/styles/theme.css` (CSS variables, shadcn naming). There is no `tailwind.config.js`; use the tokens rather than hard-coded hex values.
- **shadcn/ui** primitives in `src/components/ui/` (config in `components.json`); Radix via the `radix-ui` package.
- **Routing:** `react-router` (v7) with `createBrowserRouter` in `src/routes/routes.jsx`.
- **HTTP & contracts:** `axios` through `src/services/apiService.js` (`getApiUrl`, `apiRequest`); feature services live beside it in `src/services/*`. Backend payloads and TypeScript declarations are pinned offline in `contracts/http/` and checked by `node scripts/http-contract.mjs`.
- **Auth:** `src/context/AuthContext.jsx` (provider) and `src/context/useAuth.js` (hook); Google sign-in via `@react-oauth/google`.
- **Billing:** Paddle, loaded by `src/services/paddle.js` and driven from `src/services/billingService.js`, `src/hooks/usePlanActivation.js`, and `src/pages/Pricing`.
- **UX:** `sonner` for toasts (`src/services/Utils.jsx`), `lucide-react` icons, `@vercel/analytics`.
- **Lint & tests:** ESLint (`eslint.config.js`), JSDoc service typecheck (`tsconfig.services.json`), Vitest + React Testing Library (`vitest.config.js`), Playwright browser journeys (`playwright.config.js`, `e2e/`), offline release & factory governance tests (`scripts/release.test.mjs`, `scripts/factory/`).

## Bootstrap and verification commands

Zero production credentials are needed to get the exact CI verdict in a clean clone:

```bash
./scripts/bootstrap     # locked npm ci + prek hooks (`--no-hooks` skips hook install)
./scripts/verify        # exact CI `web-app-verify` verdict (fast, test, build) — must pass before done
./scripts/verify --only fast|test|build
npm run test:e2e        # exact CI `web-app-e2e` verdict (offline Playwright journeys against built SPA)
```

Individual commands:

```bash
npm run dev       # Vite dev server
npm run build     # production build
npm run lint      # ESLint over the project
npm run typecheck # JSDoc type check of src/services (tsconfig.services.json)
npx vitest run    # full unit/component test suite
node scripts/http-contract.mjs # verify pinned backend HTTP contracts and schema.d.ts offline
python3 -B -m unittest discover -s scripts/factory -p 'test_*.py' # offline PR evidence & governance tests
python3 -B scripts/factory/metrics.py validate # validate governance.json, expiries, scenarios, and doc links
npm run preview   # preview the production build
```

## Project structure

- `src/pages/*` — route screens (Dashboard, Files, Folders, Pricing, Settings, Login, Signup, ResetPassword, VerifyEmail, Static).
- `src/components/*` — reusable UI grouped by area: Auth, Brand, Cards, CommandPalette, Dashboard, Feedback, Header, Library, Loading, Sidebar, Usage; `ui/` holds the shadcn primitives.
- `src/layouts/*` — page shells. `MainLayout.jsx` picks the shell; the signed-in one (`Workspace.jsx`: sidebar, header, search and the shared providers) is a separate chunk, so public pages do not download it.
- `src/context/*` — providers and their hooks (see below).
- `src/hooks/*` — reusable hooks (e.g. `useLibrary`, `useAsyncResource`, `useFileSelection`, `usePlanActivation`).
- `src/services/*` — the HTTP layer (`apiService.js`) and per-feature services (files, plans, billing, storage, accounts, Paddle).
- `src/lib/*`, `src/utils/*`, `src/config/*` — pure helpers (allowance, library, pricing, shortcuts, page titles, plan selection, route metadata, `buildEnv.js`).
- `src/routes/routes.jsx` — routing; `src/test/setup.js` — shared offline test setup; `src/test/architecture.test.js` — service HTTP boundary checks.
- `contracts/http/*` — pinned backend OpenAPI spec, response fixtures, `lock.json`, and generated `schema.d.ts`.

### Shared providers

- **`AccountUsageProvider`** (`src/context/AccountUsageContext.jsx`) — the signed-in account's plan, AI allowances and storage, fetched once. Read it with **`useAccountUsage`** (`src/context/useAccountUsage.js`).
- **`LibraryProvider`** (`src/context/LibraryContext.jsx`) — the whole library (files and folders) loaded once so the sidebar and pages stay in sync. Read it with **`useLibrary`** (`src/hooks/useLibrary.js`, default export).

Both are mounted in `Workspace` (signed-in pages only). Use these hooks instead of fetching the same data again in a page. Google sign-in's provider lives in `GoogleAuthButton`, so only pages with that button load Google's script.

---

## Workflow for every change

1. **Discover** — read the relevant page/component/service and match existing patterns.
2. **Plan** — keep the change small and consistent with the structure above.
3. **Implement** — follow the coding standards and contract/billing invariants below.
4. **Verify** — run `./scripts/verify` (and `npm run test:e2e` for auth, library, routing, or pricing UI changes); manually click through affected screens when the UI changed.
5. **Self-review** — re-read the diff, check anti-patterns, and fill out [.github/pull_request_template.md](./.github/pull_request_template.md).

## Coding standards

- **All HTTP goes through `src/services/*`** (enforced by ESLint `no-restricted-*` rules and `src/test/architecture.test.js`; `getApiUrl` is service-only). Don't call `axios` or `fetch` directly from components. Add or extend a service function (it takes `authRequest` from `useAuth()`, so auth and the base URL stay centralized), and call it from a hook or context.
- **HTTP contract pins stay synchronized:** `contracts/http/` pins backend OpenAPI schemas and fixtures verified offline by `node scripts/http-contract.mjs`, `npm run typecheck`, and `src/services/httpContracts.test.jsx`. When updating from a reviewed `Clip-Insights/backend` revision, run `node scripts/http-contract.mjs /path/to/backend FULL_40_CHARACTER_COMMIT_SHA && ./scripts/verify` and commit `contracts/http/` together (see [contracts/http/README.md](./contracts/http/README.md)).
- **Logic in hooks/context, presentation in components.** Keep components focused; lift shared state to a provider.
- **Auth is centralized** in `AuthContext` — read auth state and actions via `useAuth()`; never duplicate token logic in components.
- **Style with Tailwind utilities** and the theme tokens in `src/styles/theme.css`; reuse existing `ui/` components before writing new ones.
- **User feedback via `sonner`** — no `alert()`. Handle and surface API errors; never fail silently.
- **Config via `import.meta.env`** (`.env.production` holds placeholders only); never hard-code secrets or commit real credentials.
- **Accessibility & responsiveness** — semantic elements, keyboard-focusable controls, layouts that work down to mobile widths.
- **Comments explain *why*, not *what*.** No commented-out code or leftover `TODO`s.

### Critical anti-patterns (do not do these)

- Calling `axios`/`fetch` directly inside components instead of a `src/services/*` function.
- Duplicating auth/token logic outside `AuthContext`.
- Hard-coding API URLs or secrets.
- Introducing ad-hoc CSS files when a Tailwind utility exists.
- Swallowing API errors with no user-visible feedback.
- Allowing a second checkout when a subscription is active/trialing/`paused`/`past_due` or when payment activation / `checkout_pending` is in progress.

---

## Billing, handoff, and testing rules (mandatory)

**When you add or change functionality you must (a) verify existing behaviour still works, and (b) cover the new/changed behaviour with a test.** A change is not done until `./scripts/verify` is green (and `npm run test:e2e` for browser journey changes).

- Tests are **colocated** with the code as `*.test.js` / `*.test.jsx` (e.g. `src/pages/Files/Files.test.jsx`, `src/lib/allowance.test.js`). Vitest runs them in jsdom with `src/test/setup.js` (which fails unmocked network calls).
- Test behaviour, not implementation. Mock network calls (services, `authRequest`) so tests stay fast and offline.
- **Pricing handoff:** preserve Pro annual through sign-in and require explicit confirmation before checkout. Run `npx vitest run src/pages/Pricing/Handoff.test.jsx` with an optional `PRICING_HANDOFF_URL` from the public site. All external services are mocked.
- **Duplicate-checkout protection & paused/past-due billing alignment:** block a second purchase for any plan while a subscription is active, trialing, resumable (`paused` or `past_due`), or while payment activation is pending. Handle `checkout_pending` and HTTP `409` (`code: 'checkout_pending'`) by refreshing subscription status, keeping purchase buttons disabled (`Payment pending`), and offering a status re-check without starting a new charge. Verify changes with `npx vitest run src/pages/Pricing/Pricing.test.jsx src/hooks/usePlanActivation.test.jsx src/services/billingService.test.js`.
- **File mutations:** run `src/pages/Files/Files.test.jsx`. Check sidebar counts and storage after keyboard retry, including a failed delete.

## Common failures and quick reproduction

- **Wrong Node / npm / prek version (exit 2):** activate Node `22.24.0`, npm `10.9.9`, and `prek 0.6.1`, then rerun `./scripts/bootstrap`.
- **Contract digest or JSDoc typecheck failure:** run `node scripts/http-contract.mjs && npm run typecheck`.
- **Service HTTP boundary violation:** run `npm run lint && npx vitest run src/test/architecture.test.js`.
- **Build guard failure:** run `./scripts/verify --only build` (checks `src/config/buildEnv.js`).
- **Playwright E2E failure:** install Chromium once with `npx --no-install playwright install chromium`, run `npm run test:e2e`, and inspect traces in `test-results/`.
- **Governance / doc link / expired exception failure:** run `python3 -B scripts/factory/metrics.py validate` and `python3 -B -m unittest discover -s scripts/factory -p 'test_*.py'`.

## Ownership, release, and operations

- **Confirmed release approvers (recorded 21 December 2026):** `@anaswaleedtahir` (Auth, Files, Dashboard UI) and `@zubayr-ahmad` (Billing, CI/verification, Vercel release & recovery).
- **Scheduled live qualification policy:** Existing approved test accounts where configured, with **no paid calls** (never initiate real checkouts or paid AI usage).
- Follow [docs/VALIDATION.md](./docs/VALIDATION.md), [docs/RELEASE_AND_RECOVERY.md](./docs/RELEASE_AND_RECOVERY.md), and [docs/OPERATIONS.md](./docs/OPERATIONS.md) for verification baselines, Vercel promotion gating (`sync-vercel.yml`), rollback drills, weekly metrics, and flake/incident governance.
