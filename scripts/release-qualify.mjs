#!/usr/bin/env node
// Executable release evidence and qualification for Clip-Insights/web-app (Vercel).
// Ties the checked-out SHA to the check runs GitHub recorded for it, runtime/contract pins,
// distinct Vercel target checks, and optional built dist/ artifact inspection.
// Check results are read from GitHub; nobody can type them in.
// Never invents Vercel project IDs, provider status, or deployment evidence.

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  lstatSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateBuildEnv } from "../src/config/buildEnv.js";

export const REPOSITORY = "Clip-Insights/web-app";
export const CANONICAL_ORIGIN = "https://app.clipinsights.org";
export const MIRROR_REPOSITORY = "zubayr-ahmad/clip-insights-fe";
export const REQUIRED_CHECKS = ["web-app-verify", "web-app-e2e"];
// Runs on main only, after the required checks. Nothing is promoted without it.
export const RELEASE_EVIDENCE_CHECK = "Release evidence (main)";
export const PROMOTION_CHECKS = [...REQUIRED_CHECKS, RELEASE_EVIDENCE_CHECK];
export const RELEASE_APPROVERS = ["anaswaleedtahir", "zubayr-ahmad"];
export const LIVE_QUALIFICATION_POLICY =
  "existing_approved_test_accounts_where_configured_no_paid_calls";

// Known distinct-target values belonging to Clip-Insights/main-site (must never be targeted by web-app).
export const FORBIDDEN_CROSS_TARGET_ORIGINS = [
  "https://clipinsights.org",
  "https://www.clipinsights.org",
];
export const FORBIDDEN_CROSS_TARGET_PROJECT_IDS = [
  "prj_EluXZfdq4C30qPF7PdSp4WLy6fvF",
];

const SYNTHETIC_CLIENT_ID_PATTERNS = [
  /^GOOGLE_CLIENT_ID\.apps\.googleusercontent\.com$/i,
  /^(validation|e2e|test|fake|dummy|placeholder|local|dev|ci)[.-]?.*\.apps\.googleusercontent\.com$/i,
];

const FORBIDDEN_BUNDLE_MARKERS = [
  "BACKEND_HOST_URL",
  "GOOGLE_CLIENT_ID.apps.googleusercontent.com",
  "api.validation.invalid",
  "api.e2e.invalid",
  "validation.apps.googleusercontent.com",
  "e2e.apps.googleusercontent.com",
];

