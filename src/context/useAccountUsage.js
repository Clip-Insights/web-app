import { createContext, useContext } from 'react';

// Lives apart from AccountUsageProvider so that file exports only a component,
// which React Fast Refresh needs.
export const AccountUsageContext = createContext(null);

/**
 * The signed-in account's plan, AI allowances and storage, fetched once for the
 * whole workspace. Each part is `{ status: 'loading' | 'ready' | 'error', data, retry }`;
 * `refresh()` quietly refetches both after something changes them (an upload, a
 * delete), keeping the current numbers on screen meanwhile. Null outside the
 * provider (pages rendered on their own, as in tests).
 */
export function useAccountUsage() {
  return useContext(AccountUsageContext);
}
