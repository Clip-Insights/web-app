import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { AccountUsageProvider } from './AccountUsageContext';
import { useAccountUsage } from './useAccountUsage';
import { fetchMyPlan } from '../services/planService';

const auth = { authRequest: vi.fn(), isAuthenticated: true };
vi.mock('./useAuth', () => ({ useAuth: () => auth }));
vi.mock('../services/planService', () => ({ fetchMyPlan: vi.fn() }));

let latest;
function Probe() {
  latest = useAccountUsage();
  return (
    <p>
      {latest.storage.status}:{latest.storage.data ? latest.storage.data.left : '-'}
    </p>
  );
}
const MB = 1024 * 1024;
const storage = (used) => ({ data: { message: 'success', allowed_space: 100 * MB, used_space: used * MB } });

beforeEach(() => {
  vi.resetAllMocks();
  auth.isAuthenticated = true;
  fetchMyPlan.mockResolvedValue({
    plan: { name: 'Free' },
    usage: { summary: { used: 1, limit: 5 }, chat: { used: 0, limit: 15 } },
  });
});

describe('account usage provider', () => {
  it('refreshes quietly, keeping the current figures on screen until new ones arrive', async () => {
    let finish;
    auth.authRequest.mockResolvedValueOnce(storage(40)).mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      })
    );
    render(
      <AccountUsageProvider>
        <Probe />
      </AccountUsageProvider>
    );
    await screen.findByText('ready:60');
    expect(latest.usage.data.summary).toMatchObject({ left: 4, status: 'ok' });
    act(() => {
      latest.refresh();
    });
    expect(screen.getByText('ready:60')).toBeTruthy();
    await act(async () => finish(storage(70)));
    expect(screen.getByText('ready:30')).toBeTruthy();
    expect(fetchMyPlan).toHaveBeenCalledTimes(2);
  });

  it('requests storage at the slash-terminated URL, which avoids a redirect round trip', async () => {
    auth.authRequest.mockResolvedValue(storage(40));
    render(
      <AccountUsageProvider>
        <Probe />
      </AccountUsageProvider>
    );
    await screen.findByText('ready:60');
    expect(auth.authRequest).toHaveBeenCalledWith(
      expect.objectContaining({ url: expect.stringMatching(/userspace\/storage-info\/$/) })
    );
  });

  it('resolves refresh with whether the plan refetch succeeded, keeping figures when it fails', async () => {
    auth.authRequest.mockResolvedValue(storage(40));
    render(
      <AccountUsageProvider>
        <Probe />
      </AccountUsageProvider>
    );
    await screen.findByText('ready:60');
    let result;
    await act(async () => {
      result = latest.refresh();
    });
    expect(await result).toBe(true);
    fetchMyPlan.mockRejectedValueOnce(new Error('offline'));
    await act(async () => {
      result = latest.refresh();
    });
    expect(await result).toBe(false);
    expect(latest.plan.status).toBe('ready');
    expect(latest.plan.data).toMatchObject({ name: 'Free' });
  });

  it('fetches nothing for a signed-out visitor', async () => {
    auth.isAuthenticated = false;
    render(
      <AccountUsageProvider>
        <Probe />
      </AccountUsageProvider>
    );
    await screen.findByText('ready:-');
    expect(latest.plan.data).toBeNull();
    expect(fetchMyPlan).not.toHaveBeenCalled();
    expect(auth.authRequest).not.toHaveBeenCalled();
  });
});
