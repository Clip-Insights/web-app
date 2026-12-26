import { afterEach, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import AccountMenu from './AccountMenu';

let profile;
vi.mock('@/context/useAccountProfile', () => ({ useAccountProfile: () => profile }));
vi.mock('@/context/useAccountUsage', () => ({ useAccountUsage: () => ({ plan: { data: { name: 'Pro' } } }) }));
vi.mock('../../context/useAuth', () => ({ useAuth: () => ({ isAuthenticated: true, logout: vi.fn() }) }));

afterEach(() => {
  document.cookie = 'ci-theme=; path=/; max-age=0';
  localStorage.removeItem('ci-theme');
  document.documentElement.classList.remove('dark');
});

it('the account menu switches the theme and shows the current choice', async () => {
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <AccountMenu />
    </MemoryRouter>
  );
  await user.click(screen.getByRole('button', { name: 'Your account' }));
  expect(screen.getByRole('menuitemradio', { name: 'System' }).getAttribute('aria-checked')).toBe('true');
  await user.click(screen.getByRole('menuitemradio', { name: 'Dark' }));
  expect(document.documentElement.classList.contains('dark')).toBe(true);
  expect(localStorage.getItem('ci-theme')).toBe('dark');
  await user.click(screen.getByRole('button', { name: 'Your account' }));
  expect(screen.getByRole('menuitemradio', { name: 'Dark' }).getAttribute('aria-checked')).toBe('true');
});

it.each([
  ['Amina Learner Khan', 'amina@example.test', 'AL'],
  [null, 'amina.learner@example.test', 'AL'],
  ['Amina', 'learner@example.test', 'A'],
])('shows initials and the account header for %s', async (name, email, initials) => {
  profile = { name, data: { email } };
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <AccountMenu />
    </MemoryRouter>
  );
  const trigger = screen.getByRole('button', { name: 'Your account' });
  expect(trigger.textContent).toBe(initials);
  await user.click(trigger);
  const menu = within(screen.getByRole('menu'));
  expect(menu.getByText(name ?? 'Your account')).toBeTruthy();
  expect(menu.getByText(email).getAttribute('title')).toBe(email);
  expect(menu.getByText('Pro plan')).toBeTruthy();
  expect(menu.getByRole('menuitem', { name: 'Account settings' })).toBeTruthy();
});
