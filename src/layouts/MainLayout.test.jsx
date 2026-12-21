import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import MainLayout from './MainLayout';
// Preload the chunk MainLayout imports lazily. Otherwise the first render has to wait
// for Vite to transform the whole workspace inside waitFor's 1 s, which times out on a
// busy machine. A static import does that work while the file is collected, untimed.
import './Workspace';

const logout = vi.fn();
// Stable like the real (useCallback) authRequest. A new function on every render
// re-runs MainLayout's plan effect forever, and that stream of updates starves
// React Router 7's transition-based navigation.
const authRequest = vi.fn();
const auth = { isAuthenticated: true };
vi.mock('../context/useAuth', () => ({ useAuth: () => ({ isAuthenticated: auth.isAuthenticated, authRequest, logout }) }));
vi.mock('../services/planService', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchMyPlan: vi.fn().mockResolvedValue({
    plan: { name: 'Free', slug: 'free' },
    usage: { summary: { used: 5, limit: 5, remaining: 0, resets_at: '2030-01-01T15:40:00Z' }, chat: { used: 1, limit: 10, remaining: 9, resets_at: null } },
  }),
}));

const MB = 1024 * 1024;
const library = {
  'userspace/folders/': [{ id: 2, name: 'Physics', created_date: '2026-01-02' }, { id: 4, name: 'Biology', created_date: '2026-01-01' }],
  'userspace/files/': { files: [{ id: 10, name: 'a.pdf', size: MB, folder_id: 2 }, { id: 11, name: 'b.pdf', size: MB, folder_id: 2 }, { id: 12, name: 'c.pdf', size: MB, folder_id: null }] },
  'userspace/storage-info/': { message: 'success', allowed_space: 100 * MB, used_space: 3 * MB },
};
const respond = async (config) => {
  if (config.method !== 'get') return { data: { ok: true } };
  const key = Object.keys(library).find(path => config.url.includes(path));
  return { data: key ? library[key] : {} };
};

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<MainLayout />}>
          <Route path="*" element={<p>Page body</p>} />
        </Route>
        <Route path="/login" element={<p>Login page</p>} />
      </Routes>
    </MemoryRouter>
  );
}

// The signed-in shell is its own chunk: wait for it to replace the loading screen.
async function renderWorkspace(path) {
  const view = renderAt(path);
  await waitFor(() => expect(screen.queryByRole('status', { name: 'Opening your workspace' })).toBeNull(), { timeout: 3000 });
  return view;
}

