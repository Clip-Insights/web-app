# Operations, Metrics, and Verification Governance

This runbook defines L3 ongoing operations for `Clip-Insights/web-app`: weekly verification metrics review, intermittent/flaky test governance, pinned dependency and workflow updates, escaped incident handling, and clean-clone onboarding readiness.

See also: [VALIDATION.md](VALIDATION.md) · [DEVELOPMENT.md](DEVELOPMENT.md) · [RELEASE_AND_RECOVERY.md](RELEASE_AND_RECOVERY.md) · [ENGINEERING.md](../ENGINEERING.md) · [scripts/factory/README.md](../scripts/factory/README.md).

## 1. Ownership and Policy Baseline

- **Confirmed release approvers (recorded 21 December 2026):** `@anaswaleedtahir` and `@zubayr-ahmad`.
- **Scheduled live qualification policy (confirmed 21 December 2026):** Scheduled live checks may use existing approved test accounts where configured, with **no paid calls** (never trigger real Paddle checkouts or paid AI usage). Because no test-account secrets are configured in GitHub Actions for `Clip-Insights/web-app`, [.github/workflows/scheduled-advisory.yml](../.github/workflows/scheduled-advisory.yml) runs read-only public GET probes (`./scripts/verify-live`), advisory `npm audit`, and seeded randomized Vitest runs only.
- **Machine-checked governance manifest:** [scripts/factory/governance.json](../scripts/factory/governance.json), validated locally and in CI by `python3 -B scripts/factory/metrics.py validate` and `python3 -B -m unittest discover -s scripts/factory -p 'test_*.py'`.

## 2. Weekly Rollout Metrics Review

Review verification health once per week across `@anaswaleedtahir` and `@zubayr-ahmad`.

**Targets policy (`targets_status: establish_after_first_two_weeks`):** Numeric latency and failure-rate targets will be established after measuring the first two weeks of live PR runs on `main`. Do not invent arbitrary thresholds before two full weeks of baseline measurements are collected.

### Tracked metrics

1. **Time to first useful failure** — median and p95 (seconds) for failed completed PR runs.
2. **Full PR verification duration** — median and p95 (seconds) across completed non-cancelled PR runs (`web-app-verify` + `web-app-e2e`).
3. **Repeat failures on unchanged `head_sha`** — count and rate of repeated failed runs against the same commit SHA, plus completed runs with `run_attempt > 1`.
4. **Critical scenarios covered** — scenario count and backing test file count from [scripts/factory/governance.json](../scripts/factory/governance.json).
5. **Active exceptions** — count and expiry dates of temporary check exceptions (must be zero unless explicitly documented and unexpired).
6. **Intermittent tests tracked** — count and expiry dates of known flakes.
7. **Escaped incidents** — count and regression-test or detection-gap status of production incidents.

### Weekly collection and summary commands

Run from the repository root with GitHub CLI (`gh`) authenticated and Python 3.9+:

```bash
# 1. Validate governance policy, expiry dates, critical scenario test paths, and runbook links:
python3 -B scripts/factory/metrics.py validate

# 2. Fetch recent runs of .github/workflows/verify.yml and job details for failed/rerun attempts:
out=$(mktemp -d)
since=$(python3 -c 'import datetime as d; print(d.date.today() - d.timedelta(days=7))')
gh api --paginate --slurp -X GET "repos/Clip-Insights/web-app/actions/workflows/verify.yml/runs" \
  -f created=">=$since" -f per_page=100 > "$out/runs.json"
for id in $(python3 -B scripts/factory/metrics.py failed-runs --runs "$out/runs.json"); do
  gh api --paginate -X GET "repos/Clip-Insights/web-app/actions/runs/$id/jobs" -f filter=all -f per_page=100
done > "$out/jobs.json"

# 3. Print the weekly Markdown summary (including pass-after-failure flake signals and 30-day expiry warnings):
python3 -B scripts/factory/metrics.py summarize \
  --runs "$out/runs.json" \
  --jobs "$out/jobs.json" \
  --out "$out/metrics.json"
```

Review the generated Markdown table, inspect any active exceptions or intermittent tests approaching expiry, and file follow-up issues before deadlines pass.

## 3. Intermittent / Flaky Test and Exception Policy

Enforced in [scripts/factory/governance.json](../scripts/factory/governance.json) (`flake_policy`):

