import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import PropTypes from 'prop-types';
import Login from './Login';
import Signup from '../Signup/Signup';
import SignupSuccess from '../Signup/SignupSuccess';
import VerifyEmail from '../VerifyEmail/VerifyEmail';
import { signIn, signInWithGoogle, signUp, signUpWithGoogle } from '../../services/authService';
import { pendingPlanSelection, rememberPlanSelection } from '../../utils/planSelection';

const auth = { isAuthenticated: false, login: vi.fn() };
vi.mock('../../context/useAuth', () => ({ useAuth: () => auth }));
vi.mock('../../services/authService', () => ({
  signIn: vi.fn(),
  signInWithGoogle: vi.fn(),
  signUp: vi.fn(),
  signUpWithGoogle: vi.fn(),
}));
vi.mock('../../services/planService', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchPlans: () => new Promise(() => {}),
}));
vi.mock('../../components/Auth/AuthLayout', () => ({ default: ({ children }) => <div>{children}</div> }));
vi.mock('@react-oauth/google', () => {
  function GoogleButton({ onSuccess }) {
    return <button onClick={() => onSuccess({ credential: 'test-google-token' })}>Continue with Google</button>;
  }
  GoogleButton.propTypes = { onSuccess: PropTypes.func.isRequired };
  return { GoogleLogin: GoogleButton, GoogleOAuthProvider: ({ children }) => children };
});

