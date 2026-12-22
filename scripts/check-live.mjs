#!/usr/bin/env node
// Bounded, safe, read-only availability and SPA-routing probe for Clip-Insights/web-app.
// Scheduled / advisory ONLY — never part of required offline PR checks.
// Performs read-only GET requests only: zero credentials, zero auth, zero payments, zero writes.

import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const DEFAULT_ORIGIN = "https://app.clipinsights.org";
export const APPROVED_HOSTS = new Set(["app.clipinsights.org"]);
export const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);
export const OWNER = "zubayr-ahmad (hosting) / anaswaleedtahir (app)";
export const DEFAULT_TIMEOUT_MS = 10_000;
export const MAX_REQUESTS = 6;

const CHECKED_ROUTES = [
  "/",
  "/login",
  "/signup?plan=pro&billing=annual",
];

export function validateLiveOrigin(origin, { allowCustomOrigin = false } = {}) {
  let url;
  try {
    url = new URL(origin);
  } catch {
    throw new Error(`Invalid live probe origin: "${origin}"`);
  }
  if (url.username || url.password) {
    throw new Error("Live probe origin must not contain credentials.");
  }
  if (origin !== url.origin) {
    throw new Error(`Live probe origin must be a bare origin (received "${origin}").`);
  }
  const isLoopback = LOOPBACK_HOSTS.has(url.hostname);
  const isApproved = APPROVED_HOSTS.has(url.hostname);
  if (!isLoopback && url.protocol !== "https:") {
    throw new Error(`Non-loopback live probe origin must use https (received "${origin}").`);
  }
  if (!isApproved && !isLoopback && !allowCustomOrigin) {
    throw new Error(
      `Refusing to probe unapproved host "${url.hostname}". Pass --allow-origin explicitly for a preview target.`
    );
  }
  return url.origin;
}

async function boundedGet(url, timeoutMs, request) {
  const started = Date.now();
  try {
    const response = await request(url, {
      method: "GET",
      redirect: "manual",
      headers: { "user-agent": "ClipInsights-Scheduled-Probe/1.0 (read-only)" },
      signal: AbortSignal.timeout(timeoutMs),
    });
    const body = await response.text();
    return {
      ok: true,
      status: response.status,
      headers: Object.fromEntries(response.headers.entries()),
      body,
      duration_ms: Date.now() - started,
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
      duration_ms: Date.now() - started,
    };
  }
}