- **Never use retry-until-green as a pass policy** (`retry_until_green_allowed: false`). Re-running a failed check until it turns green hides defects and undermines branch protection.
- **Always preserve first-attempt failures** (`preserve_first_attempt_failures: true`). Keep failing Playwright traces/screenshots (`web-app-e2e-artifacts-*`) and randomized Vitest seeds (`--sequence.seed=<seed>`) attached to the failing attempt so root causes stay reproducible.
- **Before moving an intermittent test to advisory or granting a temporary exception**, add an entry to `intermittent_tests` or `active_exceptions` in [scripts/factory/governance.json](../scripts/factory/governance.json) with all required fields:
  - **Named owner** (`owner`: `@anaswaleedtahir` or `@zubayr-ahmad`)
  - **Reproduction inputs** (`repro` for intermittent tests; `reason` + linked `issue` for exceptions)
  - **Short expiry date** (`expires`: `YYYY-MM-DD`, typically 7–14 days; at most 30 for an intermittent test and 120 for an exception)
  - **Replacement coverage** (`replacement_coverage`: the deterministic check or test covering the risk until fixed)

`python3 -B scripts/factory/metrics.py validate` fails automatically when any exception or intermittent test is missing required fields, references a missing test file or test name, passes its expiry date, or expires too far ahead. It also fails when the release approvers differ from the two pinned in `metrics.py`, when a critical scenario pinned there is missing, or when a scenario points at a file without tests.

`metrics.py` is the same file in all four repositories. Changing an approver, a pinned scenario or a limit means changing it in each of them.

## 4. Pinned Dependencies, Toolchains, and GitHub Actions Updates

All execution inputs are pinned in Git:
- Runtime toolchain: `.nvmrc` (`Node 22.24.0`), `package.json` (`npm@10.9.9`), `.tool-versions` (`prek 0.6.1`).
- JavaScript packages: `package-lock.json` (installed with `npm ci --no-audit --no-fund`).
- Backend HTTP contracts: `contracts/http/` verified offline via `node scripts/http-contract.mjs`.
- GitHub Actions: pinned to full 40-character commit SHAs with version comments in [.github/workflows/verify.yml](../.github/workflows/verify.yml), [.github/workflows/sync-vercel.yml](../.github/workflows/sync-vercel.yml), and [.github/workflows/scheduled-advisory.yml](../.github/workflows/scheduled-advisory.yml).

### Update workflow

1. Open a focused, reviewed PR for dependency, toolchain, contract, or Actions SHA updates.
2. Run `./scripts/verify` and `npm run test:e2e` locally (the same checks required in CI).
3. Mandatory static checks (`check-merge-conflict`, `detect-private-key`, `check-added-large-files`) run on every commit and inside `./scripts/verify --only fast`.
4. Require CODEOWNERS review (`@zubayr-ahmad` / `@anaswaleedtahir`) before merge.
5. **External advisory feed separation:** `npm audit` runs only in [.github/workflows/scheduled-advisory.yml](../.github/workflows/scheduled-advisory.yml). Triage advisory findings into reviewed dependency PRs; never wire live external advisory feeds into required offline PR checks.

## 5. Escaped Incident Response

When a bug escapes pre-merge checks and affects `https://app.clipinsights.org`:

1. **Mitigate first:** Follow [RELEASE_AND_RECOVERY.md](RELEASE_AND_RECOVERY.md) to hold promotion and restore the previous known-good Vercel deployment if needed.
2. **Capture the smallest reproducible failure at the right layer:**
   - Pure logic / formatting / allowance / plan selection -> unit test under `src/lib/` or `src/utils/`.
   - Auth, billing, duplicate-checkout, file mutation, or HTTP payload drift -> Vitest service/component/contract test (`src/services/`, `src/pages/`, `contracts/http/`).
   - Multi-page SPA routing, real browser state, or bundle wiring -> Playwright journey in `e2e/dashboard-files.spec.js`.
3. **Prove red then green:** Run the new test against the faulty revision to observe the exact failure, apply the fix, prove it passes, and record the pre-fix failure in `## Verification` of the PR ([.github/pull_request_template.md](../.github/pull_request_template.md)).
4. **Record in governance:** Add an entry to `escaped_incidents` in [scripts/factory/governance.json](../scripts/factory/governance.json) pointing to the new `regression_test` by file and name (`path -g "title"` or `path::test_name`).
5. **Non-deterministic incidents:** If the incident cannot be reproduced deterministically offline (for example, an external hosting or provider failure), omit `regression_test` and explicitly document both `detection_gap` and `operational_detection` in `escaped_incidents`. `metrics.py validate` enforces that every recorded incident has either an existing regression test or both documented fields.

## 6. Onboarding Readiness (Clean Clone, Zero Credentials)

A second developer or coding agent should be able to reproduce the exact CI verdict on macOS or Linux without any production credentials:

```bash
git clone https://github.com/Clip-Insights/web-app.git
cd web-app
# Select pinned Node 22.24.0, npm 10.9.9, prek 0.6.1 (see docs/DEVELOPMENT.md)
./scripts/bootstrap
./scripts/verify
npx --no-install playwright install chromium   # once per machine / Playwright version
npm run test:e2e
```
