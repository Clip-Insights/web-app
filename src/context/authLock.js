const REFRESH_LOCK_NAME = 'clipinsights:auth-refresh';
let fallbackChain = Promise.resolve();

/**
 * Serialize token read -> refresh -> persist across tabs with Web Locks when available,
 * falling back to an in-process queue in environments without `navigator.locks`.
 *
 * @template T
 * @param {() => Promise<T>} fn
 * @returns {Promise<T>}
 */
export function withRefreshLock(fn) {
  if (typeof navigator !== 'undefined' && typeof navigator.locks?.request === 'function') {
    return navigator.locks.request(REFRESH_LOCK_NAME, fn);
  }
  const run = fallbackChain.then(fn, fn);
  fallbackChain = run.catch(() => undefined);
  return run;
}
