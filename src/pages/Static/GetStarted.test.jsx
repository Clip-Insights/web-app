import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import GetStarted from './GetStarted';

const auth = { isAuthenticated: true };
let library;
vi.mock('../../context/useAuth', () => ({ useAuth: () => auth }));
vi.mock('../../hooks/useLibrary', () => ({ default: () => library }));

const renderPage = () => render(<MemoryRouter><GetStarted /></MemoryRouter>);
const step = name => screen.getByRole('heading', { name: new RegExp(name) });

beforeEach(() => {
  auth.isAuthenticated = true;
  library = { status: 'ready', files: [], folders: [] };
});

describe('get started', () => {
  it('shows every step with its action for a new account', () => {
    renderPage();
    expect(screen.getByText(/0 of 3 done/)).toBeTruthy();
    expect(screen.getAllByRole('link', { name: /Get the extension|Get the Chrome extension/ }).length).toBe(2);
    expect(screen.getByRole('link', { name: 'Open your files' }).getAttribute('href')).toBe('/files');
    expect(screen.getByRole('link', { name: 'Make a folder' }).getAttribute('href')).toBe('/folders');
  });

  it('ticks the extension and PDF steps once a PDF is saved', () => {
    library = { status: 'ready', files: [{ id: 1 }], folders: [] };
    renderPage();
    expect(screen.getByText(/2 of 3 done/)).toBeTruthy();
    expect(step('Add the extension to Chrome').textContent).toMatch(/\(done\)/);
    expect(step('Save your first PDF here').textContent).toMatch(/\(done\)/);
    expect(step('Give each course a folder').textContent).not.toMatch(/\(done\)/);
    expect(screen.queryByRole('link', { name: /Get the Chrome extension/ })).toBeNull();
  });

  it('says all done when every step is finished', () => {
    library = { status: 'ready', files: [{ id: 1 }], folders: [{ id: 2 }] };
    renderPage();
    expect(screen.getByText(/all done/)).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Make a folder' })).toBeNull();
  });

  it('shows no progress until the library loads', () => {
    library = { status: 'loading', files: [], folders: [] };
    renderPage();
    expect(screen.queryByText(/of 3 done/)).toBeNull();
    expect(screen.queryByRole('link', { name: 'Open your files' })).toBeNull();
  });

  it('invites a signed-out visitor to create an account instead of showing progress', () => {
    auth.isAuthenticated = false;
    library = null;
    renderPage();
    expect(screen.queryByText(/of 3 done/)).toBeNull();
    expect(screen.getByRole('link', { name: 'Create a free account' }).getAttribute('href')).toBe('/signup');
    expect(screen.queryByRole('link', { name: 'Make a folder' })).toBeNull();
  });
});
