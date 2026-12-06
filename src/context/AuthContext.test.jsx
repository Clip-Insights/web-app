import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import axios from 'axios';
import AES from 'crypto-js/aes';
import { AuthProvider } from './AuthContext';
import { useAuth } from './useAuth';
vi.mock('axios', () => ({ default: Object.assign(vi.fn(), { post: vi.fn() }) }));
function Probe() {
  const { isAuthenticated, authRequest, sessionExpired, login, logout } = useAuth();
  const [message, setMessage] = useState('');
  const load = async (count = 1) => { try { await Promise.all(Array.from({ length: count }, () => authRequest({ url: '/example' }))); setMessage('Loaded'); } catch { setMessage('Retry available'); } };
  return <><p>{isAuthenticated ? 'Signed in' : sessionExpired ? 'Session expired' : 'Signed out'}</p>
    <button onClick={() => load()}>Load</button>
    <button onClick={() => load(3)}>Load three</button>
    <button onClick={() => login({ access: loginAccess, refresh: loginRefresh })}>Sign in</button>
    <button onClick={logout}>Sign out</button>
    <p>{message}</p></>;
}
const token = seconds => `header.${btoa(JSON.stringify({ exp: Math.floor(Date.now()/1000) + seconds }))}.signature`;
const loginAccess = token(300);
const loginRefresh = token(3600);
const refresh = token(3600);
const storedValues = () => Object.keys(localStorage).map(key => localStorage.getItem(key));
const bearerOf = call => call[0].headers.Authorization;
const renderApp = () => render(<AuthProvider><Probe /></AuthProvider>);
beforeEach(() => { vi.resetAllMocks(); localStorage.clear(); sessionStorage.clear(); localStorage.setItem('refresh', refresh); });

describe('session recovery', () => {
  it('preserves the session after a network failure and allows a subsequent refresh', async () => {
    const networkError = new Error('Network Error');
    axios.post.mockRejectedValueOnce(networkError).mockRejectedValueOnce(networkError).mockResolvedValueOnce({data:{access:token(300)}});
    axios.mockResolvedValue({data:{ok:true}});
    renderApp();
    // The startup refresh failed too, but a network error is no reason to sign out.
    expect(await screen.findByText('Signed in')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Load'}));
    await screen.findByText('Retry available');
    expect(screen.getByText('Signed in')).toBeTruthy();
    expect(localStorage.getItem('refresh')).toBe(refresh);
    fireEvent.click(screen.getByRole('button',{name:'Load'}));
    await screen.findByText('Loaded');
    expect(axios.post).toHaveBeenCalledTimes(3);
  });
  it('ends an invalid session with an explicit expiration reason', async () => {
    axios.post.mockRejectedValue({response:{status:401}});
    renderApp();
    expect(await screen.findByText('Session expired')).toBeTruthy();
    expect(localStorage.getItem('refresh')).toBeNull();
  });
  it('does not treat a temporary server failure as invalid credentials', async () => {
    axios.post.mockRejectedValue({response:{status:503}});
    renderApp();
    fireEvent.click(await screen.findByRole('button',{name:'Load'}));
    await waitFor(() => expect(screen.getByText('Retry available')).toBeTruthy());
    expect(screen.getByText('Signed in')).toBeTruthy();
  });
  it('treats a stored refresh token that has already expired as an expired session', async () => {
    localStorage.setItem('refresh', token(-60));
    renderApp();
    expect(await screen.findByText('Session expired')).toBeTruthy();
    expect(axios.post).not.toHaveBeenCalled();
    expect(localStorage.getItem('refresh')).toBeNull();
  });
});

describe('token storage', () => {
  it('keeps the access token in memory and stores only the plain refresh token on sign-in', async () => {
    localStorage.clear();
    axios.mockResolvedValue({data:{ok:true}});
    renderApp();
    fireEvent.click(await screen.findByRole('button',{name:'Sign in'}));
    expect(screen.getByText('Signed in')).toBeTruthy();
    expect(localStorage.getItem('access')).toBeNull();
    expect(localStorage.getItem('refresh')).toBe(loginRefresh);
    expect(storedValues().some(value => value.startsWith('U2FsdGVkX1'))).toBe(false);
    expect(storedValues()).not.toContain(loginAccess);
    fireEvent.click(screen.getByRole('button',{name:'Load'}));
    await screen.findByText('Loaded');
    expect(bearerOf(axios.mock.calls[0])).toBe(`Bearer ${loginAccess}`);
    expect(axios.post).not.toHaveBeenCalled();
  });
  it('restores the session on load by refreshing the access token before rendering', async () => {
    const fresh = token(300);
    let finish;
    axios.post.mockReturnValue(new Promise(resolve => { finish = resolve; }));
    axios.mockResolvedValue({data:{ok:true}});
    renderApp();
    // Nothing (in particular no guarded page or sign-in redirect) renders mid-refresh.
    expect(screen.getByRole('status',{name:'Opening your workspace'})).toBeTruthy();
    expect(screen.queryByText('Signed out')).toBeNull();
    await act(async () => finish({data:{access:fresh}}));
    expect(screen.getByText('Signed in')).toBeTruthy();
    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(axios.post.mock.calls[0][1]).toEqual({ refresh });
    fireEvent.click(screen.getByRole('button',{name:'Load'}));
    await screen.findByText('Loaded');
    expect(bearerOf(axios.mock.calls[0])).toBe(`Bearer ${fresh}`);
    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('access')).toBeNull();
  });
  it('shares one refresh between concurrent requests', async () => {
    axios.post.mockRejectedValueOnce(new Error('Network Error')).mockResolvedValue({data:{access:token(300)}});
    axios.mockResolvedValue({data:{ok:true}});
    renderApp();
    fireEvent.click(await screen.findByRole('button',{name:'Load three'}));
    await screen.findByText('Loaded');
    expect(axios).toHaveBeenCalledTimes(3);
    // One failed startup attempt, then a single refresh for all three requests.
    expect(axios.post).toHaveBeenCalledTimes(2);
  });
  it('signs out locally, clears storage and logs no token when the server call fails', async () => {
    axios.post.mockImplementation(url => url.includes('logout')
      ? Promise.reject(Object.assign(new Error('Request failed with status code 500'), { config: { headers: { Authorization: 'Bearer secret' } } }))
      : Promise.resolve({data:{access:token(300)}}));
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      sessionStorage.setItem('clipinsights-pending-activation', '{}');
      renderApp();
      fireEvent.click(await screen.findByRole('button',{name:'Sign out'}));
      expect(await screen.findByText('Signed out')).toBeTruthy();
      expect(localStorage.length).toBe(0);
      expect(sessionStorage.getItem('clipinsights-pending-activation')).toBeNull();
      await waitFor(() => expect(log).toHaveBeenCalled());
      expect(JSON.stringify(log.mock.calls)).not.toContain('Bearer');
    } finally { log.mockRestore(); }
  });
  it('ends the session when another tab signs out', async () => {
    axios.post.mockResolvedValue({data:{access:token(300)}});
    renderApp();
    expect(await screen.findByText('Signed in')).toBeTruthy();
    localStorage.removeItem('refresh');
    act(() => { window.dispatchEvent(new StorageEvent('storage', { key: 'refresh', oldValue: refresh, newValue: null })); });
    expect(screen.getByText('Signed out')).toBeTruthy();
  });
});

