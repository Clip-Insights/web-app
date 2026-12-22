// Offline positive and negative tests for web-app L1 release qualification,
// sync-vercel promotion gating, and L2 scheduled read-only availability checks.
// Zero external network requests: live probes are tested strictly against loopback 127.0.0.1.

import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
  CANONICAL_ORIGIN,
  evaluateCheckRunsGate,
  FORBIDDEN_CROSS_TARGET_PROJECT_IDS,
  qualifyWebAppRelease,
  validateReleaseBuildConfig,
} from "./release-qualify.mjs";
import { runWebAppLiveCheck, validateLiveOrigin } from "./check-live.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const VALID_SHA = "a".repeat(40);
const PREV_SHA = "b".repeat(40);
const PROD_API = "https://clipinsights-159611886407.europe-west1.run.app";
const PROD_CLIENT_ID = "1234567890-abcdefg.apps.googleusercontent.com";

function makeSyntheticDist(baseDir, { html, assetContent, assetName = "index-abcd1234.js" } = {}) {
  const distDir = path.join(baseDir, "dist");
  mkdirSync(path.join(distDir, "assets"), { recursive: true });
  writeFileSync(path.join(distDir, "robots.txt"), "User-agent: *\n");
  writeFileSync(
    path.join(distDir, "index.html"),
    html ??
      `<!doctype html><html><head><title>Clip Insights</title></head><body><div id="root"></div><script type="module" src="/assets/${assetName}"></script></body></html>`,
    "utf8"
  );
  if (assetContent !== null) {
    writeFileSync(
      path.join(distDir, "assets", assetName),
      assetContent ?? `const API="${PROD_API}";const G="${PROD_CLIENT_ID}";console.warn(API,G);`,
      "utf8"
    );
  }
  return distDir;
}

const CLEAN_ENV = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_")));

const checkRun = (id, name, headSha, extra = {}) => ({
  id,
  name,
  head_sha: headSha,
  status: "completed",
  conclusion: "success",
  app: { slug: "github-actions" },
  ...extra,
});

// A small Git checkout with the files the qualifier reads, so every revision is real.
function makeCheckout(dir) {
  for (const rel of [
    ".nvmrc", "package.json", ".tool-versions", "vercel.json", "contracts",
    "scripts/release-qualify.mjs", "src/config/buildEnv.js",
  ]) {
    cpSync(path.join(REPO_ROOT, rel), path.join(dir, rel), { recursive: true });
  }
  mkdirSync(path.join(dir, "public"));
  writeFileSync(path.join(dir, "public/robots.txt"), "User-agent: *\n");
  writeFileSync(path.join(dir, ".gitignore"), "dist\n.env.*.local\n");
  const git = (...args) =>
    execFileSync("git", ["-c", "user.name=Test", "-c", "user.email=test@example.test", ...args], {
      cwd: dir,
      env: CLEAN_ENV,
      encoding: "utf8",
    }).trim();
  git("init", "-q");
  git("add", "-A");
  git("commit", "-qm", "fixture");
  return git("rev-parse", "HEAD");
}

