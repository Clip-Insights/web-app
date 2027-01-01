import { describe, expect, it, vi } from 'vitest';
import billingContract from '../../contracts/http/billing.json';
import {
  cancelSubscription,
  createCheckout,
  createPortalSession,
  fetchSubscription,
  releaseCheckout,
} from './billingService';

const ops = Object.fromEntries(billingContract.operations.map((operation) => [operation.id, operation]));
const reply = (sample) => vi.fn().mockResolvedValue({ status: sample.status, data: sample.body });
const bodies = (samples) => Object.entries(samples);

describe('billing HTTP contract', () => {
  const { billing_subscription: subscription, billing_checkout: checkout, billing_cancel: cancel } = ops;

  it.each([
    ['success', subscription.success],
    ['null', subscription.null],
    ['extra_field', subscription.extra_field],
    ...bodies(subscription.variants),
  ])('reads the recorded subscription (%s)', async (_name, sample) => {
    const report = vi.fn();
    await expect(fetchSubscription(reply(sample), report)).resolves.toEqual(sample.body.subscription);
    expect(report).toHaveBeenCalledExactlyOnceWith(sample.body.checkout_pending);
  });

  it.each(bodies(subscription.invalid_type))('refuses an invalid subscription (%s)', async (_name, sample) => {
    const report = vi.fn();
    await expect(fetchSubscription(reply(sample), report)).rejects.toThrow('Invalid subscription response');
    expect(report).not.toHaveBeenCalled();
  });

  it.each([['success', checkout.success], ['extra_field', checkout.extra_field], ...bodies(checkout.variants)])(
    'reads the recorded checkout (%s)',
    async (_name, sample) => {
      const authRequest = reply(sample);
      const { plan_code: plan, billing_cycle: cycle } = sample.request ?? checkout.success.request;
      await expect(createCheckout(authRequest, plan, cycle)).resolves.toEqual(sample.body);
      expect(authRequest).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ data: { plan_code: plan, billing_cycle: cycle } })
      );
    }
  );

  it.each(bodies(checkout.invalid_type))(
    'refuses an invalid checkout and releases its reservation (%s)',
    async (_name, sample) => {
      const authRequest = reply(sample);
      await expect(createCheckout(authRequest, 'pro', 'monthly')).rejects.toThrow('Invalid checkout response');
      const id = sample.body.checkout_id;
      expect(authRequest.mock.calls.slice(1).map(([request]) => request.data)).toEqual(id ? [{ checkout_id: id }] : []);
    }
  );

  it('reports the invalid checkout even when the release fails', async () => {
    const [, sample] = bodies(checkout.invalid_type).find(([, { body }]) => body.checkout_id);
    const authRequest = reply(sample)
      .mockResolvedValueOnce({ data: sample.body })
      .mockRejectedValueOnce(new Error('offline'));
    await expect(createCheckout(authRequest, 'pro', 'monthly')).rejects.toThrow('Invalid checkout response');
  });

  it('accepts the recorded empty release response', async () => {
    const { success } = ops.billing_checkout_release;
    const authRequest = reply(success);
    await expect(releaseCheckout(authRequest, success.request.checkout_id)).resolves.toBeUndefined();
    expect(authRequest).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ data: success.request }));
  });

  it('never turns a scheduled cancellation into a failure', async () => {
    await expect(cancelSubscription(reply(cancel.success))).resolves.toEqual({ msg: cancel.success.body.msg });
    for (const [, sample] of bodies(cancel.invalid_type)) {
      await expect(cancelSubscription(reply(sample))).resolves.toEqual({ msg: undefined });
    }
  });
});

describe('billingService', () => {
  const card = 'https://sandbox-customer-portal.paddle.com/cpl_1?action=update_subscription_payment_method';
  const overview = 'https://customer-portal.paddle.com/cpl_1?action=overview';

  it('reads both billing portal links', async () => {
    const authRequest = vi.fn().mockResolvedValue({
      data: { overview_url: overview, update_payment_method_url: card },
    });
    await expect(createPortalSession(authRequest)).resolves.toEqual({
      overviewUrl: overview,
      updatePaymentMethodUrl: card,
    });
    expect(authRequest).toHaveBeenCalledExactlyOnceWith({
      method: 'post',
      url: expect.stringMatching(/\/api\/billing\/portal\/$/),
    });
  });

  it.each([null, undefined, 'not a url', 'http://customer-portal.paddle.com/', 'https://paddle.com.evil.test/'])(
    'refuses a billing portal link that does not lead to Paddle (%s)',
    async (link) => {
      const authRequest = vi.fn().mockResolvedValue({
        data: { overview_url: overview, update_payment_method_url: link },
      });
      await expect(createPortalSession(authRequest)).rejects.toThrow('Invalid billing portal response');
    }
  );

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
    const payload = ops.billing_checkout.success.body;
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
    const authRequest = vi
      .fn()
      .mockResolvedValueOnce({
        data: {
          checkout_pending: false,
          subscription: {
            plan_slug: 'pro',
            status: 'trialing',
            billing_cycle: 'monthly',
            current_period_end: null,
            cancel_at_period_end: false,
          },
        },
      })
      .mockResolvedValueOnce({ data: { msg: 'Scheduled.' } });
    await expect(fetchSubscription(authRequest)).resolves.toMatchObject({ plan_slug: 'pro', status: 'trialing' });
    await expect(cancelSubscription(authRequest)).resolves.toEqual({ msg: 'Scheduled.' });
  });
});