function Destination() {
  const location = useLocation();
  return <h1>{location.pathname + location.search}</h1>;
}
function routes(entry) {
  return (
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/signup-success" element={<SignupSuccess />} />
        <Route path="/verify-email/:uid/:token" element={<VerifyEmail />} />
        <Route path="/pricing" element={<Destination />} />
        <Route path="/" element={<Destination />} />
        <Route path="/files/:id" element={<Destination />} />
      </Routes>
    </MemoryRouter>
  );
}
beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  auth.isAuthenticated = false;
  const session = { token: { access: 'test-access', refresh: 'test-refresh' } };
  signIn.mockResolvedValue(session);
  signInWithGoogle.mockResolvedValue(session);
  signUpWithGoogle.mockResolvedValue(session);
  signUp.mockResolvedValue({ msg: 'ok' });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('authentication with a selected plan', () => {
  it('keeps the choice when switching between account creation and sign-in', async () => {
    render(routes('/signup?plan=premium&billing=annual'));
    fireEvent.click(screen.getByRole('link', { name: 'Sign in' }));
    expect(await screen.findByRole('heading', { name: 'Welcome back.' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Create an account' }).getAttribute('href')).toBe(
      '/signup?plan=premium&billing=annual'
    );
  });
  it('returns email login to the selected plan rather than the dashboard', async () => {
    render(routes('/login?plan=pro&billing=annual'));
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'learner@example.test' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'examplepass1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in', exact: true }));
    expect(await screen.findByRole('heading', { name: '/pricing?plan=pro&billing=annual' })).toBeTruthy();
    expect(auth.login).toHaveBeenCalledWith({ access: 'test-access', refresh: 'test-refresh' });
  });
  it('returns Google signup to the selected plan', async () => {
    render(routes('/signup?plan=premium&billing=monthly'));
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
    expect(await screen.findByRole('heading', { name: '/pricing?plan=premium&billing=monthly' })).toBeTruthy();
  });
  it('keeps email signup choice on the verification instructions and sign-in link', async () => {
    render(routes('/signup?plan=pro&billing=annual'));
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'learner@example.test' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'examplepass1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create account and continue', exact: true }));
    expect(await screen.findByRole('heading', { name: 'Check your inbox.' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Back to sign in' }).getAttribute('href')).toBe(
      '/login?plan=pro&billing=annual'
    );
    expect(pendingPlanSelection()).toEqual({ plan: 'pro', billing: 'annual' });
  });
  it('sends an existing signed-in user directly to their plan review', async () => {
    auth.isAuthenticated = true;
    render(routes('/signup?plan=pro&billing=annual'));
    expect(await screen.findByRole('heading', { name: '/pricing?plan=pro&billing=annual' })).toBeTruthy();
  });
  it('restores the plan after an email verification link opens without query parameters', async () => {
    rememberPlanSelection({ plan: 'pro', billing: 'annual' });
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ msg: 'verified' }), { headers: { 'content-type': 'application/json' } })
        )
    );
    vi.useFakeTimers();
    render(routes('/verify-email/example-user/example-token'));
    await act(async () => {
      await Promise.resolve();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(screen.getByRole('heading', { name: 'Welcome back.' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Create an account' }).getAttribute('href')).toBe(
      '/signup?plan=pro&billing=annual'
    );
  });
  it('names a paid plan and its billing period on sign-up', () => {
    render(routes('/signup?plan=pro&billing=annual'));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Create your account for Pro.');
    expect(
      screen.getByText(
        /You’ll pick up Pro with annual billing right after this step and see the total before you pay\. Nothing is charged until you confirm\./
      )
    ).toBeTruthy();
    expect(screen.queryByText(/will be kept while/)).toBeNull();
    expect(screen.queryByText(/Free plan includes/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Create account and continue' })).toBeTruthy();
    expect(document.title).toBe('Sign up for Pro | Clip Insights');
  });
  it('falls back to the ordinary Free sign-up for an unknown or free plan slug', () => {
    for (const entry of ['/signup?plan=platinum&billing=annual', '/signup?plan=constructor', '/signup?plan=free']) {
      const { unmount } = render(routes(entry));
      expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Create your free account.');
      expect(screen.getByText(/Generous free allowances/)).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Create free account' })).toBeTruthy();
      expect(screen.queryByText(/will be kept while/)).toBeNull();
      unmount();
    }
  });
  it('tells a returning learner which plan and billing period sign-in continues with', () => {
    render(routes('/login?plan=premium&billing=monthly'));
    expect(
      screen.getByText('Sign in to continue with Premium · Monthly. You’ll see the total before you pay.')
    ).toBeTruthy();
    expect(screen.queryByText('Your library is where you left it.')).toBeNull();
  });
  it('keeps the ordinary sign-in line for an unknown plan slug', () => {
    render(routes('/login?plan=platinum'));
    expect(screen.getByText('Your library is where you left it.')).toBeTruthy();
  });
  it('explains a bounce from pricing, but not an expired session', () => {
    const { unmount } = render(routes({ pathname: '/login', state: { from: '/pricing?billing=annual' } }));
    expect(screen.getByText('Sign in to see plans for your account.')).toBeTruthy();
    unmount();
    render(routes({ pathname: '/login', state: { from: '/pricing', reason: 'expired' } }));
    expect(screen.queryByText('Sign in to see plans for your account.')).toBeNull();
  });
  it('keeps ordinary login going to the dashboard', async () => {
    render(routes('/login'));
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
    expect(await screen.findByRole('heading', { name: '/' })).toBeTruthy();
  });
  it('returns an expired session to its previous local page after sign-in', async () => {
    render(routes({ pathname: '/login', state: { from: '/files/course?sort=name', reason: 'expired' } }));
    expect(screen.getByText(/You were signed out after a while away/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
    expect(await screen.findByRole('heading', { name: '/files/course?sort=name' })).toBeTruthy();
  });

  it('shows a rejected sign-in under the password and an unreachable server in a notice', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    signIn.mockRejectedValueOnce(Object.assign(new Error('Email or password is not valid'), { status: 400 }));
    render(routes('/login'));
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'learner@example.test' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'examplepass1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in', exact: true }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('Email or password is not valid');
    expect(screen.getByLabelText('Password').getAttribute('aria-describedby')).toContain(alert.id);
    signIn.mockRejectedValueOnce(new Error('Failed to fetch'));
    fireEvent.click(screen.getByRole('button', { name: 'Sign in', exact: true }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/couldn’t reach Clip Insights/);
  });
});