function makeTempWorkspace(fn) {
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(), "clipinsights-webapp-release-test-")));
  try {
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

async function withLoopbackServer(handler, body) {
  const server = http.createServer(handler);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const origin = `http://127.0.0.1:${port}`;
  try {
    return await body(origin);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

describe("L1 release qualification (web-app)", () => {
  let checkout;
  let sha;
  const CHECKS = ["web-app-verify", "web-app-e2e", "Release evidence (main)"];
  const passed = (overrides = {}) => ({
    check_runs: CHECKS.map((name, index) => checkRun(index + 1, name, sha, overrides[name])),
  });
  before(() => {
    checkout = realpathSync(mkdtempSync(path.join(tmpdir(), "clipinsights-webapp-checkout-")));
    sha = makeCheckout(checkout);
  });
  after(() => rmSync(checkout, { recursive: true, force: true }));

  const strictInput = (distDir) => ({
    repoRoot: checkout,
    sourceSha: sha,
    checkRuns: passed(),
    distDir,
    builtFromCheckout: true,
    apiUrl: PROD_API,
    googleClientId: PROD_CLIENT_ID,
    vercelProjectId: "prj_TestWebAppTarget1234",
    deploymentId: "dpl_NewReleaseDeploy1234",
    previousKnownGoodDeploymentId: "dpl_PrevGoodDeploy5678",
    previousKnownGoodSha: PREV_SHA,
    strictRelease: true,
  });

  it("qualifies a verified merged SHA in CI mode without inventing Vercel IDs or deploy evidence", () => {
    const evidence = qualifyWebAppRelease({
      repoRoot: checkout,
      sourceSha: sha,
      checkRuns: passed(),
    });

    assert.equal(evidence.promotable, true);
    assert.equal(evidence.strict_ready, false);
    assert.equal(evidence.source_sha, sha);
    assert.deepEqual(evidence.release_approvers, ["anaswaleedtahir", "zubayr-ahmad"]);
    assert.equal(
      evidence.live_qualification_policy,
      "existing_approved_test_accounts_where_configured_no_paid_calls"
    );
    assert.equal(evidence.all_required_checks_passed, true);
    assert.equal(evidence.target.canonical_origin, CANONICAL_ORIGIN);
    assert.equal(evidence.target.vercel_project_id, null);
    assert.equal(evidence.target.vercel_project_status, "unverified");
    assert.equal(evidence.target.deployment_id, null);
    assert.equal(evidence.target.previous_known_good_deployment_id, null);
    assert.equal(evidence.target.vercel_config_valid, true);
    assert.equal(evidence.artifact.qualified, false);
    assert.equal(evidence.runtime_pins.node, "22.24.0");
    assert.ok(evidence.contract_pin?.revision?.length === 40);
    assert.ok(evidence.open_risks.length >= 3);
  });

  it("qualifies a strict release with valid production dist/ artifact and operator target metadata", () => {
    makeTempWorkspace((dir) => {
      const distDir = makeSyntheticDist(dir);
      const evidence = qualifyWebAppRelease(strictInput(distDir));

      assert.equal(evidence.promotable, true);
      assert.equal(evidence.strict_ready, true);
      assert.equal(evidence.artifact.qualified, true);
      assert.match(evidence.artifact.artifact_sha256, /^[0-9a-f]{64}$/);
      assert.equal(evidence.target.vercel_project_status, "operator_supplied");
    });
  });

  it("rejects failed, cancelled, skipped, or missing required checks", () => {
    const run = (name, extra) => checkRun(9, name, sha, extra);
    for (const checkRuns of [
      passed({ "web-app-verify": { conclusion: "failure" } }),
      passed({ "web-app-e2e": { conclusion: "failure" } }),
      passed({ "web-app-e2e": { conclusion: "cancelled" } }),
      passed({ "web-app-e2e": { conclusion: "skipped" } }),
      passed({ "web-app-e2e": { status: "in_progress", conclusion: null } }),
      passed({ "web-app-e2e": { head_sha: PREV_SHA } }),
      passed({ "web-app-e2e": { app: { slug: "another-app" } } }),
      { check_runs: [run("web-app-verify")] },
      { check_runs: [] },
      null,
    ]) {
      const evidence = qualifyWebAppRelease({ repoRoot: checkout, sourceSha: sha, checkRuns });
      assert.equal(evidence.promotable, false, `Expected failure for ${JSON.stringify(checkRuns)}`);
      assert.equal(evidence.all_required_checks_passed, false);
    }
  });

  it("requires release evidence from main for a strict release", () => {
    makeTempWorkspace((dir) => {
      const input = strictInput(makeSyntheticDist(dir));
      input.checkRuns = passed({ "Release evidence (main)": { conclusion: "skipped" } });
      const evidence = qualifyWebAppRelease(input);
      assert.equal(evidence.promotable, false);
      assert.ok(evidence.errors.some((err) => err.includes("Release evidence (main): conclusion=skipped")));
    });
  });

  it("rejects a revision that is not the checked-out commit", () => {
    for (const sourceSha of [VALID_SHA, "main", "", null]) {
      const checkRuns = { check_runs: CHECKS.map((name, index) => checkRun(index + 1, name, sourceSha)) };
      const evidence = qualifyWebAppRelease({ repoRoot: checkout, sourceSha, checkRuns });
      assert.equal(evidence.promotable, false, `Expected failure for ${sourceSha}`);
    }
  });

  it("rejects a strict release from an edited checkout or an artifact it did not build", () => {
    makeTempWorkspace((dir) => {
      const input = strictInput(makeSyntheticDist(dir));
      const errorsWith = (rel) => {
        writeFileSync(path.join(checkout, rel), "VITE_API_URL=http://localhost:1\n");
        try {
          return qualifyWebAppRelease(input).errors.join("\n");
        } finally {
          rmSync(path.join(checkout, rel));
        }
      };
      assert.match(errorsWith("src/extra.js"), /without local changes/);
      assert.match(errorsWith(".env.production.local"), /without local \.env files/);
      assert.match(qualifyWebAppRelease({ ...input, builtFromCheckout: false }).errors.join("\n"), /--build-release/);
    });
  });

  it("rejects empty, hollow, incomplete or unfixed dist/ artifacts", () => {
    const good = `const API="${PROD_API}";const G="${PROD_CLIENT_ID}";`;
    const write = (dist, name, text) => writeFileSync(path.join(dist, name), text);
    const page = (tags) => `<!doctype html><div id="root"></div>${tags}`;
    const cases = [
      ["an empty index.html", /missing the root mount/, (dist) => write(dist, "index.html", "")],
      ["an entry script with no code", /missing or empty asset "\/assets\/index-abcd1234\.js"/, (dist) => write(dist, "assets/index-abcd1234.js", " \n")],
      [
        "configuration only in a script nothing loads",
        /not loaded by the application/,
        (dist) => {
          write(dist, "assets/index-abcd1234.js", "void 0;");
          write(dist, "assets/other-abcd1234.js", good);
        },
      ],
      ["no module script", /does not load a built/, (dist) => write(dist, "index.html", page('<link href="/assets/index-abcd1234.js">'))],
      [
        "a missing lazy chunk",
        /missing or empty asset "\/assets\/Files-abcd1234\.js"/,
        (dist) => write(dist, "assets/index-abcd1234.js", `${good}import("./Files-abcd1234.js");`),
      ],
      ["a missing public file", /public\/robots\.txt/, (dist) => rmSync(path.join(dist, "robots.txt"))],
      ["a changed public file", /public\/robots\.txt/, (dist) => write(dist, "robots.txt", "changed")],
      ["a placeholder outside HTML and JS", /api\.e2e\.invalid/, (dist) => write(dist, "config.json", '"https://api.e2e.invalid"')],
      ["a symbolic link", /link or special file/, (dist) => symlinkSync("/etc/hosts", path.join(dist, "hosts"))],
    ];
    for (const [label, message, damage] of cases) {
      makeTempWorkspace((dir) => {
        const distDir = makeSyntheticDist(dir);
        damage(distDir);
        const evidence = qualifyWebAppRelease(strictInput(distDir));
        assert.equal(evidence.strict_ready, false, label);
        assert.match(evidence.errors.join("\n"), message, label);
      });
    }
  });

  it("changes the artifact hash with any file", () => {
    makeTempWorkspace((dir) => {
      const distDir = makeSyntheticDist(dir);
      const hash = () => qualifyWebAppRelease(strictInput(distDir)).artifact.artifact_sha256;
      const original = hash();
      writeFileSync(path.join(distDir, "assets/font-abcd1234.woff2"), "x");
      assert.notEqual(hash(), original);
    });
  });

  it("rejects synthetic CI/E2E .invalid origins and placeholder Google client IDs for release builds", () => {
    for (const badApi of [
      "https://api.validation.invalid",
      "https://api.e2e.invalid",
      "BACKEND_HOST_URL",
      "http://localhost:8000",
      "https://api.clipinsights.org/api",
      "https://app.clipinsights.org",
      "https://clipinsights.org",
    ]) {
      const res = validateReleaseBuildConfig({ apiUrl: badApi, googleClientId: PROD_CLIENT_ID });
      assert.equal(res.valid, false, `Expected release build config to reject API URL ${badApi}`);
    }

    for (const badClient of [
      "",
      "GOOGLE_CLIENT_ID.apps.googleusercontent.com",
      "validation.apps.googleusercontent.com",
      "e2e.apps.googleusercontent.com",
      "not-a-google-client-id",
      "123456.apps.googleusercontent.com ",
    ]) {
      const res = validateReleaseBuildConfig({ apiUrl: PROD_API, googleClientId: badClient });
      assert.equal(res.valid, false, `Expected release build config to reject client ID ${badClient}`);
    }
  });

  it("rejects built dist/ artifacts that embed synthetic/placeholder values or miss assets", () => {
    makeTempWorkspace((dir) => {
      const badDist = makeSyntheticDist(dir, {
        assetContent: `const API="https://api.validation.invalid";const G="${PROD_CLIENT_ID}";`,
      });
      const res = qualifyWebAppRelease({
        repoRoot: checkout,
        sourceSha: sha,
        checkRuns: passed(),
        distDir: badDist,
        apiUrl: PROD_API,
        googleClientId: PROD_CLIENT_ID,
      });
      assert.equal(res.promotable, false);
      assert.ok(res.errors.some((err) => err.includes("api.validation.invalid")));
    });

    makeTempWorkspace((dir) => {
      const missingAssetDist = makeSyntheticDist(dir, { assetContent: null });
      const res = qualifyWebAppRelease({
        repoRoot: checkout,
        sourceSha: sha,
        checkRuns: passed(),
        distDir: missingAssetDist,
        apiUrl: PROD_API,
        googleClientId: PROD_CLIENT_ID,
      });
      assert.equal(res.promotable, false);
      assert.ok(res.errors.some((err) => err.includes("missing or empty asset")));
    });
  });

  it("rejects cross-target main-site project ID or origin and rejects incomplete strict release", () => {
    const wrongOrigin = qualifyWebAppRelease({
      repoRoot: checkout,
      sourceSha: sha,
      checkRuns: passed(),
      targetOrigin: "https://clipinsights.org",
    });
    assert.equal(wrongOrigin.promotable, false);
    assert.ok(wrongOrigin.errors.some((err) => err.includes("Cross-target")));

    const wrongProject = qualifyWebAppRelease({
      repoRoot: checkout,
      sourceSha: sha,
      checkRuns: passed(),
      vercelProjectId: FORBIDDEN_CROSS_TARGET_PROJECT_IDS[0],
    });
    assert.equal(wrongProject.promotable, false);
    assert.ok(wrongProject.errors.some((err) => err.includes("Cross-target")));

    const incompleteStrict = qualifyWebAppRelease({
      repoRoot: checkout,
      sourceSha: sha,
      checkRuns: passed(),
      strictRelease: true,
    });
    assert.equal(incompleteStrict.promotable, false);
    assert.ok(incompleteStrict.errors.some((err) => err.includes("--build-release")));
    assert.ok(incompleteStrict.errors.some((err) => err.includes("Vercel project ID")));
    assert.ok(incompleteStrict.errors.some((err) => err.includes("Previous known-good")));
  });

  it("rejects tampered contract lock files", () => {
    makeTempWorkspace((dir) => {
      const sourceSha = makeCheckout(dir);
      writeFileSync(path.join(dir, "contracts/http/profile.json"), '{"tampered":true}\n', "utf8");
      const res = qualifyWebAppRelease({
        repoRoot: dir,
        sourceSha,
        checkRuns: passed(),
      });
      assert.equal(res.promotable, false);
      assert.ok(res.errors.some((err) => err.includes("Contract digest mismatch")));
    });
  });

  describe("command line", () => {
    // `gh` is a stub that answers for the fixture revision only, as GitHub would.
    const runCli = (dir, checkRuns, args = []) => {
      const bin = path.join(dir, "bin");
      mkdirSync(bin);
      writeFileSync(path.join(dir, "checks.json"), JSON.stringify([checkRuns]));
      writeFileSync(
        path.join(bin, "gh"),
        `#!/bin/sh
case "$*" in
  *"--hostname github.com"*"repos/Clip-Insights/web-app/commits/${sha}/check-runs"*) cat "${dir}/checks.json" ;;
  *) echo "gh: No commit found for SHA (HTTP 422)" >&2; exit 1 ;;
esac
`,
        { mode: 0o755 }
      );
      const run = spawnSync(
        process.execPath,
        [path.join(checkout, "scripts/release-qualify.mjs"), "--json", path.join(dir, "evidence.json"),
          "--summary", path.join(dir, "summary.md"), ...args],
        {
          encoding: "utf8",
          env: { ...CLEAN_ENV, PATH: `${bin}:${process.env.PATH}`, WEB_APP_VERIFY_RESULT: "success", WEB_APP_E2E_RESULT: "success" },
        }
      );
      const read = (name, parse) => {
        try { return parse(readFileSync(path.join(dir, name), "utf8")); } catch { return null; }
      };
      return { ...run, evidence: read("evidence.json", JSON.parse), summary: read("summary.md", String) };
    };

    it("records the results GitHub reports for the revision", () => {
      makeTempWorkspace((dir) => {
        const run = runCli(dir, passed(), ["--sha", sha]);
        assert.equal(run.status, 0, run.stderr);
        assert.deepEqual(run.evidence.required_checks["web-app-e2e"], { result: "success", passed: true, check_run_id: 2 });
      });
    });

    it("exits non-zero when a required check failed while still writing the evidence", () => {
      makeTempWorkspace((dir) => {
        const run = runCli(dir, passed({ "web-app-e2e": { conclusion: "failure" } }), ["--sha", sha]);
        assert.equal(run.status, 1);
        assert.equal(run.evidence.promotable, false);
        assert.equal(run.evidence.required_checks["web-app-e2e"].result, "conclusion=failure");
        assert.match(run.summary, /HELD \(promotion blocked\)/);
      });
    });

    it("holds a revision GitHub does not have, whatever the environment claims", () => {
      makeTempWorkspace((dir) => {
        const run = runCli(dir, passed(), ["--sha", VALID_SHA]);
        assert.equal(run.status, 1);
        assert.equal(run.evidence.all_required_checks_passed, false);
        assert.match(run.stderr, /No commit found/);
      });
    });

    it("does not accept typed check results", () => {
      makeTempWorkspace((dir) => {
        const run = runCli(dir, { check_runs: [] }, ["--sha", sha, "--verify-result", "success", "--e2e-result", "success"]);
        assert.equal(run.status, 2);
        assert.match(run.stderr, /Unexpected argument: --verify-result/);
      });
    });
  });
});

describe("sync-vercel.yml promotion gate (web-app)", () => {
  const workflowPath = path.join(REPO_ROOT, ".github/workflows/sync-vercel.yml");
  const workflowText = readFileSync(workflowPath, "utf8");
  const jqMatch = workflowText.match(
    /# BEGIN REQUIRED_CHECKS_JQ\n([\s\S]*?)\n\s*# END REQUIRED_CHECKS_JQ/
  );

  it("does not trigger unguarded on push to main and preserves Git-object-only safety", () => {
    assert.ok(jqMatch, "sync-vercel.yml must contain REQUIRED_CHECKS_JQ markers");
    assert.doesNotMatch(workflowText, /^\s*push:\s*$/m);
    assert.match(workflowText, /workflow_run:/);
    assert.match(workflowText, /head_repository\.full_name\s*==\s*github\.repository/);
    assert.match(workflowText, /workflows:\s*\["Verify"\]/);
    assert.match(workflowText, /workflow_dispatch:/);
    assert.match(workflowText, /checks:\s*read/);
    assert.doesNotMatch(workflowText, /actions\/checkout/);
    assert.doesNotMatch(workflowText, /\bnpm\s+(ci|install|run)\b/);
    assert.match(workflowText, /zubayr-ahmad\/clip-insights-fe/);
    assert.match(workflowText, /adbbc406eabfa90de4252636ad3206fd773ba484/);
    assert.match(workflowText, /VERCEL_REPO_TOKEN/);
  });

  const mkRun = (id, name, extra) => checkRun(id, name, VALID_SHA, extra);

  const evidenceRun = (extra) => mkRun(12, "Release evidence (main)", extra);
  const gateCases = [
    {
      name: "blocks when release evidence is missing",
      expected: false,
      evidence: [],
      payload: [{ check_runs: [mkRun(10, "web-app-verify"), mkRun(11, "web-app-e2e")] }],
    },
    {
      name: "blocks when release evidence was skipped",
      expected: false,
      evidence: [evidenceRun({ conclusion: "skipped" })],
      payload: [{ check_runs: [mkRun(10, "web-app-verify"), mkRun(11, "web-app-e2e")] }],
    },
    {
      name: "allows when every mandatory GitHub Actions check completed with success",
      expected: true,
      payload: [
        { check_runs: [mkRun(10, "web-app-verify")] },
        { check_runs: [mkRun(11, "web-app-e2e")] },
      ],
    },
    {
      name: "blocks when web-app-verify failed",
      expected: false,
      payload: [
        { check_runs: [mkRun(10, "web-app-verify", { conclusion: "failure" }), mkRun(11, "web-app-e2e")] },
      ],
    },
    {
      name: "blocks when web-app-e2e failed",
      expected: false,
      payload: [
        { check_runs: [mkRun(10, "web-app-verify"), mkRun(11, "web-app-e2e", { conclusion: "failure" })] },
      ],
    },
    {
      name: "blocks when a required check is still in_progress",
      expected: false,
      payload: [
        { check_runs: [mkRun(10, "web-app-verify"), mkRun(11, "web-app-e2e", { status: "in_progress", conclusion: null })] },
      ],
    },
    {
      name: "blocks when a queued rerun started after an earlier success",
      expected: false,
      payload: [
        {
          check_runs: [
            mkRun(10, "web-app-verify"),
            mkRun(11, "web-app-e2e"),
            mkRun(25, "web-app-verify", { status: "queued", conclusion: null }),
          ],
        },
      ],
    },
    {
      name: "blocks when a required check was skipped or cancelled",
      expected: false,
      payload: [
        { check_runs: [mkRun(10, "web-app-verify"), mkRun(11, "web-app-e2e", { conclusion: "skipped" })] },
      ],
    },
    {
      name: "blocks when a newer rerun failed after an earlier pass",
      expected: false,
      payload: [
        {
          check_runs: [
            mkRun(10, "web-app-verify"),
            mkRun(11, "web-app-e2e"),
            mkRun(25, "web-app-verify", { conclusion: "failure" }),
          ],
        },
      ],
    },
    {
      name: "allows when a newer rerun succeeded after an earlier failure",
      expected: true,
      payload: [
        {
          check_runs: [
            mkRun(10, "web-app-verify", { conclusion: "failure" }),
            mkRun(11, "web-app-e2e"),
            mkRun(25, "web-app-verify", { conclusion: "success" }),
          ],
        },
      ],
    },
    {
      name: "blocks spoofed check runs not owned by github-actions",
      expected: false,
      payload: [
        { check_runs: [mkRun(10, "web-app-verify", { app: { slug: "third-party-app" } }), mkRun(11, "web-app-e2e")] },
      ],
    },
    {
      name: "blocks check runs attached to a different head_sha",
      expected: false,
      payload: [
        { check_runs: [mkRun(10, "web-app-verify", { head_sha: PREV_SHA }), mkRun(11, "web-app-e2e")] },
      ],
    },
    {
      name: "blocks when a required check is missing entirely",
      expected: false,
      payload: [{ check_runs: [] }],
    },
  ];

  const hasJq = spawnSync("jq", ["--version"], { stdio: "ignore" }).status === 0;

  for (const testCase of gateCases) {
    it(`gate ${testCase.name}`, () => {
      // Release evidence passes unless the case is about it.
      const payload = [...testCase.payload, { check_runs: testCase.evidence ?? [evidenceRun()] }];
      const jsResult = evaluateCheckRunsGate(payload, VALID_SHA);
      assert.equal(jsResult.ok, testCase.expected);

      // Also execute the exact jq filter from .github/workflows/sync-vercel.yml when jq is installed.
      if (hasJq) {
        const jqFilter = jqMatch[1];
        const merged = execFileSync("jq", ["-s", "{check_runs: [.[].check_runs[]]}"], {
          input: payload.map((page) => JSON.stringify(page)).join("\n"),
          encoding: "utf8",
        });
        const evaluated = JSON.parse(
          execFileSync("jq", ["--arg", "sha", VALID_SHA, jqFilter], { input: merged, encoding: "utf8" })
        );
        const jqOk = evaluated.every((item) => item.ok === true);
        assert.equal(jqOk, testCase.expected);
      }
    });
  }
});

// Runs the workflow's own shell script against local bare repositories. Only `gh` is a stub.
describe("sync-vercel.yml publishes exactly the revision that was verified (web-app)", () => {
  const workflow = readFileSync(path.join(REPO_ROOT, ".github/workflows/sync-vercel.yml"), "utf8");
  const script = workflow
    .slice(workflow.indexOf("        run: |\n") + "        run: |\n".length)
    .replace(/^ {10}/gm, "");
  const PROMOTION = ["web-app-verify", "web-app-e2e", "Release evidence (main)"];

  const withRepositories = (fn) =>
    makeTempWorkspace((dir) => {
      const gitConfig = path.join(dir, "gitconfig");
      writeFileSync(
        gitConfig,
        [
          "[user]\nname = Test\nemail = test@example.test",
          "[init]\ndefaultBranch = main",
          `[url "file://${dir}/source.git"]\ninsteadOf = https://github.com/Clip-Insights/web-app.git`,
          `[url "file://${dir}/target.git"]\ninsteadOf = https://github.com/zubayr-ahmad/clip-insights-fe.git`,
          "",
        ].join("\n")
      );
      const env = {
        ...CLEAN_ENV,
        GIT_CONFIG_GLOBAL: gitConfig,
        GIT_CONFIG_NOSYSTEM: "1",
      };
      const git = (...args) => execFileSync("git", args, { cwd: dir, env, encoding: "utf8" }).trim();
      const commit = (repo, content, message) => {
        writeFileSync(path.join(dir, repo, "app.txt"), content);
        git("-C", repo, "add", "-A");
        git("-C", repo, "commit", "-qm", message);
        git("-C", repo, "push", "-q", `../${repo}.git`, "HEAD:main");
        return git("-C", repo, "rev-parse", "HEAD");
      };
      for (const repo of ["source", "target"]) {
        git("init", "-q", "--bare", `${repo}.git`);
        git("init", "-q", repo);
      }
      commit("target", "old", `Deploy Clip-Insights/web-app@${PREV_SHA}`);

      const bin = path.join(dir, "bin");
      mkdirSync(bin);
      writeFileSync(
        path.join(bin, "gh"),
        `#!/usr/bin/env bash
call="$*"
case "$call" in
  *check-runs*) sha=\${call##*/commits/}; cat "$FIXTURES/checks-\${sha%%/*}.json" ;;
  *clip-insights-fe*) [[ ! -x "$FIXTURES/before-publish" ]] || "$FIXTURES/before-publish"; echo true ;;
  *) echo true ;;
esac
`,
        { mode: 0o755 }
      );
      const setChecks = (sha, names) =>
        writeFileSync(
          path.join(dir, `checks-${sha}.json`),
          JSON.stringify({
            check_runs: names.map((name, index) => checkRun(index + 1, name, sha)),
          })
        );
      const run = (triggerSha) => {
        const work = mkdtempSync(path.join(dir, "run-"));
        const result = spawnSync("bash", ["-c", script], {
          cwd: work,
          encoding: "utf8",
          env: {
            ...env,
            PATH: `${bin}:${process.env.PATH}`,
            FIXTURES: dir,
            GH_TOKEN: "stub",
            SOURCE_TOKEN: "stub",
            OWNER_AUTHOR: "",
            TRIGGER_SHA: triggerSha,
            GITHUB_STEP_SUMMARY: path.join(dir, "summary.md"),
          },
        });
        return {
          status: result.status,
          output: `${result.stdout}${result.stderr}`,
          published: git("--git-dir=target.git", "log", "-1", "--format=%s", "main").replace(/^.*@/, ""),
        };
      };
      return fn({ dir, commit, setChecks, run });
    });

  it("publishes the triggering revision while it is still the tip of main", () => {
    withRepositories(({ commit, setChecks, run }) => {
      const sha = commit("source", "v1", "v1");
      setChecks(sha, PROMOTION);
      const result = run(sha);
      assert.equal(result.status, 0, result.output);
      assert.equal(result.published, sha);
    });
  });

  it("does not publish a newer main tip on behalf of an older run", () => {
    withRepositories(({ commit, setChecks, run }) => {
      const verified = commit("source", "v1", "v1");
      const newer = commit("source", "v2", "v2");
      setChecks(verified, PROMOTION);
      setChecks(newer, PROMOTION);
      const result = run(verified);
      assert.equal(result.published, PREV_SHA, result.output);
      assert.match(result.output, /main moved/);
    });
  });

  it("does not publish when main moves after the checks were read", () => {
    withRepositories(({ dir, commit, setChecks, run }) => {
      const verified = commit("source", "v1", "v1");
      setChecks(verified, PROMOTION);
      writeFileSync(
        path.join(dir, "before-publish"),
        `#!/usr/bin/env bash
cd "$FIXTURES/source" && git commit -q --allow-empty -m v2 && git push -q ../source.git HEAD:main
`,
        { mode: 0o755 }
      );
      const result = run(verified);
      assert.equal(result.published, PREV_SHA, result.output);
      assert.match(result.output, /main moved/);
    });
  });

  for (const missing of PROMOTION) {
    it(`does not publish without a passed ${missing}`, () => {
      withRepositories(({ commit, setChecks, run }) => {
        const sha = commit("source", "v1", "v1");
        setChecks(sha, PROMOTION.filter((name) => name !== missing));
        const result = run(sha);
        assert.notEqual(result.status, 0);
        assert.equal(result.published, PREV_SHA, result.output);
        assert.ok(result.output.includes(`${missing}: missing`), result.output);
      });
    });
  }

  it("refuses a missing or malformed triggering revision", () => {
    withRepositories(({ commit, setChecks, run }) => {
      setChecks(commit("source", "v1", "v1"), PROMOTION);
      for (const trigger of ["", "main"]) {
        const result = run(trigger);
        assert.notEqual(result.status, 0);
        assert.equal(result.published, PREV_SHA, result.output);
      }
    });
  });

  it("takes the revision from the triggering run and requires every job that runs on main", () => {
    assert.match(
      workflow,
      /TRIGGER_SHA: \$\{\{ github\.event_name == 'workflow_run' && github\.event\.workflow_run\.head_sha \|\| github\.sha \}\}/
    );
    const verify = readFileSync(path.join(REPO_ROOT, ".github/workflows/verify.yml"), "utf8");
    const mainJobs = verify
      .slice(verify.indexOf("\njobs:\n"))
      .split(/\n(?= {2}[\w-]+:\n)/)
      .slice(1)
      .filter((job) => !/^ {4}if: .*github\.event_name == 'pull_request'$/m.test(job))
      .map((job) => job.match(/^ {4}name: (.+)$/m)[1]);
    assert.deepEqual(mainJobs, PROMOTION);
  });
});

describe("L2 scheduled advisory checks and offline read-only live probe (web-app)", () => {
  it("refuses unapproved non-loopback hosts before making any network request", () => {
    assert.throws(() => validateLiveOrigin("https://evil.example.net"), /unapproved host/);
    assert.throws(() => validateLiveOrigin("https://clipinsights.org"), /unapproved host/);
    assert.throws(() => validateLiveOrigin("http://app.clipinsights.org"), /must use https/);
    assert.equal(validateLiveOrigin("https://app.clipinsights.org"), "https://app.clipinsights.org");
    assert.equal(validateLiveOrigin("http://127.0.0.1:4123"), "http://127.0.0.1:4123");
  });

  it("passes against a healthy loopback SPA server with immutable assets", async () => {
    const html =
      '<!doctype html><html><body><div id="root"></div><script type="module" src="/assets/index-123.js"></script></body></html>';
    await withLoopbackServer(
      (req, res) => {
        if (req.url === "/assets/index-123.js") {
          res.writeHead(200, {
            "content-type": "application/javascript; charset=utf-8",
            "cache-control": "public, max-age=31536000, immutable",
          });
          res.end("export default {};");
          return;
        }
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        res.end(html);
      },
      async (origin) => {
        const report = await runWebAppLiveCheck({ origin, timeoutMs: 2000 });
        assert.equal(report.ok, true);
        assert.equal(report.read_only, true);
        assert.equal(report.request_count, 4);
      }
    );
  });

  it("classifies 404 SPA deep-link as app_regression and 503 as provider_or_availability", async () => {
    const html =
      '<!doctype html><html><body><div id="root"></div><script type="module" src="/assets/index-123.js"></script></body></html>';
    await withLoopbackServer(
      (req, res) => {
        if (req.url?.startsWith("/signup")) {
          res.writeHead(404, { "content-type": "text/html" });
          res.end("Not Found");
          return;
        }
        if (req.url === "/assets/index-123.js") {
          res.writeHead(200, {
            "content-type": "application/javascript",
            "cache-control": "public, max-age=31536000, immutable",
          });
          res.end("export default {};");
          return;
        }
        res.writeHead(200, { "content-type": "text/html" });
        res.end(html);
      },
      async (origin) => {
        const report = await runWebAppLiveCheck({ origin, timeoutMs: 2000 });
        assert.equal(report.ok, false);
        assert.deepEqual(report.failure_categories, ["app_regression"]);
      }
    );

    await withLoopbackServer(
      (_req, res) => {
        res.writeHead(503, { "content-type": "text/plain" });
        res.end("Service Unavailable");
      },
      async (origin) => {
        const report = await runWebAppLiveCheck({ origin, timeoutMs: 2000 });
        assert.equal(report.ok, false);
        assert.deepEqual(report.failure_categories, ["provider_or_availability"]);
      }
    );
  });

  it("keeps scheduled-advisory.yml strictly separated from required PR workflows", () => {
    const advisory = readFileSync(
      path.join(REPO_ROOT, ".github/workflows/scheduled-advisory.yml"),
      "utf8"
    );
    assert.match(advisory, /schedule:/);
    assert.match(advisory, /workflow_dispatch:/);
    assert.doesNotMatch(advisory, /\bpull_request\b/);
    assert.doesNotMatch(advisory, /\bmerge_group\b/);
    assert.doesNotMatch(advisory, /VERCEL_REPO_TOKEN/);
    assert.match(advisory, /contents:\s*read/);
    assert.doesNotMatch(advisory, /name:\s*web-app-verify\b/);
    assert.doesNotMatch(advisory, /name:\s*web-app-e2e\b/);
    assert.match(advisory, /--sequence\.shuffle\s+--sequence\.seed/);
    assert.match(advisory, /steps\.audit\.outcome\s*!=\s*'success'/);

    const verify = readFileSync(path.join(REPO_ROOT, ".github/workflows/verify.yml"), "utf8");
    assert.match(verify, /release-evidence:/);
    assert.match(verify, /needs:\s*\[web-app-verify,\s*web-app-e2e\]/);
    assert.match(verify, /steps\.qualify\.outcome\s*!=\s*'success'/);
  });
});
