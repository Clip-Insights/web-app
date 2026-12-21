import { getApiUrl, accountRequest } from './apiService';
import { parseUserProfile } from './httpContracts';

/**
 * @typedef {import('./apiService').AuthRequest} AuthRequest
 * @typedef {import('./httpContracts').UserProfile} UserProfile
 */

/**
 * Fetches the signed-in user's profile (`id` is always a UUID string).
 * @param {AuthRequest} authRequest
 * @returns {Promise<UserProfile>}
 */
export async function fetchProfile(authRequest) {
  const response = await authRequest({ method: 'get', url: getApiUrl('account/profile/') });
  return parseUserProfile(response?.data);
}

/**
 * Saves a new display name and returns the updated profile.
 * @param {AuthRequest} authRequest
 * @param {string} name
 * @returns {Promise<UserProfile>}
 */
export async function updateProfileName(authRequest, name) {
  const response = await authRequest({ method: 'patch', url: getApiUrl('account/profile/'), data: { name } });
  return parseUserProfile(response?.data);
}

/** @param {string} email */
export const requestPasswordReset = email => accountRequest('reset-password/', { email });
/**
 * @param {string} uid
 * @param {string} token
 * @param {string} password
 */
export const updatePassword = (uid, token, password) => accountRequest(`reset-password/${encodeURIComponent(uid)}/${encodeURIComponent(token)}/`, { password, password2: password });
/**
 * @param {string} uid
 * @param {string} token
 * @param {AbortSignal} [signal]
 */
export const verifyEmail = (uid, token, signal) => accountRequest(`verify-email/${encodeURIComponent(uid)}/${encodeURIComponent(token)}/`, undefined, signal);
/** @param {string} email */
export const resendVerification = email => accountRequest('resend-verification/', { email });
