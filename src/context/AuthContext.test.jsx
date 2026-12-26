import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import PropTypes from 'prop-types';
import axios from 'axios';
import AES from 'crypto-js/aes';
import { AuthProvider } from './AuthContext';
import { useAuth } from './useAuth';
import { pendingPlanSelection, rememberPlanSelection } from '../utils/planSelection';
vi.mock('axios', () => ({ default: Object.assign(vi.fn(), { post: vi.fn() }) }));
let api;
function Probe() {
  const { isAuthenticated, authRequest, sessionExpired, login, logout } = useAuth();
  api = authRequest;
  const [message, setMessage] = useState('');
  const load = async (count = 1) => {
    try {
      await Promise.all(Array.from({ length: count }, () => authRequest({ url: '/example' })));
      setMessage('Loaded');
    } catch {
      setMessage('Retry available');
    }
  };
  return (
    <>
      <p>{isAuthenticated ? 'Signed in' : sessionExpired ? 'Session expired' : 'Signed out'}</p>
      <button onClick={() => load()}>Load</button>
      <button onClick={() => load(3)}>Load three</button>
      <button onClick={() => login({ access: loginAccess, refresh: loginRefresh })}>Sign in</button>
      <button onClick={logout}>Sign out</button>
      <p>{message}</p>
    </>
  );
}
const token = (seconds) => `header.${btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + seconds }))}.signature`;
const loginAccess = token(300);
const loginRefresh = token(3600);
const refresh = token(3600);
const storedValues = () => Object.keys(localStorage).map((key) => localStorage.getItem(key));
const bearerOf = (call) => call[0].headers.Authorization;
const renderApp = () =>
  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>
  );
beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  localStorage.setItem('refresh', refresh);
});

describe('session recovery', () => {
  it('preserves the session after a network failure and allows a subsequent refresh', async () => {
    const networkError = new Error('Network Error');
    axios.post
      .mockRejectedValueOnce(networkError)
      .mockRejectedValueOnce(networkError)
      .mockResolvedValueOnce({ data: { access: token(300) } });
    axios.mockResolvedValue({ data: { ok: true } });
    renderApp();
    expect(await screen.findByText('Signed in')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Load' }));
    await screen.findByText('Retry available');
    expect(screen.getByText('Signed in')).toBeTruthy();
    expect(localStorage.getItem('refresh')).toBe(refresh);
    fireEvent.click(screen.getByRole('button', { name: 'Load' }));
    await screen.findByText('Loaded');
    expect(axios.post).toHaveBeenCalledTimes(3);
  });
  it('ends an invalid session with an explicit expiration reason', async () => {
    axios.post.mockRejectedValue({ response: { status: 401 } });
    renderApp();
    expect(await screen.findByText('Session expired')).toBeTruthy();
    expect(localStorage.getItem('refresh')).toBeNull();
  });
  it('does not treat a temporary server failure as invalid credentials', async () => {
    axios.post.mockRejectedValue({ response: { status: 503 } });
    renderApp();
    fireEvent.click(await screen.findByRole('button', { name: 'Load' }));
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
    axios.mockResolvedValue({ data: { ok: true } });
    renderApp();
    fireEvent.click(await screen.findByRole('button', { name: 'Sign in' }));
    expect(screen.getByText('Signed in')).toBeTruthy();
    expect(localStorage.getItem('access')).toBeNull();
    expect(localStorage.getItem('refresh')).toBe(loginRefresh);
    expect(storedValues().some((value) => value.startsWith('U2FsdGVkX1'))).toBe(false);
    expect(storedValues()).not.toContain(loginAccess);
    fireEvent.click(screen.getByRole('button', { name: 'Load' }));
    await screen.findByText('Loaded');
    expect(bearerOf(axios.mock.calls[0])).toBe(`Bearer ${loginAccess}`);
    expect(axios.post).not.toHaveBeenCalled();
  });
  it('restores the session on load by refreshing the access token before rendering', async () => {
    const fresh = token(300);
    let finish;
    axios.post.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      })
    );
    axios.mockResolvedValue({ data: { ok: true } });
    renderApp();
    expect(screen.getByRole('status', { name: 'Opening your workspace' })).toBeTruthy();
    expect(screen.queryByText('Signed out')).toBeNull();
    await act(async () => finish({ data: { access: fresh } }));
    expect(screen.getByText('Signed in')).toBeTruthy();
    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(axios.post.mock.calls[0][1]).toEqual({ refresh });
    fireEvent.click(screen.getByRole('button', { name: 'Load' }));
    await screen.findByText('Loaded');
    expect(bearerOf(axios.mock.calls[0])).toBe(`Bearer ${fresh}`);
    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('access')).toBeNull();
  });
  it('shares one refresh between concurrent requests', async () => {
    axios.post.mockRejectedValueOnce(new Error('Network Error')).mockResolvedValue({ data: { access: token(300) } });
    axios.mockResolvedValue({ data: { ok: true } });
    renderApp();
    fireEvent.click(await screen.findByRole('button', { name: 'Load three' }));
    await screen.findByText('Loaded');
    expect(axios).toHaveBeenCalledTimes(3);
    expect(axios.post).toHaveBeenCalledTimes(2);
  });
  it('signs out locally, clears storage and logs no token when the server call fails', async () => {
    axios.post.mockImplementation((url) =>
      url.includes('logout')
        ? Promise.reject(
            Object.assign(new Error('Request failed with status code 500'), {
              config: { headers: { Authorization: 'Bearer secret' } },
            })
          )
        : Promise.resolve({ data: { access: token(300) } })
    );
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      sessionStorage.setItem('clipinsights-pending-activation', '{}');
      renderApp();
      fireEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
      expect(await screen.findByText('Signed out')).toBeTruthy();
      expect(localStorage.length).toBe(0);
      expect(sessionStorage.getItem('clipinsights-pending-activation')).toBeNull();
      await waitFor(() => expect(log).toHaveBeenCalled());
      expect(JSON.stringify(log.mock.calls)).not.toContain('Bearer');
    } finally {
      log.mockRestore();
    }
  });
  it('ends the session when another tab signs out', async () => {
    axios.post.mockResolvedValue({ data: { access: token(300) } });
    renderApp();
    expect(await screen.findByText('Signed in')).toBeTruthy();
    localStorage.removeItem('refresh');
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'refresh', oldValue: refresh, newValue: null }));
    });
    expect(screen.getByText('Signed out')).toBeTruthy();
  });
});

