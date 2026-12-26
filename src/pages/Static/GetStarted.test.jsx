import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import GetStarted from './GetStarted';

const auth = { isAuthenticated: true };
let library;
vi.mock('../../context/useAuth', () => ({ useAuth: () => auth }));
vi.mock('../../hooks/useLibrary', () => ({ default: () => library }));

const renderPage = () =>
  render(
    <MemoryRouter>
      <GetStarted />
    </MemoryRouter>
  );
const step = (name) => screen.getByRole('heading', { name: new RegExp(name) });

beforeEach(() => {
  auth.isAuthenticated = true;
  library = { status: 'ready', files: [], folders: [] };
});

describe('get started', () => {
  it('shows the three steps to a kept PDF for a new account', () => {
    renderPage();
    expect(screen.getByText(/0 of 3 done/)).toBeTruthy();
    ['Install the extension', 'Capture and export a PDF while you watch', 'Upload the PDF here to keep it'].forEach(
      (name) => expect(step(name)).toBeTruthy()
    );
    expect(screen.getByRole('link', { name: /How to export a PDF/ }).getAttribute('href')).toBe(
      'https://clipinsights.org/guides/notes-and-pdf-export'
    );
    expect(screen.getByRole('link', { name: 'Open your library' }).getAttribute('href')).toBe('/files');
  });

  it('states the five-day limit once and never claims exports arrive by themselves', () => {
    const { container } = renderPage();
    expect(
      container.textContent.match(
        /Notes in the extension stay in your browser for five days\. Export a PDF to keep them\./g
      )
    ).toHaveLength(1);
    expect(container.textContent).not.toMatch(/lands? here/);
  });

  it('offers the desktop handoff beside every store link, for phones', () => {
    renderPage();
    expect(screen.getAllByRole('button', { name: /Copy link|Share link/ })).toHaveLength(2);
    expect(screen.getByText(/Chrome extensions can’t be installed on a phone/)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Open the Chrome Web Store/ })).toBeTruthy();
  });

  it('ticks every step once a PDF is saved and keeps the way to the library', () => {
    library = { status: 'ready', files: [{ id: 1 }], folders: [] };
    renderPage();
    expect(screen.getByText(/all done/)).toBeTruthy();
    expect(step('Install the extension').textContent).toMatch(/\(done\)/);
    expect(screen.queryByRole('link', { name: /Get the Chrome extension/ })).toBeNull();
    expect(screen.getByRole('link', { name: 'Open your library' })).toBeTruthy();
  });

  it('shows no progress until the library loads', () => {
    library = { status: 'loading', files: [], folders: [] };
    renderPage();
    expect(screen.queryByText(/of 3 done/)).toBeNull();
    expect(screen.queryByRole('link', { name: 'Open your library' })).toBeNull();
  });

  it('invites a signed-out visitor to create an account instead of showing progress', () => {
    auth.isAuthenticated = false;
    library = null;
    renderPage();
    expect(screen.queryByText(/of 3 done/)).toBeNull();
    expect(screen.getByRole('link', { name: 'Create a free account' }).getAttribute('href')).toBe('/signup');
    expect(screen.queryByRole('link', { name: 'Open your library' })).toBeNull();
  });
});
