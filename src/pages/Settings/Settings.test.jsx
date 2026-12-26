import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import Settings from './Settings';
import { AccountProfileProvider } from '@/context/AccountProfileContext';
import { fetchProfile, requestPasswordReset, updateProfileName } from '../../services/accountService';

const auth = { authRequest: vi.fn(), logout: vi.fn() };
let account;
vi.mock('../../context/useAuth', () => ({ useAuth: () => auth }));
vi.mock('../../context/useAccountUsage', () => ({ useAccountUsage: () => account }));
vi.mock('../../services/accountService', () => ({
  fetchProfile: vi.fn(),
  requestPasswordReset: vi.fn(),
  updateProfileName: vi.fn(),
}));
vi.mock('../../services/planService', () => ({ formatStorage: (value) => `${value} MB` }));

const freePlan = {
  name: 'Free',
  daily_summaries: 5,
  daily_chat_messages: 20,
  storage_limit_mb: 100,
  max_file_size_mb: 10,
};
const ready = (data) => ({ status: 'ready', data, retry: vi.fn() });

function renderSettings() {
  return render(
    <MemoryRouter initialEntries={['/settings']}>
      <Routes>
        <Route
          path="/settings"
          element={
            <AccountProfileProvider>
              <Settings />
            </AccountProfileProvider>
          }
        />
        <Route path="/login" element={<h1>Sign-in page</h1>} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  account = { plan: ready(freePlan), storage: ready({ used: 43.9, limit: 100 }) };
  fetchProfile.mockResolvedValue({ name: 'Zubair', email: 'learner@example.test' });
});

describe('account settings', () => {
  it('shows the profile, the plan and storage used', async () => {
    renderSettings();
    expect(await screen.findByText('Zubair')).toBeTruthy();
    expect(screen.getByText('5 summaries · 20 chat messages')).toBeTruthy();
    expect(screen.getByText('43.9 MB of 100 MB used')).toBeTruthy();
    expect(screen.getByText('10 MB per PDF')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'See usage' }).getAttribute('href')).toBe('/');
    expect(screen.getByRole('link', { name: 'Compare plans' }).getAttribute('href')).toBe('/pricing');
  });

  it('saves an edited name', async () => {
    updateProfileName.mockResolvedValue({ name: 'Zubair Ahmed', email: 'learner@example.test' });
    renderSettings();
    fireEvent.click(await screen.findByRole('button', { name: 'Edit name' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: '  Zubair Ahmed ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Zubair Ahmed')).toBeTruthy();
    expect(updateProfileName).toHaveBeenCalledWith(auth.authRequest, 'Zubair Ahmed');
    expect(screen.queryByRole('textbox', { name: 'Name' })).toBeNull();
  });

  it('rejects a blank name without saving, and Escape cancels', async () => {
    renderSettings();
    fireEvent.click(await screen.findByRole('button', { name: 'Edit name' }));
    const input = screen.getByRole('textbox', { name: 'Name' });
    fireEvent.change(input, { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByRole('alert').textContent).toBe('Enter a name.');
    expect(updateProfileName).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.getByText('Zubair')).toBeTruthy();
  });

  it('keeps the form open when saving fails', async () => {
    updateProfileName.mockRejectedValue(new Error('offline'));
    renderSettings();
    fireEvent.click(await screen.findByRole('button', { name: 'Edit name' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: 'Zubair Ahmed' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Your name couldn’t be saved. Try again.')).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Name' })).toBeTruthy();
  });

  it('emails a reset link to the signed-in address in one click', async () => {
    requestPasswordReset.mockResolvedValue({});
    renderSettings();
    fireEvent.click(await screen.findByRole('button', { name: 'Email me a link' }));
    expect(await screen.findByText(/Link sent to/)).toBeTruthy();
    expect(requestPasswordReset).toHaveBeenCalledWith('learner@example.test');
  });

  it('says so when the reset link cannot be sent', async () => {
    requestPasswordReset.mockRejectedValue(new Error('offline'));
    renderSettings();
    fireEvent.click(await screen.findByRole('button', { name: 'Email me a link' }));
    expect(await screen.findByText(/couldn’t be sent/)).toBeTruthy();
  });

  it('falls back to the reset page and offers a retry when the profile fails', async () => {
    fetchProfile.mockRejectedValueOnce(new Error('offline'));
    renderSettings();
    expect(await screen.findByText('Your profile couldn’t load.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Reset password' }).getAttribute('href')).toBe('/reset-password');
    expect(screen.getByText('Free')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Zubair')).toBeTruthy();
  });

  it('keeps the profile when plan details fail', async () => {
    account.plan = { status: 'error', data: null, retry: vi.fn() };
    renderSettings();
    expect(await screen.findByText('Zubair')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(account.plan.retry).toHaveBeenCalled();
  });

  it('lists the file list shortcuts', async () => {
    renderSettings();
    await screen.findByText('Zubair');
    expect(screen.getByText('Move to a folder')).toBeTruthy();
    expect(screen.getByText('Upload a PDF')).toBeTruthy();
  });

  it('signs out and goes to the sign-in page', async () => {
    auth.logout.mockResolvedValue();
    renderSettings();
    fireEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
    expect(await screen.findByRole('heading', { name: 'Sign-in page' })).toBeTruthy();
    expect(auth.logout).toHaveBeenCalled();
  });
});

describe('appearance', () => {
  it('saves the chosen theme and applies it', () => {
    renderSettings();
    expect(screen.getByRole('radio', { name: 'System' }).checked).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: 'Dark' }));
    expect(screen.getByRole('radio', { name: 'Dark' }).checked).toBe(true);
    expect(document.cookie).toContain('ci-theme=dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    document.cookie = 'ci-theme=; path=/; max-age=0';
    localStorage.removeItem('ci-theme');
    document.documentElement.classList.remove('dark');
  });
});
