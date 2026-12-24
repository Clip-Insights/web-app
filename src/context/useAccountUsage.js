import { createContext, useContext } from 'react';

export const AccountUsageContext = createContext(null);

export function useAccountUsage() {
  return useContext(AccountUsageContext);
}