// Names Vite gives the files it builds: <name>-<8 character hash>.<extension>.
const BUILT_FILE_REFERENCE = /["'`](?:\.\/|\/?assets\/)([\w.-]+-[\w-]{8}\.[a-z0-9]+)["'`]/g;
const SCRIPT_FILE = /\.m?js$/;

const SHA_RE = /^[0-9a-f]{40}$/;
const VERCEL_PROJECT_ID_RE = /^prj_[A-Za-z0-9]{10,}$/;
const VERCEL_DEPLOYMENT_ID_RE = /^dpl_[A-Za-z0-9]{10,}$/;

function sha256Text(text) {
  return createHash("sha256").update(text).digest("hex");
}

function sha256Buffer(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

// Mirrors the exact check-runs promotion gate enforced in .github/workflows/sync-vercel.yml.
export function evaluateCheckRunsGate(checkRunsPayload, expectedSha, required = PROMOTION_CHECKS) {
  const pages = Array.isArray(checkRunsPayload) ? checkRunsPayload : [checkRunsPayload];
  const allRuns = [];
  for (const page of pages) {
    if (page && Array.isArray(page.check_runs)) {
      allRuns.push(...page.check_runs);
    }
  }

  const evaluated = required.map((name) => {
    const matching = allRuns
      .filter(
        (run) =>
          run &&
          run.name === name &&
          (run.app?.slug ?? "") === "github-actions" &&
          run.head_sha === expectedSha &&
          typeof run.id === "number" &&
          Number.isFinite(run.id) &&
          run.id > 0
      )
      .sort((a, b) => a.id - b.id);
    const latest = matching.at(-1);
    if (!latest) {
      return { name, ok: false, reason: "missing" };
    }
    if (latest.status !== "completed") {
      return { name, ok: false, reason: `status=${latest.status ?? "unknown"}` };
    }
    if (latest.conclusion !== "success") {
      return { name, ok: false, reason: `conclusion=${latest.conclusion ?? "none"}` };
    }
    return {
      name,
      ok: true,
      id: latest.id,
      status: latest.status,
      conclusion: latest.conclusion,
    };
  });

  const failed = evaluated.filter((item) => !item.ok);
  return {
    ok: failed.length === 0,
    checks: evaluated,
    failures: failed.map((item) => `${item.name}: ${item.reason}`),
  };
}

// Asks GitHub which checks ran on a revision. GitHub answers with an error for a SHA it
// does not have, so this also proves that the revision was pushed.
export function fetchCheckRuns(sha) {
  if (!SHA_RE.test(sha ?? "")) return { payload: null, error: null };
  try {
    const output = execFileSync(
      "gh",
      [
        "api", "--hostname", "github.com", "--paginate", "--slurp",
        `repos/${REPOSITORY}/commits/${sha}/check-runs?per_page=100`,
      ],
      { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] }
    );
    return { payload: JSON.parse(output), error: null };
  } catch (error) {
    const reason = String(error?.stderr || error?.message || error).trim().split("\n")[0];
    return { payload: null, error: `Could not read check runs for ${sha} from GitHub: ${reason}` };
  }
}

// The pins, configuration and build all come from the checkout, so it has to be the revision
// being qualified. A strict release also allows no local edits or local dotenv files.
export function inspectCheckout(repoRoot, sourceSha, { strict = false } = {}) {
  if (!SHA_RE.test(sourceSha ?? "")) {
    return [`Invalid merged source SHA "${sourceSha ?? ""}" (expected 40 lowercase hex characters).`];
  }
  const head = git(repoRoot, ["rev-parse", "HEAD"]);
  if (head !== sourceSha) {
    return [`Source SHA ${sourceSha} is not the checked-out revision (${head || "no Git checkout"}).`];
  }
  if (!strict) return [];
  const edits = git(repoRoot, ["status", "--porcelain", "--untracked-files=all"]);
  const dotenv = git(repoRoot, ["ls-files", "--others", "--ignored", "--exclude-standard", "--", ".env*"]);
  return [
    ...(edits === "" ? [] : ["Strict release qualification requires a checkout without local changes."]),
    ...(dotenv === "" ? [] : ["Strict release qualification requires a checkout without local .env files."]),
  ];
}

export function validateReleaseBuildConfig({ apiUrl, googleClientId }) {
  const errors = [];

  if (!apiUrl) {
    errors.push("Production VITE_API_URL is required to qualify a release build.");
  } else {
    try {
      validateBuildEnv({ VITE_API_URL: apiUrl }, "production");
      const parsed = new URL(apiUrl);
      if (/(^|\.)invalid\.?$/i.test(parsed.hostname)) {
        errors.push(`Production VITE_API_URL must not use a synthetic .invalid host: "${parsed.origin}".`);
      }
      if (parsed.origin === CANONICAL_ORIGIN || FORBIDDEN_CROSS_TARGET_ORIGINS.includes(parsed.origin)) {
        errors.push(`Production VITE_API_URL must point to the backend API origin, not frontend origin "${parsed.origin}".`);
      }
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error));
    }
  }

  if (!googleClientId || typeof googleClientId !== "string") {
    errors.push("Production VITE_GOOGLE_CLIENT_ID is required to qualify a release build.");
  } else {
    const trimmed = googleClientId.trim();
    if (trimmed !== googleClientId || /\s/.test(trimmed)) {
      errors.push("Production VITE_GOOGLE_CLIENT_ID must not contain whitespace.");
    } else if (!/^[A-Za-z0-9._-]+\.apps\.googleusercontent\.com$/.test(trimmed)) {
      errors.push("Production VITE_GOOGLE_CLIENT_ID must be a valid *.apps.googleusercontent.com web client ID.");
    } else if (SYNTHETIC_CLIENT_ID_PATTERNS.some((pattern) => pattern.test(trimmed))) {
      errors.push(`Production VITE_GOOGLE_CLIENT_ID must not be a placeholder or synthetic test value ("${trimmed}").`);
    }
  }

  return { valid: errors.length === 0, errors };
}

