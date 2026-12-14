import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import Dashboard from './Dashboard';
import { AccountUsageProvider } from '../../context/AccountUsageContext';
import { LibraryProvider } from '../../context/LibraryContext';
import { fetchMyPlan, fetchPlans } from '../../services/planService';

const request = vi.fn();
vi.mock('../../context/useAuth', () => ({ useAuth: () => ({ authRequest: request, isAuthenticated: true }) }));
vi.mock('../../services/planService', async (importOriginal) => ({ ...(await importOriginal()), fetchMyPlan: vi.fn(), fetchPlans: vi.fn() }));

const MB = 1024 * 1024;
const catalogue = [
  { slug: 'premium', name: 'Premium', monthly_price_usd: 15, daily_summaries: 100, daily_chat_messages: 500, storage_limit_mb: 10240, max_file_size_mb: 50 },
  { slug: 'free', name: 'Free', monthly_price_usd: 0, daily_summaries: 5, daily_chat_messages: 20, storage_limit_mb: 100, max_file_size_mb: 5 },
  { slug: 'pro', name: 'Pro', monthly_price_usd: 5, daily_summaries: 25, daily_chat_messages: 100, storage_limit_mb: 2048, max_file_size_mb: 20 },
];
const myPlan = (summary = { used: 1, limit: 5, remaining: 4, resets_at: '2099-01-01T15:40:00Z' }) => ({
  plan: { name: 'Free', slug: 'free' },
  usage: { summary, chat: { used: 0, limit: 20, remaining: 20, resets_at: null } },
});
const folders = [{ id: 2, name: 'Physics', created_date: '2026-01-01' }, { id: 4, name: 'Biology', created_date: '2026-01-02' }];
const files = [
  { id: 10, name: 'Waves.pdf', path: '/w.pdf', size: 1 * MB, folder_id: 2, created_date: '2026-03-01T10:00:00Z' },
  { id: 11, name: 'Cells.pdf', path: '/c.pdf', size: 3 * MB, folder_id: 4, created_date: '2026-03-03T10:00:00Z' },
  { id: 12, name: 'Loose notes.pdf', path: '/l.pdf', size: 2 * MB, folder_id: null, created_date: '2026-03-02T10:00:00Z' },
];
let library;
const respond = async (config) => {
  if (config.method === 'delete') return { data: { ok: true } };
  if (config.url.includes('profile')) return { data: { name: 'Sam Learner' } };
  if (config.url.includes('storage-info')) return { data: { message: 'success', allowed_space: 100 * MB, used_space: 95 * MB } };
  if (config.url.includes('folders/')) return { data: library.folders };
  return { data: { files: library.files } };
};
const show = () => render(<MemoryRouter><AccountUsageProvider><LibraryProvider><Dashboard /></LibraryProvider></AccountUsageProvider></MemoryRouter>);
const ledgerRow = async (name) => (await screen.findByRole('rowheader', { name: new RegExp(`^${name}`) })).closest('tr');

beforeEach(() => {
  vi.resetAllMocks();
  library = { folders, files };
  request.mockImplementation(respond);
  fetchMyPlan.mockResolvedValue(myPlan());
  fetchPlans.mockResolvedValue(catalogue);
});

