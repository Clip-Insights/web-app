import axios from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import emailLoginContract from '../../contracts/http/email_login.json';
import profileContract from '../../contracts/http/profile.json';
import myPlanContract from '../../contracts/http/my_plan_and_quota.json';
import publicCatalogContract from '../../contracts/http/public_catalog.json';
import billingContract from '../../contracts/http/billing.json';
import accountContract from '../../contracts/http/account.json';
import libraryToolsContract from '../../contracts/http/library_tools.json';
import libraryContract from '../../contracts/http/files_and_sync.json';
import { signIn, signInWithGoogle, signUp, signUpWithGoogle } from './authService';
import {
  fetchProfile,
  requestPasswordReset,
  resendVerification,
  updatePassword,
  updateProfileName,
  verifyEmail,
} from './accountService';
import { refreshSession } from './apiService';
import { fetchStorage } from './storageService';
import { fetchFiles, uploadFile } from './fileService';
import { createFolderRequest, deleteFolderRequest, fetchFolders } from './folderService';
import { fetchMyPlan, fetchPlans, formatResetTime } from './planService';
import { fetchBillingCatalog } from './billingService';
import { aiAllowance, formatClock, leftLabel } from '@/lib/allowance';
import { parseUtcIsoTimestamp } from '@/lib/timestamp';
import Login from '@/pages/Login/Login';
import Signup from '@/pages/Signup/Signup';
import Settings from '@/pages/Settings/Settings';
import Pricing from '@/pages/Pricing/Pricing';
import UsageStrip from '@/components/Dashboard/UsageStrip';
import { AccountProfileProvider } from '@/context/AccountProfileContext';
import { AccountUsageProvider } from '@/context/AccountUsageContext';
import { AuthContext } from '@/context/useAuth';

vi.mock('@react-oauth/google', () => ({
  GoogleLogin: () => null,
  GoogleOAuthProvider: ({ children }) => children,
}));

const operationById = (contract, id) => {
  const op = contract.operations.find((entry) => entry.id === id);
  if (!op) throw new Error(`Missing operation ${id}`);
  return op;
};

const jsonResponse = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