describe('migration from encrypted storage', () => {
  const legacyEncrypt = (value, key = 'your-secret-key') => AES.encrypt(value, key).toString();
  it('decrypts legacy tokens once, re-stores the refresh token in plain form and keeps the user signed in', async () => {
    const access = token(300);
    localStorage.setItem('refresh', legacyEncrypt(refresh));
    localStorage.setItem('access', legacyEncrypt(access));
    axios.mockResolvedValue({data:{ok:true}});
    renderApp();
    expect(await screen.findByText('Signed in')).toBeTruthy();
    expect(localStorage.getItem('refresh')).toBe(refresh);
    expect(localStorage.getItem('access')).toBeNull();
    // The still-valid migrated access token is used from memory; no refresh needed.
    expect(axios.post).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button',{name:'Load'}));
    await screen.findByText('Loaded');
    expect(bearerOf(axios.mock.calls[0])).toBe(`Bearer ${access}`);
  });
  it('refreshes when the migrated access token has expired', async () => {
    localStorage.setItem('refresh', legacyEncrypt(refresh));
    localStorage.setItem('access', legacyEncrypt(token(-60)));
    axios.post.mockResolvedValue({data:{access:token(300)}});
    renderApp();
    expect(await screen.findByText('Signed in')).toBeTruthy();
    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(axios.post.mock.calls[0][1]).toEqual({ refresh });
    expect(storedValues()).toEqual([refresh]);
  });
  it.each([
    ['encrypted with another key', () => legacyEncrypt(refresh, 'another-key')],
    ['corrupted', () => 'U2FsdGVkX1+not-really-ciphertext'],
  ])('discards a legacy value that is %s and asks the user to sign in', async (_, value) => {
    localStorage.setItem('refresh', value());
    localStorage.setItem('access', value());
    renderApp();
    expect(await screen.findByText('Signed out')).toBeTruthy();
    expect(localStorage.length).toBe(0);
    expect(axios.post).not.toHaveBeenCalled();
  });
});
