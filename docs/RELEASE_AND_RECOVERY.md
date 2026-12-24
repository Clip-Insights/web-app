# Web App Release Qualification and Recovery Runbook

This runbook governs releases and rollback recovery for the Clip Insights dashboard (`Clip-Insights/web-app`, hosted on Vercel at `https://app.clipinsights.org`). It is independent of the public marketing site (`Clip-Insights/main-site`, hosted on a separate Vercel project at `https://clipinsights.org`).

## 1. Distinct Vercel Target Inventory

Do not fabricate or copy hosting identifiers from another repository. Update the unverified cells only after an authorized Vercel operator confirms them directly in Vercel.

| Field | Value | Verification state |
| --- | --- | --- |
| Source repository | `Clip-Insights/web-app` (`main`) | Confirmed |
| Required PR & `main` checks | `web-app-verify`, `web-app-e2e` (ruleset `29739029`) | Confirmed |
| Canonical production origin | `https://app.clipinsights.org` | Confirmed |
| Mirror repository synced by repo automation | `zubayr-ahmad/clip-insights-fe` (`main`) | Confirmed in `.github/workflows/sync-vercel.yml` |
| Vercel project name & project ID | `zubayr-ahmads-projects/clip-insights-fe` (project ID `prj_*` *not recorded in repository*) | **Partially observed (21 Dec 2026)** — deployment records point to `zubayr-ahmads-projects/clip-insights-fe`; confirm `prj_*` and alias mapping in Vercel; must never be `prj_EluXZfdq4C30qPF7PdSp4WLy6fvF` (`main-site`) |
| Production `VITE_API_URL` in Vercel | Observed `https://clipinsights-159611886407.europe-west1.run.app` in live bundle (`index-7vG1mp-w.js`, 21 Dec 2026); `.env.production` holds placeholder `BACKEND_HOST_URL` | **Observed in live bundle** — confirm setting in Vercel project settings |
| Production `VITE_GOOGLE_CLIENT_ID` in Vercel | Google client configuration observed in live lazy chunk (`authService-5mcADKKM.js`, 21 Dec 2026); `.env.production` holds placeholder | **Observed in live bundle** — confirm public Web OAuth client ID in Vercel project settings |
| Current live deployed SHA | Mirror `26b24ad2f5747dc6487cf22af0eec171461ce151` (`f999ae206e6481c9becac8e99cbbdfa7564fae45`) had a successful Vercel deployment status on 21 Dec 2026 | **Unverified production alias** — confirm live alias mapping in Vercel |
| Previous known-good rollback deployment ID (`dpl_*`) | Previous mirror candidate `889793eeb79623819a7540e9a8d8126827eacf6d` (`1984912`) had a successful Vercel deployment status on 21 Dec 2026; exact `dpl_*` *not recorded* | **Unverified** — confirm `dpl_*` in Vercel |
| Authorized release approvers (promotion & rollback) | `@anaswaleedtahir`, `@zubayr-ahmad` | **Confirmed by user (21 Dec 2026)** — confirm Vercel team permissions and deployment protection |

### Open release risks

- **Out-of-band deployments:** `.github/workflows/sync-vercel.yml` now blocks repository automation from mirroring an unverified or failed SHA to `zubayr-ahmad/clip-insights-fe`. However, direct pushes to `zubayr-ahmad/clip-insights-fe` or manual Vercel CLI/dashboard deployments bypass GitHub Actions. Until Vercel deployment protection and branch promotion controls are confirmed by an authorized operator, treat out-of-band deployments as an open release risk.
- **Disposable PR/CI builds:** PR and `main` CI runs build with synthetic `VITE_API_URL=https://api.validation.invalid` / `https://api.e2e.invalid`. Because Vite bakes `VITE_*` variables into the bundle at build time, a passing CI build proves source quality, not production Vercel environment configuration.

## 2. Automated Promotion Gate (`sync-vercel.yml`)

1. `Verify` (`.github/workflows/verify.yml`) runs `web-app-verify` and `web-app-e2e` on every PR, merge group, and push to `main`.
2. On `main` push (or `workflow_dispatch` on `main`), `Release evidence (main)` runs `scripts/release-qualify.mjs`, uploads `web-app-release-evidence-<attempt>` (`release-evidence.json`) tying the exact merged SHA to both required check results, runtime pins, and backend contract lock digests, and fails if either required check did not succeed.
3. `.github/workflows/sync-vercel.yml` runs only after `Verify` completes on `main` (via `workflow_run`) or on manual `workflow_dispatch` on `main`:
   - It publishes only the SHA of the `Verify` run that triggered it (the dispatched `main` SHA for a manual run), and queries GitHub's paginated check-runs API for that SHA.
   - `web-app-verify`, `web-app-e2e` and `Release evidence (main)` (owned by `github-actions`) must each have latest run `status=completed` and `conclusion=success`.
   - It checks that this SHA is still the tip of `main` at the start and again just before publishing. If `main` has moved, it publishes nothing and ends with a notice; the newer SHA's own `Verify` run publishes that one.
   - Any missing, in-progress, failed, cancelled, timed-out, or skipped required check causes `sync-vercel.yml` to fail immediately and refuse to touch `zubayr-ahmad/clip-insights-fe`.
   - It operates strictly on Git objects (no `actions/checkout`, no `npm`, strips `.github/workflows`), preserves non-force push and parent lineage checks, and skips cleanly with a warning if `VERCEL_REPO_TOKEN` is unset.

