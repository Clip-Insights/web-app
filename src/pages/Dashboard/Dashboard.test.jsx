import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, fireEvent, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import Dashboard from './Dashboard';
import { AccountUsageProvider } from '../../context/AccountUsageContext';
import { fetchMyPlan } from '../../services/planService';

const request = vi.fn();
vi.mock('../../context/useAuth', () => ({ useAuth: () => ({ authRequest: request, isAuthenticated: true }) }));
vi.mock('../../services/planService', async (importOriginal) => ({ ...(await importOriginal()), fetchMyPlan: vi.fn() }));
vi.mock('../Files/RecentFiles', () => ({ default: () => null }));

const MB = 1024 * 1024;
const show = () => render(<MemoryRouter><AccountUsageProvider><Dashboard /></AccountUsageProvider></MemoryRouter>);

beforeEach(() => {
  vi.resetAllMocks();
  request.mockImplementation(async config => ({ data: config.url.includes('profile') ? { name: 'Learner' } : { message: 'success', allowed_space: 100 * MB, used_space: 95 * MB } }));
});

describe('dashboard', () => {
  it('retries failed usage without refetching profile and storage', async () => {
    fetchMyPlan.mockRejectedValueOnce(new Error('Offline')).mockResolvedValue({ plan: { name: 'Free' }, usage: { summary: { used: 1, limit: 5, remaining: 4 }, chat: { used: 2, limit: 20, remaining: 18 } } });
    show();
    await screen.findByRole('heading', { name: 'Usage information couldn’t load' });
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    const usage = await screen.findByRole('region', { name: 'AI allowance' });
    expect(within(usage).getByText('18')).toBeTruthy();
    expect(within(usage).getByText('of 20 left')).toBeTruthy();
    expect(request).toHaveBeenCalledTimes(2);
    expect(fetchMyPlan).toHaveBeenCalledTimes(2);
  });

  it('labels a spent allowance and says when the next use is back', async () => {
    fetchMyPlan.mockResolvedValue({ plan: { name: 'Free' }, usage: { summary: { used: 5, limit: 5, remaining: 0, resets_at: '2099-01-01T15:40:00Z' }, chat: { used: 0, limit: 15, remaining: 15 } } });
    show();
    const usage = await screen.findByRole('region', { name: 'AI allowance' });
    expect(within(usage).getByText('Used up')).toBeTruthy();
    expect(within(usage).getByText(/5 of 5 used · Next one back/)).toBeTruthy();
    expect(within(usage).getByText('0 of 15 used · All 15 available')).toBeTruthy();
  });

  it('shows storage as space left, and warns that it does not refill', async () => {
    fetchMyPlan.mockResolvedValue({ plan: { name: 'Free' }, usage: { summary: { used: 0, limit: 5 }, chat: { used: 0, limit: 15 } } });
    show();
    const storage = await screen.findByRole('region', { name: 'Storage' });
    expect(within(storage).getByText('MB free')).toBeTruthy();
    expect(within(storage).getByText('Running low')).toBeTruthy();
    expect(within(storage).getByText('95 MB of 100 MB used · Doesn’t refill: delete files to free space')).toBeTruthy();
  });
});
