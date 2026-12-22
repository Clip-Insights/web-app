import { getApiUrl } from './apiService';
import { parseAuthErrorPayload, parseLoginResponse } from './httpContracts';

/**
 * @typedef {import('./httpContracts').LoginResponse} LoginResponse
 * @typedef {Error & { status?: number, fieldErrors?: Record<string, string[]> }} AuthError
 */

const UNKNOWN_ERROR = 'An unknown error occurred. Please try again.';
const INVALID_CREDENTIALS_FALLBACK = 'Invalid email or password.';

/**
 * POSTs to a signed-out account endpoint and returns the parsed JSON.
 * Rejects with an Error that has `status` and `fieldErrors` (the server's
 * `errors` object, e.g. {email: [...]}) when the server answers with an error.
 * A network failure or a non-JSON reply rejects without a `status`.
 * @param {string} endpoint
 * @param {Record<string, unknown>} body
 * @param {string | ((status: number) => string)} [fallback]
 * @returns {Promise<any>}
 */
async function post(endpoint, body, fallback = UNKNOWN_ERROR) {
  const response = await fetch(getApiUrl(`account/${endpoint}`), {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  });
  const contentType = response.headers.get('content-type');
  if (!contentType || !contentType.includes('application/json')) throw new Error('Server returned non-JSON response');
  const data = await response.json();
  if (!response.ok) {
    const { message, fieldErrors } = parseAuthErrorPayload(data);
    const defaultMessage = typeof fallback === 'function' ? fallback(response.status) : fallback;
    /** @type {AuthError} */
    const error = new Error(message || defaultMessage);
    error.status = response.status;
    error.fieldErrors = fieldErrors;
    throw error;
  }
  return data;
}

/**
 * @param {string} email
 * @param {string} password
 * @returns {Promise<LoginResponse>}
 */
export async function signIn(email, password) {
  const data = await post('login/', { email, password }, (status) =>
    status === 401 ? INVALID_CREDENTIALS_FALLBACK : UNKNOWN_ERROR
  );
  return parseLoginResponse(data);
}

// Name is optional; when it is left out the server uses the part of the email before the "@".
/**
 * @param {string} email
 * @param {string} password
 * @param {string} [name]
 */
export const signUp = (email, password, name = '') => post('signup/', { email, password, ...(name.trim() && { name: name.trim() }) });

/**
 * @param {string} credential
 * @param {string} fallback
 * @returns {Promise<LoginResponse>}
 */
const google = async (credential, fallback) => parseLoginResponse(await post('google-login/', { token: credential }, fallback));

/** @param {string} credential */
export const signInWithGoogle = credential => google(credential, 'Google sign-in didn’t work. Try again, or sign in with your email.');
/** @param {string} credential */
export const signUpWithGoogle = credential => google(credential, 'Google sign-up didn’t work. Try again, or sign up with your email.');