## 3. Operator Release Qualification Procedure

When preparing or verifying a production release in a trusted operator environment (with real public `VITE_API_URL` and `VITE_GOOGLE_CLIENT_ID`, never secrets):

```bash
# From a clean checkout of the merged SHA, signed in to `gh`: rebuild it and qualify dist/.
node scripts/release-qualify.mjs \
  --sha "$(git rev-parse HEAD)" \
  --build-release \
  --api-url "https://<confirmed-production-backend-origin>" \
  --google-client-id "<confirmed-public-client-id>.apps.googleusercontent.com" \
  --vercel-project-id "prj_<confirmed-webapp-project-id>" \
  --prev-deployment-id "dpl_<confirmed-previous-good-deployment>" \
  --prev-sha "<confirmed-previous-good-40-hex-sha>" \
  --strict-release \
  --json release-evidence.json
```

`--strict-release` fails unless:
- `--sha` is the checked-out commit, with no local changes and no local `.env` files.
- GitHub reports `web-app-verify`, `web-app-e2e` and `Release evidence (main)` as successful on that SHA. The script reads the results itself; they cannot be passed in.
- `dist/` was built by this run (`--build-release`).
- `VITE_API_URL` is a bare `https://` backend origin (not localhost, `.invalid`, placeholder, path-bearing, or frontend origin) and `VITE_GOOGLE_CLIENT_ID` is a non-placeholder `*.apps.googleusercontent.com` ID.
- Every file that `index.html` and its scripts load exists and is not empty, no script is left unloaded, and every `public/` file is present unchanged. The loaded scripts contain the production config, and no file contains a placeholder or synthetic CI value. `artifact_sha256` covers every file.
- `vercel.json` retains the SPA rewrite (`/(.*) -> /index.html`) and immutable `/assets/(.*)` cache header.
- Operator-supplied distinct target metadata (`--vercel-project-id`, `--prev-deployment-id`) is present and does not match `main-site`.

After Vercel finishes deploying, run the bounded read-only availability probe:

```bash
./scripts/verify-live --json live-check.json
```

Then complete a manual operator smoke test with a designated test account (never real customer accounts or real payment charges):
1. Sign in via email/password and verify Google OAuth button initializes against the intended origin.
2. Open `/signup?plan=pro&billing=annual` (or follow the link from `https://clipinsights.org/pricing?billing=annual`), sign in, and confirm Pro annual survives sign-in and shows explicit plan review before checkout opens.
3. Verify library list, storage usage, and allowance display load cleanly against the intended production backend.

### Security headers, CSP, HSTS, contract pins, and real preview checks

- **Backend-first publish order & contract re-pin:** Merge and deploy the `Clip-Insights/backend` contract commit on `main` **before** merging client contract updates here. If the backend PR is squashed or rebased on merge, re-run `node scripts/http-contract.mjs /path/to/backend <final-backend-main-sha> && ./scripts/verify` so `contracts/http/lock.json` pins the real merged backend commit SHA (never fabricate a SHA).
- **Staged JWT rotation and lost-response re-authentication:** `AuthContext` serializes cross-tab refreshes with Web Locks and persists optional rotated refresh tokens. Before the backend enables `JWT_BLACKLIST_AFTER_ROTATION=True` (stage 3), confirm operators accept that a lost refresh response (network drop or tab close after the server rotated and blacklisted the old token) intentionally forces a clean re-authentication on the next refresh to preserve single-use replay protection.
- **GitHub repository security automation (external admin action):** Read-only GitHub API inspection confirmed that repository-level **Dependabot security updates**, **Secret scanning**, and **Secret scanning push protection** are currently disabled on `Clip-Insights/web-app` and require a repository administrator to enable in GitHub Settings -> Code security and analysis.
- **HSTS (keep the live value):** `vercel.json` sets `Strict-Transport-Security: max-age=63072000`, the value `app.clipinsights.org` already serves. Do not lower it: browsers replace their stored HSTS lifetime with the latest header, so a shorter `max-age` weakens protection for returning users. Add `includeSubDomains` / `preload` only after verifying every subdomain under the host permanently serves HTTPS.
- **CSP compatibility (least privilege):** `script-src` avoids `'unsafe-inline'` and `'unsafe-eval'`, hashes the inline theme script in `index.html`, and includes `'wasm-unsafe-eval'` strictly for PDF.js WebAssembly decoders (`jbig2.wasm`, `openjpeg.wasm`, `qcms_bg.wasm`) on scanned PDFs. `sandbox-cdn.paddle.com` is included alongside `cdn.paddle.com` for Paddle sandbox previews.
- **Preview CORS configuration:** The production backend intentionally does not allow wildcard `*.vercel.app` origins in `CORS_ALLOWED_ORIGINS`. When verifying a Vercel Preview deployment against a non-production backend, add that exact preview origin to the staging backend's `CORS_ALLOWED_ORIGINS` (and confirm the preview `VITE_API_URL` origin is permitted by CSP `connect-src`). For PDF canvas rendering (`PdfReader`), the Backblaze B2 / S3 storage bucket's CORS policy must allow `https://app.clipinsights.org`; otherwise the UI falls back to the basic `<iframe>` viewer (`frame-src`).
- **Remaining real preview/production checks (beyond offline Playwright CSP mocks):**
  1. Real Google Identity Services sign-in button, One Tap / popup flow, and callback on `https://app.clipinsights.org` (confirm zero console CSP violations).
  2. Real Paddle checkout overlay (sandbox in preview, live in production — without completing a real charge), including any payment-provider/3DS subframes and checkout styling.
  3. Real scanned PDFs from production Backblaze B2 / S3 (including JBIG2/JPEG2000 streams that instantiate PDF.js WASM, plus both `PdfReader` canvas mode and basic `<iframe>` fallback).
  4. Vercel Analytics (`va.vercel-scripts.com` / `vitals.vercel-insights.com`) script and beacon delivery on a real Vercel deployment.

