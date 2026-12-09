// One model for every allowance the account has (AI summaries, chat messages,
// storage), so the dashboard, the sidebar and the plans page always agree on what
// "left", "running low" and "used up" mean.

// From this share used, an allowance counts as running low.
export const LOW_AT = 0.8;

// Small allowances are countable, so their bar gets one segment per use.
export const MAX_SEGMENTS = 30;

/** 'ok', 'low' or 'out'. A limit of 0 has nothing left, so it counts as used up. */
export function allowanceStatus({ used, limit }) {
  if (used >= limit) return 'out';
  return used / limit >= LOW_AT ? 'low' : 'ok';
}

/**
 * An AI allowance from /plans/me (`usage.summary`, `usage.chat`). The backend
 * window is rolling: each use comes back 24 hours after it was spent, and
 * `resets_at` is when the next one returns.
 */
export function aiAllowance(row) {
  if (!row) return null;
  const used = Math.max(0, Number(row.used) || 0);
  const limit = Math.max(0, Number(row.limit) || 0);
  const left = Number.isFinite(row.remaining) ? Math.max(0, row.remaining) : Math.max(0, limit - used);
  const allowance = { used, limit, left, resetsAt: row.resets_at ?? null };
  return { ...allowance, status: allowanceStatus(allowance) };
}

/** Storage in megabytes. It doesn't refill; space comes back only when files are deleted. */
export function storageAllowance({ usedMb, totalMb } = {}) {
  const used = Math.max(0, Number(usedMb) || 0);
  const limit = Math.max(0, Number(totalMb) || 0);
  const allowance = { used, limit, left: Math.max(0, limit - used), unit: 'MB', resetsAt: null };
  return { ...allowance, status: allowanceStatus(allowance) };
}

/** "950.3 MB" or "4.9 GB", for amounts that aren't whole plan sizes. */
export function formatMegabytes(mb) {
  const value = Math.max(0, Number(mb) || 0);
  if (value >= 1024) return `${+(value / 1024).toFixed(1)} GB`;
  return `${+value.toFixed(1)} MB`;
}

/** Local clock time, such as "3:40 PM", for when the next use comes back. */
export function formatClock(iso) {
  const date = new Date(iso ?? NaN);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

/** The "what's left" phrase: "3 of 5 left" or "950.3 MB free". */
export function leftLabel(allowance) {
  return allowance.unit ? `${formatMegabytes(allowance.left)} free` : `${allowance.left} of ${allowance.limit} left`;
}
