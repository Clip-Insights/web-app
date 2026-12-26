import { useCallback, useMemo } from 'react';
import PropTypes from 'prop-types';
import { useAuth } from './useAuth';
import { AccountUsageContext } from './useAccountUsage';
import useAsyncResource from '../hooks/useAsyncResource';
import { fetchMyPlan } from '../services/planService';
import { fetchStorage } from '../services/storageService';
import { aiAllowance, storageAllowance } from '@/lib/allowance';

export function AccountUsageProvider({ children }) {
  const { authRequest, isAuthenticated } = useAuth();
  const plan = useAsyncResource(
    useCallback(async () => (isAuthenticated ? fetchMyPlan(authRequest) : null), [authRequest, isAuthenticated])
  );
  const storage = useAsyncResource(
    useCallback(async () => (isAuthenticated ? fetchStorage(authRequest) : null), [authRequest, isAuthenticated])
  );
  const { refresh: refreshPlan } = plan;
  const { refresh: refreshStorage } = storage;

  const value = useMemo(
    () => ({
      plan: { ...plan, data: plan.data?.plan ?? null },
      usage: {
        ...plan,
        data: plan.data?.usage
          ? { summary: aiAllowance(plan.data.usage.summary), chat: aiAllowance(plan.data.usage.chat) }
          : null,
      },
      storage: { ...storage, data: storage.data ? storageAllowance(storage.data) : null },
      refresh: () => {
        refreshStorage();
        return refreshPlan();
      },
    }),
    [plan, storage, refreshPlan, refreshStorage]
  );

  return <AccountUsageContext.Provider value={value}>{children}</AccountUsageContext.Provider>;
}

AccountUsageProvider.propTypes = { children: PropTypes.node };
