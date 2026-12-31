import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router';
import Dashboard from './Dashboard';
import { AccountProfileProvider } from '../../context/AccountProfileContext';
import { AccountUsageProvider } from '../../context/AccountUsageContext';
import { LibraryProvider } from '../../context/LibraryContext';
import { fetchMyPlan, fetchPlans } from '../../services/planService';
import { getDocument } from 'pdfjs-dist';
import { STORE_URL } from '@/lib/onboarding';

const request = vi.fn();
let userId;
vi.mock('../../context/useAuth', () => ({ useAuth: () => ({ authRequest: request, isAuthenticated: true, userId }) }));
vi.mock('../../services/planService', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchMyPlan: vi.fn(),
  fetchPlans: vi.fn(),
}));

vi.mock('pdfjs-dist', () => ({ GlobalWorkerOptions: {}, getDocument: vi.fn() }));

const MB = 1024 * 1024;
const catalogue = [
  {
    slug: 'premium',
    name: 'Premium',
    monthly_price_usd: 15,
    daily_summaries: 100,
    daily_chat_messages: 500,
    storage_limit_mb: 10240,
    max_file_size_mb: 50,
  },
  {
    slug: 'free',
    name: 'Free',
    monthly_price_usd: 0,
    daily_summaries: 5,
    daily_chat_messages: 20,
    storage_limit_mb: 100,
    max_file_size_mb: 5,
  },
  {
    slug: 'pro',
    name: 'Pro',
    monthly_price_usd: 5,
    daily_summaries: 25,
    daily_chat_messages: 100,
    storage_limit_mb: 2048,
    max_file_size_mb: 20,
  },
];
const RESET = '2099-01-01T15:40:00Z';
const myPlan = ({
  summary = { used: 1, limit: 5, remaining: 4, resets_at: RESET },
  plan = { name: 'Free', slug: 'free' },
} = {}) => ({
  plan,
  usage: { summary, chat: { used: 0, limit: 20, remaining: 20, resets_at: null } },
});
const folders = [
  { id: 2, name: 'Physics', created_date: '2026-01-01' },
  { id: 4, name: 'Biology', created_date: '2026-01-02' },
];
const files = [
  { id: 10, name: 'Waves.pdf', path: '/w.pdf', size: 1 * MB, folder_id: 2, created_date: '2026-03-01T10:00:00Z' },
  { id: 11, name: 'Cells.pdf', path: '/c.pdf', size: 3 * MB, folder_id: 4, created_date: '2026-03-03T10:00:00Z' },
  {
    id: 12,
    name: 'Loose notes.pdf',
    path: '/l.pdf',
    size: 2 * MB,
    folder_id: null,
    created_date: '2026-03-02T10:00:00Z',
  },
];
let library;
let usedMb;
const respond = async (config) => {
  if (config.method === 'delete') return { data: { ok: true } };
  if (config.url.includes('profile')) {
    return { data: { id: '00000000-0000-4000-8000-0000000000a1', email: 'sam@example.test', name: 'Sam Learner' } };
  }
  if (config.url.includes('storage-info'))
    return { data: { message: 'success', allowed_space: 100 * MB, used_space: usedMb * MB } };
  if (config.url.includes('folders/')) return { data: library.folders };
  return { data: { files: library.files } };
};
function CurrentRoute() {
  const { pathname, search } = useLocation();
  return <output aria-label="Current route">{pathname + search}</output>;
}
const show = () =>
  render(
    <MemoryRouter>
      <CurrentRoute />
      <AccountUsageProvider>
        <LibraryProvider>
          <AccountProfileProvider>
            <Dashboard />
          </AccountProfileProvider>
        </LibraryProvider>
      </AccountUsageProvider>
    </MemoryRouter>
  );
const strip = async (name = 'Free plan') => (await screen.findByRole('heading', { name })).closest('section');
const openDetails = async (user) => user.click(within(await strip()).getByRole('button', { name: 'Details' }));
const ledgerRow = async (name) =>
  (await screen.findByRole('rowheader', { name: new RegExp(`^${name}`) })).closest('tr');