export async function runWebAppLiveCheck({
  origin = DEFAULT_ORIGIN,
  allowCustomOrigin = false,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  request = fetch,
} = {}) {
  const targetOrigin = validateLiveOrigin(origin, { allowCustomOrigin });
  const results = [];
  const failures = [];
  let requestCount = 0;
  let primaryAssetPath = null;

  const pushFailure = (category, route, detail) => {
    failures.push({ category, route, detail });
  };

  for (const route of CHECKED_ROUTES) {
    if (requestCount >= MAX_REQUESTS) break;
    requestCount += 1;
    const res = await boundedGet(new URL(route, targetOrigin).href, timeoutMs, request);
    if (!res.ok) {
      results.push({ route, status: null, duration_ms: res.duration_ms, ok: false, error: res.error });
      pushFailure("provider_or_availability", route, `Network or timeout failure: ${res.error}`);
      continue;
    }

    const contentType = res.headers["content-type"] ?? "";
    const routeRecord = {
      route,
      status: res.status,
      content_type: contentType,
      duration_ms: res.duration_ms,
      ok: true,
    };

    if (res.status >= 500) {
      routeRecord.ok = false;
      pushFailure("provider_or_availability", route, `Server returned HTTP ${res.status}`);
    } else if (res.status !== 200) {
      routeRecord.ok = false;
      pushFailure(
        "app_regression",
        route,
        `Expected HTTP 200 SPA shell for ${route}, received HTTP ${res.status}`
      );
    } else if (!contentType.toLowerCase().includes("text/html")) {
      routeRecord.ok = false;
      pushFailure("app_regression", route, `Expected text/html for ${route}, received "${contentType}"`);
    } else if (!/<div\b[^>]*\bid=["']root["']/i.test(res.body)) {
      routeRecord.ok = false;
      pushFailure("app_regression", route, `Missing <div id="root"> shell on ${route}`);
    } else if (route === "/") {
      const assetMatch = res.body.match(/<script\b[^>]*\bsrc=["'](\/assets\/[^"'?#]+\.js)["']/i);
      if (!assetMatch) {
        routeRecord.ok = false;
        pushFailure("app_regression", route, "Root HTML does not reference a built /assets/*.js bundle.");
      } else {
        primaryAssetPath = assetMatch[1];
      }
    }

    results.push(routeRecord);
  }

  if (primaryAssetPath && requestCount < MAX_REQUESTS) {
    requestCount += 1;
    const res = await boundedGet(new URL(primaryAssetPath, targetOrigin).href, timeoutMs, request);
    if (!res.ok) {
      results.push({
        route: primaryAssetPath,
        status: null,
        duration_ms: res.duration_ms,
        ok: false,
        error: res.error,
      });
      pushFailure("provider_or_availability", primaryAssetPath, `Asset fetch failed: ${res.error}`);
    } else {
      const contentType = res.headers["content-type"] ?? "";
      const cacheControl = res.headers["cache-control"] ?? "";
      let ok = true;
      if (res.status >= 500) {
        ok = false;
        pushFailure("provider_or_availability", primaryAssetPath, `Asset returned HTTP ${res.status}`);
      } else if (res.status !== 200) {
        ok = false;
        pushFailure("app_regression", primaryAssetPath, `Expected HTTP 200 for asset, got ${res.status}`);
      } else if (!/javascript/i.test(contentType)) {
        ok = false;
        pushFailure("app_regression", primaryAssetPath, `Unexpected asset content-type "${contentType}"`);
      } else if (!cacheControl.toLowerCase().includes("immutable")) {
        ok = false;
        pushFailure(
          "app_regression",
          primaryAssetPath,
          `Expected immutable Cache-Control on /assets/*, got "${cacheControl || "(none)"}"`
        );
      }
      results.push({
        route: primaryAssetPath,
        status: res.status,
        content_type: contentType,
        cache_control: cacheControl,
        duration_ms: res.duration_ms,
        ok,
      });
    }
  }

  const categories = [...new Set(failures.map((item) => item.category))];
  return {
    schema_version: 1,
    checked_at_utc: new Date().toISOString(),
    repository: "Clip-Insights/web-app",
    origin: targetOrigin,
    read_only: true,
    request_count: requestCount,
    max_requests: MAX_REQUESTS,
    timeout_ms: timeoutMs,
    owner: OWNER,
    ok: failures.length === 0,
    failure_categories: categories,
    checks: results,
    failures,
  };
}

export function formatLiveSummary(report) {
  const lines = [
    "### Web App Live Availability (Advisory · Read-Only)",
    `- **Origin:** \`${report.origin}\``,
    `- **Result:** \`${report.ok ? "PASS" : "FAIL"}\``,
    `- **Requests:** ${report.request_count}/${report.max_requests} (GET only, timeout ${report.timeout_ms} ms)`,
    `- **Triage owner:** ${report.owner}`,
  ];
  if (!report.ok) {
    lines.push(`- **Failure categories:** \`${report.failure_categories.join(", ")}\``);
    lines.push("", "#### Observed failures");
    for (const item of report.failures) {
      lines.push(`- \`[${item.category}]\` \`${item.route}\`: ${item.detail}`);
    }
  }
  return lines.join("\n") + "\n";
}

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--allow-origin") {
      args[token] = true;
    } else if (token.startsWith("--")) {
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

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  let parsed;
  try {
    parsed = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(2);
  }

  const timeoutMs = parsed["--timeout-ms"] ? Number(parsed["--timeout-ms"]) : DEFAULT_TIMEOUT_MS;
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0 || timeoutMs > 30_000) {
    console.error("timeout-ms must be between 1 and 30000.");
    process.exit(2);
  }

  const report = await runWebAppLiveCheck({
    origin: parsed["--origin"] ?? DEFAULT_ORIGIN,
    allowCustomOrigin: Boolean(parsed["--allow-origin"]),
    timeoutMs,
  });

  const jsonOutput = JSON.stringify(report, null, 2) + "\n";
  if (parsed["--json"]) {
    writeFileSync(parsed["--json"], jsonOutput, "utf8");
  } else {
    process.stdout.write(jsonOutput);
  }
  if (parsed["--summary"]) {
    writeFileSync(parsed["--summary"], formatLiveSummary(report), { encoding: "utf8", flag: "a" });
  }
  if (!report.ok) {
    for (const item of report.failures) {
      console.error(`[${item.category}] ${item.route}: ${item.detail}`);
    }
    process.exitCode = 1;
  }
}
