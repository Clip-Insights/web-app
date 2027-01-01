import { Toaster } from '@/components/ui/sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render as rtlRender, screen, fireEvent, act, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import Pricing from './Pricing';
import { fetchPlans, fetchMyPlan } from '../../services/planService';
import billingContract from '../../../contracts/http/billing.json';
import {
  cancelSubscription,
  createCheckout,
  createPortalSession,
  fetchBillingCatalog,
  fetchSubscription,
  releaseCheckout,
} from '../../services/billingService';
import { openCheckout } from '../../services/paddle';
vi.mock('../../context/useAuth', () => ({ useAuth: () => auth }));
let account = null;
const loaded = (slug = 'free', extra = {}) => ({
  plan: { status: 'ready', data: { slug }, retry: vi.fn(), refresh: vi.fn().mockResolvedValue(true) },
  usage: { data: null },
  refresh: vi.fn().mockResolvedValue(true),
  ...extra,
});
vi.mock('../../context/useAccountUsage', () => ({ useAccountUsage: () => account }));
const render = (ui) =>
  rtlRender(
    <>
      {ui}
      <Toaster />
    </>
  );
const auth = { isAuthenticated: false, authRequest: vi.fn() };
vi.mock('../../services/planService', () => ({
  fetchPlans: vi.fn(),
  fetchMyPlan: vi.fn(),
  formatStorage: (value) => `${value} MB`,
}));
const checkoutRefusals = billingContract.operations.find((operation) => operation.id === 'billing_checkout').error;
vi.mock('../../services/billingService', () => ({
  fetchBillingCatalog: vi.fn(),
  fetchSubscription: vi.fn(),
  createCheckout: vi.fn(),
  cancelSubscription: vi.fn(),
  createPortalSession: vi.fn(),
  releaseCheckout: vi.fn(),
}));
vi.mock('../../services/paddle', () => ({
  openCheckout: vi.fn(),
  isPaddleLoadError: (error) => error?.code === 'PADDLE_LOAD_FAILED',
}));
const freePlan = {
  slug: 'free',
  name: 'Free',
  description: 'Essential study tools.',
  monthly_price_usd: 0,
  daily_summaries: 5,
  daily_chat_messages: 20,
  transcript_token_budget: 8000,
  storage_limit_mb: 100,
  max_file_size_mb: 10,
  max_note_chars: 2000,
  max_notes_per_video: 50,
  max_screenshots_per_video: 20,
};
const plan = {
  slug: 'pro',
  name: 'Pro',
  description: 'For regular learning.',
  monthly_price_usd: 10,
  daily_summaries: 25,
  daily_chat_messages: 100,
  transcript_token_budget: 16000,
  storage_limit_mb: 1024,
  max_file_size_mb: 25,
  max_note_chars: 5000,
  max_notes_per_video: 300,
  max_screenshots_per_video: 100,
};
const premiumPlan = {
  slug: 'premium',
  name: 'Premium',
  description: 'For heavy study loads.',
  monthly_price_usd: 20,
  daily_summaries: 80,
  daily_chat_messages: 300,
  transcript_token_budget: 32000,
  storage_limit_mb: 5120,
  max_file_size_mb: 50,
  max_note_chars: 10000,
  max_notes_per_video: 600,
  max_screenshots_per_video: 200,
};
const fullCatalog = [
  { plan_slug: 'pro', annual_price_usd: 90, paddle_price_id_monthly: 'pri_pro_m', paddle_price_id_annual: 'pri_pro_y' },
  {
    plan_slug: 'premium',
    annual_price_usd: 180,
    paddle_price_id_monthly: 'pri_prem_m',
    paddle_price_id_annual: 'pri_prem_y',
  },
];
beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
  account = loaded();
  window.innerWidth = 1280;
  auth.isAuthenticated = true;
  fetchSubscription.mockResolvedValue(null);
  fetchPlans.mockResolvedValue([plan]);
  fetchBillingCatalog.mockResolvedValue([]);
  releaseCheckout.mockResolvedValue({});
});

