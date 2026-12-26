import process from 'node:process';
import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import Signup from '../Signup/Signup';
import Login from '../Login/Login';
import Pricing from './Pricing';
import { createCheckout } from '../../services/billingService';
import { openCheckout } from '../../services/paddle';

const auth = {
  isAuthenticated: false,
  authRequest: vi.fn(),
  login: vi.fn(() => {
    auth.isAuthenticated = true;
  }),
};
vi.mock('../../context/useAuth', () => ({ useAuth: () => auth }));
vi.mock('../../context/useAccountUsage', () => ({
  useAccountUsage: () => ({
    plan: { status: 'ready', refresh: async () => true, data: { slug: 'free' } },
    usage: { data: null },
  }),
}));
vi.mock('../../services/authService', () => ({
  signIn: async () => ({ token: { access: 'fixture', refresh: 'fixture' } }),
}));
vi.mock('@react-oauth/google', () => ({ GoogleLogin: () => null, GoogleOAuthProvider: () => null }));
vi.mock('../../services/planService', async (original) => ({
  ...(await original()),
  fetchPlans: async () => [
    {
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
    },
  ],
}));
vi.mock('../../services/billingService', () => ({
  fetchSubscription: async () => null,
  fetchBillingCatalog: async () => [
    { plan_slug: 'pro', annual_price_usd: 100, paddle_price_id_annual: 'fixture-year' },
  ],
  createCheckout: vi.fn(async () => ({ price_id: 'fixture-year' })),
  releaseCheckout: vi.fn(async () => ({})),
}));
vi.mock('../../services/paddle', () => ({ openCheckout: vi.fn(async () => {}) }));

it('keeps the public Pro annual choice through sign-in and waits for explicit checkout', async () => {
  const link = new URL(
    process.env.PRICING_HANDOFF_URL ??
      'https://app.clipinsights.org/signup?plan=pro&billing=annual&utm_source=main-site&utm_content=pricing'
  );
  expect(link.origin).toBe('https://app.clipinsights.org');
  localStorage.clear();
  render(
    <MemoryRouter initialEntries={[link.pathname + link.search]}>
      <Routes>
        <Route path="/signup" element={<Signup />} />
        <Route path="/login" element={<Login />} />
        <Route path="/pricing" element={<Pricing />} />
      </Routes>
    </MemoryRouter>
  );
  expect(screen.getByRole('heading', { name: 'Create your account for Pro.' })).toBeTruthy();
  fireEvent.click(screen.getByRole('link', { name: 'Sign in' }));
  fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'learner@example.test' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'examplepass1' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  const confirm = await screen.findByRole('button', { name: 'Continue to checkout' });
  expect(auth.login).toHaveBeenCalledOnce();
  expect(screen.getByRole('heading', { name: 'Your Pro plan' })).toBeTruthy();
  expect(screen.getByText(/Billed \$100 per year/)).toBeTruthy();
  expect(createCheckout).not.toHaveBeenCalled();
  expect(openCheckout).not.toHaveBeenCalled();
  fireEvent.click(confirm);
  await waitFor(() => expect(openCheckout).toHaveBeenCalledOnce());
  expect(createCheckout).toHaveBeenCalledOnce();
  expect(createCheckout).toHaveBeenCalledWith(auth.authRequest, 'pro', 'annual');
  expect(openCheckout).toHaveBeenCalledWith({ price_id: 'fixture-year' }, expect.any(Object));
});
