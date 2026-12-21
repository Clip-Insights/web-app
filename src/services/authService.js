import { getApiUrl } from './apiService';

/** @typedef {Error & { status?: number, fieldErrors?: Record<string, string[]> }} AuthError */

const UNKNOWN_ERROR = 'An unknown error occurred. Please try again.';

// The backend words errors a few ways: {errors: {non_field_errors: [...]}},
// {message}, {error} or {msg}. This returns the first one that is text.
/**
 * @param {any} data
 * @returns {string | undefined}
 */
function serverMessage(data) {
  const [nonField] = data?.errors?.non_field_errors || [];
  return [nonField, data?.message, data?.error, data?.msg].find(value => typeof value === 'string' && value);
}

/**
 * POSTs to a signed-out account endpoint and returns the parsed JSON.
 * Rejects with an Error that has `status` and `fieldErrors` (the server's
 * `errors` object, e.g. {email: [...]}) when the server answers with an error.
 * A network failure or a non-JSON reply rejects without a `status`.
 * @param {string} endpoint
 * @param {Record<string, unknown>} body
 * @param {string} [fallback]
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
    /** @type {AuthError} */
    const error = new Error(serverMessage(data) || fallback);
    error.status = response.status;
    error.fieldErrors = data?.errors && typeof data.errors === 'object' ? data.errors : {};
    throw error;
  }
  return data;
}

/**
 * @param {string} email
 * @param {string} password
 */
export const signIn = (email, password) => post('login/', { email, password });

// Name is optional; when it is left out the server uses the part of the email before the "@".
/**
 * @param {string} email
 * @param {string} password
 * @param {string} [name]
 */
export const signUp = (email, password, name = '') => post('signup/', { email, password, ...(name.trim() && { name: name.trim() }) });

/** @param {string} credential */
export const signInWithGoogle = credential => post('google-login/', { token: credential }, 'Google sign-in didn’t work. Try again, or sign in with your email.');
/** @param {string} credential */
export const signUpWithGoogle = credential => post('google-login/', { token: credential }, 'Google sign-up didn’t work. Try again, or sign up with your email.');
