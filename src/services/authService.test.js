import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { signIn, signInWithGoogle, signUp } from './authService';

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const sent = () => JSON.parse(fetch.mock.calls[0][1].body);

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn());
});
afterEach(() => vi.unstubAllGlobals());

describe('auth service', () => {
  it('posts the sign-in credentials and returns the parsed reply', async () => {
    fetch.mockResolvedValue(json({ token: { access: 'a', refresh: 'r' } }));
    await expect(signIn('learner@example.test', 'examplepass1')).resolves.toEqual({
      token: { access: 'a', refresh: 'r' },
    });
    expect(fetch.mock.calls[0][0]).toMatch(/account\/login\/$/);
    expect(fetch.mock.calls[0][1].method).toBe('POST');
    expect(sent()).toEqual({ email: 'learner@example.test', password: 'examplepass1' });
  });

  it('leaves the name out of the sign-up body when it is blank and trims it otherwise', async () => {
    fetch.mockImplementation(async () => json({ msg: 'ok' }, 201));
    await signUp('learner@example.test', 'examplepass1', '   ');
    expect(sent()).toEqual({ email: 'learner@example.test', password: 'examplepass1' });
    fetch.mockClear();
    await signUp('learner@example.test', 'examplepass1', '  Ada ');
    expect(sent()).toEqual({ email: 'learner@example.test', password: 'examplepass1', name: 'Ada' });
  });

  it('sends the Google credential as a token', async () => {
    fetch.mockResolvedValue(json({ token: { access: 'a', refresh: 'r' } }));
    await signInWithGoogle('google-token');
    expect(fetch.mock.calls[0][0]).toMatch(/account\/google-login\/$/);
    expect(sent()).toEqual({ token: 'google-token' });
  });

  it.each([
    [
      'non_field_errors',
      { errors: { non_field_errors: ['Email or password is not valid'] } },
      'Email or password is not valid',
    ],
    ['message', { message: 'Verify your email first.' }, 'Verify your email first.'],
    ['error', { error: 'Invalid Google token' }, 'Invalid Google token'],
    ['msg', { msg: 'Nope' }, 'Nope'],
    ['nothing', {}, 'An unknown error occurred. Please try again.'],
  ])('rejects with the status and the server message (%s)', async (_name, body, message) => {
    fetch.mockResolvedValue(json(body, 400));
    await expect(signIn('a@b.test', 'x')).rejects.toMatchObject({ status: 400, message });
  });

  it('exposes the per-field errors from the server', async () => {
    fetch.mockResolvedValue(json({ errors: { email: ['already exists'] } }, 400));
    await expect(signUp('a@b.test', 'examplepass1')).rejects.toMatchObject({
      status: 400,
      fieldErrors: { email: ['already exists'] },
    });
  });

  it('rejects without a status when the reply is not JSON or the network fails', async () => {
    fetch.mockResolvedValue(new Response('<html></html>', { status: 502, headers: { 'content-type': 'text/html' } }));
    await expect(signIn('a@b.test', 'x')).rejects.toSatisfy((error) => error.status === undefined);
    fetch.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(signIn('a@b.test', 'x')).rejects.toSatisfy((error) => error.status === undefined);
  });
});