describe('app shell', () => {
  beforeEach(() => { vi.clearAllMocks(); authRequest.mockImplementation(respond); });

  it('marks the current page in the workspace navigation and shows the plan', async () => {
    await renderWorkspace('/files');
    const nav = screen.getByRole('navigation', { name: 'Workspace navigation' });
    expect(within(nav).getByRole('link', { name: /^All files/ }).getAttribute('aria-current')).toBe('page');
    expect(within(nav).getByRole('link', { name: 'Dashboard' }).getAttribute('aria-current')).toBeNull();
    expect(await screen.findByRole('link', { name: 'Free plan' })).toBeTruthy();
    expect(await screen.findByRole('link', { name: 'Upgrade' })).toBeTruthy();
  });

  it('places a Skip to content link first in tab order and moves focus to main content', async () => {
    const user = userEvent.setup();
    await renderWorkspace('/files');
    await user.tab();
    const skip = screen.getByRole('link', { name: 'Skip to content' });
    expect(document.activeElement).toBe(skip);
    expect(skip.getAttribute('href')).toBe('#main-content');
    expect(skip.className).toContain('sr-only');
    expect(skip.className).toContain('focus:not-sr-only');
    await user.keyboard('{Enter}');
    const main = screen.getByRole('main');
    expect(main.id).toBe('main-content');
    expect(main.tabIndex).toBe(-1);
    expect(document.activeElement).toBe(main);
  });

  it('lists folders A to Z with counts from the files, and files not in a folder', async () => {
    await renderWorkspace('/files/2');
    const nav = screen.getByRole('navigation', { name: 'Workspace navigation' });
    await within(nav).findByRole('link', { name: 'Physics 2' });
    const folders = within(nav).getAllByRole('link').map(link => link.textContent).filter(text => /Physics|Biology|Not in/.test(text));
    expect(folders).toEqual(['Biology0', 'Physics2', 'Not in a folder1']);
    expect(within(nav).getByRole('link', { name: 'Physics 2' }).getAttribute('aria-current')).toBe('page');
    expect(within(nav).getByRole('link', { name: /^All files/ }).getAttribute('aria-current')).toBeNull();
    expect(within(nav).getByRole('link', { name: 'Folders' }).getAttribute('href')).toBe('/folders');
  });

  it('summarizes the most constrained allowance without repeating the meters', async () => {
    await renderWorkspace('/');
    const allowances = await screen.findByRole('region', { name: 'Allowances' });
    await within(allowances).findByText('0 of 5 summaries left');
    expect(allowances.textContent).toContain('Free');
    expect(allowances.querySelector('[data-slot="allowance-meter"]')).toBeNull();
  });

  it('moves files dropped on a sidebar folder', async () => {
    await renderWorkspace('/files');
    const nav = screen.getByRole('navigation', { name: 'Workspace navigation' });
    const target = (await within(nav).findByRole('link', { name: 'Biology 0' })).closest('li');
    const dataTransfer = { types: ['application/x-clip-files'], getData: () => JSON.stringify([12]) };
    fireEvent.dragOver(target, { dataTransfer });
    fireEvent.drop(target, { dataTransfer });
    await waitFor(() => expect(authRequest).toHaveBeenCalledWith(expect.objectContaining({ method: 'patch', data: { file_id: 12, folder_id: 4 } })));
    await within(nav).findByRole('link', { name: 'Biology 1' });
    expect(within(nav).queryByRole('link', { name: /Not in a folder/ })).toBeNull();
  });

  it('creates a folder from the sidebar and opens it', async () => {
    const user = userEvent.setup();
    authRequest.mockImplementation(async (config) => (config.method === 'post' ? { data: { id: 9, name: 'Maths', created_date: '2026-02-01' } } : respond(config)));
    await renderWorkspace('/');
    await user.click(await screen.findByRole('button', { name: 'New folder' }));
    await user.type(screen.getByLabelText('Folder name'), 'Maths');
    await user.click(screen.getByRole('button', { name: 'Create folder' }));
    const nav = screen.getByRole('navigation', { name: 'Workspace navigation' });
    // The folder appears in the list before the route transition completes.
    expect(await within(nav).findByRole('link', { name: 'Maths 0', current: 'page' })).toBeTruthy();
  });

  it('opens search from the header and with Ctrl+K, and closes it with Escape', async () => {
    const user = userEvent.setup();
    await renderWorkspace('/');
    await user.click(screen.getByRole('button', { name: /Search files, folders and actions/ }));
    expect(screen.getByRole('dialog', { name: 'Search' })).toBeTruthy();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Search' })).toBeNull());
    await user.keyboard('{Control>}k{/Control}');
    expect(screen.getByRole('dialog', { name: 'Search' })).toBeTruthy();
    await user.keyboard('{Control>}k{/Control}');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Search' })).toBeNull());
  });

  describe('desktop sidebar toggle', () => {
    afterEach(() => { document.cookie = 'sidebar_state=; path=/; max-age=0'; });

    it('collapses and expands the sidebar, and takes it out of the tab order while collapsed', async () => {
      const user = userEvent.setup();
      await renderWorkspace('/');
      const toggle = screen.getByRole('button', { name: 'Collapse sidebar' });
      expect(toggle.getAttribute('aria-expanded')).toBe('true');
      const sidebar = screen.getByRole('complementary', { name: 'Workspace' });
      expect(sidebar.dataset.state).toBe('expanded');
      await user.click(toggle);
      expect(toggle.getAttribute('aria-label')).toBe('Expand sidebar');
      expect(toggle.getAttribute('aria-expanded')).toBe('false');
      expect(sidebar.dataset.state).toBe('collapsed');
      expect(sidebar.querySelector('[data-slot="sidebar-container"]').hasAttribute('inert')).toBe(true);
      await user.click(toggle);
      expect(toggle.getAttribute('aria-expanded')).toBe('true');
      expect(sidebar.querySelector('[data-slot="sidebar-container"]').hasAttribute('inert')).toBe(false);
    });

    it('keeps the keyboard shortcut', async () => {
      const user = userEvent.setup();
      await renderWorkspace('/');
      await user.keyboard('{Control>}b{/Control}');
      expect(screen.getByRole('button', { name: 'Expand sidebar' }).getAttribute('aria-expanded')).toBe('false');
    });

    it('leaves Ctrl+B alone while the learner is typing', async () => {
      const user = userEvent.setup();
      await renderWorkspace('/');
      const field = document.createElement('input');
      document.body.appendChild(field);
      field.focus();
      await user.keyboard('{Control>}b{/Control}');
      expect(screen.getByRole('button', { name: 'Collapse sidebar' }).getAttribute('aria-expanded')).toBe('true');
      field.remove();
    });

    it('remembers a collapsed sidebar in the shadcn cookie', async () => {
      const user = userEvent.setup();
      const view = await renderWorkspace('/');
      await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
      expect(document.cookie).toContain('sidebar_state=false');
      view.unmount();
      await renderWorkspace('/');
      expect(screen.getByRole('button', { name: 'Expand sidebar' }).getAttribute('aria-expanded')).toBe('false');
    });
  });

  it('offers sign out once, in the account menu', async () => {
    const user = userEvent.setup();
    await renderWorkspace('/');
    // The sidebar footer used to repeat it; only the account menu should offer it now.
    expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Your account' }));
    expect(screen.getByRole('menuitem', { name: 'Account settings' }).getAttribute('href')).toBe('/settings');
    expect(screen.getByRole('menuitem', { name: 'Get started' }).getAttribute('href')).toBe('/get-started');
    await user.click(screen.getByRole('menuitem', { name: 'Sign out' }));
    expect(logout).toHaveBeenCalled();
    expect(await screen.findByText('Login page')).toBeTruthy();
  });

  describe('on a phone', () => {
    const width = window.innerWidth;
    beforeEach(() => { window.innerWidth = 390; });
    afterEach(() => { window.innerWidth = width; });

    it('opens the navigation as a dialog and closes it after a link is chosen', async () => {
      const user = userEvent.setup();
      await renderWorkspace('/');
      expect(screen.queryByRole('dialog')).toBeNull();
      await user.click(screen.getByRole('button', { name: 'Open navigation' }));
      const dialog = screen.getByRole('dialog', { name: 'Workspace' });
      await user.click(within(dialog).getByRole('link', { name: /All files/ }));
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });
});

describe('signed-out visitors on a public page', () => {
  afterEach(() => { auth.isAuthenticated = true; });
  it('see the brand and a way in instead of the workspace sidebar, keeping a chosen plan', () => {
    auth.isAuthenticated = false;
    renderAt('/get-started?plan=pro&billing=annual');
    expect(screen.getByText('Page body')).toBeTruthy();
    expect(screen.queryByRole('link', { name: /All files/ })).toBeNull();
    expect(screen.getByRole('link', { name: 'Sign in' }).getAttribute('href')).toBe('/login?plan=pro&billing=annual');
    expect(screen.getByRole('link', { name: 'Create account' }).getAttribute('href')).toBe('/signup?plan=pro&billing=annual');
  });
});
