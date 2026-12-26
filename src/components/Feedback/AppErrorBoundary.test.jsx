import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import AppErrorBoundary from './AppErrorBoundary';
import PageNotFound from '../../pages/Static/PageNotFound';
const auth = { isAuthenticated: true };
vi.mock('../../context/useAuth', () => ({ useAuth: () => auth }));
function BrokenPage() {
  throw new Error('Internal technical details');
}
describe('application recovery', () => {
  it('shows recovery actions without exposing technical error details', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      render(
        <AppErrorBoundary>
          <BrokenPage />
        </AppErrorBoundary>
      );
      expect(screen.getByRole('heading', { name: 'A page came loose.' })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Reload' })).toBeTruthy();
      expect(screen.queryByText('Internal technical details')).toBeNull();
    } finally {
      error.mockRestore();
    }
  });
  it('offers a signed-in learner the dashboard and their files from a missing page', () => {
    auth.isAuthenticated = true;
    render(
      <MemoryRouter>
        <PageNotFound />
      </MemoryRouter>
    );
    expect(screen.getByRole('heading', { name: 'Lost the thread?' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Go to dashboard' }).getAttribute('href')).toBe('/');
    expect(screen.getByRole('link', { name: 'Open your files' }).getAttribute('href')).toBe('/files');
    expect(screen.getByRole('link', { name: 'Contact support' })).toBeTruthy();
  });
  it('sends a signed-out visitor from a missing page to sign in', () => {
    auth.isAuthenticated = false;
    render(
      <MemoryRouter>
        <PageNotFound />
      </MemoryRouter>
    );
    expect(screen.getByRole('link', { name: 'Go to sign in' }).getAttribute('href')).toBe('/login');
    expect(screen.queryByRole('link', { name: 'Open your files' })).toBeNull();
  });
});