const warnings = (region) =>
  [...region.querySelectorAll('[data-slot="usage-warning"]')].map((chip) => chip.textContent);

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  userId = undefined;
  library = { folders, files };
  usedMb = 40;
  request.mockImplementation(respond);
  fetchMyPlan.mockResolvedValue(myPlan());
  fetchPlans.mockResolvedValue(catalogue);
});

afterEach(() => vi.unstubAllGlobals());

describe('continue studying', () => {
  it('features the most recently saved PDF with its details and both actions', async () => {
    const user = userEvent.setup();
    show();
    const card = await screen.findByRole('article', { name: 'Cells' });
    expect(card.textContent).toMatch(/Biology/);
    expect(card.textContent).toMatch(/Saved Mar 3, 2026/);
    expect(card.textContent).toMatch(/3\.0 MB/);
    const open = within(card).getByRole('link', { name: 'Open in new tab' });
    expect(open.getAttribute('href')).toBe('/c.pdf');
    expect(open.getAttribute('target')).toBe('_blank');
    await user.click(within(card).getByRole('link', { name: 'Open' }));
    expect(screen.getByLabelText('Current route').textContent).toBe('/files?file=11');
  });

  it('opens file titles in the reader on plain clicks and leaves modified clicks to the browser', async () => {
    const user = userEvent.setup();
    show();
    const route = screen.getByLabelText('Current route');
    const featured = await screen.findByRole('link', { name: 'Cells' });
    const recent = screen.getByRole('link', { name: 'Loose notes' });
    expect(recent.getAttribute('href')).toBe('/l.pdf');
    expect(recent.getAttribute('target')).toBe('_blank');
    expect(fireEvent.click(recent, { ctrlKey: true })).toBe(true);
    expect(fireEvent(recent, new MouseEvent('auxclick', { button: 1, bubbles: true, cancelable: true }))).toBe(true);
    expect(route.textContent).toBe('/');
    await user.click(recent);
    expect(route.textContent).toBe('/files?file=12');
    await user.click(featured);
    expect(route.textContent).toBe('/files?file=11');
  });

  it('lists the next files newest first, four at most and three on phones', async () => {
    library = {
      folders,
      files: [
        ...files,
        ...['13', '14', '15'].map((id) => ({
          id: Number(id),
          name: `Old ${id}.pdf`,
          path: '#',
          size: MB,
          folder_id: null,
          created_date: `2026-02-${id}T10:00:00Z`,
        })),
      ],
    };
    show();
    const rows = within(await screen.findByRole('list', { name: 'More recent files' })).getAllByRole('listitem');
    expect(rows.map((row) => row.querySelector('a').getAttribute('aria-label'))).toEqual([
      'Loose notes',
      'Waves',
      'Old 15',
      'Old 14',
    ]);
    expect(rows.map((row) => row.classList.contains('max-sm:hidden'))).toEqual([false, false, false, true]);
    expect(screen.getByRole('link', { name: 'See all files' }).getAttribute('href')).toBe('/files');
  });

  it('comes before the usage strip', async () => {
    show();
    const card = await screen.findByRole('article', { name: 'Cells' });
    expect(card.compareDocumentPosition(await strip()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('shows the storage summary and reveals folders largest first when expanded', async () => {
    const user = userEvent.setup();
    show();
    const space = await screen.findByRole('region', { name: 'Where your storage goes' });
    const details = await within(space).findByRole('button', { name: 'Details' });
    expect(space.textContent).toContain('6.0 MB saved');
    expect(details.getAttribute('aria-expanded')).toBe('false');
    expect(within(space).queryByRole('link', { name: 'Biology' })).toBeNull();
    await user.click(details);
    expect(details.getAttribute('aria-expanded')).toBe('true');
    expect(
      within(space)
        .getAllByRole('link')
        .map((link) => link.textContent)
    ).toEqual(['Biology', 'Not in a folder', 'Physics']);
    expect(space.textContent).toMatch(/Biology3\.0 MB · 50%/);
  });

  it('keeps the featured illustration when a visible PDF cover fails to load', async () => {
    userId = 101;
    const visible = [];
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback) {
          this.notify = callback;
        }
        observe(target) {
          visible.push(() => this.notify([{ target, isIntersecting: true }]));
        }
        disconnect() {}
      }
    );
    const destroy = vi.fn().mockResolvedValue();
    getDocument.mockImplementation(() => ({ promise: Promise.reject(new Error('PDF unavailable')), destroy }));
    show();
    const featured = await screen.findByRole('article', { name: 'Cells' });
    const illustration = featured.querySelector('[data-slot="pdf-cover-illustration"]');
    expect(illustration).toBeTruthy();
    expect(getDocument).not.toHaveBeenCalled();
    act(() => visible.forEach((reveal) => reveal()));
    await waitFor(() => expect(destroy).toHaveBeenCalled());
    expect(featured.querySelector('[data-slot="pdf-cover-illustration"]')).toBe(illustration);
    expect(featured.querySelector('img')).toBeNull();
  });

  it('persists pins across visits, isolated by account, and excludes pins from recent rows', async () => {
    const user = userEvent.setup();
    userId = 101;
    let dashboard = show();
    await user.click(await screen.findByRole('button', { name: 'Actions for Waves.pdf' }));
    await user.click(screen.getByRole('menuitem', { name: 'Pin' }));
    expect((await screen.findByRole('article', { name: 'Waves' })).textContent).toContain('Pinned');
    expect(
      within(screen.getByRole('list', { name: 'More recent files' })).queryByRole('link', { name: 'Waves' })
    ).toBeNull();
    dashboard.unmount();

    userId = 202;
    dashboard = show();
    expect((await screen.findByRole('article', { name: 'Cells' })).textContent).toContain('Last saved');
    dashboard.unmount();

    userId = 101;
    show();
    expect((await screen.findByRole('article', { name: 'Waves' })).textContent).toContain('Pinned');
    await user.click(screen.getByRole('button', { name: 'Actions for Waves.pdf' }));
    await user.click(screen.getByRole('menuitem', { name: 'Unpin' }));
    expect(await screen.findByRole('article', { name: 'Cells' })).toBeTruthy();
  });

  it('keeps all six pinned files and leaves a seventh file in Recently saved', async () => {
    const user = userEvent.setup();
    userId = 101;
    library = {
      folders,
      files: Array.from({ length: 7 }, (_, index) => ({
        ...files[0],
        id: index + 1,
        name: `Lesson ${index + 1}.pdf`,
        created_date: `2026-03-0${7 - index}T10:00:00Z`,
      })),
    };
    show();
    for (let number = 1; number <= 7; number += 1) {
      await user.click(await screen.findByRole('button', { name: `Actions for Lesson ${number}.pdf` }));
      await user.click(screen.getByRole('menuitem', { name: 'Pin' }));
    }
    expect((await screen.findByRole('article', { name: 'Lesson 1' })).textContent).toContain('Pinned');
    expect(within(screen.getByRole('list', { name: 'More pinned files' })).getAllByRole('listitem')).toHaveLength(5);
    expect(
      within(screen.getByRole('list', { name: 'More recent files' })).getByRole('link', { name: 'Lesson 7' })
    ).toBeTruthy();
  });

  it('shows the loading skeleton, not an empty-folder form, while retrying folders in the move dialog', async () => {
    const user = userEvent.setup();
    let foldersAttempt = 0;
    let releaseFolders;
    request.mockImplementation(async (config) => {
      if (config.url.includes('folders/')) {
        foldersAttempt += 1;
        if (foldersAttempt === 1) throw new Error('folders down');
        return new Promise((resolve) => {
          releaseFolders = () => resolve({ data: library.folders });
        });
      }
      return respond(config);
    });
    show();
    await user.click(await screen.findByRole('button', { name: 'Actions for Cells.pdf' }));
    await user.click(screen.getByRole('menuitem', { name: 'Move to folder' }));
    const dialog = await screen.findByRole('dialog', { name: 'Move to folder' });
    await user.click(within(dialog).getByRole('button', { name: 'Retry folders' }));
    expect(await within(dialog).findByRole('status', { name: 'Loading folder destinations' })).toBeTruthy();
    expect(within(dialog).queryByText(/No other folders yet/)).toBeNull();
    releaseFolders();
    expect(await within(dialog).findByRole('button', { name: 'Physics' })).toBeTruthy();
  });

  it('deletes a recent file after confirmation and returns focus', async () => {
    const user = userEvent.setup();
    show();
    await user.click(await screen.findByRole('button', { name: 'Actions for Cells.pdf' }));
    await user.click(screen.getByRole('menuitem', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete file?' });
    await user.click(within(dialog).getByRole('button', { name: 'Delete file' }));
    await screen.findByRole('article', { name: 'Loose notes' });
    expect(screen.queryByText('Cells')).toBeNull();
    expect(request).toHaveBeenCalledWith(expect.objectContaining({ method: 'delete', data: { file_id: 11 } }));
    await waitFor(() => expect(document.activeElement.textContent).toMatch(/See all files/));
  });

  it('keeps the usage strip when the files fail to load', async () => {
    request.mockImplementation(async (config) => {
      if (config.url.includes('userspace/files/')) throw new Error('Offline');
      return respond(config);
    });
    show();
    expect(await screen.findByRole('heading', { name: 'Your files couldn’t load' })).toBeTruthy();
    expect((await strip()).textContent).toMatch(/4 of 5 left/);
    expect(screen.queryByRole('region', { name: 'Where your storage goes' })).toBeNull();
  });
});

describe('the account card', () => {
  const cardAround = (element) => element.closest('.rounded-xl.bg-card.ring-1');

  it('stacks usage above the storage breakdown in one card, apart from the files', async () => {
    show();
    const files = await screen.findByRole('region', { name: 'Continue studying' });
    const usage = await strip();
    const space = screen.getByRole('region', { name: 'Where your storage goes' });
    const card = cardAround(usage);
    expect(card).toBeTruthy();
    expect(card).not.toBe(usage);
    expect(cardAround(space)).toBe(card);
    expect([...card.children]).toEqual([usage, space]);
    expect(usage.compareDocumentPosition(space) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(card.contains(files)).toBe(false);
    expect(files.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('keeps the usage error and the storage breakdown in the same card, without a card inside it', async () => {
    fetchMyPlan.mockRejectedValue(new Error('Offline'));
    request.mockImplementation(async (config) => {
      if (config.url.includes('storage-info')) throw new Error('Offline');
      return respond(config);
    });
    show();
    const alert = (await screen.findByRole('heading', { name: 'Your usage couldn’t load' })).closest('[role="alert"]');
    const space = await screen.findByRole('region', { name: 'Where your storage goes' });
    const card = cardAround(alert);
    expect(card).toBeTruthy();
    expect(card).not.toBe(alert);
    expect([...card.children]).toEqual([alert, space]);
    expect(alert.classList.contains('ring-1')).toBe(false);
    expect(await screen.findByRole('article', { name: 'Cells' })).toBeTruthy();
  });
});

describe('an empty library', () => {
  beforeEach(() => {
    library = { folders: [], files: [] };
  });

  it('shows the checklist and nothing else', async () => {
    show();
    const setup = await screen.findByRole('region', { name: /Keep your first study PDF/ });
    expect(screen.queryByRole('region', { name: 'Continue studying' })).toBeNull();
    expect(screen.queryByRole('region', { name: /plan$|Usage/ })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Where your storage goes' })).toBeNull();
    expect(within(setup).getAllByRole('listitem')).toHaveLength(3);
    expect(screen.queryByRole('button', { name: 'Upload PDF' })).toBeNull();
  });

  it('opens one step at a time, starting with the extension', async () => {
    const user = userEvent.setup();
    show();
    const setup = await screen.findByRole('region', { name: /Keep your first study PDF/ });
    const current = () => setup.querySelectorAll('[aria-current="step"]');
    expect(current()).toHaveLength(1);
    expect(current()[0].textContent).toMatch(/Install the extension/);
    const store = within(setup).getByRole('link', { name: /Get the extension/ });
    expect(store.getAttribute('href')).toBe(
      `${STORE_URL}?utm_source=app.clipinsights.org&utm_medium=app&utm_campaign=dashboard-checklist`
    );
    expect(within(setup).getByRole('button', { name: /Copy link|Share link/ })).toBeTruthy();
    expect(within(setup).queryByRole('button', { name: 'Upload a PDF' })).toBeNull();

    await user.click(within(setup).getByRole('button', { name: 'I already have it' }));
    expect(current()).toHaveLength(1);
    expect(current()[0].textContent).toMatch(/Export a PDF from a video.*five days/);
    expect(within(setup).getByRole('link', { name: /How to export a PDF/ })).toBeTruthy();

    await user.click(within(setup).getByRole('button', { name: 'I have a PDF' }));
    expect(current()[0].textContent).toMatch(/Upload the PDF here/);
    expect(within(setup).getByRole('button', { name: 'Upload a PDF' })).toBeTruthy();
    expect(within(setup).queryByRole('link', { name: /Get the extension/ })).toBeNull();
  });
});

describe('usage strip', () => {
  it('shows the plan, storage and both AI allowances while collapsed', async () => {
    show();
    const usage = await strip();
    await waitFor(() => expect(usage.textContent).toMatch(/40 of 100 MB/));
    expect(usage.textContent).toMatch(/4 of 5 left/);
    expect(usage.textContent).toMatch(/20 of 20 left/);
    expect(within(usage).getByRole('button', { name: 'Details' }).getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('table')).toBeNull();
    expect(warnings(usage)).toEqual([]);
  });

  it('warns at 80% used, with the reset time, while collapsed', async () => {
    fetchMyPlan.mockResolvedValue(myPlan({ summary: { used: 4, limit: 5, remaining: 1, resets_at: RESET } }));
    show();
    const usage = await strip();
    expect(warnings(usage)).toHaveLength(1);
    expect(warnings(usage)[0]).toMatch(/^Summaries running low · next back \d{1,2}:40/);
    expect(within(usage).getByRole('button', { name: 'Details' }).getAttribute('aria-expanded')).toBe('false');
  });

  it('names a used-up allowance and when it is back', async () => {
    fetchMyPlan.mockResolvedValue(myPlan({ summary: { used: 5, limit: 5, remaining: 0, resets_at: RESET } }));
    show();
    expect(warnings(await strip())[0]).toMatch(/^Summaries used up · back \d{1,2}:40/);
  });

  it('warns about storage at 80%', async () => {
    usedMb = 95;
    show();
    const usage = await strip();
    await waitFor(() => expect(warnings(usage)).toEqual(['Storage running low · 5 MB free']));
  });

  it('does not warn below 80%', async () => {
    usedMb = 79;
    show();
    const usage = await strip();
    await waitFor(() => expect(usage.textContent).toMatch(/79 of 100 MB/));
    expect(warnings(usage)).toEqual([]);
  });

  it('offers a quiet upgrade link on the Free plan', async () => {
    show();
    expect((await within(await strip()).findByRole('link', { name: 'Upgrade to Pro' })).getAttribute('href')).toBe(
      '/pricing'
    );
  });

  it('has no upgrade link on a paid plan with room to spare', async () => {
    fetchMyPlan.mockResolvedValue(myPlan({ plan: { name: 'Pro', slug: 'pro' } }));
    show();
    const usage = await strip('Pro plan');
    await waitFor(() => expect(usage.textContent).toMatch(/40 of 100 MB/));
    expect(within(usage).queryByRole('link')).toBeNull();
  });

  it('offers the next plan up on a paid plan that is running low', async () => {
    fetchMyPlan.mockResolvedValue(
      myPlan({ plan: { name: 'Pro', slug: 'pro' }, summary: { used: 5, limit: 5, remaining: 0, resets_at: RESET } })
    );
    show();
    expect(await within(await strip('Pro plan')).findByRole('link', { name: 'Upgrade to Premium' })).toBeTruthy();
  });

  it('has no upgrade link on the top plan', async () => {
    fetchMyPlan.mockResolvedValue(
      myPlan({
        plan: { name: 'Premium', slug: 'premium' },
        summary: { used: 5, limit: 5, remaining: 0, resets_at: RESET },
      })
    );
    show();
    const usage = await strip('Premium plan');
    await waitFor(() => expect(within(usage).queryByRole('link')).toBeNull());
  });

  it('reveals the full ledger from the Details disclosure, and hides it again', async () => {
    const user = userEvent.setup();
    usedMb = 95;
    show();
    await openDetails(user);
    const details = within(await strip()).getByRole('button', { name: 'Details' });
    expect(details.getAttribute('aria-expanded')).toBe('true');
    expect(within(await strip()).getByRole('group', { name: 'Last 24 hours' })).toBeTruthy();
    const summaries = await ledgerRow('Summaries');
    expect(summaries.textContent).toMatch(/4 of 5 left/);
    expect(summaries.textContent).toMatch(/1 of 5 used/);
    expect(summaries.textContent).toMatch(/Next one back: \d{1,2}:40/);
    expect(summaries.textContent).toMatch(/25 · 5×/);
    expect((await ledgerRow('AI chat')).textContent).toMatch(/All 20 available/);
    const storage = await ledgerRow('Storage');
    await waitFor(() => expect(storage.textContent).toMatch(/Running low/));
    expect(storage.textContent).toMatch(/Kept until you delete · 5 MB per file/);
    expect(storage.textContent).toMatch(/Doesn’t refill: delete files to free space/);
    expect(storage.textContent).toMatch(/2 GB · 20×/);
    expect(screen.getByRole('columnheader', { name: 'On Pro · $5/mo' })).toBeTruthy();
    await user.click(details);
    expect(details.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('leaves out the next-plan column when the plan list fails', async () => {
    fetchPlans.mockRejectedValue(new Error('Offline'));
    const user = userEvent.setup();
    show();
    await openDetails(user);
    expect((await ledgerRow('Summaries')).textContent).toMatch(/4 of 5 left/);
    expect(screen.queryByRole('columnheader', { name: /On Pro/ })).toBeNull();
    expect(within(await strip()).getByRole('link', { name: 'See plans' })).toBeTruthy();
  });

  it('keeps the notes and storage when usage fails, and retries only the usage', async () => {
    fetchMyPlan.mockRejectedValueOnce(new Error('Offline'));
    const user = userEvent.setup();
    show();
    const usage = await strip('Usage');
    await within(usage).findByText(/AI allowances couldn’t load/);
    expect(await screen.findByRole('article', { name: 'Cells' })).toBeTruthy();
    await waitFor(() => expect(usage.textContent).toMatch(/40 of 100 MB/));
    const storageCalls = () => request.mock.calls.filter(([config]) => config.url.includes('storage-info')).length;
    const before = storageCalls();
    await user.click(within(usage).getByRole('button', { name: /^Try again.*AI allowances$/ }));
    await waitFor(async () => expect((await strip()).textContent).toMatch(/4 of 5 left/));
    expect(fetchMyPlan).toHaveBeenCalledTimes(2);
    expect(storageCalls()).toBe(before);
  });

  it('shows one error with a retry when usage and storage both fail', async () => {
    fetchMyPlan.mockRejectedValue(new Error('Offline'));
    request.mockImplementation(async (config) => {
      if (config.url.includes('storage-info')) throw new Error('Offline');
      return respond(config);
    });
    show();
    expect(await screen.findByRole('heading', { name: 'Your usage couldn’t load' })).toBeTruthy();
    expect(await screen.findByRole('article', { name: 'Cells' })).toBeTruthy();
  });
});