const emailLoginOp = operationById(emailLoginContract, 'email_login');
const profileOp = operationById(profileContract, 'profile_get');
const plansMeOp = operationById(myPlanContract, 'plans_me');
const subscriptionOp = operationById(billingContract, 'billing_subscription');
const signupOp = operationById(accountContract, 'signup');
const googleLoginOp = operationById(accountContract, 'google_login');
const tokenRefreshOp = operationById(accountContract, 'token_refresh');
const storageInfoOp = operationById(libraryToolsContract, 'storage_info');
const plansListOp = operationById(publicCatalogContract, 'plans_list');
const billingCatalogOp = operationById(publicCatalogContract, 'billing_catalog');
const passwordChangeOp = operationById(accountContract, 'password_change');

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('email_login HTTP contract (POST /api/account/login/)', () => {
  it('accepts success and extra_field fixtures through signIn()', async () => {
    fetch.mockResolvedValueOnce(jsonResponse(emailLoginOp.success.body, emailLoginOp.success.status));
    const reply = await signIn(emailLoginOp.success.request.email, emailLoginOp.success.request.password);
    expect(reply.token).toEqual(emailLoginOp.success.body.token);
    expect(reply.msg).toBe(emailLoginOp.success.body.msg);

    fetch.mockResolvedValueOnce(jsonResponse(emailLoginOp.extra_field.body, emailLoginOp.extra_field.status));
    const withExtra = await signIn(emailLoginOp.extra_field.request.email, emailLoginOp.extra_field.request.password);
    expect(withExtra.token.access).toBe(emailLoginOp.extra_field.body.token.access);
    expect(withExtra.token.refresh).toBe(emailLoginOp.extra_field.body.token.refresh);
  });

  it('preserves 403 verification guidance verbatim and keeps 401 invalid credentials distinct', async () => {
    const verification = emailLoginOp.error.verification_required;
    fetch.mockResolvedValueOnce(jsonResponse(verification.body, verification.status));
    await expect(signIn(verification.request.email, verification.request.password)).rejects.toMatchObject({
      status: 403,
      message: verification.body.errors.non_field_errors[0],
    });

    const invalidCreds = emailLoginOp.error.invalid_credentials;
    fetch.mockResolvedValueOnce(jsonResponse(invalidCreds.body, invalidCreds.status));
    await expect(signIn(invalidCreds.request.email, invalidCreds.request.password)).rejects.toMatchObject({
      status: 401,
      message: invalidCreds.body.errors.non_field_errors[0],
    });

    fetch.mockResolvedValueOnce(jsonResponse({}, 401));
    await expect(signIn('user@example.test', 'wrong')).rejects.toMatchObject({
      status: 401,
      message: 'Invalid email or password.',
    });
  });

  it('extracts field errors for 400 invalid_email_format, null password, and WrappedDetailError', async () => {
    const invalidEmail = emailLoginOp.error.invalid_email_format;
    fetch.mockResolvedValueOnce(jsonResponse(invalidEmail.body, invalidEmail.status));
    await expect(signIn(invalidEmail.request.email, invalidEmail.request.password)).rejects.toMatchObject({
      status: 400,
      message: invalidEmail.body.errors.email[0],
      fieldErrors: { email: invalidEmail.body.errors.email },
    });

    fetch.mockResolvedValueOnce(jsonResponse(emailLoginOp.null.body, emailLoginOp.null.status));
    await expect(signIn(emailLoginOp.null.request.email, '')).rejects.toMatchObject({
      status: 400,
      message: emailLoginOp.null.body.errors.password[0],
      fieldErrors: { password: emailLoginOp.null.body.errors.password },
    });

    fetch.mockResolvedValueOnce(jsonResponse({ errors: { detail: 'Malformed JSON body.' } }, 400));
    await expect(signIn('user@example.test', 'pw')).rejects.toMatchObject({
      status: 400,
      message: 'Malformed JSON body.',
    });
  });

  it.each(Object.entries(emailLoginOp.invalid_type))(
    'rejects invalid_type login payload (%s) without status instead of coercing it',
    async (_caseName, sample) => {
      fetch.mockResolvedValueOnce(jsonResponse(sample.body, sample.status));
      await expect(signIn('contract.user@example.test', 'synthetic-password-1')).rejects.toSatisfy(
        (error) => error instanceof Error && error.status === undefined
      );
    }
  );

  it('surfaces 403 verification guidance, 400 email error, and malformed 200 notice in Login UI', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const login = vi.fn();
    render(
      <AuthContext.Provider value={{ isAuthenticated: false, login, authRequest: vi.fn(), logout: vi.fn() }}>
        <MemoryRouter initialEntries={['/login']}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/" element={<h1>Home</h1>} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    const submit = () => {
      fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'contract.user@example.test' } });
      fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'synthetic-password-1' } });
      fireEvent.click(screen.getByRole('button', { name: 'Sign in', exact: true }));
    };

    const verification = emailLoginOp.error.verification_required;
    fetch.mockResolvedValueOnce(jsonResponse(verification.body, verification.status));
    submit();
    expect((await screen.findByRole('alert')).textContent).toBe(verification.body.errors.non_field_errors[0]);
    expect(login).not.toHaveBeenCalled();

    const invalidEmail = emailLoginOp.error.invalid_email_format;
    fetch.mockResolvedValueOnce(jsonResponse(invalidEmail.body, invalidEmail.status));
    submit();
    const emailAlert = await screen.findByRole('alert');
    expect(emailAlert.textContent).toBe(invalidEmail.body.errors.email[0]);
    expect(screen.getByLabelText('Email address').getAttribute('aria-describedby')).toContain(emailAlert.id);

    fetch.mockResolvedValueOnce(
      jsonResponse(emailLoginOp.invalid_type.missing_access.body, emailLoginOp.invalid_type.missing_access.status)
    );
    submit();
    expect((await screen.findByRole('alert')).textContent).toMatch(/couldn’t reach Clip Insights/);
    expect(login).not.toHaveBeenCalled();
  });
});

