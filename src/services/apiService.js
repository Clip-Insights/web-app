import axios from "axios";
import { parseRefreshedToken } from "./httpContracts";

/**
 * @typedef {import('axios').AxiosRequestConfig} RequestConfig
 * @typedef {{ data: any, status?: number }} ApiResponse
 * The authenticated request function AuthContext provides (refreshes expired tokens).
 * @typedef {(config: RequestConfig) => Promise<ApiResponse>} AuthRequest
 */

/**
 * Function to fetch data from an API endpoint
 * @param {string} url
 * @returns {Promise<{ data: any, error: string | null }>}
 */
export const getData = async (url) => {
    try {
        // Making the GET request using fetch
        const response = await fetch(`${url}`);
        // Check if the response is not okay (status code not in the 200–299 range)
        if (!response.ok) {
            throw new Error(`Server Error: ${response.status}`);
        }

        // Parse the JSON data
        const data = await response.json();

        // Returning the transformed data
        return { data: data, error: null };
    } catch (error) {
        // Only the message: error objects can carry request details.
        console.error('API fetch error:', error.message);

        // Handling different error scenarios
        if (error.message.startsWith('Server Error')) {
            return { data: null, error: error.message };
        } else if (error.message === 'Failed to fetch') {
            // Handle network errors (e.g., no internet connection)
            return { data: null, error: 'Network Error: Unable to reach the server' };
        } else {
            return { data: null, error: `Error: ${error.message}` };
        }
    }
};

/**
 * @param {string} fileName
 * @param {number} [maxLength]
 */
export function truncateFileName(fileName, maxLength = 30) {
  if (fileName.length > maxLength) {
    return `${fileName.substring(0, maxLength)}...`;
  }
  return fileName;
}


/** @param {string} endpoint path under /api/, e.g. 'plans/me/' */
export const getApiUrl = (endpoint) => {
    // Dynamically set the API URL based on the environment
    const url =
        import.meta.env.PROD
            ? `${import.meta.env.VITE_API_URL}/api/${endpoint}`
            : `http://localhost:8000/api/${endpoint}`;

    return url;
}

// Axios calls for the session lifecycle. AuthContext uses these rather than axios
// directly so every request goes through this file. Unless noted, they resolve to full
// axios responses and reject with axios errors (error.response.status), as callers expect.
/** @param {RequestConfig} config */
export const apiRequest = (config) => axios(config);

// The app waits for this call on startup (the access token is kept in memory
// only), so a hung request must not leave it on the loading screen forever.
const REFRESH_TIMEOUT_MS = 15_000;

/**
 * Resolves to the new access token, not to the axios response.
 * @param {string} refreshToken
 */
export async function refreshSession(refreshToken) {
  const response = await axios.post(getApiUrl("account/refresh-token/"), { refresh: refreshToken }, { timeout: REFRESH_TIMEOUT_MS });
  return parseRefreshedToken(response?.data).access;
}

/**
 * @param {string} refreshToken
 * @param {string} accessToken
 */
export const logoutSession = (refreshToken, accessToken) =>
  axios.post(
    getApiUrl("account/logout/"),
    { refresh: refreshToken },
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

/**
 * @param {string} endpoint
 * @param {unknown} [body] sends a POST when given, a GET otherwise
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
    const message = [data?.message, data?.detail, data?.error, ...values].find(value => typeof value === 'string');
    throw Object.assign(new Error(message || 'We couldn’t complete that request. Please try again.'), { status: response.status });
  }
  return data;
}
