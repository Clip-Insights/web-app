import { useCallback, useState } from 'react';
import PropTypes from 'prop-types';
import { useAuth } from './useAuth';
import { AccountProfileContext } from './useAccountProfile';
import useAsyncResource from '@/hooks/useAsyncResource';
import { fetchProfile, updateProfileName } from '@/services/accountService';

export function AccountProfileProvider({ children }) {
  const { authRequest } = useAuth();
  const profile = useAsyncResource(useCallback(() => fetchProfile(authRequest), [authRequest]));
  const [savedName, setSavedName] = useState(null);
  const name = savedName ?? profile.data?.name;

  const saveName = async (value) => {
    const updated = await updateProfileName(authRequest, value);
    setSavedName(updated?.name ?? value);
  };

  return (
    <AccountProfileContext.Provider value={{ ...profile, name, saveName }}>
      {children}
    </AccountProfileContext.Provider>
  );
}

AccountProfileProvider.propTypes = { children: PropTypes.node };
