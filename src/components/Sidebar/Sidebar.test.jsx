import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import Sidebar from './Sidebar';
import { SidebarProvider } from '@/components/ui/sidebar';

let library = null;
vi.mock('../../hooks/useLibrary', () => ({ default: () => library }));
vi.mock('../../context/useAccountUsage', () => ({ useAccountUsage: () => null }));

const folders = [
  { id: 7, name: 'Physics', items: 4, size: 10 },
  { id: 8, name: 'Chemistry', items: 0, size: 0 },
];
const show = () =>
  render(
    <MemoryRouter>
      <SidebarProvider open onOpenChange={() => {}}>
        <Sidebar />
      </SidebarProvider>
    </MemoryRouter>
  );
beforeEach(() => {
  library = {
    status: 'ready',
    files: [],
    folders,
    foldersError: false,
    unfiledCount: 0,
    retry: vi.fn(),
    createFolder: vi.fn(),
    move: vi.fn(),
  };
});

describe('sidebar folder list', () => {
  it('keeps listing folders, without counts, when only the files request failed', () => {
    library = {
      ...library,
      status: 'error',
      folders: folders.map((folder) => ({ ...folder, items: null, size: null })),
    };
    show();
    const nav = screen.getByRole('navigation', { name: 'Workspace navigation' });
    expect(screen.queryByText(/Folders couldn’t load/)).toBeNull();
    const physics = within(nav).getByRole('link', { name: 'Physics' });
    expect(physics.textContent).toBe('Physics');
    expect(within(nav).getByRole('link', { name: 'Chemistry' }).textContent).toBe('Chemistry');
  });

  it('shows the folder error with a retry only when the folders request failed', () => {
    library = { ...library, status: 'error', foldersError: true, folders: [] };
    show();
    expect(screen.getByText(/Folders couldn’t load/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(library.retry).toHaveBeenCalledTimes(1);
  });

  it('shows counts, including a real zero, when the files loaded', () => {
    show();
    expect(screen.getByRole('link', { name: /Physics/ }).textContent).toBe('Physics4');
    expect(screen.getByRole('link', { name: /Chemistry/ }).textContent).toBe('Chemistry0');
  });
});

describe('sidebar folders item', () => {
  it('is a navigation item with an icon, marked as current on /folders', () => {
    render(
      <MemoryRouter initialEntries={['/folders']}>
        <SidebarProvider open onOpenChange={() => {}}>
          <Sidebar />
        </SidebarProvider>
      </MemoryRouter>
    );
    const link = screen.getByRole('link', { name: 'Folders' });
    expect(link.getAttribute('href')).toBe('/folders');
    expect(link.getAttribute('aria-current')).toBe('page');
    expect(link.querySelector('svg')).toBeTruthy();
    expect(
      link.compareDocumentPosition(screen.getByRole('link', { name: /Physics/ })) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });
});