describe('usage ledger', () => {
  it('shows what is left of each allowance and what the next plan up gives', async () => {
    show();
    expect(await screen.findByRole('heading', { name: 'Usage on the Free plan' })).toBeTruthy();
    const summaries = await ledgerRow('Summaries');
    expect(summaries.textContent).toMatch(/4 of 5 left/);
    expect(summaries.textContent).toMatch(/1 of 5 used/);
    expect(summaries.textContent).toMatch(/25 · 5×/);
    const chat = await ledgerRow('Chat messages');
    expect(chat.textContent).toMatch(/All 20 available/);
    const storage = await ledgerRow('Storage');
    await waitFor(() => expect(storage.textContent).toMatch(/Running low/));
    expect(storage.textContent).toMatch(/5 MB free/);
    expect(storage.textContent).toMatch(/Kept until you delete · 5 MB per file/);
    expect(storage.textContent).toMatch(/Doesn’t refill: delete files to free space/);
    expect(storage.textContent).toMatch(/2 GB · 20×/);
    expect(screen.getByRole('columnheader', { name: 'On Pro · $5/mo' })).toBeTruthy();
  });

  it('names a used-up allowance, says when it is back, and offers the next plan', async () => {
    fetchMyPlan.mockResolvedValue(myPlan({ used: 5, limit: 5, remaining: 0, resets_at: '2099-01-01T15:40:00Z' }));
    show();
    const summaries = await ledgerRow('Summaries');
    expect(within(summaries).getByText('Used up')).toBeTruthy();
    expect(summaries.textContent).toMatch(/0 of 5 left/);
    expect(summaries.textContent).toMatch(/Next one back: \d{1,2}:40/);
    expect(await screen.findByText('Summaries used up. Pro is $5 a month.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Upgrade to Pro' }).getAttribute('href')).toBe('/pricing');
  });

  it('keeps storage when usage fails, and retries only the usage', async () => {
    fetchMyPlan.mockRejectedValueOnce(new Error('Offline'));
    const user = userEvent.setup();
    show();
    const summaries = await ledgerRow('Summaries');
    await within(summaries).findByText(/Couldn’t load/);
    expect((await ledgerRow('Storage')).textContent).toMatch(/5 MB free/);
    const storageCalls = () => request.mock.calls.filter(([config]) => config.url.includes('storage-info')).length;
    const before = storageCalls();
    await user.click(within(summaries).getByRole('button', { name: /^Try again.*Summaries$/ }));
    await waitFor(() => expect((screen.getByRole('rowheader', { name: /^Summaries/ }).closest('tr')).textContent).toMatch(/4 of 5 left/));
    expect(fetchMyPlan).toHaveBeenCalledTimes(2);
    expect(storageCalls()).toBe(before);
  });

  it('leaves out the next-plan column when the plan list fails', async () => {
    fetchPlans.mockRejectedValue(new Error('Offline'));
    show();
    expect((await ledgerRow('Summaries')).textContent).toMatch(/4 of 5 left/);
    expect(screen.queryByRole('columnheader', { name: /On Pro/ })).toBeNull();
  });
});

describe('library on the dashboard', () => {
  it('lists the newest files first and where the storage goes, largest first', async () => {
    show();
    const recent = await screen.findByRole('region', { name: 'Recently saved' });
    await waitFor(() => expect(within(recent).getAllByRole('listitem')).toHaveLength(3));
    expect(within(recent).getAllByRole('link', { name: /pdf$|Cells|Waves|Loose/ }).map(link => link.textContent).filter(Boolean).slice(0, 3)).toEqual(['Cells', 'Loose notes', 'Waves']);
    const space = screen.getByRole('region', { name: 'Where your storage goes' });
    expect(within(space).getAllByRole('link').map(link => link.textContent)).toEqual(['Biology', 'Not in a folder', 'Physics']);
    expect(space.textContent).toMatch(/Biology3\.0 MB · 50%/);
  });

  it('deletes a recent file after confirmation and returns focus', async () => {
    const user = userEvent.setup();
    show();
    const recent = await screen.findByRole('region', { name: 'Recently saved' });
    await user.click(await within(recent).findByRole('button', { name: 'Actions for Cells.pdf' }));
    await user.click(screen.getByRole('menuitem', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete file?' });
    await user.click(within(dialog).getByRole('button', { name: 'Delete file' }));
    await waitFor(() => expect(within(recent).queryByRole('link', { name: 'Cells' })).toBeNull());
    expect(request).toHaveBeenCalledWith(expect.objectContaining({ method: 'delete', data: { file_id: 11 } }));
    await waitFor(() => expect(document.activeElement.textContent).toMatch(/View all files/));
  });

  it('walks a new account through setup instead of an empty list', async () => {
    library = { folders: [], files: [] };
    show();
    const setup = await screen.findByRole('region', { name: /Get set up/ });
    expect(setup.textContent).toMatch(/0 of 3 done/);
    expect(within(setup).getByRole('button', { name: 'Upload a PDF' })).toBeTruthy();
    expect(within(setup).getByRole('link', { name: 'Make a folder' }).getAttribute('href')).toBe('/folders');
    expect(screen.queryByRole('region', { name: 'Recently saved' })).toBeNull();
  });
});
