import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PropTypes from 'prop-types';
import { MemoryRouter, Route, Routes } from 'react-router';
import Signup from './Signup';
import { fetchPlans } from '../../services/planService';
import { signUp, signUpWithGoogle } from '../../services/authService';

vi.mock('../../services/planService', async (importOriginal) => ({ ...(await importOriginal()), fetchPlans: vi.fn() }));
vi.mock('../../context/useAuth', () => ({ useAuth: () => ({ isAuthenticated: false, login: vi.fn() }) }));
vi.mock('../../services/authService', () => ({ signUp: vi.fn(), signUpWithGoogle: vi.fn() }));
vi.mock('../../components/Auth/AuthLayout', () => ({ default: ({ children }) => <div>{children}</div> }));
vi.mock('@react-oauth/google', () => {
  function GoogleButton({ text, onSuccess, onError }) {
    return (
      <>
        <button type="button" onClick={() => onSuccess({ credential: 'google-token' })}>
          Google: {text}
        </button>
        <button type="button" onClick={onError}>
          Google widget fails
        </button>
      </>
    );
  }
  GoogleButton.propTypes = { text: PropTypes.string, onSuccess: PropTypes.func, onError: PropTypes.func };
  return { GoogleLogin: GoogleButton, GoogleOAuthProvider: ({ children }) => children };
});

const rejection = (message, status, fieldErrors = {}) => Object.assign(new Error(message), { status, fieldErrors });
const show = (entry = '/signup') =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/signup" element={<Signup />} />
        <Route path="/signup-success" element={<h1>Check your inbox.</h1>} />
      </Routes>
    </MemoryRouter>
  );

