import { createContext, useContext } from 'react';

export const AccountProfileContext = createContext(null);

export function useAccountProfile() {
  return useContext(AccountProfileContext);
}
