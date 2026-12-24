const KEY = 'clipinsights-pending-activation';
const MAX_AGE_MS = 30 * 60_000;

export function readPendingActivation() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY));
    if (typeof saved?.slug !== 'string' || !/^[a-z0-9-]{1,30}$/.test(saved.slug)) return null;
    const age = Date.now() - saved.createdAt;
    return age >= 0 && age < MAX_AGE_MS ? saved : null;
  } catch {
    return null;
  }
}

export function storePendingActivation(value) {
  try {
    if (value === null) sessionStorage.removeItem(KEY);
    else sessionStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    return;
  }
}
