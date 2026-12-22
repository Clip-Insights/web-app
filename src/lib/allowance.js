import { parseUtcIsoTimestamp } from './timestamp';

/**
 * @typedef {import('../services/httpContracts').UsageCounter} UsageCounter
 * @typedef {import('../services/httpContracts').Plan} Plan
 * @typedef {'ok' | 'low' | 'out'} AllowanceStatus
 * @typedef {{ used: number, limit: number, left: number, resetsAt: string | null, status: AllowanceStatus, unit?: string }} Allowance
 */

// One model for every allowance the account has (AI summaries, chat messages,
// storage), so the dashboard, the sidebar and the plans page always agree on what
// "left", "running low" and "used up" mean.

// From this share used, an allowance counts as running low.
export const LOW_AT = 0.8;

// Small allowances are countable, so their bar gets one segment per use.
export const MAX_SEGMENTS = 30;

/**
 * 'ok', 'low' or 'out'. A limit of 0 has nothing left, so it counts as used up.
 * @param {{ used: number, limit: number }} row
 * @returns {AllowanceStatus}
 */
export function allowanceStatus({ used, limit }) {
  if (used >= limit) return 'out';
  return used / limit >= LOW_AT ? 'low' : 'ok';
}

/**
 * An AI allowance from /plans/me (`usage.summary`, `usage.chat`). The backend
 * window is rolling: each use comes back 24 hours after it was spent, and
 * `resets_at` is when the next one returns.
 * @param {Partial<UsageCounter> | null | undefined} row
 * @returns {Allowance | null}
 */
export function aiAllowance(row) {
  if (!row) return null;
  const used = Math.max(0, Number(row.used) || 0);
  const limit = Math.max(0, Number(row.limit) || 0);
  const left = typeof row.remaining === 'number' && Number.isFinite(row.remaining)
    ? Math.max(0, row.remaining)
    : Math.max(0, limit - used);
  const allowance = { used, limit, left, resetsAt: row.resets_at ?? null };
  return { ...allowance, status: allowanceStatus(allowance) };
}

/**
 * Storage in megabytes. It doesn't refill; space comes back only when files are deleted.
 * @param {{ usedMb?: number, totalMb?: number }} [row]
 * @returns {Allowance}
 */
export function storageAllowance({ usedMb, totalMb } = {}) {
  const used = Math.max(0, Number(usedMb) || 0);
  const limit = Math.max(0, Number(totalMb) || 0);
  const allowance = { used, limit, left: Math.max(0, limit - used), unit: 'MB', resetsAt: null };
  return { ...allowance, status: allowanceStatus(allowance) };
}

/**
 * "950.3 MB" or "4.9 GB", for amounts that aren't whole plan sizes.
 * @param {number} mb
 * @returns {string}
 */
export function formatMegabytes(mb) {
  const value = Math.max(0, Number(mb) || 0);
  if (value >= 1024) return `${+(value / 1024).toFixed(1)} GB`;
  return `${+value.toFixed(1)} MB`;
}

/**
 * Local clock time, such as "3:40 PM", for when the next use comes back. The
 * window is 24 hours, so a time on another day can only be tomorrow; it says so,
 * or "2:08" late in the evening would read as earlier today.
 * Accepts UTC ISO-8601 strings with either `+00:00` or `Z`.
 * @param {string | null | undefined} iso
 * @param {number} [nowMs]
 * @returns {string | null}
 */
export function formatClock(iso, nowMs = Date.now()) {
  const date = parseUtcIsoTimestamp(iso);
  if (!date) return null;
  const time = date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return date.toDateString() === new Date(nowMs).toDateString() ? time : `${time} tomorrow`;
}

/**
 * The "what's left" phrase: "3 of 5 left" or "950.3 MB free".
 * @param {Allowance} allowance
 * @returns {string}
 */
export function leftLabel(allowance) {
  return allowance.unit ? `${formatMegabytes(allowance.left)} free` : `${allowance.left} of ${allowance.limit} left`;
}

/**
 * A plan's monthly price in dollars; free plans and missing prices are 0.
 * @param {Pick<Plan, 'monthly_price_usd'> | null | undefined} plan
 * @returns {number}
 */
export const planPrice = (plan) => Number(plan?.monthly_price_usd) || 0;

/**
 * The cheapest plan that costs more than the current one, or null on the top plan.
 * @param {Plan[] | null | undefined} plans
 * @param {string | null | undefined} slug
 * @returns {Plan | null}
 */
export function nextPlanUp(plans, slug) {
  if (!Array.isArray(plans) || !slug) return null;
  const current = plans.find(plan => plan.slug === slug);
  if (!current) return null;
  return [...plans].sort((a, b) => planPrice(a) - planPrice(b)).find(plan => planPrice(plan) > planPrice(current)) ?? null;
}