describe('migration from encrypted storage', () => {
  const legacyEncrypt = (value, key = 'your-secret-key') => AES.encrypt(value, key).toString();
  it('decrypts legacy tokens once, re-stores the refresh token in plain form and keeps the user signed in', async () => {
    const access = token(300);
    localStorage.setItem('refresh', legacyEncrypt(refresh));
    localStorage.setItem('access', legacyEncrypt(access));
    axios.mockResolvedValue({ data: { ok: true } });
    renderApp();
    expect(await screen.findByText('Signed in')).toBeTruthy();
    expect(localStorage.getItem('refresh')).toBe(refresh);
    expect(localStorage.getItem('access')).toBeNull();
    expect(axios.post).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Load' }));
    await screen.findByText('Loaded');
    expect(bearerOf(axios.mock.calls[0])).toBe(`Bearer ${access}`);
  });
  it('refreshes when the migrated access token has expired', async () => {
    localStorage.setItem('refresh', legacyEncrypt(refresh));
    localStorage.setItem('access', legacyEncrypt(token(-60)));
    axios.post.mockResolvedValue({ data: { access: token(300) } });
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

const unauthorized = () => ({ response: { status: 401 } });
const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((a, b) => {
    resolve = a;
    reject = b;
  });
  return { promise, resolve, reject };
};

describe('401 recovery', () => {
  it('refreshes once on an expired access token and retries the write with the fresh token', async () => {
    const fresh = token(900);
    axios.post.mockResolvedValue({ data: { access: token(300) } });
    renderApp();
    await screen.findByText('Signed in');
    axios.post.mockClear();
    axios.post.mockResolvedValue({ data: { access: fresh } });
    axios.mockReset();
    axios.mockRejectedValueOnce(unauthorized()).mockResolvedValueOnce({ data: { saved: true } });
    let response;
    await act(async () => {
      response = await api({ method: 'post', url: '/save', data: { id: 1 } });
    });
    expect(response.data).toEqual({ saved: true });
    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(axios).toHaveBeenCalledTimes(2);
    expect(bearerOf(axios.mock.calls[1])).toBe(`Bearer ${fresh}`);
    expect(axios.mock.calls[1][0]).toMatchObject({ method: 'post', url: '/save', data: { id: 1 } });
  });

  it('coalesces concurrent 401s into one refresh and retries each request once', async () => {
    const fresh = token(900);
    axios.post.mockResolvedValue({ data: { access: token(300) } });
    renderApp();
    await screen.findByText('Signed in');
    axios.post.mockReset();
    axios.post.mockResolvedValue({ data: { access: fresh } });
    axios.mockReset();
    axios.mockImplementation(async (config) => {
      if (config.headers.Authorization === `Bearer ${fresh}`) return { data: { saved: config.url } };
      throw unauthorized();
    });
    let results;
    await act(async () => {
      results = await Promise.all([
        api({ method: 'post', url: '/a' }),
        api({ method: 'post', url: '/b' }),
        api({ method: 'post', url: '/c' }),
      ]);
    });
    expect(results.map((result) => result.data.saved)).toEqual(['/a', '/b', '/c']);
    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(axios).toHaveBeenCalledTimes(6);
    expect(axios.mock.calls.filter((call) => bearerOf(call) === `Bearer ${fresh}`)).toHaveLength(3);
  });

  it('does not refresh again for a 401 that belongs to a token already replaced', async () => {
    const fresh = token(900);
    axios.post.mockResolvedValue({ data: { access: token(300) } });
    renderApp();
    await screen.findByText('Signed in');
    axios.post.mockReset();
    axios.post.mockResolvedValue({ data: { access: fresh } });
    axios.mockReset();
    const slow = deferred();
    const seenWrites = [];
    axios.mockImplementation((config) => {
      if (config.headers.Authorization === `Bearer ${fresh}`) {
        seenWrites.push(config.url);
        return Promise.resolve({ data: { ok: true } });
      }
      return config.url === '/slow' ? slow.promise : Promise.reject(unauthorized());
    });
    let slowResult;
    await act(async () => {
      const slowCall = api({ method: 'post', url: '/slow' });
      await api({ method: 'post', url: '/fast' });
      slow.reject(unauthorized());
      slowResult = await slowCall;
    });
    expect(slowResult.data).toEqual({ ok: true });
    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(seenWrites).toEqual(['/fast', '/slow']);
  });

  it('returns to sign-in on a failed refresh and keeps the intended plan selection', async () => {
    axios.post.mockResolvedValue({ data: { access: token(300) } });
    renderApp();
    await screen.findByText('Signed in');
    rememberPlanSelection({ plan: 'pro', billing: 'annual' });
    axios.post.mockReset();
    axios.post.mockRejectedValue(unauthorized());
    axios.mockReset();
    axios.mockRejectedValue(unauthorized());
    await act(async () => {
      await expect(api({ method: 'post', url: '/save' })).rejects.toMatchObject({ response: { status: 401 } });
    });
    expect(screen.getByText('Session expired')).toBeTruthy();
    expect(localStorage.getItem('refresh')).toBeNull();
    expect(pendingPlanSelection()).toEqual({ plan: 'pro', billing: 'annual' });
    expect(axios).toHaveBeenCalledTimes(1);
    expect(axios.post).toHaveBeenCalledTimes(1);
  });

  it('keeps the intended plan selection through an explicit sign-out', async () => {
    axios.post.mockResolvedValue({ data: { access: token(300) } });
    axios.mockResolvedValue({ data: {} });
    renderApp();
    rememberPlanSelection({ plan: 'pro', billing: 'monthly' });
    fireEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
    await screen.findByText('Signed out');
    expect(pendingPlanSelection()).toEqual({ plan: 'pro', billing: 'monthly' });
  });

  it('does not retry an older session request under a newer signed-in account', async () => {
    const userAAccess = token(400);
    axios.post.mockResolvedValue({ data: { access: userAAccess } });
    renderApp();
    await screen.findByText('Signed in');
    axios.post.mockReset();
    axios.post.mockResolvedValue({ data: {} });
    axios.mockReset();

    const inflightA = deferred();
    axios.mockImplementationOnce(() => inflightA.promise);

    const requestA = api({ method: 'post', url: '/save-as-a', data: { owner: 'A' } });
    await waitFor(() => expect(axios).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    await screen.findByText('Signed out');
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    await screen.findByText('Signed in');

    axios.post.mockReset();
    await act(async () => {
      inflightA.reject(unauthorized());
      await expect(requestA).rejects.toMatchObject({ response: { status: 401 } });
    });

    expect(axios).toHaveBeenCalledTimes(1);
    expect(bearerOf(axios.mock.calls[0])).toBe(`Bearer ${userAAccess}`);
    expect(axios.post).not.toHaveBeenCalled();
    expect(screen.getByText('Signed in')).toBeTruthy();
  });

  it('does not flip Signed out to Session expired when an in-flight request 401s after logout', async () => {
    axios.post.mockResolvedValue({ data: { access: token(400) } });
    renderApp();
    await screen.findByText('Signed in');
    axios.post.mockReset();
    axios.post.mockResolvedValue({ data: {} });
    axios.mockReset();

    const inflight = deferred();
    axios.mockImplementationOnce(() => inflight.promise);

    const request = api({ method: 'post', url: '/late' });
    await waitFor(() => expect(axios).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    await screen.findByText('Signed out');

    await act(async () => {
      inflight.reject(unauthorized());
      await expect(request).rejects.toMatchObject({ response: { status: 401 } });
    });

    expect(screen.getByText('Signed out')).toBeTruthy();
  });

  it('persists a rotated refresh token and uses it on subsequent refreshes and sign-out', async () => {
    const rotatedRefresh = token(7200);
    const secondRefresh = token(10800);
    const firstAccess = token(300);
    const secondAccess = token(600);
    axios.post.mockResolvedValueOnce({ data: { access: firstAccess, refresh: rotatedRefresh } });
    renderApp();
    await screen.findByText('Signed in');
    expect(localStorage.getItem('refresh')).toBe(rotatedRefresh);

    axios.post.mockReset();
    axios.post.mockResolvedValueOnce({ data: { access: secondAccess, refresh: secondRefresh } });
    axios.mockReset();
    axios.mockRejectedValueOnce(unauthorized()).mockResolvedValueOnce({ data: { ok: true } });

    await act(async () => {
      await api({ method: 'get', url: '/profile' });
    });
    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(axios.post.mock.calls[0][1]).toEqual({ refresh: rotatedRefresh });
    expect(localStorage.getItem('refresh')).toBe(secondRefresh);

    axios.post.mockReset();
    axios.post.mockResolvedValueOnce({ data: {} });
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    await screen.findByText('Signed out');
    expect(axios.post.mock.calls[0][1]).toEqual({ refresh: secondRefresh });
  });

  it('retries with a newer refresh token written by another tab instead of ending the session', async () => {
    const initialAccess = token(300);
    const newerRefresh = token(7200);
    const recoveredAccess = token(900);
    const finalRefresh = token(14400);
    axios.post.mockResolvedValueOnce({ data: { access: initialAccess } });
    renderApp();
    await screen.findByText('Signed in');

    const pendingRefresh = deferred();
    axios.post.mockReset();
    axios.post
      .mockReturnValueOnce(pendingRefresh.promise)
      .mockResolvedValueOnce({ data: { access: recoveredAccess, refresh: finalRefresh } });
    axios.mockReset();
    axios.mockRejectedValueOnce(unauthorized()).mockResolvedValueOnce({ data: { ok: true } });

    let response;
    await act(async () => {
      const requestPromise = api({ method: 'get', url: '/data' });
      await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));
      localStorage.setItem('refresh', newerRefresh);
      pendingRefresh.reject(unauthorized());
      response = await requestPromise;
    });

    expect(response.data).toEqual({ ok: true });
    expect(axios.post).toHaveBeenCalledTimes(2);
    expect(axios.post.mock.calls[1][1]).toEqual({ refresh: newerRefresh });
    expect(localStorage.getItem('refresh')).toBe(finalRefresh);
    expect(screen.getByText('Signed in')).toBeTruthy();
  });
});

const userToken = (userId, seconds, jti = Math.random().toString(36).slice(2)) =>
  `header.${btoa(JSON.stringify({ user_id: userId, exp: Math.floor(Date.now() / 1000) + seconds, jti }))}.signature`;

function createMockWebLocks() {
  const tails = new Map();
  return {
    request(name, callback) {
      const prev = tails.get(name) ?? Promise.resolve();
      const next = prev.then(
        () => callback({ name }),
        () => callback({ name })
      );
      tails.set(
        name,
        next.catch(() => undefined)
      );
      return next;
    },
  };
}

describe('cross-tab serialization and account-switch isolation', () => {
  it('serializes simultaneous cross-tab refreshes with Web Locks under strict rotation+blacklist without signing out', async () => {
    const originalLocks = navigator.locks;
    Object.defineProperty(navigator, 'locks', {
      configurable: true,
      value: createMockWebLocks(),
    });

    try {
      const r1 = userToken('user-a', 3600, 'r1');
      const r2 = userToken('user-a', 3600, 'r2');
      const r3 = userToken('user-a', 3600, 'r3');
      const a0 = userToken('user-a', 300, 'a0');
      const a1 = userToken('user-a', 300, 'a1');
      const a2 = userToken('user-a', 300, 'a2');
      const a3 = userToken('user-a', 300, 'a3');
      localStorage.setItem('refresh', r1);

      const activeRefresh = new Set([r1]);
      const blacklistedRefresh = new Set();
      const refreshSeq = [
        { from: r1, access: a2, refresh: r2 },
        { from: r2, access: a3, refresh: r3 },
      ];
      let initCalls = 0;

      axios.post.mockImplementation(async (_url, body) => {
        if (initCalls < 2) {
          initCalls += 1;
          return { data: { access: initCalls === 1 ? a0 : a1 } };
        }
        const tokenSent = body?.refresh;
        if (blacklistedRefresh.has(tokenSent) || !activeRefresh.has(tokenSent)) {
          throw unauthorized();
        }
        const step = refreshSeq.find((s) => s.from === tokenSent);
        if (!step) throw unauthorized();
        activeRefresh.delete(tokenSent);
        blacklistedRefresh.add(tokenSent);
        activeRefresh.add(step.refresh);
        // Simulate async network latency where an unlocked competitor would lose and get 401 before winner persists.
        await Promise.resolve();
        return { data: { access: step.access, refresh: step.refresh } };
      });

      const tabApis = {};
      function TabProbe({ id }) {
        const { isAuthenticated, sessionExpired, authRequest } = useAuth();
        tabApis[id] = authRequest;
        return (
          <p data-testid={id}>{isAuthenticated ? 'Signed in' : sessionExpired ? 'Session expired' : 'Signed out'}</p>
        );
      }
      TabProbe.propTypes = { id: PropTypes.string.isRequired };

      render(
        <>
          <AuthProvider>
            <TabProbe id="tab-1" />
          </AuthProvider>
          <AuthProvider>
            <TabProbe id="tab-2" />
          </AuthProvider>
        </>
      );
      await waitFor(() => {
        expect(screen.getByTestId('tab-1').textContent).toBe('Signed in');
        expect(screen.getByTestId('tab-2').textContent).toBe('Signed in');
      });

      axios.mockImplementation(async (config) => {
        if (config.headers.Authorization === `Bearer ${a2}` || config.headers.Authorization === `Bearer ${a3}`) {
          return { data: { ok: config.url } };
        }
        throw unauthorized();
      });

      let results;
      await act(async () => {
        results = await Promise.all([
          tabApis['tab-1']({ method: 'get', url: '/from-tab-1' }),
          tabApis['tab-2']({ method: 'get', url: '/from-tab-2' }),
        ]);
      });

      expect(results.map((r) => r.data.ok)).toEqual(['/from-tab-1', '/from-tab-2']);
      expect(screen.getByTestId('tab-1').textContent).toBe('Signed in');
      expect(screen.getByTestId('tab-2').textContent).toBe('Signed in');
      expect(localStorage.getItem('refresh')).toBe(r3);
    } finally {
      Object.defineProperty(navigator, 'locks', { configurable: true, value: originalLocks });
    }
  });

  it('handles a lost refresh response safely: preserves session on transient error and expires cleanly if server rotated+blacklisted', async () => {
    const r1 = userToken('user-a', 3600, 'r1');
    const a1 = userToken('user-a', 300, 'a1');
    localStorage.setItem('refresh', r1);

    axios.post.mockResolvedValueOnce({ data: { access: a1 } });
    renderApp();
    await screen.findByText('Signed in');

    // First refresh response is lost (network drop after server rotated & blacklisted r1).
    axios.post.mockReset();
    axios.post.mockRejectedValueOnce(new Error('Network Error')).mockRejectedValueOnce(unauthorized());
    axios.mockReset();
    axios.mockRejectedValue(unauthorized());

    await act(async () => {
      await expect(api({ method: 'get', url: '/lost-response' })).rejects.toThrow('Network Error');
    });
    expect(screen.getByText('Signed in')).toBeTruthy();
    expect(localStorage.getItem('refresh')).toBe(r1);

    // Subsequent attempt gets 401 from server -> expires cleanly without weakening replay protection.
    await act(async () => {
      await expect(api({ method: 'get', url: '/retry-after-loss' })).rejects.toMatchObject({
        response: { status: 401 },
      });
    });
    expect(screen.getByText('Session expired')).toBeTruthy();
    expect(localStorage.getItem('refresh')).toBeNull();
  });

  it('never replays user A DELETE as user B when another tab switches accounts during a 401', async () => {
    const aRefresh = userToken('user-a', 3600, 'a-ref');
    const aAccess = userToken('user-a', 300, 'a-acc');
    const bRefresh = userToken('user-b', 3600, 'b-ref');
    const bAccess = userToken('user-b', 300, 'b-acc');
    localStorage.setItem('refresh', aRefresh);

    axios.post.mockResolvedValueOnce({ data: { access: aAccess } });
    renderApp();
    await screen.findByText('Signed in');

    const deleteGate = deferred();
    axios.mockReset();
    axios.mockImplementation((config) => {
      if (config.headers.Authorization === `Bearer ${aAccess}`) return deleteGate.promise;
      return Promise.resolve({ data: { deletedAs: config.headers.Authorization } });
    });

    axios.post.mockReset();
    axios.post.mockResolvedValue({ data: { access: bAccess, refresh: userToken('user-b', 7200, 'b-ref-2') } });

    const deletePromise = api({ method: 'delete', url: '/files/42' });
    await waitFor(() => expect(axios).toHaveBeenCalledTimes(1));

    // Tab 2 switches account to User B without firing a storage event yet.
    localStorage.setItem('refresh', bRefresh);

    await act(async () => {
      deleteGate.reject(unauthorized());
      await expect(deletePromise).rejects.toMatchObject({ response: { status: 401 } });
    });

    // Must never call refresh with B's token, must never retry DELETE as B, and must preserve B in storage.
    expect(axios.post).not.toHaveBeenCalled();
    expect(axios).toHaveBeenCalledTimes(1);
    expect(bearerOf(axios.mock.calls[0])).toBe(`Bearer ${aAccess}`);
    expect(localStorage.getItem('refresh')).toBe(bRefresh);
    expect(screen.getByText('Session expired')).toBeTruthy();
  });

  it('never retries refresh with user B token when user A refresh fails after cross-tab account switch', async () => {
    const aRefresh = userToken('user-a', 3600, 'a-ref');
    const aAccess = userToken('user-a', 300, 'a-acc');
    const bRefresh = userToken('user-b', 3600, 'b-ref');
    localStorage.setItem('refresh', aRefresh);

    axios.post.mockResolvedValueOnce({ data: { access: aAccess } });
    renderApp();
    await screen.findByText('Signed in');

    const pendingRefresh = deferred();
    axios.post.mockReset();
    axios.post.mockReturnValueOnce(pendingRefresh.promise);
    axios.mockReset();
    axios.mockRejectedValueOnce(unauthorized());

    let requestPromise;
    await act(async () => {
      requestPromise = api({ method: 'delete', url: '/files/99' });
      await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));
      // Tab 2 switches to User B while Tab 1's refresh for A is already in flight.
      localStorage.setItem('refresh', bRefresh);
      pendingRefresh.reject(unauthorized());
      await expect(requestPromise).rejects.toMatchObject({ response: { status: 401 } });
    });

    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(axios.post.mock.calls[0][1]).toEqual({ refresh: aRefresh });
    expect(axios).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('refresh')).toBe(bRefresh);
    expect(screen.getByText('Session expired')).toBeTruthy();
  });

  it('prevents a late user A refresh success from overwriting user B in localStorage', async () => {
    const aRefresh = userToken('user-a', 3600, 'a-ref');
    const aAccess = userToken('user-a', 300, 'a-acc');
    const aAccessLate = userToken('user-a', 600, 'a-acc-late');
    const aRefreshLate = userToken('user-a', 7200, 'a-ref-late');
    const bRefresh = userToken('user-b', 3600, 'b-ref');
    localStorage.setItem('refresh', aRefresh);

    axios.post.mockResolvedValueOnce({ data: { access: aAccess } });
    renderApp();
    await screen.findByText('Signed in');

    const pendingRefresh = deferred();
    axios.post.mockReset();
    axios.post.mockReturnValueOnce(pendingRefresh.promise);
    axios.mockReset();
    axios.mockRejectedValueOnce(unauthorized());

    await act(async () => {
      const requestPromise = api({ method: 'post', url: '/notes' });
      await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));
      // Tab 2 switches localStorage to User B before Tab 1's refresh resolves.
      localStorage.setItem('refresh', bRefresh);
      pendingRefresh.resolve({ data: { access: aAccessLate, refresh: aRefreshLate } });
      await expect(requestPromise).rejects.toMatchObject({ response: { status: 401 } });
    });

    expect(localStorage.getItem('refresh')).toBe(bRefresh);
    expect(axios).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Session expired')).toBeTruthy();
  });

  it('prevents a late user A refresh success from reviving a session after another tab signed out', async () => {
    const aRefresh = userToken('user-a', 3600, 'a-ref');
    const aAccess = userToken('user-a', 300, 'a-acc');
    const aAccessLate = userToken('user-a', 600, 'a-acc-late');
    const aRefreshLate = userToken('user-a', 7200, 'a-ref-late');
    localStorage.setItem('refresh', aRefresh);

    axios.post.mockResolvedValueOnce({ data: { access: aAccess } });
    renderApp();
    await screen.findByText('Signed in');

    const pendingRefresh = deferred();
    axios.post.mockReset();
    axios.post.mockReturnValueOnce(pendingRefresh.promise);
    axios.mockReset();
    axios.mockRejectedValueOnce(unauthorized());

    await act(async () => {
      const requestPromise = api({ method: 'get', url: '/profile' });
      await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));
      localStorage.removeItem('refresh');
      pendingRefresh.resolve({ data: { access: aAccessLate, refresh: aRefreshLate } });
      await expect(requestPromise).rejects.toMatchObject({ response: { status: 401 } });
    });

    expect(localStorage.getItem('refresh')).toBeNull();
    expect(screen.getByText('Signed out')).toBeTruthy();
  });

  it('prevents stale tab A logout from clearing or revoking user B session in localStorage', async () => {
    const aRefresh = userToken('user-a', 3600, 'a-ref');
    const aAccess = userToken('user-a', 300, 'a-acc');
    const bRefresh = userToken('user-b', 3600, 'b-ref');
    localStorage.setItem('refresh', aRefresh);

    axios.post.mockResolvedValueOnce({ data: { access: aAccess } });
    renderApp();
    await screen.findByText('Signed in');

    // Tab 2 switches to User B before user clicks Sign out in stale Tab 1.
    localStorage.setItem('refresh', bRefresh);
    axios.post.mockReset();
    axios.post.mockResolvedValueOnce({ data: {} });

    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    await screen.findByText('Signed out');

    expect(localStorage.getItem('refresh')).toBe(bRefresh);
    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(axios.post.mock.calls[0][1]).toEqual({ refresh: aRefresh });
  });

  it('ends stale tab A immediately when storage event signals an account switch to B without wiping B', async () => {
    const aRefresh = userToken('user-a', 3600, 'a-ref');
    const aAccess = userToken('user-a', 300, 'a-acc');
    const bRefresh = userToken('user-b', 3600, 'b-ref');
    localStorage.setItem('refresh', aRefresh);

    axios.post.mockResolvedValueOnce({ data: { access: aAccess } });
    renderApp();
    await screen.findByText('Signed in');

    localStorage.setItem('refresh', bRefresh);
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'refresh', oldValue: aRefresh, newValue: bRefresh }));
    });

    expect(screen.getByText('Session expired')).toBeTruthy();
    expect(localStorage.getItem('refresh')).toBe(bRefresh);
  });

  it('clears refreshInFlight when navigator.locks.request rejects so subsequent refreshes recover', async () => {
    const originalLocks = navigator.locks;
    const r1 = userToken('user-a', 3600, 'r-lock-1');
    const a1 = userToken('user-a', 300, 'a-lock-1');
    const a2 = userToken('user-a', 600, 'a-lock-2');
    localStorage.setItem('refresh', r1);

    let failNextLock = false;
    Object.defineProperty(navigator, 'locks', {
      configurable: true,
      value: {
        request(_name, callback) {
          if (failNextLock) {
            failNextLock = false;
            return Promise.reject(new DOMException('Lock request aborted', 'AbortError'));
          }
          return Promise.resolve().then(() => callback({ name: _name }));
        },
      },
    });

    try {
      axios.post.mockResolvedValueOnce({ data: { access: a1 } });
      renderApp();
      await screen.findByText('Signed in');

      axios.post.mockReset();
      axios.post.mockResolvedValueOnce({ data: { access: a2 } });
      axios.mockReset();
      axios.mockImplementation(async (config) => {
        if (config.headers.Authorization === `Bearer ${a2}`) return { data: { ok: true } };
        throw unauthorized();
      });

      failNextLock = true;
      await act(async () => {
        await expect(api({ method: 'get', url: '/lock-rejected' })).rejects.toThrow('Lock request aborted');
      });

      // Second call must not reuse the stuck rejected promise; it acquires the lock and succeeds.
      let recovered;
      await act(async () => {
        recovered = await api({ method: 'get', url: '/after-lock-reject' });
      });
      expect(recovered.data).toEqual({ ok: true });
      expect(axios.post).toHaveBeenCalledTimes(1);
    } finally {
      Object.defineProperty(navigator, 'locks', { configurable: true, value: originalLocks });
    }
  });

  it('never lets a newly signed-in account inherit an older session refresh promise or failure', async () => {
    const aRefresh = userToken('user-a', 3600, 'a-ref-iso');
    const aAccess = userToken('user-a', 300, 'a-acc-iso');
    const bRefresh = userToken('user-b', 3600, 'b-ref-iso');
    const bAccessExpired = userToken('user-b', -60, 'b-acc-exp');
    const bAccessFresh = userToken('user-b', 600, 'b-acc-fresh');
    localStorage.setItem('refresh', aRefresh);

    const pendingRefreshA = deferred();
    axios.post.mockResolvedValueOnce({ data: { access: aAccess } });

    let ctx;
    function AccountSwitchProbe() {
      ctx = useAuth();
      return <p>{ctx.isAuthenticated ? 'Signed in' : ctx.sessionExpired ? 'Session expired' : 'Signed out'}</p>;
    }

    render(
      <AuthProvider>
        <AccountSwitchProbe />
      </AuthProvider>
    );
    await screen.findByText('Signed in');

    // Start User A's refresh (triggered by 401) and hold it pending.
    axios.post.mockReset();
    axios.post.mockImplementation(async (_url, body) => {
      if (body?.refresh === aRefresh) return pendingRefreshA.promise;
      if (body?.refresh === bRefresh) return { data: { access: bAccessFresh } };
      return { data: {} };
    });
    axios.mockReset();
    axios.mockImplementation(async (config) => {
      if (config.headers.Authorization === `Bearer ${bAccessFresh}`) return { data: { ok: 'user-b' } };
      throw unauthorized();
    });

    const userARequest = ctx.authRequest({ method: 'get', url: '/user-a-data' });
    await waitFor(() =>
      expect(axios.post).toHaveBeenCalledWith(expect.any(String), { refresh: aRefresh }, expect.any(Object))
    );

    // Switch to User B while User A's refresh is still in flight (with an expired access token so B must refresh immediately).
    act(() => {
      ctx.login({ access: bAccessExpired, refresh: bRefresh });
    });

    // User B calls authRequest while User A's refresh is still unresolved, then User A's refresh fails.
    const userBRequest = ctx.authRequest({ method: 'get', url: '/user-b-data' });
    await act(async () => {
      pendingRefreshA.reject(new Error('Network Error for User A'));
      await expect(userARequest).rejects.toThrow('Network Error for User A');
    });

    const userBResult = await userBRequest;
    expect(userBResult.data).toEqual({ ok: 'user-b' });
    expect(localStorage.getItem('refresh')).toBe(bRefresh);
    expect(screen.getByText('Signed in')).toBeTruthy();
  });
});