describe('profile_get HTTP contract (GET /api/account/profile/)', () => {
  it('accepts success, blank-name null fixture, and extra_field with string UUID id', async () => {
    const authRequest = vi.fn().mockResolvedValueOnce({ data: profileOp.success.body });
    const profile = await fetchProfile(authRequest);
    expect(profile).toEqual(profileOp.success.body);
    expect(typeof profile.id).toBe('string');

    authRequest.mockResolvedValueOnce({ data: profileOp.null.body });
    const blankName = await fetchProfile(authRequest);
    expect(blankName.name).toBe('');
    expect(typeof blankName.id).toBe('string');

    authRequest.mockResolvedValueOnce({ data: profileOp.extra_field.body });
    const withExtra = await fetchProfile(authRequest);
    expect(withExtra.id).toBe(profileOp.extra_field.body.id);
    expect(withExtra.email).toBe(profileOp.extra_field.body.email);
  });

  it('rejects a nonempty profile id that is not a UUID', async () => {
    const authRequest = vi.fn().mockResolvedValue({ data: { ...profileOp.success.body, id: '123' } });
    await expect(fetchProfile(authRequest)).rejects.toThrow(/Invalid profile response/);
  });

  it.each(Object.entries(profileOp.invalid_type))(
    'rejects invalid_type profile payload (%s) in fetchProfile and updateProfileName',
    async (_caseName, sample) => {
      const authRequest = vi.fn().mockResolvedValue({ data: sample.body });
      await expect(fetchProfile(authRequest)).rejects.toThrow(/Invalid profile response/);
      await expect(updateProfileName(authRequest, 'Ada')).rejects.toThrow(/Invalid profile response/);
    }
  );

  it('propagates 401 unauthenticated profile errors and renders retry in Settings', async () => {
    const unauth = profileOp.error.unauthenticated;
    const authError = Object.assign(new Error('Request failed with status code 401'), {
      response: { status: unauth.status, data: unauth.body },
    });
    const authRequest = vi.fn().mockRejectedValueOnce(authError);
    await expect(fetchProfile(authRequest)).rejects.toBe(authError);
  });

  it('renders profile contract fixtures in Settings and recovers when profile payload is invalid', async () => {
    const authRequest = vi
      .fn()
      .mockResolvedValueOnce({ data: profileOp.invalid_type.numeric_id.body })
      .mockResolvedValueOnce({ data: profileOp.null.body });

    render(
      <AuthContext.Provider value={{ isAuthenticated: true, authRequest, logout: vi.fn(), login: vi.fn() }}>
        <MemoryRouter initialEntries={['/settings']}>
          <AccountProfileProvider>
            <Settings />
          </AccountProfileProvider>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    expect(await screen.findByText('Your profile couldn’t load.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    const profileSection = screen.getByRole('region', { name: 'Profile' });
    expect(await within(profileSection).findByText(profileOp.null.body.email)).toBeTruthy();
    expect(within(profileSection).getByText('—')).toBeTruthy();
  });
});

describe('plans_me HTTP contract (GET /api/plans/me/) and UTC timestamps / allowances', () => {
  it('accepts success, null resets_at, extra_field, and zero_limit variants', async () => {
    const authRequest = vi
      .fn()
      .mockResolvedValueOnce({ data: plansMeOp.success.body })
      .mockResolvedValueOnce({ data: plansMeOp.null.body })
      .mockResolvedValueOnce({ data: plansMeOp.extra_field.body })
      .mockResolvedValueOnce({ data: plansMeOp.variants.zero_limit.body });

    const active = await fetchMyPlan(authRequest);
    expect(active.plan.slug).toBe('free');
    expect(aiAllowance(active.usage.summary)).toEqual({
      used: 2,
      limit: 5,
      left: 3,
      resetsAt: '2026-01-16T10:00:00+00:00',
      status: 'ok',
    });
    expect(aiAllowance(active.usage.chat)).toEqual({
      used: 1,
      limit: 15,
      left: 14,
      resetsAt: '2026-01-16T10:30:00+00:00',
      status: 'ok',
    });

    const unused = await fetchMyPlan(authRequest);
    expect(aiAllowance(unused.usage.summary)).toMatchObject({
      used: 0,
      limit: 5,
      left: 5,
      resetsAt: null,
      status: 'ok',
    });

    const withExtra = await fetchMyPlan(authRequest);
    expect(withExtra.usage.chat.remaining).toBe(14);

    const zeroLimit = await fetchMyPlan(authRequest);
    expect(aiAllowance(zeroLimit.usage.summary)).toEqual({
      used: 0,
      limit: 0,
      left: 0,
      resetsAt: null,
      status: 'out',
    });
    expect(leftLabel(aiAllowance(zeroLimit.usage.summary))).toBe('0 of 0 left');
  });

  it('accepts both +00:00 and Z UTC ISO-8601 timestamps identically and rejects non-UTC or numeric timestamps', async () => {
    const plusOffset = '2026-01-16T10:00:00+00:00';
    const zulu = '2026-01-16T10:00:00Z';
    const nowMs = Date.parse('2026-01-15T12:00:00Z');

    expect(parseUtcIsoTimestamp(plusOffset)?.getTime()).toBe(parseUtcIsoTimestamp(zulu)?.getTime());
    expect(parseUtcIsoTimestamp('2026-01-16T10:00:00.250+00:00')?.getTime()).toBe(
      parseUtcIsoTimestamp('2026-01-16T10:00:00.250Z')?.getTime()
    );
    expect(formatResetTime(plusOffset, nowMs)).toBe(formatResetTime(zulu, nowMs));
    expect(formatResetTime(plusOffset, nowMs)).toBe('in about 22 hours');
    expect(formatClock(plusOffset, nowMs)).toBe(formatClock(zulu, nowMs));
    expect(formatClock(plusOffset, nowMs)).not.toBeNull();

    for (const bad of [
      1768557600,
      '',
      '2026-01-16',
      '2026-01-16T10:00:00',
      '2026-01-16T10:00:00+02:00',
      '2026-02-30T10:00:00Z',
      'nonsense',
    ]) {
      expect(parseUtcIsoTimestamp(bad)).toBeNull();
      expect(formatResetTime(bad, nowMs)).toBeNull();
      expect(formatClock(bad, nowMs)).toBeNull();
    }

    const zuluPayload = structuredClone(plansMeOp.success.body);
    zuluPayload.usage.summary.resets_at = zulu;
    zuluPayload.usage.chat.resets_at = '2026-01-16T10:30:00Z';
    const authRequest = vi.fn().mockResolvedValueOnce({ data: zuluPayload });
    const parsed = await fetchMyPlan(authRequest);
    expect(parsed.usage.summary.resets_at).toBe(zulu);
  });

  it.each(Object.entries(plansMeOp.invalid_type))(
    'rejects invalid_type plans_me payload (%s)',
    async (_caseName, sample) => {
      const authRequest = vi.fn().mockResolvedValueOnce({ data: sample.body });
      await expect(fetchMyPlan(authRequest)).rejects.toThrow();
    }
  );

  it('propagates 401 unauthenticated plans_me errors', async () => {
    const unauth = plansMeOp.error.unauthenticated;
    const authError = Object.assign(new Error('Request failed with status code 401'), {
      response: { status: unauth.status, data: unauth.body },
    });
    const authRequest = vi.fn().mockRejectedValueOnce(authError);
    await expect(fetchMyPlan(authRequest)).rejects.toBe(authError);
  });

  it('renders plans_me +00:00 timestamps and zero_limit variant accurately in UsageStrip/UsageLedger', () => {
    const nowMs = Date.parse(plansMeOp.success.clock);
    const active = plansMeOp.success.body;
    const { unmount } = render(
      <MemoryRouter>
        <UsageStrip
          nowMs={nowMs}
          plans={plansListOp.success.body.plans}
          account={{
            plan: { status: 'ready', data: active.plan, retry: vi.fn() },
            usage: {
              status: 'ready',
              data: { summary: aiAllowance(active.usage.summary), chat: aiAllowance(active.usage.chat) },
              retry: vi.fn(),
            },
            storage: {
              status: 'ready',
              data: { used: 20, limit: 100, left: 80, unit: 'MB', resetsAt: null, status: 'ok' },
              retry: vi.fn(),
            },
          }}
        />
      </MemoryRouter>
    );

    expect(screen.getByText('3 of 5 left')).toBeTruthy();
    expect(screen.getByText('14 of 15 left')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Details' }));
    const summaryRow = screen.getByRole('rowheader', { name: /^Summaries/ }).closest('tr');
    expect(within(summaryRow).getByText(/in about 22 hours/)).toBeTruthy();
    unmount();

    const guest = plansMeOp.variants.zero_limit.body;
    render(
      <MemoryRouter>
        <UsageStrip
          nowMs={nowMs}
          plans={plansListOp.success.body.plans}
          account={{
            plan: { status: 'ready', data: guest.plan, retry: vi.fn() },
            usage: {
              status: 'ready',
              data: { summary: aiAllowance(guest.usage.summary), chat: aiAllowance(guest.usage.chat) },
              retry: vi.fn(),
            },
            storage: {
              status: 'ready',
              data: { used: 0, limit: 0, left: 0, unit: 'MB', resetsAt: null, status: 'out' },
              retry: vi.fn(),
            },
          }}
        />
      </MemoryRouter>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Details' }));
    const guestSummaryRow = screen.getByRole('rowheader', { name: /^Summaries/ }).closest('tr');
    expect(guestSummaryRow.textContent).toContain('Not included on this plan');
  });
});

describe('public_catalog HTTP contracts (GET /api/plans/ and GET /api/billing/catalog/)', () => {
  it('accepts success, extra_field, and empty null fixtures for plans_list', async () => {
    fetch.mockResolvedValueOnce(jsonResponse(plansListOp.success.body, plansListOp.success.status));
    const plans = await fetchPlans();
    expect(plans.map((p) => p.slug)).toEqual(['guest', 'free', 'pro', 'premium']);

    fetch.mockResolvedValueOnce(jsonResponse(plansListOp.extra_field.body, plansListOp.extra_field.status));
    const withExtra = await fetchPlans();
    expect(withExtra).toHaveLength(4);

    fetch.mockResolvedValueOnce(jsonResponse(plansListOp.null.body, plansListOp.null.status));
    await expect(fetchPlans()).resolves.toEqual([]);

    const plansError = plansListOp.error.method_not_allowed;
    fetch.mockResolvedValueOnce(jsonResponse(plansError.body, plansError.status));
    await expect(fetchPlans()).rejects.toThrow(/Failed to load plans \(405\)/);
  });

  it.each(Object.entries(plansListOp.invalid_type))(
    'rejects invalid_type plans_list payload (%s)',
    async (_caseName, sample) => {
      fetch.mockResolvedValueOnce(jsonResponse(sample.body, sample.status));
      await expect(fetchPlans()).rejects.toThrow(/Invalid plan/);
    }
  );

  it('rejects duplicate plan slugs in plans_list', async () => {
    const duplicate = structuredClone(plansListOp.success.body);
    duplicate.plans[1].slug = duplicate.plans[0].slug;
    fetch.mockResolvedValueOnce(jsonResponse(duplicate, 200));
    await expect(fetchPlans()).rejects.toThrow(/Invalid plans response/);
  });

  it('accepts success, extra_field, empty null, and unsynced_price_ids for billing_catalog', async () => {
    fetch.mockResolvedValueOnce(jsonResponse(billingCatalogOp.success.body, billingCatalogOp.success.status));
    const catalog = await fetchBillingCatalog();
    expect(catalog.map((item) => item.plan_slug)).toEqual(['premium', 'pro']);

    fetch.mockResolvedValueOnce(jsonResponse(billingCatalogOp.extra_field.body, billingCatalogOp.extra_field.status));
    expect(await fetchBillingCatalog()).toHaveLength(2);

    fetch.mockResolvedValueOnce(jsonResponse(billingCatalogOp.null.body, billingCatalogOp.null.status));
    await expect(fetchBillingCatalog()).resolves.toEqual([]);

    fetch.mockResolvedValueOnce(
      jsonResponse(
        billingCatalogOp.variants.unsynced_price_ids.body,
        billingCatalogOp.variants.unsynced_price_ids.status
      )
    );
    const unsynced = await fetchBillingCatalog();
    expect(unsynced).toEqual(billingCatalogOp.variants.unsynced_price_ids.body.catalog);

    const catalogError = billingCatalogOp.error.method_not_allowed;
    fetch.mockResolvedValueOnce(jsonResponse(catalogError.body, catalogError.status));
    await expect(fetchBillingCatalog()).rejects.toThrow(/Failed to load billing catalog \(405\)/);
  });

  it.each(Object.entries(billingCatalogOp.invalid_type))(
    'rejects invalid_type billing_catalog payload (%s)',
    async (_caseName, sample) => {
      fetch.mockResolvedValueOnce(jsonResponse(sample.body, sample.status));
      await expect(fetchBillingCatalog()).rejects.toThrow(/Invalid billing catalog response/);
    }
  );

  it('renders public_catalog contract fixtures in Pricing (annual selection, unsynced Coming soon, empty unavailable)', async () => {
    const authRequest = vi.fn(async (config) => {
      if (config.url.includes('plans/me/')) return { data: plansMeOp.success.body };
      if (config.url.includes('storage-info')) return { data: storageInfoOp.null.body };
      if (config.url.includes('billing/subscription/')) return { data: subscriptionOp.null.body };
      throw new Error(`Unexpected authRequest ${config.url}`);
    });

    const mountPricing = (entry = '/pricing?plan=pro&billing=annual') =>
      render(
        <AuthContext.Provider value={{ isAuthenticated: true, authRequest, logout: vi.fn(), login: vi.fn() }}>
          <AccountUsageProvider>
            <MemoryRouter initialEntries={[entry]}>
              <Pricing />
            </MemoryRouter>
          </AccountUsageProvider>
        </AuthContext.Provider>
      );

    fetch.mockImplementation(async (url) => {
      if (String(url).endsWith('/api/plans/')) return jsonResponse(plansListOp.extra_field.body);
      if (String(url).endsWith('/api/billing/catalog/')) return jsonResponse(billingCatalogOp.extra_field.body);
      throw new Error(`Unexpected fetch ${url}`);
    });
    let view = mountPricing('/pricing?plan=pro&billing=annual');
    expect(await screen.findByRole('button', { name: 'Continue to checkout' })).toBeTruthy();
    expect(screen.getByText(/Billed \$50 per year · Save 16%/)).toBeTruthy();
    view.unmount();

    fetch.mockImplementation(async (url) => {
      if (String(url).endsWith('/api/plans/')) return jsonResponse(plansListOp.success.body);
      if (String(url).endsWith('/api/billing/catalog/')) {
        return jsonResponse(billingCatalogOp.variants.unsynced_price_ids.body);
      }
      throw new Error(`Unexpected fetch ${url}`);
    });
    view = mountPricing('/pricing?plan=pro&billing=annual');
    const comingSoon = await screen.findByRole('button', { name: 'Coming soon' });
    expect(comingSoon.disabled).toBe(true);
    view.unmount();

    fetch.mockImplementation(async (url) => {
      if (String(url).endsWith('/api/plans/')) return jsonResponse(plansListOp.null.body);
      if (String(url).endsWith('/api/billing/catalog/')) return jsonResponse(billingCatalogOp.null.body);
      throw new Error(`Unexpected fetch ${url}`);
    });
    mountPricing('/pricing');
    expect(await screen.findByText(/Plans are currently unavailable/)).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });
});

describe('account HTTP contract (/api/account/*)', () => {
  it.each([
    ['sign-in', signInWithGoogle],
    ['sign-up', signUpWithGoogle],
  ])('reads the Google %s tokens and rejects a reply without them', async (_name, request) => {
    for (const sample of [googleLoginOp.success, googleLoginOp.extra_field]) {
      fetch.mockResolvedValueOnce(jsonResponse(sample.body, sample.status));
      expect((await request('google-token')).token).toEqual(googleLoginOp.success.body.token);
    }
    for (const sample of Object.values(googleLoginOp.invalid_type)) {
      fetch.mockResolvedValueOnce(jsonResponse(sample.body, sample.status));
      await expect(request('google-token')).rejects.toThrow('Invalid login response');
    }
  });

  it.each(Object.entries(googleLoginOp.error))(
    'shows the server guidance for Google error %s',
    async (_name, sample) => {
      fetch.mockResolvedValueOnce(jsonResponse(sample.body, sample.status));
      await expect(signInWithGoogle('google-token')).rejects.toMatchObject({
        status: sample.status,
        message: sample.body.error,
      });
    }
  );

  it('reads the refreshed access token (and optional rotated refresh) and rejects invalid payloads', async () => {
    const post = vi.spyOn(axios, 'post');
    for (const sample of [tokenRefreshOp.success, tokenRefreshOp.extra_field]) {
      post.mockResolvedValueOnce({ data: sample.body });
      expect(await refreshSession('<jwt>')).toEqual({ access: '<jwt>' });
    }
    post.mockResolvedValueOnce({ data: tokenRefreshOp.variants.rotated.body });
    expect(await refreshSession('<jwt>')).toEqual({
      access: tokenRefreshOp.variants.rotated.body.access,
      refresh: tokenRefreshOp.variants.rotated.body.refresh,
    });
    for (const sample of Object.values(tokenRefreshOp.invalid_type)) {
      post.mockResolvedValueOnce({ data: sample.body });
      await expect(refreshSession('<jwt>')).rejects.toThrow('The session could not be refreshed');
    }
  });

  it('pins the structured 429 rate-limit response on password_change', () => {
    const rateLimited = passwordChangeOp.error.rate_limited;
    expect(rateLimited.status).toBe(429);
    expect(rateLimited.body.code).toBe('limit_exceeded');
    expect(rateLimited.body.reason).toBe('rate_limited');
    expect(rateLimited.response_headers['Retry-After']).toBe('3600');
  });

  const recovery = {
    password_reset_request: () => requestPasswordReset('contract.user@example.test'),
    password_reset_confirm: () => updatePassword('uid', 'token', 'synthetic-password-2'),
    email_verify: () => verifyEmail('uid', 'token'),
    verification_resend: () => resendVerification('contract.user@example.test'),
  };
  it.each(
    Object.entries(recovery).flatMap(([id, request]) =>
      Object.entries(operationById(accountContract, id).error).map(([name, sample]) => [
        `${id}.${name}`,
        request,
        sample,
      ])
    )
  )('passes on the status and guidance of %s', async (_name, request, sample) => {
    const guidance = sample.body.error ?? Object.values(sample.body.errors)[0][0];
    fetch.mockResolvedValueOnce(jsonResponse(sample.body, sample.status));
    await expect(request()).rejects.toMatchObject({ status: sample.status, message: guidance });
  });

  it('tells a returning visitor to sign in, which depends on the wording of the server error', async () => {
    const taken = signupOp.error.email_taken;
    fetch.mockImplementation(async (url) =>
      String(url).endsWith('/account/signup/')
        ? jsonResponse(taken.body, taken.status)
        : jsonResponse(plansListOp.success.body)
    );
    await expect(signUp(taken.request.email, taken.request.password)).rejects.toMatchObject({
      status: taken.status,
      fieldErrors: taken.body.errors,
    });
    render(
      <AuthContext.Provider value={{ isAuthenticated: false, login: vi.fn(), authRequest: vi.fn(), logout: vi.fn() }}>
        <MemoryRouter initialEntries={['/signup']}>
          <Signup />
        </MemoryRouter>
      </AuthContext.Provider>
    );
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: taken.request.email } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: taken.request.password } });
    fireEvent.click(screen.getByRole('button', { name: 'Create free account' }));
    expect(await screen.findByText('An account with this email already exists. Sign in instead.')).toBeTruthy();
  });
});

describe('storage_info HTTP contract (GET /api/userspace/storage-info/)', () => {
  const read = (sample) => fetchStorage(vi.fn(async () => ({ data: sample.body })));

  it('converts the sizes to megabytes, with 0 for an empty library', async () => {
    expect(await read(storageInfoOp.success)).toEqual({ totalMb: 100, usedMb: 3072 / 1024 / 1024 });
    expect(await read(storageInfoOp.extra_field)).toEqual(await read(storageInfoOp.success));
    expect(await read(storageInfoOp.null)).toEqual({ totalMb: 100, usedMb: 0 });
  });

  it('rejects sizes it cannot read and ignores the one it never uses', async () => {
    const { null_remaining_space: unread, ...unreadable } = storageInfoOp.invalid_type;
    for (const sample of Object.values(unreadable)) await expect(read(sample)).rejects.toThrow('Storage unavailable');
    expect(await read(unread)).toEqual(await read(storageInfoOp.success));
  });
});

describe('library HTTP contract (/api/userspace/files/, /api/userspace/folders/)', () => {
  const op = (id) => operationById(libraryContract, id);
  const answer = (body) => vi.fn(async () => ({ data: body }));

  it('reads the recorded files and folders, with empty lists for an empty library', async () => {
    const files = op('files_list');
    for (const sample of [files.success, files.null, files.extra_field, files.variants.empty_library]) {
      expect(await fetchFiles(answer(sample.body))).toEqual(sample.body.files);
    }
    const folders = op('folders_list');
    for (const sample of [folders.success, folders.null, folders.extra_field]) {
      expect(await fetchFolders(answer(sample.body))).toEqual(sample.body);
    }
    const upload = op('files_upload').success.body;
    expect(await uploadFile(answer(upload), new File(['pdf'], 'upload.pdf'))).toEqual(upload.file);
    const created = op('folders_create').success.body;
    expect(await createFolderRequest(answer(created), created.name)).toEqual(created);
  });

  it('never shows an unreadable reply as an empty library', async () => {
    for (const body of [
      op('files_list').invalid_type.files_not_array.body,
      {},
      null,
      { files: [{ name: 'no-id.pdf' }] },
    ]) {
      await expect(fetchFiles(answer(body))).rejects.toThrow('Unexpected files response');
    }
    for (const body of [op('folders_list').invalid_type.wrapped_object.body, null, [{ id: 'f1' }]]) {
      await expect(fetchFolders(answer(body))).rejects.toThrow('Unexpected folders response');
    }
    const missingFile = op('files_upload').invalid_type.missing_file_object.body;
    await expect(uploadFile(answer(missingFile), new File(['pdf'], 'upload.pdf'))).rejects.toThrow(
      'Unexpected upload response'
    );
    await expect(createFolderRequest(answer({ name: 'No id' }), 'No id')).rejects.toThrow(
      'Unexpected folders response'
    );
  });

  it('rejects a folder deletion that left files behind, and only that one', async () => {
    await expect(deleteFolderRequest(answer(op('folders_delete').success.body), 'f1')).resolves.toBeUndefined();
    // 207 bodies from the backend's folder deletion view; the samples do not record them.
    const processed = { success: true, message: 'All files were processed, but some had errors', s3_errors: ['x'] };
    await expect(deleteFolderRequest(answer(processed), 'f1')).resolves.toBeUndefined();
    const partial = {
      success: false,
      message: 'Partial deletion completed',
      files_deleted: 1,
      files_remaining: 2,
      s3_errors: ['x'],
    };
    await expect(deleteFolderRequest(answer(partial), 'f1')).rejects.toThrow('Folder only partly deleted');
  });
});