beforeEach(() => {
  vi.resetAllMocks();
  fetchPlans.mockReturnValue(new Promise(() => {}));
  signUp.mockResolvedValue({ msg: 'ok' });
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe('sign-up form', () => {
  it('asks only for email, password and an optional name, with the free-account promise', () => {
    show();
    expect(screen.getByRole('heading', { level: 1, name: 'Create your free account.' })).toBeTruthy();
    expect(screen.getByText(/Generous free allowances/)).toBeTruthy();
    expect(screen.queryByLabelText(/confirm password/i)).toBeNull();
    expect(screen.getByLabelText('Email address').required).toBe(true);
    expect(screen.getByLabelText('Password').required).toBe(true);
    const name = screen.getByLabelText('Name (optional)');
    expect(name.required).toBe(false);
    expect(name.getAttribute('autocomplete')).toBe('name');
    expect(screen.getByLabelText('Password').getAttribute('autocomplete')).toBe('new-password');
    expect(screen.getByRole('button', { name: 'Create free account' })).toBeTruthy();
  });

  it('tailors the heading, plan copy and submit button for a valid paid plan and falls back for unknown slugs', () => {
    const { unmount } = show('/signup?plan=pro&billing=annual');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Create your account for Pro.');
    expect(
      screen.getByText(
        /You’ll pick up Pro with annual billing right after this step and see the total before you pay\. Nothing is charged until you confirm\./
      )
    ).toBeTruthy();
    expect(screen.queryByText(/will be kept while/)).toBeNull();
    expect(screen.queryByText(/The Free plan includes/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Create account and continue' })).toBeTruthy();
    unmount();

    show('/signup?plan=unknown-tier&billing=annual');
    expect(screen.getByRole('heading', { level: 1, name: 'Create your free account.' })).toBeTruthy();
    expect(screen.getByText(/Generous free allowances/)).toBeTruthy();
    expect(screen.queryByText(/will be kept while/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Create free account' })).toBeTruthy();
  });

  it('shows live Free limits in a rolling window and links to pricing', async () => {
    fetchPlans.mockResolvedValue([
      { slug: 'pro', storage_limit_mb: 5000, daily_summaries: 50 },
      { slug: 'free', storage_limit_mb: 2048, daily_summaries: 8 },
    ]);
    show();
    expect(await screen.findByText(/2 GB of storage and 8 AI summaries per 24 hours/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'See plans' }).getAttribute('href')).toBe(
      'https://clipinsights.org/pricing'
    );
  });

  it('keeps sign-up available and shows the same fallback when loading the catalog fails', async () => {
    let rejectPlans;
    fetchPlans.mockReturnValue(
      new Promise((_resolve, reject) => {
        rejectPlans = reject;
      })
    );
    show();
    expect(screen.getByText(/Generous free allowances/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Create free account' }).disabled).toBe(false);
    rejectPlans(new Error('Offline'));
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Email address'), 'learner@example.test');
    expect(screen.getByText(/Generous free allowances/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'See plans' }).getAttribute('href')).toBe(
      'https://clipinsights.org/pricing'
    );
    expect(screen.getByRole('button', { name: 'Create free account' }).disabled).toBe(false);
  });

  it('puts Google first, then the divider, then the fields in tab order', () => {
    show();
    const google = screen.getByRole('button', { name: 'Google: signup_with' });
    const order = [
      google,
      screen.getByText('or sign up with email'),
      screen.getByLabelText('Email address'),
      screen.getByLabelText('Password'),
      screen.getByRole('button', { name: 'Show password' }),
      screen.getByLabelText('Name (optional)'),
      screen.getByRole('button', { name: 'Create free account' }),
    ];
    order.slice(1).forEach((element, index) => {
      expect(order[index].compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
  });

  it('passes no name when it is empty', async () => {
    const user = userEvent.setup();
    show();
    await user.type(screen.getByLabelText('Email address'), 'learner@example.test');
    await user.type(screen.getByLabelText('Password'), 'examplepass1');
    await user.click(screen.getByRole('button', { name: 'Create free account' }));
    await screen.findByRole('heading', { name: 'Check your inbox.' });
    expect(signUp).toHaveBeenCalledWith('learner@example.test', 'examplepass1', '');
  });

  it('passes the name when one is given', async () => {
    const user = userEvent.setup();
    show();
    await user.type(screen.getByLabelText('Email address'), 'learner@example.test');
    await user.type(screen.getByLabelText('Password'), 'examplepass1');
    await user.type(screen.getByLabelText('Name (optional)'), '  Ada  ');
    await user.click(screen.getByRole('button', { name: 'Create free account' }));
    await screen.findByRole('heading', { name: 'Check your inbox.' });
    expect(signUp).toHaveBeenCalledWith('learner@example.test', 'examplepass1', '  Ada  ');
  });

  it('shows the password rule next to the field, linked and focused, without calling the server', async () => {
    const user = userEvent.setup();
    show();
    await user.type(screen.getByLabelText('Email address'), 'learner@example.test');
    await user.type(screen.getByLabelText('Password'), 'short');
    await user.click(screen.getByRole('button', { name: 'Create free account' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(
      'Use at least 8 characters, including a letter and a number. Avoid common passwords or your email/name.'
    );
    const password = screen.getByLabelText('Password');
    expect(password.getAttribute('aria-invalid')).toBe('true');
    expect(password.getAttribute('aria-describedby')).toContain(alert.id);
    await waitFor(() => expect(document.activeElement).toBe(password));
    expect(signUp).not.toHaveBeenCalled();
    await user.type(password, '1234');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  const fill = async (user, email = 'learner@example.test') => {
    await user.type(screen.getByLabelText('Email address'), email);
    await user.type(screen.getByLabelText('Password'), 'examplepass1');
    await user.click(screen.getByRole('button', { name: 'Create free account' }));
  };

  it('shows a taken email next to the email field, linked and focused', async () => {
    signUp.mockRejectedValue(rejection('Request failed', 400, { email: ['user with this Email already exists.'] }));
    const user = userEvent.setup();
    show();
    await fill(user, 'taken@example.test');
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('An account with this email already exists. Sign in instead.');
    const email = screen.getByLabelText('Email address');
    expect(email.getAttribute('aria-describedby')).toContain(alert.id);
    await waitFor(() => expect(document.activeElement).toBe(email));
  });

  it('shows a password the server rejects under the password field', async () => {
    signUp.mockRejectedValue(rejection('Request failed', 400, { password: ['This password is too common.'] }));
    const user = userEvent.setup();
    show();
    await fill(user);
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('This password is too common.');
    const password = screen.getByLabelText('Password');
    expect(password.getAttribute('aria-describedby')).toContain(alert.id);
    await waitFor(() => expect(document.activeElement).toBe(password));
  });

  it('shows other server errors in a notice above the form and clears it on edit', async () => {
    signUp.mockRejectedValue(rejection('Sign-ups are paused.', 503));
    const user = userEvent.setup();
    show();
    await fill(user);
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('Sign-ups are paused.');
    expect(screen.getByLabelText('Email address').getAttribute('aria-describedby')).toBeNull();
    await user.type(screen.getByLabelText('Email address'), 'x');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('says the server could not be reached when the request fails outright', async () => {
    signUp.mockRejectedValue(new Error('Failed to fetch'));
    const user = userEvent.setup();
    show();
    await fill(user);
    expect((await screen.findByRole('alert')).textContent).toBe(
      'We couldn’t reach Clip Insights. Check your connection and try again.'
    );
  });

  it('shows a failed Google sign-up in a notice', async () => {
    signUpWithGoogle.mockRejectedValue(rejection('Google account has no verified email.', 400));
    const user = userEvent.setup();
    show();
    await user.click(screen.getByRole('button', { name: 'Google: signup_with' }));
    expect(signUpWithGoogle).toHaveBeenCalledWith('google-token');
    expect((await screen.findByRole('alert')).textContent).toBe('Google account has no verified email.');
    signUpWithGoogle.mockRejectedValue(new Error('Failed to fetch'));
    await user.click(screen.getByRole('button', { name: 'Google: signup_with' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/Google sign-up didn’t work/));
    await user.click(screen.getByRole('button', { name: 'Google widget fails' }));
    expect(screen.getByRole('alert').textContent).toMatch(/Google sign-up didn’t work/);
  });
});
