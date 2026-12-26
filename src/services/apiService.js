import axios from 'axios';
import { parseRefreshedToken } from './httpContracts';

/**
 * @typedef {import('axios').AxiosRequestConfig} RequestConfig
 * @typedef {{ data: any, status?: number }} ApiResponse
 * @typedef {(config: RequestConfig) => Promise<ApiResponse>} AuthRequest
 */

/** @param {string} endpoint */
export const getApiUrl = (endpoint) => {
  return import.meta.env.PROD
    ? `${import.meta.env.VITE_API_URL}/api/${endpoint}`
    : `http://localhost:8000/api/${endpoint}`;
};

// Axios calls for the session lifecycle. AuthContext uses these rather than axios
// directly so every request goes through this file. Unless noted, they resolve to full
// axios responses and reject with axios errors (error.response.status), as callers expect.
/** @param {RequestConfig} config */
export const apiRequest = (config) => axios(config);

const REFRESH_TIMEOUT_MS = 15_000;

/**
 * Resolves to the validated refreshed token payload (`{ access, refresh? }`),
 * not to the axios response.
 * @param {string} refreshToken
 * @returns {Promise<import('./httpContracts').RefreshedToken>}
 */
export async function refreshSession(refreshToken) {
  const response = await axios.post(
    getApiUrl('account/refresh-token/'),
    { refresh: refreshToken },
    { timeout: REFRESH_TIMEOUT_MS }
  );
  return parseRefreshedToken(response?.data);
}

/**
 * @param {string} refreshToken
 * @param {string} accessToken
 */
export const logoutSession = (refreshToken, accessToken) =>
  axios.post(
    getApiUrl('account/logout/'),
    { refresh: refreshToken },
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

/**
 * @param {string} endpoint
 * @param {unknown} [body]
 * @param {AbortSignal} [signal]
 * @returns {Promise<any>}
 */
export async function accountRequest(endpoint, body, signal) {
  let response;
  try {
    response = await fetch(getApiUrl(`account/${endpoint}`), {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('We couldn’t connect. Check your connection and try again.');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const values = Object.values(data?.errors || {}).flat();
    const message = [data?.message, data?.detail, data?.error, ...values].find((value) => typeof value === 'string');
    throw Object.assign(new Error(message || 'We couldn’t complete that request. Please try again.'), {
      status: response.status,
    });
  }
  return data;
}
