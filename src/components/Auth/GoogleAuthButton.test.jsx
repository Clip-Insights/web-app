import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import PropTypes from 'prop-types';
import GoogleAuthButton from './GoogleAuthButton';

let provider = null;
vi.mock('@react-oauth/google', () => {
  function Login() {
    return <button type="button">Continue with Google</button>;
  }
  function Provider({ children, ...props }) {
    provider = props;
    return children;
  }
  Provider.propTypes = { children: PropTypes.node };
  return { GoogleLogin: Login, GoogleOAuthProvider: Provider };
});

const show = () =>
  render(
    <GoogleAuthButton text="continue_with" divider="or sign in with email" onSuccess={vi.fn()} onError={vi.fn()} />
  );
afterEach(() => {
  vi.unstubAllEnvs();
  vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'test-client-id');
  provider = null;
});

describe('Google sign-in button', () => {
  it('renders neither the box nor the divider without a client id', () => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '');
    const { container } = show();
    expect(container.innerHTML).toBe('');
    expect(screen.queryByText('or sign in with email')).toBeNull();
  });

  it('shows the divider only after Google’s script has loaded', () => {
    const { container } = show();
    const divider = screen.getByText('or sign in with email').parentElement.parentElement;
    expect(divider.getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelector('.min-h-11')).toBeTruthy();
    act(() => provider.onScriptLoadSuccess());
    expect(divider.getAttribute('aria-hidden')).toBe('false');
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeTruthy();
  });

  it('collapses the box and the divider when the script fails to load', () => {
    const { container } = show();
    act(() => provider.onScriptLoadError());
    expect(container.innerHTML).toBe('');
  });
});
