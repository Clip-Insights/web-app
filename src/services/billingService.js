import { getApiUrl } from './apiService';

/**
 * @typedef {import('./apiService').AuthRequest} AuthRequest
 * @typedef {'monthly' | 'annual'} BillingCycle
 * @typedef {{
 *   plan_slug: string,
 *   monthly_price_usd: number,
 *   annual_price_usd: number,
 *   paddle_price_id_monthly: string,
 *   paddle_price_id_annual: string
 * }} CatalogEntry
 * @typedef {{
 *   plan_slug: string,
 *   status: string,
 *   billing_cycle: BillingCycle,
 *   current_period_end: string | null,
 *   cancel_at_period_end: boolean
 * }} Subscription
 * @typedef {{
 *   environment: string,
 *   client_token: string,
 *   price_id: string,
 *   email: string,
 *   user_id: string
 * }} Checkout
 * @typedef {{ msg: string }} CancelSubscriptionResponse
 */

/**
 * Billing (Paddle) API. Complements planService: plans/limits come from the
 * plans app; this service covers purchase metadata, checkout and the user's
 * Paddle subscription. Authenticated calls take AuthContext's `authRequest`
 * (which refreshes expired tokens), matching the planService pattern.
 */

/**
 * Purchase metadata per plan: monthly/annual prices and Paddle price ids.
 * @returns {Promise<CatalogEntry[]>}
 */
export async function fetchBillingCatalog() {
  const response = await fetch(getApiUrl('billing/catalog/'));
  if (!response.ok) throw new Error(`Failed to load billing catalog (${response.status})`);
  const data = await response.json();
  return data.catalog;
}

/**
 * The user's Paddle subscription state, or null when they never subscribed.
 * @param {AuthRequest} authRequest
 * @returns {Promise<Subscription | null>}
 */
export async function fetchSubscription(authRequest) {
  const response = await authRequest({ method: 'get', url: getApiUrl('billing/subscription/') });
  return response.data.subscription;
}

/**
 * Everything Paddle.js needs to open the overlay checkout for a plan.
 * @param {AuthRequest} authRequest
 * @param {string} planSlug
 * @param {BillingCycle} billingCycle
 * @returns {Promise<Checkout>}
 */
export async function createCheckout(authRequest, planSlug, billingCycle) {
  const response = await authRequest({
    method: 'post',
    url: getApiUrl('billing/checkout/'),
    data: { plan_code: planSlug, billing_cycle: billingCycle },
  });
  return response.data;
}

/**
 * Schedule cancellation at the end of the current billing period.
 * @param {AuthRequest} authRequest
 * @returns {Promise<CancelSubscriptionResponse>}
 */
export async function cancelSubscription(authRequest) {
  const response = await authRequest({ method: 'post', url: getApiUrl('billing/cancel/') });
  return response.data;
}
