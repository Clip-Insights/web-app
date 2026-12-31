# Clip Insights · Web app

### Your video study library, in one place.

Find the PDFs saved from your Clip Insights study sessions, organize them into folders, and keep track of your account.

[Open web app](https://app.clipinsights.org) · [Website](https://clipinsights.org) · [Install extension](https://chromewebstore.google.com/detail/ccgechmifoecebnimnccgahnoklklilj)

## What you can do

| Your library | Your account |
| --- | --- |
| Browse and search saved PDFs. | Sign in with email or Google. |
| Create folders, rename documents, and move files. | View storage usage and available space. |
| Open or remove documents as your library grows. | Review plans, allowances, and subscription details. |

## How it fits together

![From a saved study PDF to an organized document library](./docs/diagrams/web-app-overview.svg)

The extension creates the study PDF; this dashboard is where you find and organize it. Both use the same backend, so your saved documents, account, and plan information belong to one workspace.

## Built with

**React 19 · JavaScript · Vite · Tailwind CSS v4 · React Router**

A shared session layer handles sign-in and token renewal. Document storage, authorization, and account allowances are managed by the backend.

## Bootstrap and verify (zero credentials)

Select the pinned toolchain — **Node.js `22.24.0`** (`.nvmrc`), **npm `10.9.9`** (`package.json`), and **prek `0.6.1`** (`.tool-versions`) — plus Python 3.9+ for factory governance checks. From a clean clone, you can reproduce the exact CI verdict offline without any backend credentials:

```bash
./scripts/bootstrap     # npm ci + Git hooks (`--no-hooks` skips prek install)
./scripts/verify        # matches CI `web-app-verify` (static checks, contracts, lint, typecheck, tests, build guards)
```

To run the real-browser Playwright journeys against the production bundle (offline, with a synthetic local API harness, matching CI `web-app-e2e`):

```bash
npx --no-install playwright install chromium   # once per machine / Playwright version
npm run test:e2e
```

To run the app interactively against a local or staging backend, see the [development guide](./docs/DEVELOPMENT.md):

```bash
npm run dev
```

## Local hooks and CI

Local Git hooks run through [prek](https://prek.j178.dev) (`prek install`, configured automatically by `./scripts/bootstrap`) and mirror the hosted GitHub Actions CI in [.github/workflows/verify.yml](./.github/workflows/verify.yml) (`web-app-verify` and `web-app-e2e`).

| When | What runs |
| --- | --- |
| On commit (`prek`) | Merge-conflict, private-key, and >1 MB file checks, staged ESLint, and service JSDoc typecheck |
| On push (`prek`) | `./scripts/verify` (full fast, test, and build verification) |
| On PR & `main` (CI) | `web-app-verify`, `web-app-e2e`, advisory PR evidence, and `main` release evidence |

To run all pre-commit hooks manually: `prek run --all-files`.

## Ownership and operations

- **Confirmed release approvers (recorded 21 December 2026):** `@anaswaleedtahir` and `@zubayr-ahmad`.
- **Scheduled live qualification policy:** Existing approved test accounts where configured, with **no paid calls** (never trigger real checkouts or paid AI usage). Scheduled probes run separately from required PR checks in [.github/workflows/scheduled-advisory.yml](./.github/workflows/scheduled-advisory.yml).

## Explore further

[Detailed architecture](./ARCHITECTURE.md) · [Development guide](./docs/DEVELOPMENT.md) · [Validation baseline](./docs/VALIDATION.md) · [Release and recovery](./docs/RELEASE_AND_RECOVERY.md) · [Operations and governance](./docs/OPERATIONS.md) · [Agent & coding standards](./ENGINEERING.md)

Part of [Clip Insights](https://github.com/Clip-Insights): [Chrome extension](https://github.com/Clip-Insights/chrome-extension) · [backend](https://github.com/Clip-Insights/backend) · [public website](https://github.com/Clip-Insights/main-site).
