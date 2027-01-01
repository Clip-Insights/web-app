import { getApiUrl } from './apiService';
import { parseBillingCatalogResponse, parseCheckoutConfig, parseSubscriptionResponse } from './httpContracts';

/**
 * @typedef {import('./apiService').AuthRequest} AuthRequest
 * @typedef {'monthly' | 'annual'} BillingCycle
 * @typedef {import('./httpContracts').CatalogEntry} CatalogEntry
 * @typedef {import('./httpContracts').Subscription} Subscription
 * @typedef {import('./httpContracts').CheckoutConfig} Checkout
 * @typedef {{ msg: string | undefined }} CancelSubscriptionResponse
 * @typedef {{ overviewUrl: string, updatePaymentMethodUrl: string }} PortalLinks
 */

/**
 * @returns {Promise<CatalogEntry[]>}
 */
export async function fetchBillingCatalog() {
  const response = await fetch(getApiUrl('billing/catalog/'));
  if (!response.ok) throw new Error(`Failed to load billing catalog (${response.status})`);
  const data = await response.json();
  return parseBillingCatalogResponse(data);
}

/**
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
    const checkoutId = response.data?.checkout_id;
    if (typeof checkoutId === 'string' && checkoutId) {
      await releaseCheckout(authRequest, checkoutId).catch(() => {});
    }
    throw error;
  }
}

/**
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
 * @param {AuthRequest} authRequest
 * @returns {Promise<CancelSubscriptionResponse>}
 */
export async function cancelSubscription(authRequest) {
  const response = await authRequest({ method: 'post', url: getApiUrl('billing/cancel/') });
  const msg = response.data?.msg;
  return { msg: typeof msg === 'string' ? msg : undefined };
}

/**
 * @param {unknown} value
 * @returns {string}
 */
function paddleUrl(value) {
  const url = typeof value === 'string' && URL.canParse(value) ? new URL(value) : null;
  if (url?.protocol !== 'https:' || !url.hostname.endsWith('.paddle.com')) {
    throw new Error('Invalid billing portal response');
  }
  return url.href;
}

/**
 * Temporary, signed-in links to Paddle's billing pages. Open one at once; never store it.
 *
 * @param {AuthRequest} authRequest
 * @returns {Promise<PortalLinks>}
 */
export async function createPortalSession(authRequest) {
  const response = await authRequest({ method: 'post', url: getApiUrl('billing/portal/') });
  return {
    overviewUrl: paddleUrl(response.data?.overview_url),
    updatePaymentMethodUrl: paddleUrl(response.data?.update_payment_method_url),
  };
}
