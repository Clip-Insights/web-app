import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PropTypes from 'prop-types';
import { MemoryRouter, Route, Routes } from 'react-router';
import Signup from './Signup';
import { handleError } from '../../services/Utils';

vi.mock('../../context/useAuth', () => ({ useAuth: () => ({ isAuthenticated: false, login: vi.fn() }) }));
vi.mock('../../services/Utils', () => ({ handleSuccess: vi.fn(), handleError: vi.fn() }));
vi.mock('../../components/Auth/AuthLayout', () => ({ default: ({ children }) => <div>{children}</div> }));
vi.mock('@react-oauth/google', () => {
  function GoogleButton({ text }) { return <button type="button">Google: {text}</button>; }
  GoogleButton.propTypes = { text: PropTypes.string };
  return { GoogleLogin: GoogleButton };
});

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const show = () => render(<MemoryRouter initialEntries={['/signup']}><Routes><Route path="/signup" element={<Signup />} /><Route path="/signup-success" element={<h1>Check your inbox.</h1>} /></Routes></MemoryRouter>);
const sentBody = () => JSON.parse(fetch.mock.calls[0][1].body);

beforeEach(() => { vi.resetAllMocks(); vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ msg: 'ok' }, 201))); });
afterEach(() => vi.unstubAllGlobals());

describe('sign-up form', () => {
  it('asks only for email, password and an optional name, with the free-account promise', () => {
    show();
    expect(screen.getByRole('heading', { level: 1, name: 'Create your free account.' })).toBeTruthy();
    expect(screen.getByText(/100 MB of storage and 5 AI summaries a day/)).toBeTruthy();
    expect(screen.queryByLabelText(/confirm password/i)).toBeNull();
    expect(screen.getByLabelText('Email address').required).toBe(true);
    expect(screen.getByLabelText('Password').required).toBe(true);
    const name = screen.getByLabelText('Name (optional)');
    expect(name.required).toBe(false);
    expect(name.getAttribute('autocomplete')).toBe('name');
    expect(screen.getByLabelText('Password').getAttribute('autocomplete')).toBe('new-password');
    expect(screen.getByRole('button', { name: 'Create free account' })).toBeTruthy();
  });

  it('puts Google first, then the divider, then the fields in tab order', () => {
    show();
    const google = screen.getByRole('button', { name: 'Google: signup_with' });
    const order = [google, screen.getByText('or sign up with email'), screen.getByLabelText('Email address'), screen.getByLabelText('Password'), screen.getByRole('button', { name: 'Show password' }), screen.getByLabelText('Name (optional)'), screen.getByRole('button', { name: 'Create free account' })];
    order.slice(1).forEach((element, index) => {
      expect(order[index].compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
  });

  it('leaves the name out of the request when it is empty', async () => {
    const user = userEvent.setup();
    show();
    await user.type(screen.getByLabelText('Email address'), 'learner@example.test');
    await user.type(screen.getByLabelText('Password'), 'examplepass1');
    await user.click(screen.getByRole('button', { name: 'Create free account' }));
    await screen.findByRole('heading', { name: 'Check your inbox.' });
    expect(sentBody()).toEqual({ email: 'learner@example.test', password: 'examplepass1' });
  });

  it('sends a trimmed name when one is given', async () => {
    const user = userEvent.setup();
    show();
    await user.type(screen.getByLabelText('Email address'), 'learner@example.test');
    await user.type(screen.getByLabelText('Password'), 'examplepass1');
    await user.type(screen.getByLabelText('Name (optional)'), '  Ada  ');
    await user.click(screen.getByRole('button', { name: 'Create free account' }));
    await screen.findByRole('heading', { name: 'Check your inbox.' });
    expect(sentBody()).toEqual({ email: 'learner@example.test', password: 'examplepass1', name: 'Ada' });
  });

  it('shows the password rule next to the field, linked and focused, without calling the server', async () => {
    const user = userEvent.setup();
    show();
    await user.type(screen.getByLabelText('Email address'), 'learner@example.test');
    await user.type(screen.getByLabelText('Password'), 'short');
    await user.click(screen.getByRole('button', { name: 'Create free account' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('Use at least 8 characters, including a letter and a number.');
    const password = screen.getByLabelText('Password');
    expect(password.getAttribute('aria-invalid')).toBe('true');
    expect(password.getAttribute('aria-describedby')).toContain(alert.id);
    await waitFor(() => expect(document.activeElement).toBe(password));
    expect(fetch).not.toHaveBeenCalled();
    expect(handleError).not.toHaveBeenCalled();
    await user.type(password, '1234');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows a taken email next to the email field', async () => {
    fetch.mockResolvedValue(json({ errors: { email: ['user with this Email already exists.'] } }, 400));
    const user = userEvent.setup();
    show();
    await user.type(screen.getByLabelText('Email address'), 'taken@example.test');
    await user.type(screen.getByLabelText('Password'), 'examplepass1');
    await user.click(screen.getByRole('button', { name: 'Create free account' }));
    expect((await screen.findByRole('alert')).textContent).toBe('An account with this email already exists. Sign in instead.');
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Email address')));
  });
});
