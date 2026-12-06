import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import MainLayout from './MainLayout';

const logout = vi.fn();
// Stable like the real (useCallback) authRequest. A new function on every render
// re-runs MainLayout's plan effect forever, and that stream of updates starves
// React Router 7's transition-based navigation.
const authRequest = vi.fn();
vi.mock('../context/useAuth', () => ({ useAuth: () => ({ isAuthenticated: true, authRequest, logout }) }));
vi.mock('../services/planService', () => ({ fetchMyPlan: vi.fn().mockResolvedValue({ plan: { name: 'Free' } }) }));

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

describe('app shell', () => {
  beforeEach(() => vi.clearAllMocks());

  it('marks the current page in the workspace navigation and shows the plan', async () => {
    renderAt('/files');
    const nav = screen.getByRole('navigation', { name: 'Workspace navigation' });
    expect(within(nav).getByRole('link', { name: 'Files' }).getAttribute('aria-current')).toBe('page');
    expect(within(nav).getByRole('link', { name: 'Dashboard' }).getAttribute('aria-current')).toBeNull();
    expect(await screen.findByRole('link', { name: 'Free plan' })).toBeTruthy();
  });

  it('signs out from the account menu', async () => {
    const user = userEvent.setup();
    renderAt('/');
    await user.click(screen.getByRole('button', { name: 'Your account' }));
    expect(screen.getByRole('menuitem', { name: 'Account settings' }).getAttribute('href')).toBe('/settings');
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
      renderAt('/');
      expect(screen.queryByRole('dialog')).toBeNull();
      await user.click(screen.getByRole('button', { name: 'Open navigation' }));
      const dialog = screen.getByRole('dialog', { name: 'Workspace' });
      await user.click(within(dialog).getByRole('link', { name: 'Folders' }));
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });
});
