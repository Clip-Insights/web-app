import { getApiUrl } from './apiService';

/**
 * @typedef {import('./apiService').AuthRequest} AuthRequest
 * @typedef {{ slug: string, name: string, description: string, monthly_price_usd: string | number, daily_summaries: number, daily_chat_messages: number, max_chat_query_chars: number, transcript_token_budget: number, storage_limit_mb: number, max_file_size_mb: number, max_note_chars: number, max_notes_per_video: number, max_screenshots_per_video: number, cloud_sync: boolean }} Plan
 * @typedef {{ used: number, limit: number, remaining: number, resets_at: string | null }} UsageMeter
 * @typedef {{ summary: UsageMeter, chat: UsageMeter }} UsageSummary
 * @typedef {{ plan: Plan, usage: UsageSummary }} MyPlanResponse
 */

/**
 * Plans API. Limit values live on the backend (Django admin) and are fetched,
 * never hardcoded, so the pricing page and usage meters always match what the
 * server actually enforces.
 */

/** @returns {Promise<Plan[]>} */
export async function fetchPlans() {
  const response = await fetch(getApiUrl('plans/'));
  if (!response.ok) throw new Error(`Failed to load plans (${response.status})`);
  const data = await response.json();
  return data.plans;
}

/**
 * The logged-in user's plan and live usage. Pass AuthContext's authRequest.
 * @param {AuthRequest} authRequest
 * @returns {Promise<MyPlanResponse>}
 */
export async function fetchMyPlan(authRequest) {
  const response = await authRequest({ method: 'get', url: getApiUrl('plans/me/') });
  return response.data;
}

/** @param {number} mb */
export function formatStorage(mb) {
  if (mb >= 1024) return `${(mb / 1024).toFixed(mb % 1024 === 0 ? 0 : 1)} GB`;
  return `${mb} MB`;
}

/**
 * Phrase for when a plan limit next resets, in the viewer's local timezone
 * (the backend sends `resets_at` as UTC ISO; `Date` converts on parse).
 * Relative within 24 hours — "in about 3 hours" — otherwise the local date
 * and time. Returns null for missing/unparsable input.
 * @param {string | null | undefined} isoUtc
 * @param {number} [nowMs]
 * @returns {string | null}
 */
export function formatResetTime(isoUtc, nowMs = Date.now()) {
  const resetsAt = new Date(isoUtc ?? NaN);
  if (Number.isNaN(resetsAt.getTime())) return null;
  const diffMs = resetsAt.getTime() - nowMs;
  if (diffMs <= 0) return 'any moment now';
  const minutes = Math.ceil(diffMs / 60_000);
  if (minutes < 60) return `in about ${minutes} minute${minutes === 1 ? '' : 's'}`;
  if (diffMs < 24 * 3_600_000) {
    const hours = Math.round(diffMs / 3_600_000);
    return `in about ${hours} hour${hours === 1 ? '' : 's'}`;
  }
  return `on ${resetsAt.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })}`;
}
