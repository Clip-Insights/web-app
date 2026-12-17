import { afterEach, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import AccountMenu from './AccountMenu';

vi.mock('../../context/useAuth', () => ({ useAuth: () => ({ isAuthenticated: true, logout: vi.fn() }) }));

afterEach(() => {
  document.cookie = 'ci-theme=; path=/; max-age=0';
  localStorage.removeItem('ci-theme');
  document.documentElement.classList.remove('dark');
});

test('the account menu switches the theme and shows the current choice', async () => {
  const user = userEvent.setup();
  render(<MemoryRouter><AccountMenu /></MemoryRouter>);
  await user.click(screen.getByRole('button', { name: 'Your account' }));
  expect(screen.getByRole('menuitemradio', { name: 'System' }).getAttribute('aria-checked')).toBe('true');
  await user.click(screen.getByRole('menuitemradio', { name: 'Dark' }));
  expect(document.documentElement.classList.contains('dark')).toBe(true);
  expect(localStorage.getItem('ci-theme')).toBe('dark');
  await user.click(screen.getByRole('button', { name: 'Your account' }));
  expect(screen.getByRole('menuitemradio', { name: 'Dark' }).getAttribute('aria-checked')).toBe('true');
});
