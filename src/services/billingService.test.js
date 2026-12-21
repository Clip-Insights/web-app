import { describe, expect, it, vi } from 'vitest';
import { cancelSubscription, createCheckout, fetchSubscription, releaseCheckout } from './billingService';

describe('billingService', () => {
  it('posts checkout_id to billing/checkout/release/', async () => {
    const authRequest = vi.fn().mockResolvedValue({ data: { released: true } });
    await releaseCheckout(authRequest, 'chk_123');
    expect(authRequest).toHaveBeenCalledWith({
      method: 'post',
      url: expect.stringMatching(/\/api\/billing\/checkout\/release\/$/),
      data: { checkout_id: 'chk_123' },
    });
  });

  it('handles an empty response body when releasing checkout', async () => {
    const authRequest = vi.fn().mockResolvedValue({});
    await expect(releaseCheckout(authRequest, 'chk_456')).resolves.toBeUndefined();
  });

  it('sends plan_code and billing_cycle to billing/checkout/', async () => {
    const payload = { environment: 'sandbox', client_token: 'tok', price_id: 'pri_1', email: 'a@b.test', user_id: 'u1', checkout_id: 'chk_1' };
    const authRequest = vi.fn().mockResolvedValue({ data: payload });
    await expect(createCheckout(authRequest, 'pro', 'annual')).resolves.toEqual(payload);
    expect(authRequest).toHaveBeenCalledWith({
      method: 'post',
      url: expect.stringMatching(/\/api\/billing\/checkout\/$/),
      data: { plan_code: 'pro', billing_cycle: 'annual' },
    });
  });

  it('reports whether an earlier checkout is still pending without exposing a checkout ID', async () => {
    const authRequest = vi.fn().mockResolvedValue({ data: { subscription: null, checkout_pending: false } });
    const report = vi.fn();
    await expect(fetchSubscription(authRequest, report)).resolves.toBeNull();
    expect(report).toHaveBeenCalledExactlyOnceWith(false);
  });

  it('reads subscription and posts cancellation through authRequest', async () => {
    const authRequest = vi.fn()
      .mockResolvedValueOnce({ data: { subscription: { plan_slug: 'pro', status: 'trialing', billing_cycle: 'monthly', current_period_end: null, cancel_at_period_end: false } } })
      .mockResolvedValueOnce({ data: { msg: 'Scheduled.' } });
    await expect(fetchSubscription(authRequest)).resolves.toMatchObject({ plan_slug: 'pro', status: 'trialing' });
    await expect(cancelSubscription(authRequest)).resolves.toEqual({ msg: 'Scheduled.' });
  });
});
