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

**React 18 · JavaScript · Vite · Tailwind CSS · React Router**

A shared session layer handles sign-in and token renewal. Document storage, authorization, and account allowances are managed by the backend.

## Run locally

Use Node.js 22.24.0 with npm 10.9.9. Sign-in and account features need a configured Clip Insights backend. See the [development guide](./docs/DEVELOPMENT.md) for environment setup.

```bash
npm ci
npm run dev
```

Use `npm run build` to create the static application bundle.

## Local checks

See the [validation baseline](./docs/VALIDATION.md) for the inspected revision, commands, hooks, test paths, compatibility notes, ownership and hosted deployment unknowns.

Git hooks run these checks on your machine through [prek](https://prek.j178.dev). There is no cloud CI.

```bash
uv tool install prek==0.6.1   # once per machine
prek install           # once per clone
```

| When | What runs |
| --- | --- |
| On commit | ESLint on staged files |
| On push | Tests and production build |

Every commit is also checked for private keys, merge conflict markers and files over 1 MB. To run everything by hand, use `prek run --all-files` and `prek run --all-files --stage pre-push`.

Run `npm ci` first, since the hooks use the repo's own packages.

To run the real-browser Playwright journeys against the production bundle (offline, with a synthetic local API harness):

```bash
npx --no-install playwright install chromium   # once per machine / Playwright version
npm run test:e2e
```

## Explore further

[Detailed architecture](./ARCHITECTURE.md) · [Development and verification](./docs/DEVELOPMENT.md) · [Contributing](./AGENTS.md)

Part of [Clip Insights](https://github.com/Clip-Insights): [Chrome extension](https://github.com/Clip-Insights/chrome-extension) · [backend](https://github.com/Clip-Insights/backend) · [public website](https://github.com/Clip-Insights/main-site).