export function validateWebAppTarget({
  targetOrigin = CANONICAL_ORIGIN,
  vercelProjectId = null,
  deploymentId = null,
  previousKnownGoodDeploymentId = null,
  previousKnownGoodSha = null,
  vercelConfigPath,
}) {
  const errors = [];

  let normalizedOrigin = targetOrigin;
  try {
    const parsed = new URL(targetOrigin);
    if (parsed.protocol !== "https:" || targetOrigin !== parsed.origin) {
      errors.push(`Target origin must be a bare https origin (received "${targetOrigin}").`);
    } else {
      normalizedOrigin = parsed.origin;
    }
  } catch {
    errors.push(`Target origin is not a valid URL ("${targetOrigin}").`);
  }

  if (FORBIDDEN_CROSS_TARGET_ORIGINS.includes(normalizedOrigin)) {
    errors.push(`Cross-target error: "${normalizedOrigin}" belongs to main-site, not web-app.`);
  } else if (normalizedOrigin !== CANONICAL_ORIGIN) {
    errors.push(`Unexpected web-app target origin "${normalizedOrigin}" (expected "${CANONICAL_ORIGIN}").`);
  }

  if (vercelProjectId !== null && vercelProjectId !== undefined && vercelProjectId !== "") {
    if (FORBIDDEN_CROSS_TARGET_PROJECT_IDS.includes(vercelProjectId)) {
      errors.push(`Cross-target error: Vercel project ID "${vercelProjectId}" belongs to main-site, not web-app.`);
    } else if (!VERCEL_PROJECT_ID_RE.test(vercelProjectId)) {
      errors.push(`Malformed Vercel project ID "${vercelProjectId}" (expected prj_*).`);
    }
  }

  if (deploymentId !== null && deploymentId !== undefined && deploymentId !== "") {
    if (!VERCEL_DEPLOYMENT_ID_RE.test(deploymentId)) {
      errors.push(`Malformed Vercel deployment ID "${deploymentId}" (expected dpl_*).`);
    }
  }

  if (
    previousKnownGoodDeploymentId !== null &&
    previousKnownGoodDeploymentId !== undefined &&
    previousKnownGoodDeploymentId !== ""
  ) {
    if (!VERCEL_DEPLOYMENT_ID_RE.test(previousKnownGoodDeploymentId)) {
      errors.push(
        `Malformed previous known-good deployment ID "${previousKnownGoodDeploymentId}" (expected dpl_*).`
      );
    }
  }

  if (previousKnownGoodSha !== null && previousKnownGoodSha !== undefined && previousKnownGoodSha !== "") {
    if (!SHA_RE.test(previousKnownGoodSha)) {
      errors.push(`Malformed previous known-good SHA "${previousKnownGoodSha}" (expected 40 lowercase hex chars).`);
    }
  }

  let vercelConfigValid = false;
  let vercelConfigSha256 = null;
  if (vercelConfigPath) {
    if (!existsSync(vercelConfigPath)) {
      errors.push("Missing vercel.json.");
    } else {
      try {
        const raw = readFileSync(vercelConfigPath, "utf8");
        vercelConfigSha256 = sha256Text(raw);
        const parsed = JSON.parse(raw);
        const hasSpaRewrite =
          Array.isArray(parsed.rewrites) &&
          parsed.rewrites.some((rule) => rule?.source === "/(.*)" && rule?.destination === "/index.html");
        const hasImmutableAssetsHeader =
          Array.isArray(parsed.headers) &&
          parsed.headers.some(
            (rule) =>
              rule?.source === "/assets/(.*)" &&
              Array.isArray(rule.headers) &&
              rule.headers.some(
                (header) =>
                  String(header?.key).toLowerCase() === "cache-control" &&
                  String(header?.value).includes("immutable")
              )
          );
        if (!hasSpaRewrite) {
          errors.push("vercel.json is missing required SPA rewrite /(.*) -> /index.html.");
        }
        if (!hasImmutableAssetsHeader) {
          errors.push("vercel.json is missing immutable Cache-Control header for /assets/(.*).");
        }
        vercelConfigValid = hasSpaRewrite && hasImmutableAssetsHeader;
      } catch (error) {
        errors.push(`Invalid vercel.json: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    vercel_config_valid: vercelConfigValid,
    vercel_config_sha256: vercelConfigSha256,
  };
}

function walkFiles(rootDir, currentDir = rootDir, list = []) {
  const entries = readdirSync(currentDir, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name)
  );
  for (const entry of entries) {
    const full = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(rootDir, full, list);
    } else {
      list.push(path.relative(rootDir, full).split(path.sep).join("/"));
    }
  }
  return list;
}

// Follows the imports that start at index.html, the way a browser would.
function walkModules(scripts, entries) {
  const reached = new Set();
  const queue = [...entries];
  while (queue.length > 0) {
    const rel = queue.pop();
    if (reached.has(rel)) continue;
    reached.add(rel);
    for (const [, name] of (scripts.get(rel) ?? "").matchAll(BUILT_FILE_REFERENCE)) {
      queue.push(`assets/${name}`);
    }
  }
  return reached;
}

export function inspectDistArtifact(distDir, { apiUrl, googleClientId, publicDir } = {}) {
  const errors = [];
  if (!distDir || !existsSync(distDir) || !statSync(distDir).isDirectory()) {
    return {
      qualified: false,
      mode: "invalid-dist-directory",
      errors: [`Release dist directory does not exist: "${distDir ?? ""}".`],
      file_count: 0,
      artifact_sha256: null,
      index_html_sha256: null,
      referenced_assets: [],
    };
  }

  const indexPath = path.join(distDir, "index.html");
  if (!existsSync(indexPath)) {
    errors.push("Built dist/ directory is missing index.html.");
  }

  const files = walkFiles(distDir);
  if (files.length === 0) {
    errors.push("Built dist/ directory is empty.");
  }

  const manifestEntries = [];
  let indexHtml = "";
  let indexHtmlSha256 = null;
  const scripts = new Map();
  const digests = new Map();

  for (const rel of files) {
    const full = path.join(distDir, rel);
    if (!lstatSync(full).isFile()) {
      errors.push(`Built artifact "${rel}" is a link or special file, so its content is not fixed.`);
      continue;
    }
    const buf = readFileSync(full);
    const digest = sha256Buffer(buf);
    manifestEntries.push({ path: rel, bytes: buf.length, sha256: digest });
    digests.set(rel, digest);
    if (rel === "index.html") {
      indexHtml = buf.toString("utf8");
      indexHtmlSha256 = digest;
    }
    if (SCRIPT_FILE.test(rel)) scripts.set(rel, buf.toString("utf8"));
    for (const marker of FORBIDDEN_BUNDLE_MARKERS) {
      if (buf.includes(marker)) {
        errors.push(`Built artifact "${rel}" embeds forbidden placeholder or synthetic value "${marker}".`);
      }
    }
  }

  const referencedAssets = [];
  const entryScripts = [];
  if (existsSync(indexPath)) {
    if (!/<div\b[^>]*\bid=["']root["']/i.test(indexHtml)) {
      errors.push('dist/index.html is missing the root mount element (<div id="root">).');
    }
    for (const match of indexHtml.matchAll(/\b(?:src|href)=["']\/(assets\/[^"'?#]+)["']/g)) {
      referencedAssets.push(match[1]);
    }
    for (const [tag] of indexHtml.matchAll(/<script\b[^>]*>/gi)) {
      const source = tag.match(/\bsrc=["']\/(assets\/[^"'?#]+)["']/)?.[1];
      if (source && /\btype=["']module["']/i.test(tag)) entryScripts.push(source);
    }
    if (entryScripts.length === 0) {
      errors.push("dist/index.html does not load a built /assets/* module script.");
    }
  }

  const reached = walkModules(scripts, [...entryScripts, ...referencedAssets]);
  for (const rel of reached) {
    const full = path.join(distDir, rel);
    const empty = SCRIPT_FILE.test(rel) ? !scripts.get(rel)?.trim() : !existsSync(full) || statSync(full).size === 0;
    if (empty) errors.push(`Built application references missing or empty asset "/${rel}".`);
  }
  const reachedScripts = [...scripts].filter(([rel]) => reached.has(rel));
  for (const rel of scripts.keys()) {
    if (rel.startsWith("assets/") && !reached.has(rel)) {
      errors.push(`Built script "${rel}" is not loaded by the application.`);
    }
  }

  if (publicDir && existsSync(publicDir)) {
    for (const rel of walkFiles(publicDir)) {
      if (digests.get(rel) !== sha256Buffer(readFileSync(path.join(publicDir, rel)))) {
        errors.push(`Built artifact does not contain public/${rel} as committed.`);
      }
    }
  }

  if (apiUrl && !reachedScripts.some(([, text]) => text.includes(apiUrl))) {
    errors.push(`Built application does not contain the expected production VITE_API_URL ("${apiUrl}").`);
  }
  if (googleClientId && !reachedScripts.some(([, text]) => text.includes(googleClientId))) {
    errors.push("Built application does not contain the expected production VITE_GOOGLE_CLIENT_ID.");
  }

  const artifactSha256 = sha256Text(
    manifestEntries.map((entry) => `${entry.sha256}  ${entry.path}`).join("\n") + "\n"
  );

  return {
    qualified: errors.length === 0,
    mode: "release-dist-qualified",
    errors,
    file_count: files.length,
    artifact_sha256: artifactSha256,
    index_html_sha256: indexHtmlSha256,
    referenced_assets: referencedAssets,
  };
}

export function readRepoPins(repoRoot) {
  const errors = [];
  const node = readFileSync(path.join(repoRoot, ".nvmrc"), "utf8").trim();
  const pkg = JSON.parse(readFileSync(path.join(repoRoot, "package.json"), "utf8"));
  const npm = String(pkg.packageManager ?? "").split("@")[1] ?? "";
  const toolVersions = readFileSync(path.join(repoRoot, ".tool-versions"), "utf8");
  const prek =
    toolVersions
      .split(/\r?\n/)
      .map((line) => line.trim().split(/\s+/))
      .find(([tool]) => tool === "prek")?.[1] ?? "";

  const lockPath = path.join(repoRoot, "contracts/http/lock.json");
  let contractPin = null;
  if (!existsSync(lockPath)) {
    errors.push("Missing contracts/http/lock.json.");
  } else {
    try {
      const lockRaw = readFileSync(lockPath, "utf8");
      const lock = JSON.parse(lockRaw);
      if (!SHA_RE.test(lock.revision ?? "")) {
        errors.push("contracts/http/lock.json has an invalid backend revision SHA.");
      }
      for (const [fileName, expectedHash] of Object.entries(lock.sha256 ?? {})) {
        const filePath = path.join(repoRoot, "contracts/http", fileName);
        if (!existsSync(filePath)) {
          errors.push(`Missing pinned contract file contracts/http/${fileName}.`);
          continue;
        }
        const actualHash = sha256Text(readFileSync(filePath, "utf8"));
        if (actualHash !== expectedHash) {
          errors.push(`Contract digest mismatch for contracts/http/${fileName}.`);
        }
      }
      contractPin = {
        repository: lock.repository ?? null,
        revision: lock.revision ?? null,
        lock_sha256: sha256Text(lockRaw),
        files: Object.keys(lock.sha256 ?? {}),
      };
    } catch (error) {
      errors.push(`Invalid contracts/http/lock.json: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  return {
    runtime_pins: { node, npm, prek },
    contract_pin: contractPin,
    errors,
  };
}

export function qualifyWebAppRelease({
  repoRoot,
  sourceSha,
  checkRuns,
  distDir = null,
  builtFromCheckout = false,
  apiUrl = null,
  googleClientId = null,
  targetOrigin = CANONICAL_ORIGIN,
  vercelProjectId = null,
  deploymentId = null,
  previousKnownGoodDeploymentId = null,
  previousKnownGoodSha = null,
  strictRelease = false,
}) {
  const errors = [];
  const openRisks = [];

  errors.push(...inspectCheckout(repoRoot, sourceSha, { strict: strictRelease }));

  const pins = readRepoPins(repoRoot);
  errors.push(...pins.errors);

  // Release evidence runs this script in CI, so only a later, strict run can require it.
  const requiredChecks = evaluateCheckRunsGate(
    checkRuns,
    sourceSha,
    strictRelease ? PROMOTION_CHECKS : REQUIRED_CHECKS
  );
  errors.push(...requiredChecks.failures.map((failure) => `Required check did not succeed: ${failure}.`));

  const targetValidation = validateWebAppTarget({
    targetOrigin,
    vercelProjectId,
    deploymentId,
    previousKnownGoodDeploymentId,
    previousKnownGoodSha,
    vercelConfigPath: path.join(repoRoot, "vercel.json"),
  });
  errors.push(...targetValidation.errors);

  let buildConfig = {
    validated: false,
    api_origin: null,
    google_client_id_present: Boolean(googleClientId),
  };

  let artifact = {
    qualified: false,
    mode: "ci-verified-source-without-release-artifact",
    file_count: 0,
    artifact_sha256: null,
    index_html_sha256: null,
    referenced_assets: [],
  };

  const hasBuildInputs = Boolean(distDir || apiUrl || googleClientId || strictRelease);
  if (hasBuildInputs) {
    const configCheck = validateReleaseBuildConfig({ apiUrl, googleClientId });
    errors.push(...configCheck.errors);
    buildConfig = {
      validated: configCheck.valid,
      api_origin: configCheck.valid ? new URL(apiUrl).origin : null,
      google_client_id_present: Boolean(googleClientId),
    };
  }

  if (distDir) {
    const inspected = inspectDistArtifact(distDir, {
      apiUrl: buildConfig.validated ? apiUrl : null,
      googleClientId: buildConfig.validated ? googleClientId : null,
      publicDir: path.join(repoRoot, "public"),
    });
    errors.push(...inspected.errors);
    artifact = {
      qualified: inspected.qualified,
      mode: inspected.mode,
      file_count: inspected.file_count,
      artifact_sha256: inspected.artifact_sha256,
      index_html_sha256: inspected.index_html_sha256,
      referenced_assets: inspected.referenced_assets,
    };
  } else if (!strictRelease) {
    openRisks.push(
      "Disposable CI builds use synthetic origins; rebuild this verified SHA with production VITE_API_URL and VITE_GOOGLE_CLIENT_ID and qualify dist/ before operator sign-off."
    );
  }

  if (strictRelease && !(distDir && builtFromCheckout)) {
    errors.push("Strict release qualification requires --build-release, so that the artifact comes from this checkout.");
  }

  if (!vercelProjectId) {
    const message = "Vercel project ID for app.clipinsights.org is unverified (not recorded in repository).";
    if (strictRelease) errors.push(message);
    else openRisks.push(message);
  }

  if (!previousKnownGoodDeploymentId) {
    const message = "Previous known-good Vercel deployment ID for rollback is unverified.";
    if (strictRelease) errors.push(message);
    else openRisks.push(message);
  }

  openRisks.push(
    "Out-of-band pushes to zubayr-ahmad/clip-insights-fe or manual Vercel deploys bypass GitHub Actions; confirm Vercel deployment controls with the authorized project owner."
  );

  const promotable = errors.length === 0;
  const strictReady =
    promotable &&
    artifact.qualified &&
    buildConfig.validated &&
    Boolean(vercelProjectId) &&
    Boolean(previousKnownGoodDeploymentId);

  return {
    schema_version: 1,
    generated_at_utc: new Date().toISOString(),
    repository: REPOSITORY,
    source_sha: sourceSha ?? null,
    release_approvers: RELEASE_APPROVERS,
    live_qualification_policy: LIVE_QUALIFICATION_POLICY,
    promotable,
    strict_ready: strictReady,
    required_checks: Object.fromEntries(
      requiredChecks.checks.map(({ name, ok, id = null, reason }) => [
        name,
        { result: ok ? "success" : reason, passed: ok, check_run_id: id },
      ])
    ),
    all_required_checks_passed: requiredChecks.ok,
    runtime_pins: pins.runtime_pins,
    contract_pin: pins.contract_pin,
    target: {
      provider: "vercel",
      distinct_role: "web-app-dashboard",
      canonical_origin: targetOrigin,
      mirror_repository: MIRROR_REPOSITORY,
      vercel_project_id: vercelProjectId || null,
      vercel_project_status: vercelProjectId ? "operator_supplied" : "unverified",
      deployment_id: deploymentId || null,
      deployment_status: deploymentId ? "operator_supplied" : "unverified",
      previous_known_good_deployment_id: previousKnownGoodDeploymentId || null,
      previous_known_good_sha: previousKnownGoodSha || null,
      vercel_config_valid: targetValidation.vercel_config_valid,
      vercel_config_sha256: targetValidation.vercel_config_sha256,
    },
    build_config: buildConfig,
    artifact,
    errors,
    open_risks: openRisks,
  };
}

export function formatMarkdownSummary(evidence) {
  const verdict = evidence.promotable ? "VERIFIED (eligible for gated promotion)" : "HELD (promotion blocked)";
  const lines = [
    "### Web App Release Evidence",
    `- **Verdict:** ${verdict}`,
    `- **Repository:** \`${evidence.repository}\``,
    `- **Merged SHA:** \`${evidence.source_sha ?? "unknown"}\``,
    `- **Release approvers:** ${(evidence.release_approvers ?? []).map((u) => `@${u}`).join(", ")}`,
    ...Object.entries(evidence.required_checks).map(
      ([name, { result, check_run_id: id }]) => `- **${name}:** \`${result}\`${id ? ` (check run ${id})` : ""}`
    ),
    `- **Runtime pins:** Node \`${evidence.runtime_pins.node}\`, npm \`${evidence.runtime_pins.npm}\`, prek \`${evidence.runtime_pins.prek}\``,
    `- **Backend contract pin:** \`${evidence.contract_pin?.revision ?? "missing"}\``,
    `- **Target:** Vercel \`${evidence.target.canonical_origin}\` (mirror \`${evidence.target.mirror_repository}\`, project ID \`${evidence.target.vercel_project_id ?? "unverified"}\`)`,
    `- **Artifact:** \`${evidence.artifact.mode}\`${evidence.artifact.artifact_sha256 ? ` (sha256 \`${evidence.artifact.artifact_sha256.slice(0, 12)}…\`, ${evidence.artifact.file_count} files)` : ""}`,
    `- **Previous rollback deployment:** \`${evidence.target.previous_known_good_deployment_id ?? "unverified"}\``,
  ];
  if (evidence.errors.length > 0) {
    lines.push("", "#### Blocking failures");
    for (const err of evidence.errors) lines.push(`- ${err}`);
  }
  if (evidence.open_risks.length > 0) {
    lines.push("", "#### Open release risks (not fabricated)");
    for (const risk of evidence.open_risks) lines.push(`- ${risk}`);
  }
  return lines.join("\n") + "\n";
}

const FLAGS = ["--strict-release", "--build-release"];
const OPTIONS = [
  "--sha", "--dist", "--api-url", "--google-client-id", "--target-origin", "--vercel-project-id",
  "--deployment-id", "--prev-deployment-id", "--prev-sha", "--json", "--summary",
];

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (FLAGS.includes(token)) {
      args[token] = true;
    } else if (OPTIONS.includes(token)) {
      const value = argv[i + 1];
      if (value === undefined || value.startsWith("--")) {
        throw new Error(`Missing value for ${token}`);
      }
      args[token] = value;
      i += 1;
    } else {
      throw new Error(`Unexpected argument: ${token}`);
    }
  }
  return args;
}

function cleanGitEnv() {
  return Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_")));
}

function git(repoRoot, args) {
  try {
    return execFileSync("git", ["-C", repoRoot, ...args], {
      env: cleanGitEnv(),
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return null;
  }
}

function buildIsolatedReleaseDist(repoRoot, outDir, apiUrl, googleClientId) {
  execFileSync(
    path.join(repoRoot, "node_modules/.bin/vite"),
    ["build", "--outDir", outDir, "--emptyOutDir"],
    {
      cwd: repoRoot,
      stdio: "inherit",
      env: {
        PATH: process.env.PATH ?? "",
        HOME: process.env.HOME ?? "/tmp",
        TMPDIR: process.env.TMPDIR ?? "/tmp",
        TZ: "UTC",
        CI: "1",
        VITE_API_URL: apiUrl,
        VITE_GOOGLE_CLIENT_ID: googleClientId,
      },
    }
  );
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  let parsed;
  try {
    parsed = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(2);
  }

  const apiUrl = parsed["--api-url"] ?? process.env.RELEASE_VITE_API_URL ?? null;
  const googleClientId =
    parsed["--google-client-id"] ?? process.env.RELEASE_VITE_GOOGLE_CLIENT_ID ?? null;
  const sourceSha = parsed["--sha"] ?? process.env.GITHUB_SHA ?? git(repoRoot, ["rev-parse", "HEAD"]);

  let distDir = parsed["--dist"] ? path.resolve(parsed["--dist"]) : null;
  let tempDistRoot = null;
  try {
    const { payload: checkRuns, error: checkRunsError } = fetchCheckRuns(sourceSha);
    if (checkRunsError) console.error(checkRunsError);

    if (parsed["--build-release"]) {
      const precheck = validateReleaseBuildConfig({ apiUrl, googleClientId });
      if (!precheck.valid) {
        for (const err of precheck.errors) console.error(`ERROR: ${err}`);
        process.exit(1);
      }
      if (!distDir) {
        tempDistRoot = mkdtempSync(path.join(tmpdir(), "clipinsights-webapp-release-"));
        distDir = path.join(tempDistRoot, "dist");
      }
      buildIsolatedReleaseDist(repoRoot, distDir, apiUrl, googleClientId);
    }

    const evidence = qualifyWebAppRelease({
      repoRoot,
      sourceSha,
      checkRuns,
      distDir,
      builtFromCheckout: Boolean(parsed["--build-release"]),
      apiUrl,
      googleClientId,
      targetOrigin: parsed["--target-origin"] ?? CANONICAL_ORIGIN,
      vercelProjectId: parsed["--vercel-project-id"] ?? process.env.RELEASE_VERCEL_PROJECT_ID ?? null,
      deploymentId: parsed["--deployment-id"] ?? process.env.RELEASE_DEPLOYMENT_ID ?? null,
      previousKnownGoodDeploymentId:
        parsed["--prev-deployment-id"] ?? process.env.RELEASE_PREV_DEPLOYMENT_ID ?? null,
      previousKnownGoodSha: parsed["--prev-sha"] ?? process.env.RELEASE_PREV_SHA ?? null,
      strictRelease: Boolean(parsed["--strict-release"]),
    });

    const jsonOutput = JSON.stringify(evidence, null, 2) + "\n";
    if (parsed["--json"]) {
      writeFileSync(parsed["--json"], jsonOutput, "utf8");
    } else {
      process.stdout.write(jsonOutput);
    }

    if (parsed["--summary"]) {
      writeFileSync(parsed["--summary"], formatMarkdownSummary(evidence), {
        encoding: "utf8",
        flag: "a",
      });
    }

    if (!evidence.promotable) {
      for (const err of evidence.errors) console.error(`RELEASE GATE FAILED: ${err}`);
      process.exitCode = 1;
    }
  } finally {
    if (tempDistRoot) rmSync(tempDistRoot, { recursive: true, force: true });
  }
}
