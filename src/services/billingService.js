import { getApiUrl } from './apiService';
import { parseBillingCatalogResponse, parseCheckoutConfig, parseSubscriptionResponse } from './httpContracts';

/**
 * @typedef {import('./apiService').AuthRequest} AuthRequest
 * @typedef {'monthly' | 'annual'} BillingCycle
 * @typedef {import('./httpContracts').CatalogEntry} CatalogEntry
 * @typedef {import('./httpContracts').Subscription} Subscription
 * @typedef {import('./httpContracts').CheckoutConfig} Checkout
 * @typedef {{ msg: string | undefined }} CancelSubscriptionResponse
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
  return parseBillingCatalogResponse(data);
}

/**
 * The user's Paddle subscription state, or null when they never subscribed.
 * @param {AuthRequest} authRequest
 * @param {(pending: boolean) => void} [onCheckoutStatus]
 * @returns {Promise<Subscription | null>}
 */
export async function fetchSubscription(authRequest, onCheckoutStatus) {
  const response = await authRequest({ method: 'get', url: getApiUrl('billing/subscription/') });
  const { checkout_pending: pending, subscription } = parseSubscriptionResponse(response.data);
  onCheckoutStatus?.(pending);
  return subscription;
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
  try {
    return parseCheckoutConfig(response.data);
  } catch (error) {
    // The backend has already reserved the checkout. Nothing opened, so release it, or
    // the user cannot try again until it expires.
    const checkoutId = response.data?.checkout_id;
    if (typeof checkoutId === 'string' && checkoutId) {
      await releaseCheckout(authRequest, checkoutId).catch(() => {});
    }
    throw error;
  }
}

/**
 * Release a pending checkout attempt when it fails before opening or is
 * confirmed closed without payment. Never call for unknown or completed
 * payments.
 * @param {AuthRequest} authRequest
 * @param {string} checkoutId
 * @returns {Promise<void>}
 */
export async function releaseCheckout(authRequest, checkoutId) {
  await authRequest({
    method: 'post',
    url: getApiUrl('billing/checkout/release/'),
    data: { checkout_id: checkoutId },
  });
}

/**
 * Schedule cancellation at the end of the current billing period. A 2xx means it is
 * scheduled, so an unusable message is dropped instead of reported as a failure.
 * @param {AuthRequest} authRequest
 * @returns {Promise<CancelSubscriptionResponse>}
 */
export async function cancelSubscription(authRequest) {
  const response = await authRequest({ method: 'post', url: getApiUrl('billing/cancel/') });
  const msg = response.data?.msg;
  return { msg: typeof msg === 'string' ? msg : undefined };
}
