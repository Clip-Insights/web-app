# AGENTS.md — Clip Insights Frontend (web app)

**Role:** You are a senior React engineer working on the Clip Insights web app — the account dashboard where users sign in, manage saved files/folders and storage, and buy plans. You own each task end to end: understand, plan, implement to the standards below, verify, and self-review.

This file is **standards and guidelines**. A short project overview is included because this project has no separate architecture doc (see `ARCHITECTURE.md` and `PRODUCT.md` for more).

---

## Tech stack (at a glance)

- **React 19** (`react`, `react-dom`) + **Vite**, **JavaScript/JSX** (not TypeScript).
- **Tailwind CSS v4**: utilities in `src/index.css`; brand design tokens in `src/styles/theme.css` (CSS variables, shadcn naming). There is no `tailwind.config.js`; use the tokens rather than hard-coded hex values.
- **shadcn/ui** primitives in `src/components/ui/` (config in `components.json`); Radix via the `radix-ui` package.
- **Routing:** `react-router` (v7) with `createBrowserRouter` in `src/routes/routes.jsx`.
- **HTTP:** `axios` through `src/services/apiService.js` (`getApiUrl`, `apiRequest`); feature services live beside it in `src/services/*`.
- **Auth:** `src/context/AuthContext.jsx` (provider) and `src/context/useAuth.js` (hook); Google sign-in via `@react-oauth/google`.
- **Billing:** Paddle, loaded by `src/services/paddle.js` and driven from `src/services/billingService.js` and `src/pages/Pricing`.
- **UX:** `sonner` for toasts (`src/services/Utils.jsx`), `lucide-react` icons, `@vercel/analytics`.
- **Lint:** ESLint (`eslint.config.js`). **Tests:** Vitest + React Testing Library (`vitest.config.js`), Playwright browser journeys (`playwright.config.js`, `e2e/`).

## Commands

```bash
npm run dev      # Vite dev server
npm run build    # production build (must pass before done)
npm run lint     # ESLint over the project (must pass before done)
npm run typecheck # JSDoc type check of src/services (tsconfig.services.json; must pass before done)
npx vitest run   # full unit/component test suite (must pass before done)
npm run test:e2e # real-browser Playwright journeys against the built app (offline, synthetic API)
npm run preview  # preview the production build
```

## Project structure

- `src/pages/*` — route screens (Dashboard, Files, Folders, Pricing, Settings, Login, Signup, ResetPassword, VerifyEmail, Static).
- `src/components/*` — reusable UI grouped by area: Auth, Cards, Dashboard, Feedback, Header, Library, Loading, Sidebar, Usage; `ui/` holds the shadcn primitives.
- `src/layouts/*` — page shells. `MainLayout.jsx` picks the shell; the signed-in one (`Workspace.jsx`: sidebar, header, search and the shared providers) is a separate chunk, so public pages do not download it.
- `src/context/*` — providers and their hooks (see below).
- `src/hooks/*` — reusable hooks (e.g. `useLibrary`, `useAsyncResource`, `useFileSelection`).
- `src/services/*` — the HTTP layer (`apiService.js`) and per-feature services (files, plans, billing, storage, accounts, Paddle).
- `src/lib/*`, `src/utils/*` — pure helpers (allowance, library, shortcuts, page titles, plan selection, route metadata).
- `src/routes/routes.jsx` — routing; `src/test/setup.js` — shared test setup.

### Shared providers

- **`AccountUsageProvider`** (`src/context/AccountUsageContext.jsx`) — the signed-in account's plan, AI allowances and storage, fetched once. Read it with **`useAccountUsage`** (`src/context/useAccountUsage.js`).
- **`LibraryProvider`** (`src/context/LibraryContext.jsx`) — the whole library (files and folders) loaded once so the sidebar and pages stay in sync. Read it with **`useLibrary`** (`src/hooks/useLibrary.js`, default export).

Both are mounted in `Workspace` (signed-in pages only). Use these hooks instead of fetching the same data again in a page. Google sign-in's provider lives in `GoogleAuthButton`, so only pages with that button load Google's script.

---

## Workflow for every change

1. **Discover** — read the relevant page/component/service and match existing patterns.
2. **Plan** — keep the change small and consistent with the structure above.
3. **Implement** — follow the coding standards.
4. **Verify** — run `npx vitest run`, `npm run lint` and `npm run build`; manually click through the affected screens when the UI changed.
5. **Self-review** — re-read the diff and check the anti-patterns.

## Coding standards

- **All HTTP goes through `src/services/*`** (enforced by ESLint `no-restricted-*` rules and `src/test/architecture.test.js`; `getApiUrl` is service-only). Don't call `axios` or `fetch` directly from components. Add or extend a service function (it takes `authRequest` from `useAuth()`, so auth and the base URL stay centralized), and call it from a hook or context.
- **Logic in hooks/context, presentation in components.** Keep components focused; lift shared state to a provider.
- **Auth is centralized** in `AuthContext` — read auth state and actions via `useAuth()`; never duplicate token logic in components.
- **Style with Tailwind utilities** and the theme tokens in `src/styles/theme.css`; reuse existing `ui/` components before writing new ones.
- **User feedback via `sonner`** — no `alert()`. Handle and surface API errors; never fail silently.
- **Config via `import.meta.env`** (`.env.production` exists); never hard-code secrets or commit real credentials.
- **Accessibility & responsiveness** — semantic elements, keyboard-focusable controls, layouts that work down to mobile widths.
- **Comments explain *why*, not *what*.** No commented-out code or leftover `TODO`s.

### Critical anti-patterns (do not do these)

- Calling `axios`/`fetch` directly inside components instead of a `src/services/*` function.
- Duplicating auth/token logic outside `AuthContext`.
- Hard-coding API URLs or secrets.
- Introducing ad-hoc CSS files when a Tailwind utility exists.
- Swallowing API errors with no user-visible feedback.

---

## Testing rule (mandatory)

**When you add or change functionality you must (a) verify existing behaviour still works, and (b) cover the new/changed behaviour with a test.** A change is not done until `npx vitest run` is green.

- Tests are **colocated** with the code as `*.test.js` / `*.test.jsx` (e.g. `src/pages/Files/Files.test.jsx`, `src/lib/allowance.test.js`). Vitest runs them in jsdom with `src/test/setup.js`.
- Test behaviour, not implementation. Mock network calls (services, `authRequest`) so tests stay fast and offline.
- Lint must be clean: `npx eslint src` (or `npm run lint`).
- Still do a manual click-through of affected screens, including the error and empty states.

Pricing handoff: preserve Pro annual through sign-in and require explicit confirmation before checkout. Run `npx vitest run src/pages/Pricing/Handoff.test.jsx` with an optional PRICING_HANDOFF_URL from the public site. All external services are mocked.

For file mutation changes, run src/pages/Files/Files.test.jsx. Check sidebar counts and storage after keyboard retry, including a failed delete.
