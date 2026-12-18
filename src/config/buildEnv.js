// `.invalid` is deliberately not listed: ./scripts/check builds with a `.invalid` origin,
// which can never resolve.
const TEST_HOSTS = /(^|\.)(localhost|test|example)\.?$|^127\.|^0\.0\.0\.0$|^\[::1?\]$|(^|\.)example\.(com|net|org)\.?$/;

// VITE_API_URL is compiled into the bundle and prefixed to "/api/...", so a wrong value
// ships an app that cannot reach the backend. Fail the build instead.
export function validateBuildEnv(env, mode) {
  if (mode === 'test') return;
  const value = env.VITE_API_URL;
  const fail = (problem) => {
    throw new Error(`VITE_API_URL ${problem}. Set it to the backend's https origin, for example https://api.clipinsights.org`);
  };
  if (!value) fail('is not set');
  let url;
  try {
    url = new URL(value);
  } catch {
    fail(`is not a valid URL: "${value}"`);
  }
  if (TEST_HOSTS.test(url.hostname)) fail(`is a test or localhost origin: "${value}"`);
  if (url.protocol !== 'https:') fail(`must use https: "${value}"`);
  // Not echoed: the value holds a password here.
  if (url.username || url.password) fail('must not contain credentials');
  if (value !== url.origin) fail(`must be a bare origin, without a path, trailing slash, query or fragment: "${value}"`);
}
