import { getApiUrl } from './apiService';
import { parseMyPlanResponse, parsePlanListResponse } from './httpContracts';

/**
 * @typedef {import('./apiService').AuthRequest} AuthRequest
 * @typedef {import('./httpContracts').Plan} Plan
 * @typedef {import('./httpContracts').UsageCounter} UsageMeter
 * @typedef {import('./httpContracts').Usage} UsageSummary
 * @typedef {import('./httpContracts').MyPlanResponse} MyPlanResponse
 */

/** @returns {Promise<Plan[]>} */
export async function fetchPlans() {
  const response = await fetch(getApiUrl('plans/'));
  if (!response.ok) throw new Error(`Failed to load plans (${response.status})`);
  const data = await response.json();
  return parsePlanListResponse(data);
}

/**
 * @param {AuthRequest} authRequest
 * @returns {Promise<MyPlanResponse>}
 */
export async function fetchMyPlan(authRequest) {
  const response = await authRequest({ method: 'get', url: getApiUrl('plans/me/') });
  return parseMyPlanResponse(response?.data);
}

/** @param {number} mb */
export function formatStorage(mb) {
  if (mb >= 1024) return `${(mb / 1024).toFixed(mb % 1024 === 0 ? 0 : 1)} GB`;
  return `${mb} MB`;
}