## 4. Rollback and Recovery Drill

If a release breaks sign-in, SPA routing, billing review, or library access on `app.clipinsights.org`:

1. **Hold further promotion:** Do not re-run `Sync Vercel repository` until the faulty commit is reverted or fixed on `main`.
2. **Restore previous compatible Vercel deployment:**
   - Open the confirmed `app.clipinsights.org` Vercel project (do **not** touch `prj_EluXZfdq4C30qPF7PdSp4WLy6fvF` / `clip-insights-main-site`).
   - Identify the recorded `previous_known_good_deployment_id` (`dpl_*`) and verify its API contract compatibility with the currently deployed backend.
   - Use Vercel Instant Rollback / Promote to Production on that previous deployment.
3. **Verify recovery:**
   - Run `./scripts/verify-live` and confirm HTTP 200 on `/`, `/login`, `/signup?plan=pro&billing=annual`, and immutable `/assets/*.js`.
   - Repeat the manual auth sign-in, Pro annual plan review (without initiating a real payment), and library read check.
4. **Reconcile Git state:**
   - Revert the offending PR on `Clip-Insights/web-app` `main` through a normal verified PR so `web-app-verify` and `web-app-e2e` pass and `sync-vercel.yml` brings `zubayr-ahmad/clip-insights-fe` back into alignment.

### Recovery rehearsal log

*No hosted Vercel rollback rehearsal has been executed yet. Do not pre-fill this table; record actual operator evidence when performed.*

| Date (UTC) | Operator | Vercel project ID | Rolled-back `dpl_*` (SHA) | Restored `dpl_*` (SHA) | `./scripts/verify-live` | Auth & Pro annual review check | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| *Pending* | | | | | | | |

## 5. Trigger Separation and Triage (L2)

| Trigger | Workflow / Command | Scope | Failure response |
| --- | --- | --- | --- |
| Commit / push | `prek` / `./scripts/verify` | Offline lint, typecheck, contract pin, unit tests, release-gate negative tests, isolated Vite build | Fix locally before pushing |
| Pull request / merge queue | `.github/workflows/verify.yml` (`web-app-verify`, `web-app-e2e`) | Fully offline deterministic checks + Playwright E2E with synthetic loopback API; zero secrets | Blocks merge (ruleset `29739029`) |
| `main` push | `.github/workflows/verify.yml` (`release-evidence`) -> `sync-vercel.yml` | Re-verifies merged SHA, emits `release-evidence.json`, gates mirror sync on green check runs | Holds promotion; `sync-vercel.yml` refuses to push |
| Scheduled / manual advisory | `.github/workflows/scheduled-advisory.yml` (`web-app-live-availability`, `web-app-dependency-advisories`, `web-app-randomized-tests`) | Bounded read-only GET checks (`./scripts/verify-live`), advisory `npm audit`, seeded shuffled Vitest | Never blocks PRs. Triage by category: `provider_or_availability` -> hosting/Vercel (`zubayr-ahmad`); `app_regression` -> dashboard (`anaswaleedtahir`); advisories -> reviewed dependency PR (`zubayr-ahmad`); shuffled test failure -> reproduce locally with printed `--sequence.seed` |

**Controlled accounts and no-paid-calls policy (confirmed 21 December 2026):** Scheduled live qualification may use existing approved test accounts where configured, with **no paid calls** (never initiate real payments or paid AI generations). No test-account secrets are currently configured in GitHub Actions for `Clip-Insights/web-app`, so `.github/workflows/scheduled-advisory.yml` executes read-only public GET probes, dependency advisories, and seeded randomized offline tests only.