function Destination() {
  return <p>{useLocation().pathname + useLocation().search}</p>;
}
describe('pricing catalogue', () => {
  it('sends a signed-out visitor with a chosen plan to sign-up, keeping the choice', async () => {
    auth.isAuthenticated = false;
    render(
      <MemoryRouter initialEntries={['/pricing?plan=pro&billing=annual']}>
        <Routes>
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/signup" element={<Destination />} />
        </Routes>
      </MemoryRouter>
    );
    expect(await screen.findByText('/signup?plan=pro&billing=annual')).toBeTruthy();
    expect(fetchPlans).not.toHaveBeenCalled();
  });
  it('sends a signed-out visitor without a plan to sign in', async () => {
    auth.isAuthenticated = false;
    render(
      <MemoryRouter initialEntries={['/pricing']}>
        <Routes>
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/login" element={<Destination />} />
        </Routes>
      </MemoryRouter>
    );
    expect(await screen.findByText('/login')).toBeTruthy();
  });
  it('opens only the chosen plan and cycle after an explicit authenticated confirmation', async () => {
    auth.isAuthenticated = true;
    fetchSubscription.mockResolvedValue(null);
    fetchBillingCatalog.mockResolvedValue([
      { plan_slug: 'pro', annual_price_usd: 90, paddle_price_id_annual: 'pri_year' },
    ]);
    createCheckout.mockResolvedValue({ price_id: 'pri_year' });
    openCheckout.mockResolvedValue();
    render(
      <MemoryRouter initialEntries={['/pricing?plan=pro&billing=annual']}>
        <Pricing />
      </MemoryRouter>
    );
    const confirm = await screen.findByRole('button', { name: 'Continue to checkout' });
    expect(screen.getByRole('heading', { name: 'Your Pro plan' })).toBeTruthy();
    expect(screen.getByText(/Billed \$90 per year/)).toBeTruthy();
    expect(createCheckout).not.toHaveBeenCalled();
    fireEvent.click(confirm);
    expect(await vi.waitFor(() => createCheckout.mock.calls.length)).toBe(1);
    expect(createCheckout).toHaveBeenCalledWith(auth.authRequest, 'pro', 'annual');
    expect(openCheckout).toHaveBeenCalledWith({ price_id: 'pri_year' }, expect.any(Object));
  });
  it('shows checkout failures and allows retry while retaining the selected plan', async () => {
    auth.isAuthenticated = true;
    fetchSubscription.mockResolvedValue(null);
    fetchBillingCatalog.mockResolvedValue([
      { plan_slug: 'pro', annual_price_usd: 90, paddle_price_id_annual: 'pri_year' },
    ]);
    createCheckout.mockRejectedValue({
      message: 'Request failed with status code 500',
      response: { data: { error: 'Checkout unavailable. Please retry.' } },
    });
    render(
      <MemoryRouter initialEntries={['/pricing?plan=pro&billing=annual']}>
        <Pricing />
      </MemoryRouter>
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Continue to checkout' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByText('Checkout unavailable. Please retry.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' }).disabled).toBe(false);
    expect(screen.getByRole('heading', { name: 'Your Pro plan' })).toBeTruthy();
    expect(openCheckout).not.toHaveBeenCalled();
  });
  it('words a blocked checkout script for the learner and retries the same plan', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    fetchBillingCatalog.mockResolvedValue([
      { plan_slug: 'pro', annual_price_usd: 90, paddle_price_id_annual: 'pri_year' },
    ]);
    createCheckout.mockResolvedValue({ price_id: 'pri_year' });
    openCheckout
      .mockRejectedValueOnce(Object.assign(new Error('Failed to load Paddle.js'), { code: 'PADDLE_LOAD_FAILED' }))
      .mockResolvedValue();
    render(
      <MemoryRouter initialEntries={['/pricing?plan=pro&billing=annual']}>
        <Pricing />
      </MemoryRouter>
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Continue to checkout' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(
      /Checkout couldn’t load\. An ad blocker or a school or work network may be blocking our payment provider, Paddle\. Allow paddle\.com or try another network, then try again\./
    );
    expect(alert.textContent).not.toMatch(/Paddle\.js/);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await vi.waitFor(() => expect(openCheckout).toHaveBeenCalledTimes(2));
    expect(createCheckout).toHaveBeenLastCalledWith(auth.authRequest, 'pro', 'annual');
    await vi.waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    log.mockRestore();
  });
  it.each([375, 1280])(
    'focuses the retry in the tapped plan at width %i and prevents concurrent retry',
    async (width) => {
      window.innerWidth = width;
      fetchBillingCatalog.mockResolvedValue([{ plan_slug: 'pro', paddle_price_id_monthly: 'pri_month' }]);
      createCheckout.mockResolvedValue({ price_id: 'pri_month' });
      openCheckout.mockImplementationOnce(async (_config, { onError }) => onError(false));
      let finishOpening;
      openCheckout.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finishOpening = resolve;
          })
      );
      render(
        <MemoryRouter>
          <Pricing />
        </MemoryRouter>
      );
      const upgrade = await screen.findByRole('button', { name: 'Upgrade to Pro' });
      const tappedPlan = upgrade.closest(width < 768 ? '#plan-pro' : 'th');
      fireEvent.click(upgrade);
      const retry = await within(tappedPlan).findByRole('button', { name: 'Try again' });
      expect(within(tappedPlan).getByRole('alert').textContent).toMatch(/couldn’t start/);
      expect(screen.getAllByRole('alert')).toHaveLength(1);
      expect(document.activeElement).toBe(retry);
      fireEvent.click(retry);
      expect(retry.disabled).toBe(true);
      fireEvent.click(retry);
      await vi.waitFor(() => expect(openCheckout).toHaveBeenCalledTimes(2));
      expect(createCheckout).toHaveBeenCalledTimes(2);
      await act(async () => finishOpening());
    }
  );
  it('keeps an unconfirmed payment separate from a checkout that can be reopened', async () => {
    fetchBillingCatalog.mockResolvedValue([{ plan_slug: 'pro', paddle_price_id_monthly: 'pri_month' }]);
    createCheckout.mockResolvedValue({ price_id: 'pri_month' });
    openCheckout.mockImplementationOnce(async (_config, { onClose }) => onClose(true));
    render(
      <MemoryRouter>
        <Pricing />
      </MemoryRouter>
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Upgrade to Pro' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/couldn’t confirm your payment/);
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Contact support' }));
  });
  it('never shows a raw library error when checkout fails to start', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    fetchBillingCatalog.mockResolvedValue([
      { plan_slug: 'pro', annual_price_usd: 90, paddle_price_id_annual: 'pri_year' },
    ]);
    createCheckout.mockRejectedValue(new Error('Request failed with status code 500'));
    render(
      <MemoryRouter initialEntries={['/pricing?plan=pro&billing=annual']}>
        <Pricing />
      </MemoryRouter>
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Continue to checkout' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Checkout couldn’t start. Please try again.');
    log.mockRestore();
  });
  it('calculates savings from the catalogue and requires a price ID before checkout', async () => {
    fetchBillingCatalog.mockResolvedValue([
      { plan_slug: 'pro', annual_price_usd: 90, paddle_price_id_monthly: 'pri_month' },
    ]);
    render(
      <MemoryRouter>
        <Pricing />
      </MemoryRouter>
    );
    expect(await screen.findByRole('button', { name: 'Upgrade to Pro' })).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: /^Annual billing/ }));
    expect(screen.getByText(/Save 25%/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Coming soon' }).disabled).toBe(true);
    expect(screen.queryByText(/2 months free/)).toBeNull();
  });
  it('badges the annual option with the best saving across purchasable plans', async () => {
    fetchPlans.mockResolvedValue([plan, { ...plan, slug: 'premium', name: 'Premium', monthly_price_usd: 12 }]);
    fetchBillingCatalog.mockResolvedValue([
      { plan_slug: 'pro', annual_price_usd: 48, paddle_price_id_annual: 'pri_a' },
      { plan_slug: 'premium', annual_price_usd: 100, paddle_price_id_annual: 'pri_b' },
    ]);
    render(
      <MemoryRouter>
        <Pricing />
      </MemoryRouter>
    );
    const annual = await screen.findByRole('radio', { name: 'Annual billing, save up to 60%' });
    expect(annual.textContent).toMatch(/Save up to 60%/);
    expect(screen.getByRole('radio', { name: 'Monthly billing' }).textContent).not.toMatch(/Save/);
  });
  it('hides the badge when the catalogue has no annual saving', async () => {
    fetchBillingCatalog.mockResolvedValue([
      { plan_slug: 'pro', annual_price_usd: 120, paddle_price_id_annual: 'pri_a' },
    ]);
    render(
      <MemoryRouter>
        <Pricing />
      </MemoryRouter>
    );
    expect((await screen.findByRole('radio', { name: 'Annual billing' })).textContent).toBe('Annual');
  });
  it('does not repeat the review panel in a second line on a chosen plan', async () => {
    fetchBillingCatalog.mockResolvedValue([
      { plan_slug: 'pro', annual_price_usd: 90, paddle_price_id_annual: 'pri_year' },
    ]);
    render(
      <MemoryRouter initialEntries={['/pricing?plan=pro&billing=annual']}>
        <Pricing />
      </MemoryRouter>
    );
    await screen.findByRole('button', { name: 'Continue to checkout' });
    expect(screen.queryByText('Your selection is ready to review below.')).toBeNull();
    expect(screen.getByRole('link', { name: 'Compare all plans' })).toBeTruthy();
  });
  it('keeps purchase actions unavailable until billing metadata finishes loading', async () => {
    let finish;
    fetchBillingCatalog.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      })
    );
    render(
      <MemoryRouter>
        <Pricing />
      </MemoryRouter>
    );
    expect(await screen.findAllByText('For regular learning.')).toBeTruthy();
    expect(screen.getByRole('status', { name: 'Loading Pro plan options' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Coming soon' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Upgrade to Pro' })).toBeNull();
    await act(async () => finish([{ plan_slug: 'pro', annual_price_usd: 90, paddle_price_id_monthly: 'pri_month' }]));
    expect(screen.getByRole('button', { name: 'Upgrade to Pro' })).toBeTruthy();
  });
  describe('shared account data', () => {
    const sharedPlan = (status) => ({
      plan: { status, data: null, retry: vi.fn(), refresh: vi.fn() },
      usage: { data: null },
      refresh: vi.fn(),
    });
    it('never fetches the plan itself, so plans/me/ is requested once for the whole app', async () => {
      render(
        <MemoryRouter>
          <Pricing />
        </MemoryRouter>
      );
      expect(await screen.findAllByText('For regular learning.')).toBeTruthy();
      expect(fetchMyPlan).not.toHaveBeenCalled();
      expect(fetchSubscription).toHaveBeenCalledTimes(1);
    });
    it('starts the subscription request while the shared plan is still loading, and offers no purchase until it is known', async () => {
      account = sharedPlan('loading');
      fetchBillingCatalog.mockResolvedValue([
        { plan_slug: 'pro', annual_price_usd: 90, paddle_price_id_monthly: 'pri_month' },
      ]);
      render(
        <MemoryRouter>
          <Pricing />
        </MemoryRouter>
      );
      expect(fetchSubscription).toHaveBeenCalledTimes(1);
      expect(await screen.findAllByText('For regular learning.')).toBeTruthy();
      await vi.waitFor(() => expect(screen.queryByRole('status', { name: 'Loading billing options' })).toBeNull());
      expect(screen.getByRole('status', { name: 'Loading Pro plan options' })).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Upgrade to Pro' })).toBeNull();
      expect(screen.queryByRole('alert')).toBeNull();
    });
    it('re-reads an already loaded plan on opening, and offers no purchase until that finishes', async () => {
      let settle;
      account = loaded();
      account.plan.refresh = vi.fn(
        () =>
          new Promise((resolve) => {
            settle = resolve;
          })
      );
      fetchBillingCatalog.mockResolvedValue([
        { plan_slug: 'pro', annual_price_usd: 90, paddle_price_id_monthly: 'pri_month' },
      ]);
      render(
        <MemoryRouter>
          <Pricing />
        </MemoryRouter>
      );
      expect(await screen.findByRole('radio', { name: /^Annual billing/ })).toBeTruthy();
      expect(account.plan.refresh).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole('button', { name: 'Upgrade to Pro' })).toBeNull();
      await act(async () => settle(true));
      expect(screen.getByRole('button', { name: 'Upgrade to Pro' })).toBeTruthy();
    });
    it('blocks purchases when re-reading an already loaded plan fails', async () => {
      account = loaded();
      account.plan.refresh = vi.fn().mockResolvedValue(false);
      render(
        <MemoryRouter>
          <Pricing />
        </MemoryRouter>
      );
      expect(await screen.findByRole('alert')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Plan status unavailable' }).disabled).toBe(true);
    });
    it('does not refetch a plan that is still loading', async () => {
      account = sharedPlan('loading');
      render(
        <MemoryRouter>
          <Pricing />
        </MemoryRouter>
      );
      expect(await screen.findAllByText('For regular learning.')).toBeTruthy();
      expect(account.plan.refresh).not.toHaveBeenCalled();
    });
    it('shows the alert for a failed shared plan, and Retry billing retries the plan resource', async () => {
      account = sharedPlan('error');
      render(
        <MemoryRouter>
          <Pricing />
        </MemoryRouter>
      );
      expect(await screen.findByRole('alert')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Plan status unavailable' }).disabled).toBe(true);
      fireEvent.click(screen.getByRole('button', { name: 'Retry billing' }));
      expect(account.plan.retry).toHaveBeenCalledTimes(1);
    });
    it('shows the alert for a failed subscription, keeps the plan, and retries only the subscription', async () => {
      const log = vi.spyOn(console, 'error').mockImplementation(() => {});
      fetchSubscription.mockRejectedValueOnce(new Error('offline')).mockResolvedValue(null);
      render(
        <MemoryRouter>
          <Pricing />
        </MemoryRouter>
      );
      expect(await screen.findByRole('alert')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Plan status unavailable' }).disabled).toBe(true);
      fireEvent.click(screen.getByRole('button', { name: 'Retry billing' }));
      await vi.waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
      expect(fetchSubscription).toHaveBeenCalledTimes(2);
      expect(account.plan.retry).not.toHaveBeenCalled();
      expect(screen.queryByRole('button', { name: 'Plan status unavailable' })).toBeNull();
      log.mockRestore();
    });
    it('keeps purchases unavailable while the shared plan is refetched after a cancellation', async () => {
      let settle;
      account = loaded('pro', {
        refresh: vi.fn(
          () =>
            new Promise((resolve) => {
              settle = resolve;
            })
        ),
      });
      fetchSubscription.mockResolvedValue({
        status: 'active',
        cancel_at_period_end: false,
        current_period_end: '2027-01-15T12:00:00Z',
      });
      cancelSubscription.mockResolvedValue({ msg: 'Cancellation noted.' });
      render(
        <MemoryRouter>
          <Pricing />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByRole('button', { name: /Cancel subscription/ }));
      fireEvent.click(
        within(screen.getByRole('dialog', { name: 'Cancel your Pro plan?' })).getByRole('button', {
          name: 'Cancel subscription',
        })
      );
      expect(await screen.findByText('Cancellation noted.')).toBeTruthy();
      expect(screen.getByRole('status', { name: 'Loading Pro plan options' })).toBeTruthy();
      expect(fetchSubscription).toHaveBeenCalledTimes(2);
      expect(fetchMyPlan).not.toHaveBeenCalled();
      await act(async () => settle(true));
      expect(screen.queryByRole('status', { name: 'Loading Pro plan options' })).toBeNull();
      expect(screen.queryByRole('alert')).toBeNull();
    });
    it('flags stale figures instead of offering the old plan when the shared refetch fails', async () => {
      account = loaded('pro', { refresh: vi.fn().mockResolvedValue(false) });
      fetchSubscription.mockResolvedValue({
        status: 'active',
        cancel_at_period_end: false,
        current_period_end: '2027-01-15T12:00:00Z',
      });
      cancelSubscription.mockResolvedValue({ msg: 'Cancellation noted.' });
      render(
        <MemoryRouter>
          <Pricing />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByRole('button', { name: /Cancel subscription/ }));
      fireEvent.click(
        within(screen.getByRole('dialog', { name: 'Cancel your Pro plan?' })).getByRole('button', {
          name: 'Cancel subscription',
        })
      );
      expect(await screen.findByRole('alert')).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Retry billing' }));
      expect(account.plan.retry).toHaveBeenCalledTimes(1);
    });
  });
  describe('cancelling a subscription', () => {
    const subscribed = () => {
      auth.isAuthenticated = true;
      account = loaded('pro');
      fetchSubscription.mockResolvedValue({
        status: 'active',
        cancel_at_period_end: false,
        current_period_end: '2027-01-15T12:00:00Z',
      });
      render(
        <MemoryRouter>
          <Pricing />
        </MemoryRouter>
      );
      return screen.findByRole('button', { name: /Cancel subscription/ });
    };
    it('asks for confirmation before calling the API', async () => {
      cancelSubscription.mockResolvedValue({ msg: 'Your plan ends on Jan 15.' });
      fireEvent.click(await subscribed());
      const dialog = screen.getByRole('dialog', { name: 'Cancel your Pro plan?' });
      expect(dialog.textContent).toMatch(/won’t renew/);
      expect(cancelSubscription).not.toHaveBeenCalled();
      fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel subscription' }));
      expect(await screen.findByText('Your plan ends on Jan 15.')).toBeTruthy();
      expect(cancelSubscription).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    it('refreshes the shared plan figures after cancelling', async () => {
      cancelSubscription.mockResolvedValue({ msg: 'Your plan ends on Jan 15.' });
      fireEvent.click(await subscribed());
      fireEvent.click(
        within(screen.getByRole('dialog', { name: 'Cancel your Pro plan?' })).getByRole('button', {
          name: 'Cancel subscription',
        })
      );
      expect(await screen.findByText('Your plan ends on Jan 15.')).toBeTruthy();
      expect(account.refresh).toHaveBeenCalledTimes(1);
    });
    it('does nothing when the user keeps the plan', async () => {
      fireEvent.click(await subscribed());
      fireEvent.click(screen.getByRole('button', { name: 'Keep Pro' }));
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(cancelSubscription).not.toHaveBeenCalled();
    });
    it('keeps the dialog open with the server reason when cancelling fails', async () => {
      cancelSubscription.mockRejectedValue({ response: { data: { error: 'Billing is unavailable right now.' } } });
      fireEvent.click(await subscribed());
      const dialog = screen.getByRole('dialog', { name: 'Cancel your Pro plan?' });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel subscription' }));
      expect((await within(dialog).findByRole('alert')).textContent).toBe('Billing is unavailable right now.');
      expect(within(dialog).getByRole('button', { name: 'Cancel subscription' }).disabled).toBe(false);
    });
  });
  it('shows remaining usage beside the AI limits for a signed-in learner', async () => {
    auth.isAuthenticated = true;
    account = loaded('free', { usage: { data: { summary: { left: 3, limit: 5 }, chat: { left: 12, limit: 20 } } } });
    fetchPlans.mockResolvedValue([
      { ...plan, slug: 'free', name: 'Free', monthly_price_usd: 0, daily_summaries: 5, daily_chat_messages: 20 },
      plan,
    ]);
    fetchSubscription.mockResolvedValue(null);
    render(
      <MemoryRouter>
        <Pricing />
      </MemoryRouter>
    );
    expect(
      await screen.findByText('You’re on Free: 3 of 5 summaries and 12 of 20 chat messages left right now.')
    ).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Plans & billing' })).toBeTruthy();
    expect(screen.getByText('3 of 5 left now')).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: /Pro/ })).toBeTruthy();
  });
  it('links to the plan cards and opens the collapsed comparison on a phone', async () => {
    window.innerWidth = 375;
    fetchBillingCatalog.mockResolvedValue([
      { plan_slug: 'pro', annual_price_usd: 90, paddle_price_id_monthly: 'pri_month' },
    ]);
    render(
      <MemoryRouter>
        <Pricing />
      </MemoryRouter>
    );
    expect(await screen.findByRole('button', { name: 'Upgrade to Pro' })).toBeTruthy();
    const planLink = screen.getByRole('link', { name: /Pro.*AI summaries/ });
    expect(document.querySelector(planLink.hash).textContent).toMatch(/Upgrade to Pro/);
    const compareLink = screen.getByRole('link', { name: /Compare all details/ });
    const comparison = document.querySelector(compareLink.hash).closest('details');
    expect(comparison.open).toBe(false);
    fireEvent.click(compareLink);
    expect(comparison.open).toBe(true);
    expect(within(comparison).getByRole('table')).toBeTruthy();
  });
  it.each([
    ['a phone', 375],
    ['a desktop', 1280],
  ])('shows every limit on %s, with video length in plain language', async (_, width) => {
    window.innerWidth = width;
    render(
      <MemoryRouter>
        <Pricing />
      </MemoryRouter>
    );
    expect(await screen.findAllByText('For regular learning.')).toBeTruthy();
    for (const label of [
      'Summaries + key points',
      'Chat messages',
      'Video length for AI help',
      'Cloud storage for PDFs',
      'Largest single file',
      'Note length',
      'Notes per video',
      'Screenshots per video',
      'Capture in the extension',
    ]) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    }
    expect(screen.getAllByText('Videos up to about 1 h 20 min').length).toBeGreaterThan(0);
    expect(screen.getAllByText('16,000 tokens').length).toBeGreaterThan(0);
    expect(screen.queryByText(/16k tokens/)).toBeNull();
  });
  it('shows a recoverable error rather than invented prices when plans fail', async () => {
    fetchPlans.mockRejectedValue(new Error('offline'));
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <MemoryRouter>
        <Pricing />
      </MemoryRouter>
    );
    expect(await screen.findByRole('button', { name: 'Retry' })).toBeTruthy();
    expect(screen.queryByText('$10')).toBeNull();
    log.mockRestore();
  });

  describe('single active subscription policy and conflict handling', () => {
    it.each([
      ['active', false],
      ['trialing', false],
      ['active', true],
      ['trialing', true],
    ])(
      'prevents duplicate checkout for another plan while subscription is %s (cancel_at_period_end=%s)',
      async (status, cancelAtPeriodEnd) => {
        account = loaded('pro');
        fetchPlans.mockResolvedValue([freePlan, plan, premiumPlan]);
        fetchBillingCatalog.mockResolvedValue(fullCatalog);
        fetchSubscription.mockResolvedValue({
          plan_slug: 'pro',
          status,
          billing_cycle: 'monthly',
          current_period_end: '2027-01-15T12:00:00Z',
          cancel_at_period_end: cancelAtPeriodEnd,
        });
        render(
          <MemoryRouter>
            <Pricing />
          </MemoryRouter>
        );
        expect(await screen.findByText('Your current plan')).toBeTruthy();
        expect(screen.queryByRole('button', { name: /Upgrade to/ })).toBeNull();
        expect(screen.queryByRole('button', { name: /Continue to checkout/ })).toBeNull();
        const blocked = screen.getByRole('button', {
          name: cancelAtPeriodEnd ? 'Current plan ending' : 'Active subscription',
        });
        expect(blocked.disabled).toBe(true);
        fireEvent.click(blocked);
        expect(createCheckout).not.toHaveBeenCalled();
        expect(openCheckout).not.toHaveBeenCalled();

        if (cancelAtPeriodEnd) {
          expect(screen.queryByRole('button', { name: /Cancel subscription/ })).toBeNull();
          expect(screen.getByText(/won’t renew/)).toBeTruthy();
        } else {
          const cancelBtn = screen.getByRole('button', { name: 'Cancel subscription' });
          expect(cancelBtn.disabled).toBe(false);
          cancelSubscription.mockResolvedValue({ msg: 'Scheduled to cancel.' });
          fireEvent.click(cancelBtn);
          const dialog = screen.getByRole('dialog', { name: 'Cancel your Pro plan?' });
          fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel subscription' }));
          expect(await screen.findByText('Scheduled to cancel.')).toBeTruthy();
          expect(cancelSubscription).toHaveBeenCalledTimes(1);
        }
      }
    );

    it('blocks selected-plan handoff checkout and keeps cancellation accessible when already subscribed to another plan', async () => {
      account = loaded('pro');
      fetchPlans.mockResolvedValue([freePlan, plan, premiumPlan]);
      fetchBillingCatalog.mockResolvedValue(fullCatalog);
      fetchSubscription.mockResolvedValue({
        plan_slug: 'pro',
        status: 'trialing',
        billing_cycle: 'annual',
        current_period_end: '2027-01-15T12:00:00Z',
        cancel_at_period_end: false,
      });
      render(
        <MemoryRouter initialEntries={['/pricing?plan=premium&billing=annual']}>
          <Pricing />
        </MemoryRouter>
      );
      const blocked = await screen.findByRole('button', { name: 'Active subscription' });
      expect(blocked.disabled).toBe(true);
      expect(screen.queryByRole('button', { name: 'Continue to checkout' })).toBeNull();
      const cancelBtn = screen.getByRole('button', { name: 'Cancel subscription' });
      expect(cancelBtn.disabled).toBe(false);
      fireEvent.click(cancelBtn);
      expect(screen.getByRole('dialog', { name: 'Cancel your Pro plan?' })).toBeTruthy();
      expect(createCheckout).not.toHaveBeenCalled();
    });

    it('blocks checkout when plans/me/ is stale (free) but subscription is active, and keeps cancellation accessible', async () => {
      account = loaded('free');
      fetchPlans.mockResolvedValue([freePlan, plan, premiumPlan]);
      fetchBillingCatalog.mockResolvedValue(fullCatalog);
      fetchSubscription.mockResolvedValue({
        plan_slug: 'pro',
        status: 'active',
        billing_cycle: 'monthly',
        current_period_end: '2027-01-15T12:00:00Z',
        cancel_at_period_end: false,
      });
      render(
        <MemoryRouter>
          <Pricing />
        </MemoryRouter>
      );
      expect(await screen.findByText('Your current plan')).toBeTruthy();
      expect(screen.queryByRole('button', { name: /Upgrade to/ })).toBeNull();
      expect(screen.getByRole('button', { name: 'Active subscription' }).disabled).toBe(true);
      const cancelBtn = screen.getByRole('button', { name: 'Cancel subscription' });
      fireEvent.click(cancelBtn);
      expect(screen.getByRole('dialog', { name: 'Cancel your Pro plan?' })).toBeTruthy();
      expect(createCheckout).not.toHaveBeenCalled();
    });

    it.each(['past_due', 'paused'])('blocks a second purchase for a resumable %s subscription', async (status) => {
      fetchPlans.mockResolvedValue([freePlan, plan, premiumPlan]);
      fetchBillingCatalog.mockResolvedValue(fullCatalog);
      fetchSubscription.mockResolvedValue({ plan_slug: 'pro', status });
      render(
        <MemoryRouter>
          <Pricing />
        </MemoryRouter>
      );
      expect(
        await screen.findByText(
          status === 'paused' ? /Resolve it before starting a new plan/ : /Your last renewal payment failed/
        )
      ).toBeTruthy();
      expect(screen.queryByRole('button', { name: /Upgrade to/ })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Cancel subscription' })).toBeNull();
      expect(createCheckout).not.toHaveBeenCalled();
    });

    it('keeps a past due plan current and opens the page that updates its payment method', async () => {
      account = loaded('pro');
      fetchPlans.mockResolvedValue([freePlan, plan, premiumPlan]);
      fetchBillingCatalog.mockResolvedValue(fullCatalog);
      fetchSubscription.mockResolvedValue({ plan_slug: 'pro', status: 'past_due' });
      createPortalSession.mockResolvedValue({ overviewUrl: '#overview', updatePaymentMethodUrl: '#card' });
      render(
        <MemoryRouter>
          <Pricing />
        </MemoryRouter>
      );
      expect(await screen.findByText('Your current plan')).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Update payment method' }));
      await vi.waitFor(() => expect(window.location.hash).toBe('#card'));
      expect(createPortalSession).toHaveBeenCalledExactlyOnceWith(auth.authRequest);
      fireEvent.click(screen.getByRole('button', { name: 'Manage subscription' }));
      await vi.waitFor(() => expect(window.location.hash).toBe('#overview'));
      window.location.hash = '';
    });

    it('says when the billing page cannot be opened and allows another try', async () => {
      fetchPlans.mockResolvedValue([freePlan, plan, premiumPlan]);
      fetchBillingCatalog.mockResolvedValue(fullCatalog);
      fetchSubscription.mockResolvedValue({ plan_slug: 'pro', status: 'paused' });
      createPortalSession.mockRejectedValue(new Error('Invalid billing portal response'));
      render(
        <MemoryRouter>
          <Pricing />
        </MemoryRouter>
      );
      const manage = await screen.findByRole('button', { name: 'Manage subscription' });
      expect(screen.queryByRole('button', { name: 'Update payment method' })).toBeNull();
      fireEvent.click(manage);
      expect(await screen.findByText(/billing page couldn’t be opened/)).toBeTruthy();
      expect(manage.disabled).toBe(false);
    });

    it('unlocks only after a status check confirms the other checkout ended', async () => {
      fetchPlans.mockResolvedValue([freePlan, plan, premiumPlan]);
      fetchBillingCatalog.mockResolvedValue(fullCatalog);
      fetchSubscription
        .mockImplementationOnce(async (_, report) => {
          report(true);
          return null;
        })
        .mockImplementationOnce(async (_, report) => {
          report(false);
          return null;
        });
      render(
        <MemoryRouter>
          <Pricing />
        </MemoryRouter>
      );
      expect(await screen.findAllByRole('button', { name: 'Payment pending' })).toHaveLength(2);
      fireEvent.click(screen.getByRole('button', { name: 'Check plan status' }));
      expect((await screen.findByRole('button', { name: 'Upgrade to Pro' })).disabled).toBe(false);
      expect(createCheckout).not.toHaveBeenCalled();
      expect(openCheckout).not.toHaveBeenCalled();
    });

    it.each(['canceled'])('allows purchasing again when prior subscription status is %s', async (status) => {
      account = loaded('free');
      fetchPlans.mockResolvedValue([freePlan, plan, premiumPlan]);
      fetchBillingCatalog.mockResolvedValue(fullCatalog);
      fetchSubscription.mockResolvedValue({
        plan_slug: 'pro',
        status,
        billing_cycle: 'monthly',
        current_period_end: '2026-01-15T12:00:00Z',
        cancel_at_period_end: true,
      });
      render(
        <MemoryRouter>
          <Pricing />
        </MemoryRouter>
      );
      const upgradePro = await screen.findByRole('button', { name: 'Upgrade to Pro' });
      expect(upgradePro.disabled).toBe(false);
      expect(screen.getByRole('button', { name: 'Upgrade to Premium' }).disabled).toBe(false);
      expect(screen.queryByRole('button', { name: /Cancel subscription/ })).toBeNull();
    });

    it('prevents a second purchase for any plan while payment activation is pending', async () => {
      sessionStorage.setItem('clipinsights-pending-activation', JSON.stringify({ slug: 'pro', createdAt: Date.now() }));
      fetchMyPlan.mockResolvedValue({ plan: { slug: 'free' } });
      fetchPlans.mockResolvedValue([freePlan, plan, premiumPlan]);
      fetchBillingCatalog.mockResolvedValue(fullCatalog);
      render(
        <MemoryRouter>
          <Pricing />
        </MemoryRouter>
      );
      const pendingButtons = await screen.findAllByRole('button', { name: 'Payment pending' });
      expect(pendingButtons).toHaveLength(2);
      for (const button of pendingButtons) {
        expect(button.disabled).toBe(true);
        fireEvent.click(button);
      }
      expect(createCheckout).not.toHaveBeenCalled();
      expect(openCheckout).not.toHaveBeenCalled();
    });

    it('handles HTTP 409 subscription_active from a stale UI by refreshing without auto-charging and exposing cancellation', async () => {
      const log = vi.spyOn(console, 'error').mockImplementation(() => {});
      account = loaded('free');
      fetchPlans.mockResolvedValue([freePlan, plan, premiumPlan]);
      fetchBillingCatalog.mockResolvedValue(fullCatalog);
      fetchSubscription.mockResolvedValueOnce(null).mockResolvedValue({
        plan_slug: 'pro',
        status: 'active',
        billing_cycle: 'monthly',
        current_period_end: '2027-01-15T12:00:00Z',
        cancel_at_period_end: false,
      });
      createCheckout.mockRejectedValue({
        message: 'Request failed with status code 409',
        response: { status: 409, data: checkoutRefusals.subscription_active.body },
      });
      render(
        <MemoryRouter>
          <Pricing />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByRole('button', { name: 'Upgrade to Premium' }));
      expect((await screen.findByRole('alert')).textContent).toContain(checkoutRefusals.subscription_active.body.error);
      await vi.waitFor(() => expect(fetchSubscription).toHaveBeenCalledTimes(2));
      expect(account.refresh).toHaveBeenCalledTimes(1);
      expect(openCheckout).not.toHaveBeenCalled();
      expect(releaseCheckout).not.toHaveBeenCalled();
      expect(createCheckout).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
      expect(screen.getByRole('button', { name: 'Active subscription' }).disabled).toBe(true);
      expect(screen.getByRole('button', { name: 'Cancel subscription' }).disabled).toBe(false);
      log.mockRestore();
    });

    it('handles HTTP 409 checkout_pending by refreshing, blocking duplicate purchases, and allowing status re-check without charging', async () => {
      const log = vi.spyOn(console, 'error').mockImplementation(() => {});
      account = loaded('free');
      fetchPlans.mockResolvedValue([freePlan, plan, premiumPlan]);
      fetchBillingCatalog.mockResolvedValue(fullCatalog);
      fetchSubscription.mockResolvedValueOnce(null).mockResolvedValueOnce(null).mockResolvedValueOnce({
        plan_slug: 'pro',
        status: 'active',
        billing_cycle: 'monthly',
        current_period_end: '2027-01-15T12:00:00Z',
        cancel_at_period_end: false,
      });
      createCheckout.mockRejectedValue({
        message: 'Request failed with status code 409',
        response: { status: 409, data: checkoutRefusals.checkout_pending.body },
      });
      render(
        <MemoryRouter>
          <Pricing />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByRole('button', { name: 'Upgrade to Pro' }));
      expect((await screen.findByRole('alert')).textContent).toContain(checkoutRefusals.checkout_pending.body.error);
      await vi.waitFor(() => expect(fetchSubscription).toHaveBeenCalledTimes(2));
      expect(account.refresh).toHaveBeenCalledTimes(1);
      expect(openCheckout).not.toHaveBeenCalled();
      expect(releaseCheckout).not.toHaveBeenCalled();
      expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
      const pendingButtons = screen.getAllByRole('button', { name: 'Payment pending' });
      expect(pendingButtons).toHaveLength(2);
      pendingButtons.forEach((button) => expect(button.disabled).toBe(true));

      fireEvent.click(screen.getByRole('button', { name: 'Check plan status' }));
      await vi.waitFor(() => expect(fetchSubscription).toHaveBeenCalledTimes(3));
      expect(createCheckout).toHaveBeenCalledTimes(1);
      expect(openCheckout).not.toHaveBeenCalled();
      expect(await screen.findByRole('button', { name: 'Cancel subscription' })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Active subscription' }).disabled).toBe(true);
      expect(screen.queryByRole('alert')).toBeNull();
      log.mockRestore();
    });
  });

  describe('client checkout release flow', () => {
    it('releases checkout_id on a confirmed close without payment and re-enables checkout', async () => {
      fetchBillingCatalog.mockResolvedValue([{ plan_slug: 'pro', paddle_price_id_monthly: 'pri_month' }]);
      createCheckout.mockResolvedValue({ price_id: 'pri_month', checkout_id: 'chk_close_1' });
      let closeCheckout;
      openCheckout.mockImplementationOnce(async (_config, { onClose }) => {
        closeCheckout = onClose;
      });
      render(
        <MemoryRouter>
          <Pricing />
        </MemoryRouter>
      );
      const upgrade = await screen.findByRole('button', { name: 'Upgrade to Pro' });
      fireEvent.click(upgrade);
      await vi.waitFor(() => expect(openCheckout).toHaveBeenCalledTimes(1));
      await act(async () => {
        await closeCheckout(false);
      });
      expect(releaseCheckout).toHaveBeenCalledExactlyOnceWith(auth.authRequest, 'chk_close_1');
      expect(screen.getByRole('button', { name: 'Upgrade to Pro' }).disabled).toBe(false);
    });

    it('releases checkout_id when checkout fails before opening, even if release fails', async () => {
      const log = vi.spyOn(console, 'error').mockImplementation(() => {});
      fetchBillingCatalog.mockResolvedValue([{ plan_slug: 'pro', paddle_price_id_monthly: 'pri_month' }]);
      createCheckout.mockResolvedValue({ price_id: 'pri_month', checkout_id: 'chk_load_fail' });
      openCheckout.mockRejectedValueOnce(
        Object.assign(new Error('Failed to load Paddle.js'), { code: 'PADDLE_LOAD_FAILED' })
      );
      releaseCheckout.mockRejectedValueOnce(new Error('network blip'));
      render(
        <MemoryRouter>
          <Pricing />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByRole('button', { name: 'Upgrade to Pro' }));
      expect((await screen.findByRole('alert')).textContent).toMatch(/Checkout couldn’t load/);
      expect(releaseCheckout).toHaveBeenCalledExactlyOnceWith(auth.authRequest, 'chk_load_fail');
      expect(screen.getByRole('button', { name: 'Try again' }).disabled).toBe(false);
      log.mockRestore();
    });

    it('never releases checkout_id when payment status is unknown on close', async () => {
      fetchPlans.mockResolvedValue([freePlan, plan, premiumPlan]);
      fetchBillingCatalog.mockResolvedValue(fullCatalog);
      createCheckout.mockResolvedValue({ price_id: 'pri_pro_m', checkout_id: 'chk_unknown_close' });
      openCheckout.mockImplementationOnce(async (_config, { onClose }) => onClose(true));
      render(
        <MemoryRouter>
          <Pricing />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByRole('button', { name: 'Upgrade to Pro' }));
      expect((await screen.findByRole('alert')).textContent).toMatch(/couldn’t confirm your payment/);
      expect(releaseCheckout).not.toHaveBeenCalled();
      expect(screen.getByRole('button', { name: 'Payment pending' }).disabled).toBe(true);
    });

    it('activates the plan when completion arrives after an uncertain close, without releasing', async () => {
      fetchMyPlan.mockResolvedValue({ plan: { slug: 'free' } });
      fetchPlans.mockResolvedValue([freePlan, plan, premiumPlan]);
      fetchBillingCatalog.mockResolvedValue(fullCatalog);
      createCheckout.mockResolvedValue({ price_id: 'pri_pro_m', checkout_id: 'chk_late' });
      let handlers;
      openCheckout.mockImplementationOnce(async (_config, received) => {
        handlers = received;
      });
      render(
        <MemoryRouter>
          <Pricing />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByRole('button', { name: 'Upgrade to Pro' }));
      await vi.waitFor(() => expect(openCheckout).toHaveBeenCalledTimes(1));
      await act(async () => {
        await handlers.onClose(true);
      });
      expect((await screen.findByRole('alert')).textContent).toMatch(/couldn’t confirm your payment/);
      await act(async () => {
        handlers.onSuccess();
      });
      expect(await screen.findByText(/Payment received/)).toBeTruthy();
      expect(screen.queryByText(/couldn’t confirm your payment/)).toBeNull();
      expect(releaseCheckout).not.toHaveBeenCalled();
      expect(createCheckout).toHaveBeenCalledTimes(1);
    });

    it('never releases checkout_id when checkout completes', async () => {
      fetchMyPlan.mockResolvedValue({ plan: { slug: 'free' } });
      fetchPlans.mockResolvedValue([freePlan, plan, premiumPlan]);
      fetchBillingCatalog.mockResolvedValue(fullCatalog);
      createCheckout.mockResolvedValue({ price_id: 'pri_pro_m', checkout_id: 'chk_completed' });
      openCheckout.mockImplementationOnce(async (_config, { onSuccess }) => onSuccess());
      render(
        <MemoryRouter>
          <Pricing />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByRole('button', { name: 'Upgrade to Pro' }));
      expect(await screen.findByText(/Payment received/)).toBeTruthy();
      expect(releaseCheckout).not.toHaveBeenCalled();
      expect(screen.getAllByRole('button', { name: 'Payment pending' })).toHaveLength(2);
    });

    it.each([false, true])(
      'never releases checkout_id on checkout.error (paymentUnknown=%s)',
      async (paymentUnknown) => {
        fetchBillingCatalog.mockResolvedValue([{ plan_slug: 'pro', paddle_price_id_monthly: 'pri_month' }]);
        createCheckout.mockResolvedValue({ price_id: 'pri_month', checkout_id: 'chk_err' });
        openCheckout.mockImplementationOnce(async (_config, { onError }) => onError(paymentUnknown));
        render(
          <MemoryRouter>
            <Pricing />
          </MemoryRouter>
        );
        fireEvent.click(await screen.findByRole('button', { name: 'Upgrade to Pro' }));
        expect(await screen.findByRole('alert')).toBeTruthy();
        expect(releaseCheckout).not.toHaveBeenCalled();
      }
    );
  });
});
