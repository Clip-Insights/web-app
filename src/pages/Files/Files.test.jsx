import { AccountUsageProvider } from '../../context/AccountUsageContext';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router';
import { toast } from 'sonner';
import Files from './Files';
import TitledRoutes from '../../layouts/TitledRoutes';
import { LibraryProvider } from '../../context/LibraryContext';
import Sidebar from '../../components/Sidebar/Sidebar';
import { SidebarProvider } from '@/components/ui/sidebar';
import { fetchMyPlan } from '../../services/planService';
const request = vi.fn();
let userId;
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('../../context/useAuth', () => ({ useAuth: () => ({ authRequest: request, isAuthenticated: true, userId }) }));
vi.mock('../../services/planService', () => ({ fetchMyPlan: vi.fn() }));
vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: {},
  getDocument: () => ({ promise: Promise.reject(new Error('PDF unavailable')), destroy: async () => {} }),
}));
const show = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <LibraryProvider>
        <Routes>
          <Route element={<TitledRoutes />}>
            <Route path="/files/:folder_id?" element={<Files />} />
            <Route path="/folders" element={<h1>Folders destination</h1>} />
          </Route>
        </Routes>
      </LibraryProvider>
    </MemoryRouter>
  );
const realMatchMedia = window.matchMedia;
const wide = () => {
  window.matchMedia = (query) => ({ ...realMatchMedia(query), matches: query === '(min-width: 1024px)' });
};
afterEach(() => {
  window.matchMedia = realMatchMedia;
});
beforeEach(() => {
  vi.resetAllMocks();
  userId = undefined;
  localStorage.clear();
  fetchMyPlan.mockResolvedValue({ plan: { max_file_size_mb: 5 } });
  request.mockImplementation(async (config) => ({ data: config.url.includes('folders/') ? [] : { files: [] } }));
});
describe('library recovery and upload feedback', () => {
  it('distinguishes a missing folder and offers a route back', async () => {
    request.mockImplementation(async (config) => {
      if (config.url.includes('folder-files')) throw { response: { status: 404 } };
      return { data: config.url.includes('userspace/files/') ? { files: [] } : [] };
    });
    show('/files/missing');
    await screen.findByRole('heading', { name: 'This folder isn’t available' });
    fireEvent.click(screen.getByRole('link', { name: 'All folders' }));
    await screen.findByRole('heading', { name: 'Folders destination' });
  });
  it('opens the existing file picker when the launcher sends an upload action', async () => {
    const click = vi.spyOn(HTMLInputElement.prototype, 'click');
    try {
      const { container } = show('/files?action=upload');
      await screen.findByRole('heading', { name: 'Your study PDFs will live here' });
      expect(click).toHaveBeenCalledOnce();
      expect(click.mock.instances[0]).toBe(container.querySelector('input[type=file]'));
    } finally {
      click.mockRestore();
    }
  });
  it('opens the existing new-folder dialog and navigates to the folder it creates', async () => {
    request.mockImplementation(async (config) => ({
      data:
        config.method === 'post' ? { id: 3, name: 'Physics' } : config.url.includes('folders/') ? [] : { files: [] },
    }));
    const user = userEvent.setup();
    show('/files?action=new-folder');
    await user.type(await screen.findByLabelText('Folder name'), 'Physics{Enter}');
    expect(await screen.findByRole('heading', { name: /^Physics/ })).toBeTruthy();
    expect(request).toHaveBeenCalledWith(expect.objectContaining({ method: 'post', data: { name: 'Physics' } }));
  });
  it('names the upload destination during an external drag and clears it on leave', async () => {
    request.mockImplementation(async (config) => ({
      data: config.url.includes('folders/') ? [{ id: 3, name: 'Physics' }] : { files: [] },
    }));
    show('/files/3');
    const heading = await screen.findByRole('heading', { name: /^Physics/ });
    fireEvent.dragOver(heading, { dataTransfer: { types: ['application/x-clip-files'] } });
    expect(screen.queryByText(/Drop PDFs into/)).toBeNull();
    fireEvent.dragOver(heading, { dataTransfer: { types: ['Files'] } });
    expect(screen.getByRole('status').textContent).toBe('Drop PDFs into Physics');
    fireEvent.dragLeave(heading);
    expect(screen.queryByText(/Drop PDFs into/)).toBeNull();
  });

  it('reports the remaining batch and clears the busy state after the last upload', async () => {
    const pending = [];
    request.mockImplementation(async (config) => {
      if (config.method !== 'post') return { data: config.url.includes('folders/') ? [] : { files: [] } };
      return new Promise((resolve) =>
        pending.push(() =>
          resolve({ data: { file: { id: pending.length, name: config.data.get('file').name, path: '#' } } })
        )
      );
    });
    const { container } = show('/files');
    await screen.findByRole('heading', { name: 'Your study PDFs will live here' });
    const files = ['one.pdf', 'two.pdf'].map((name) => new File(['pdf'], name, { type: 'application/pdf' }));
    fireEvent.change(container.querySelector('input[type=file]'), { target: { files } });
    await waitFor(() => expect(pending).toHaveLength(1));
    expect(screen.getByRole('button', { name: 'Uploading · 2 left', busy: true }).disabled).toBe(true);
    pending[0]();
    await waitFor(() => expect(pending).toHaveLength(2));
    expect(screen.getByRole('button', { name: 'Uploading…', busy: true }).disabled).toBe(true);
    pending[1]();
    expect((await screen.findByRole('button', { name: 'Upload PDF', busy: false })).disabled).toBe(false);
    expect(screen.getByRole('link', { name: /^two/ })).toBeTruthy();
  });

  it('rejects an oversized file before uploading using the server plan limit', async () => {
    const { container } = show('/files');
    const file = new File(['pdf'], 'notes.pdf', { type: 'application/pdf' });
    Object.defineProperty(file, 'size', { value: 5 * 1024 * 1024 + 1 });
    fireEvent.change(container.querySelector('input[type=file]'), { target: { files: [file] } });
    expect((await screen.findByRole('alert')).textContent).toMatch(/5 MB per-file limit/);
    expect(request.mock.calls.some(([config]) => config.method === 'post')).toBe(false);
  });
  it('keeps upload failure visible and permits choosing the same file again', async () => {
    request.mockImplementation(async (config) => {
      if (config.method === 'post')
        throw { response: { data: { message: 'Storage is full. Free some space first.' } } };
      return { data: config.url.includes('folders/') ? [] : { files: [] } };
    });
    const { container } = show('/files');
    const input = container.querySelector('input[type=file]');
    fireEvent.change(input, { target: { files: [new File(['pdf'], 'notes.pdf', { type: 'application/pdf' })] } });
    expect((await screen.findByRole('alert')).textContent).toMatch(/Storage is full/);
    expect(input.value).toBe('');
  });

  it('shows a loading state instead of an empty-folder form while retrying folders inside MovePopup', async () => {
    let foldersAttempt = 0;
    let releaseFolders;
    request.mockImplementation(async (config) => {
      if (!config.url.includes('folders/'))
        return {
          data: {
            files: [
              {
                id: 1,
                name: 'notes.pdf',
                path: '#',
                size: 1024,
                created_date: '2026-01-14T00:00:00Z',
                folder_id: null,
              },
            ],
          },
        };
      foldersAttempt += 1;
      if (foldersAttempt === 1) throw new Error('folders down');
      return new Promise((resolve) => {
        releaseFolders = () => resolve({ data: [{ id: 7, name: 'Physics' }] });
      });
    });
    const user = userEvent.setup();
    show('/files');
    await screen.findByRole('link', { name: 'notes' });
    await user.click(screen.getByRole('button', { name: 'Actions for notes.pdf' }));
    await user.click(screen.getByRole('menuitem', { name: 'Move to folder' }));
    const dialog = await screen.findByRole('dialog', { name: 'Move to folder' });
    await user.click(within(dialog).getByRole('button', { name: 'Retry folders' }));
    expect(await within(dialog).findByRole('status', { name: 'Loading folder destinations' })).toBeTruthy();
    expect(within(dialog).queryByText(/No other folders yet/)).toBeNull();
    releaseFolders();
    expect(await within(dialog).findByRole('button', { name: 'Physics' })).toBeTruthy();
  });
});
describe('empty library', () => {
  it('shows one focused empty state without the filter, folder navigation or table', async () => {
    const { container } = show('/files');
    await screen.findByRole('heading', { name: 'Your study PDFs will live here' });
    expect(screen.getAllByRole('button', { name: /^Upload (a )?PDF$/ })).toHaveLength(1);
    expect(screen.queryByLabelText('Filter files by name')).toBeNull();
    expect(screen.queryByRole('navigation', { name: 'Folders' })).toBeNull();
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByRole('button', { name: 'New folder' })).toBeNull();
    expect(container.textContent).toMatch(/stay in your browser for only five days/);
    expect(screen.getByRole('link', { name: /How to export a PDF/ }).getAttribute('href')).toBe(
      'https://clipinsights.org/guides/notes-and-pdf-export'
    );
  });
  it('opens the file picker from the primary action', async () => {
    const { container } = show('/files');
    const click = vi.spyOn(container.querySelector('input[type=file]'), 'click');
    fireEvent.click(await screen.findByRole('button', { name: 'Upload a PDF' }));
    expect(click).toHaveBeenCalledTimes(1);
  });
  it('offers the store on desktop and a link to send to a computer on touch', async () => {
    show('/files');
    const link = await screen.findByRole('link', { name: /Get the extension/ });
    expect(link.getAttribute('href')).toContain('utm_campaign=empty-library');
    expect(link.className).toContain('[@media(hover:none)_and_(pointer:coarse)]:hidden');
    expect(screen.getByRole('button', { name: /Copy link|Share link/ })).toBeTruthy();
    expect(screen.getByText('You can also drop a PDF anywhere on this page.').className).toContain(
      '[@media(hover:none)_and_(pointer:coarse)]:hidden'
    );
  });
  it('accepts a dropped PDF', async () => {
    request.mockImplementation(async (config) =>
      config.method === 'post'
        ? { data: { file: { id: 1, name: 'dropped.pdf', path: '#' } } }
        : { data: config.url.includes('folders/') ? [] : { files: [] } }
    );
    show('/files');
    const heading = await screen.findByRole('heading', { name: 'Your study PDFs will live here' });
    fireEvent.drop(heading, {
      dataTransfer: { types: ['Files'], files: [new File(['pdf'], 'dropped.pdf', { type: 'application/pdf' })] },
    });
    expect(await screen.findByRole('link', { name: /^dropped/ })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Your study PDFs will live here' })).toBeNull();
  });
});
describe('files that share a name', () => {
  const name = 'Linear algebra lecture 4.pdf';
  const twins = [
    { id: 1, name, path: '#', size: 1000, created_date: '2026-02-02T00:00:00Z' },
    { id: 2, name, path: '#', size: 1000, created_date: '2026-01-01T00:00:00Z' },
  ];
  const mutations = (method) =>
    request.mock.calls.map(([config]) => config).filter((config) => config.method === method);
  beforeEach(() => {
    request.mockImplementation(async (config) => ({ data: config.url.includes('folders/') ? [] : { files: twins } }));
  });
  it('renames only the clicked file', async () => {
    const user = userEvent.setup();
    show('/files');
    const menus = await screen.findAllByRole('button', { name: `Actions for ${name}` });
    await user.click(menus[1]);
    await user.click(screen.getByRole('menuitem', { name: 'Rename' }));
    const input = screen.getByLabelText(`New name for ${name}`);
    expect(input.value).toBe('Linear algebra lecture 4');
    await user.clear(input);
    await user.type(input, 'Lecture 4 notes{Enter}');
    await screen.findByRole('button', { name: 'Actions for Lecture 4 notes.pdf' });
    expect(mutations('patch')).toEqual([
      expect.objectContaining({ data: { file_id: 2, new_name: 'Lecture 4 notes.pdf' } }),
    ]);
    expect(screen.getAllByRole('button', { name: `Actions for ${name}` })).toHaveLength(1);
  });
  it('deletes only the clicked file', async () => {
    const user = userEvent.setup();
    show('/files');
    const menus = await screen.findAllByRole('button', { name: `Actions for ${name}` });
    await user.click(menus[1]);
    await user.click(screen.getByRole('menuitem', { name: 'Delete' }));
    expect(screen.getByRole('dialog', { name: 'Delete file?' })).toBeTruthy();
    expect(mutations('delete')).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'Delete file' }));
    await waitFor(() => expect(screen.getAllByRole('button', { name: `Actions for ${name}` })).toHaveLength(1));
    expect(mutations('delete')).toEqual([expect.objectContaining({ data: { file_id: 2 } })]);
    expect(screen.getByLabelText(`Select ${name}`)).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('keeps the file when the delete confirmation is dismissed', async () => {
    const user = userEvent.setup();
    show('/files');
    const menus = await screen.findAllByRole('button', { name: `Actions for ${name}` });
    await user.click(menus[0]);
    await user.click(screen.getByRole('menuitem', { name: 'Delete' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(mutations('delete')).toEqual([]);
    expect(screen.getAllByRole('button', { name: `Actions for ${name}` })).toHaveLength(2);
  });
  it('keeps sidebar counts and storage unchanged on failure and updates both on keyboard retry', async () => {
    const user = userEvent.setup();
    const mb = 1024 * 1024;
    let attempts = 0;
    request.mockImplementation(async (config) => {
      if (config.method === 'delete') {
        if (++attempts === 1) throw new Error('offline');
        return { data: { message: 'success' } };
      }
      if (config.url.includes('storage-info/'))
        return { data: { message: 'success', allowed_space: 10 * mb, used_space: (attempts === 2 ? 9 : 10) * mb } };
      return { data: config.url.includes('folders/') ? [] : { files: twins.map((file) => ({ ...file, size: mb })) } };
    });
    render(
      <MemoryRouter initialEntries={['/files']}>
        <AccountUsageProvider>
          <LibraryProvider>
            <SidebarProvider open onOpenChange={() => {}}>
              <Sidebar />
              <Routes>
                <Route path="/files" element={<Files />} />
              </Routes>
            </SidebarProvider>
          </LibraryProvider>
        </AccountUsageProvider>
      </MemoryRouter>
    );
    const sidebar = within(screen.getByRole('complementary'));
    await sidebar.findByText('Storage full');
    const count = await sidebar.findByRole('link', { name: /All files/ });
    await user.click((await screen.findAllByRole('button', { name: `Actions for ${name}` }))[1]);
    await user.click(screen.getByRole('menuitem', { name: 'Delete' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete file?' });
    const retry = within(dialog).getByRole('button', { name: 'Delete file' });
    await user.click(retry);
    await within(dialog).findByRole('alert');
    expect(count.textContent).toMatch(/All files2/);
    expect(sidebar.getByText('Storage full')).toBeTruthy();
    for (let step = 0; step < 4; step++) {
      await user.tab();
      expect(dialog.contains(document.activeElement)).toBe(true);
      if (document.activeElement === retry) break;
    }
    expect(document.activeElement).toBe(retry);
    await user.keyboard('{Enter}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await sidebar.findByText('1 MB free in storage');
    expect(count.textContent).toMatch(/All files1/);
    expect(screen.getAllByRole('button', { name: `Actions for ${name}` })).toHaveLength(1);
    expect(mutations('delete').map((call) => call.data.file_id)).toEqual([2, 2]);
  });
  it('keeps the confirmation open with a retry when the delete fails', async () => {
    const user = userEvent.setup();
    let fail = true;
    request.mockImplementation(async (config) => {
      if (config.method === 'delete' && fail) throw new Error('offline');
      return { data: config.url.includes('folders/') ? [] : { files: twins } };
    });
    show('/files');
    const menus = await screen.findAllByRole('button', { name: `Actions for ${name}` });
    await user.click(menus[1]);
    await user.click(screen.getByRole('menuitem', { name: 'Delete' }));
    await user.click(screen.getByRole('button', { name: 'Delete file' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete file?' });
    expect((await within(dialog).findByRole('alert')).textContent).toMatch(/couldn’t be deleted/);
    expect(screen.getAllByRole('button', { name: `Actions for ${name}`, hidden: true })).toHaveLength(2);
    fail = false;
    await user.click(within(dialog).getByRole('button', { name: 'Delete file' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getAllByRole('button', { name: `Actions for ${name}` })).toHaveLength(1);
  });
});

describe('one library for files and folders', () => {
  const folders = [
    { id: 7, name: 'Physics', items: 99, size: 0 },
    { id: 8, name: 'Chemistry', items: 0, size: 0 },
  ];
  const files = [
    { id: 1, name: 'Waves.pdf', path: '#a', size: 3 * 1024 * 1024, created_date: '2026-03-03T00:00:00Z', folder_id: 7 },
    {
      id: 2,
      name: 'Atoms.pdf',
      path: '#b',
      size: 1 * 1024 * 1024,
      created_date: '2026-03-02T00:00:00Z',
      folder_id: null,
    },
    { id: 3, name: 'Bonds.pdf', path: '#c', size: 2 * 1024 * 1024, created_date: '2026-03-01T00:00:00Z', folder_id: 8 },
  ];
  const mutations = (method) =>
    request.mock.calls.map(([config]) => config).filter((config) => config.method === method);
  const names = () =>
    screen
      .getAllByRole('row')
      .slice(1)
      .map((row) => row.querySelector('a').textContent);
  beforeEach(() => {
    request.mockImplementation(async (config) => ({ data: config.url.includes('folders/') ? folders : { files } }));
  });

  const openPicker = async (user, current) => {
    await user.click(screen.getByRole('button', { name: `Folder: ${current}` }));
    return screen.findByRole('dialog', { name: 'Choose a folder' });
  };
  it('filters to a folder or to files not in a folder, counting from the files themselves', async () => {
    const user = userEvent.setup();
    const { unmount } = show('/files/7');
    await screen.findByRole('heading', { level: 1, name: /^Physics/ });
    expect(names()).toEqual(['Waves']);
    let picker = await openPicker(user, 'Physics');
    expect(
      within(picker)
        .getByRole('link', { name: /Physics/ })
        .getAttribute('aria-current')
    ).toBe('page');
    expect(within(picker).getByRole('link', { name: /Physics/ }).textContent).toMatch(/Physics1$/);
    expect(document.title).toBe('Physics | Clip Insights');
    await user.click(within(picker).getByRole('link', { name: /Chemistry/ }));
    await screen.findByRole('heading', { level: 1, name: /^Chemistry/ });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(document.title).toBe('Chemistry | Clip Insights');
    picker = await openPicker(user, 'Chemistry');
    await user.click(within(picker).getByRole('link', { name: /All files/ }));
    await screen.findByRole('heading', { level: 1, name: /^All files/ });
    expect(document.title).toBe('Files | Clip Insights');
    unmount();
    show('/files/unfiled');
    await screen.findByRole('heading', { level: 1, name: /^Not in a folder/ });
    expect(names()).toEqual(['Atoms']);
    expect(document.title).toBe('Not in a folder | Clip Insights');
  });

  it('uses the same sort for the compact picker and the table', async () => {
    const user = userEvent.setup();
    show('/files');
    const sort = await screen.findByRole('combobox', { name: 'Sort' });
    expect(names()).toEqual(['Waves', 'Atoms', 'Bonds']);
    await user.selectOptions(sort, 'name');
    expect(names()).toEqual(['Atoms', 'Bonds', 'Waves']);
    expect(screen.getByRole('columnheader', { name: /Name/ }).getAttribute('aria-sort')).toBe('ascending');
    await user.selectOptions(sort, 'size');
    expect(names()).toEqual(['Waves', 'Bonds', 'Atoms']);
  });

  it('shows a folder breadcrumb and exposes the folder actions', async () => {
    const user = userEvent.setup();
    const { container } = show('/files/7');
    const breadcrumb = await screen.findByRole('navigation', { name: 'Breadcrumb' });
    expect(within(breadcrumb).getByRole('link', { name: 'Library' }).getAttribute('href')).toBe('/files');
    expect(await within(breadcrumb).findByText('Physics')).toBeTruthy();
    expect((await screen.findByRole('heading', { level: 1, name: /^Physics/ })).textContent).toMatch(/Physics· 1/);
    const more = screen.getByRole('button', { name: 'More folder actions' });
    await user.click(more);
    const menu = screen.getByRole('menu');
    expect(within(menu).getByRole('menuitem', { name: 'Rename' })).toBeTruthy();
    expect(within(menu).getByRole('menuitem', { name: 'Delete' })).toBeTruthy();
    const chooseFile = vi.spyOn(container.querySelector('input[type=file]'), 'click');
    expect(within(menu).queryByRole('menuitem', { name: 'Upload here' })).toBeNull();
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Upload here' }));
    expect(chooseFile).toHaveBeenCalledTimes(1);
  });

  it('keeps folder navigation available when there are folders but no files', async () => {
    request.mockImplementation(async (config) => ({ data: config.url.includes('folders/') ? folders : { files: [] } }));
    show('/files');
    expect(await screen.findByRole('navigation', { name: 'Folders' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Your study PDFs will live here' })).toBeNull();
  });

  it('lists All files, the folders A to Z with counts, unfiled files and folder management in the picker', async () => {
    const user = userEvent.setup();
    show('/files');
    await screen.findByRole('heading', { level: 1, name: /^All files/ });
    const picker = await openPicker(user, 'All files');
    const links = within(picker).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual([
      'All files3',
      'Chemistry1',
      'Physics1',
      'Not in a folder1',
      'Manage folders',
    ]);
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/files',
      '/files/8',
      '/files/7',
      '/files/unfiled',
      '/folders',
    ]);
    expect(links.filter((link) => link.hasAttribute('aria-current'))).toEqual([links[0]]);
  });

  it('returns focus to the picker button when the picker is dismissed', async () => {
    const user = userEvent.setup();
    show('/files');
    await screen.findByRole('heading', { level: 1, name: /^All files/ });
    const button = screen.getByRole('button', { name: 'Folder: All files' });
    await user.click(button);
    await screen.findByRole('dialog', { name: 'Choose a folder' });
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(button));
  });

  it('keeps the folder switcher to phones and points dragging at the sidebar', async () => {
    show('/files');
    await screen.findByRole('heading', { level: 1, name: /^All files/ });
    expect(screen.getByRole('navigation', { name: 'Folders' }).className).toContain('md:hidden');
    expect(screen.queryByRole('link', { name: /^Chemistry/ })).toBeNull();
    expect(screen.getByText(/drag files onto a folder in the sidebar/)).toBeTruthy();
  });

  it('moves selected files dropped on a sidebar folder and deselects them', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/files']}>
        <LibraryProvider>
          <SidebarProvider open onOpenChange={() => {}}>
            <Sidebar />
            <Routes>
              <Route path="/files" element={<Files />} />
            </Routes>
          </SidebarProvider>
        </LibraryProvider>
      </MemoryRouter>
    );
    await screen.findByRole('heading', { level: 1, name: /^All files/ });
    await user.click(screen.getByLabelText('Select Atoms.pdf'));
    expect(screen.getByText('1 selected')).toBeTruthy();
    const data = {};
    const dataTransfer = {
      types: ['application/x-clip-files'],
      setData: (type, value) => {
        data[type] = value;
      },
      getData: (type) => data[type],
    };
    fireEvent.dragStart(screen.getByLabelText('Select Atoms.pdf').closest('tr'), { dataTransfer });
    fireEvent.drop(within(screen.getByRole('complementary')).getByRole('link', { name: /Chemistry/ }), {
      dataTransfer,
    });
    await waitFor(() =>
      expect(mutations('patch')).toEqual([expect.objectContaining({ data: { file_id: 2, folder_id: 8 } })])
    );
    await waitFor(() => expect(screen.queryByText('1 selected')).toBeNull());
  });

  it('hides the Folder column inside a folder', async () => {
    const { unmount } = show('/files');
    await screen.findByRole('heading', { level: 1, name: /^All files/ });
    expect(screen.getByRole('columnheader', { name: 'Folder' })).toBeTruthy();
    unmount();
    show('/files/7');
    await screen.findByRole('heading', { level: 1, name: /^Physics/ });
    expect(screen.queryByRole('columnheader', { name: 'Folder' })).toBeNull();
    expect(within(screen.getByRole('table')).queryByText(/Physics/)).toBeNull();
  });

  it('shows the row cursor rail only during keyboard navigation, not on initial load or pointer clicks', async () => {
    wide();
    const user = userEvent.setup();
    show('/files');
    await screen.findByRole('heading', { level: 1, name: /^All files/ });
    const rows = () => screen.getAllByRole('row').slice(1);
    expect(rows()[0].getAttribute('data-cursor')).toBeNull();
    await user.click(rows()[1]);
    expect(rows()[1].getAttribute('data-cursor')).toBeNull();
    rows()[0].focus();
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(rows()[1]);
    expect(rows()[1].getAttribute('data-cursor')).toBe('true');
    fireEvent.pointerDown(rows()[0]);
    expect(rows()[1].getAttribute('data-cursor')).toBeNull();
  });

  it('aims row shortcuts at the file whose link has focus, not the previous cursor row', async () => {
    const user = userEvent.setup();
    show('/files');
    await screen.findByRole('heading', { level: 1, name: /^All files/ });
    const second = screen.getAllByRole('row').slice(1)[1];
    const link = within(second).getAllByRole('link')[0];
    link.focus();
    await user.keyboard('{Delete}');
    const dialog = await screen.findByRole('dialog');
    expect(dialog.textContent).toContain(link.textContent.trim());
  });

  it('sorts by a column header and reports the order', async () => {
    const user = userEvent.setup();
    show('/files');
    await screen.findByRole('heading', { level: 1, name: /^All files/ });
    expect(names()).toEqual(['Waves', 'Atoms', 'Bonds']);
    await user.click(screen.getByRole('button', { name: 'Name' }));
    expect(names()).toEqual(['Atoms', 'Bonds', 'Waves']);
    expect(screen.getByRole('columnheader', { name: 'Name' }).getAttribute('aria-sort')).toBe('ascending');
    await user.click(screen.getByRole('button', { name: 'Size' }));
    expect(names()).toEqual(['Waves', 'Bonds', 'Atoms']);
  });

  it('works from the keyboard while focus is in the list', async () => {
    const user = userEvent.setup();
    show('/files');
    await screen.findByRole('heading', { level: 1, name: /^All files/ });
    const rows = screen.getAllByRole('row').slice(1);
    rows[0].focus();
    await user.keyboard('j');
    expect(document.activeElement).toBe(screen.getAllByRole('row')[2]);
    await user.keyboard('x');
    expect(screen.getByText('1 selected')).toBeTruthy();
    await user.keyboard('m');
    const dialog = screen.getByRole('dialog', { name: 'Move to folder' });
    await user.click(within(dialog).getByRole('button', { name: 'Chemistry' }));
    await waitFor(() =>
      expect(mutations('patch')).toEqual([expect.objectContaining({ data: { file_id: 2, folder_id: 8 } })])
    );
    expect(screen.queryByText('1 selected')).toBeNull();
  });

  it('returns focus to the current row when a dialog opened by a shortcut closes', async () => {
    const user = userEvent.setup();
    show('/files');
    await screen.findByRole('heading', { level: 1, name: /^All files/ });
    screen.getAllByRole('row')[1].focus();
    await user.keyboard('j?');
    await screen.findByRole('dialog', { name: 'Keyboard shortcuts' });
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(screen.getAllByRole('row')[2]));
    await user.keyboard('x');
    expect(screen.getByText('1 selected')).toBeTruthy();
  });

  it('ignores shortcuts while typing in the filter', async () => {
    const user = userEvent.setup();
    show('/files');
    await screen.findByRole('heading', { level: 1, name: /^All files/ });
    await user.type(screen.getByLabelText('Filter files by name'), 'xmn');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText(/No file names contain/)).toBeTruthy();
  });

  it('deletes the selected files after confirmation and keeps any that fail selected', async () => {
    request.mockImplementation(async (config) => {
      if (config.method === 'delete' && config.data.file_id === 3) throw new Error('offline');
      return { data: config.url.includes('folders/') ? folders : { files } };
    });
    const user = userEvent.setup();
    show('/files');
    await screen.findByRole('heading', { level: 1, name: /^All files/ });
    await user.click(screen.getByLabelText('Select all files shown'));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await user.click(
      within(screen.getByRole('dialog', { name: 'Delete 3 files?' })).getByRole('button', { name: 'Delete files' })
    );
    await waitFor(() => expect(names()).toEqual(['Bonds']));
    expect(screen.getByText('1 selected')).toBeTruthy();
  });

  it('names the first two files in a bulk delete, counts the rest, and focuses Cancel', async () => {
    const user = userEvent.setup();
    show('/files');
    await screen.findByRole('heading', { level: 1, name: /^All files/ });
    await user.click(screen.getByLabelText('Select all files shown'));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete 3 files?' });
    expect(dialog.textContent).toMatch(/permanently deletes “Waves”, “Atoms” and 1 more from your account/);
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Cancel' }));
  });
});

describe('file preview', () => {
  const folders = [
    { id: 7, name: 'Physics', items: 1, size: 0 },
    { id: 8, name: 'Chemistry', items: 1, size: 0 },
  ];
  const files = [
    {
      id: 1,
      name: 'Waves.pdf',
      path: 'https://files.test/waves.pdf',
      size: 3 * 1024 * 1024,
      created_date: '2026-03-03T00:00:00Z',
      folder_id: 7,
    },
    {
      id: 2,
      name: 'Atoms.pdf',
      path: 'https://files.test/atoms.pdf',
      size: 1 * 1024 * 1024,
      created_date: '2026-03-02T00:00:00Z',
      folder_id: null,
    },
    {
      id: 3,
      name: 'Bonds.pdf',
      path: 'https://files.test/bonds.pdf',
      size: 2 * 1024 * 1024,
      created_date: '2026-03-01T00:00:00Z',
      folder_id: 8,
    },
  ];
  let router;
  function Probe() {
    router = { location: useLocation(), navigate: useNavigate() };
    return null;
  }
  const open = (path = '/files') =>
    render(
      <MemoryRouter initialEntries={[path]}>
        <LibraryProvider>
          <Routes>
            <Route
              path="/files/:folder_id?"
              element={
                <>
                  <Files />
                  <Probe />
                </>
              }
            />
          </Routes>
        </LibraryProvider>
      </MemoryRouter>
    );
  const ready = () => screen.findByRole('heading', { level: 1, name: /^All files/ });
  const rowFor = (id) => document.querySelector(`tr[data-file-id="${id}"]`);
  const frame = () => document.querySelector('iframe');
  const cell = (id) => rowFor(id).querySelectorAll('td')[3];
  const mutations = (method) =>
    request.mock.calls.map(([config]) => config).filter((config) => config.method === method);
  beforeEach(() => {
    router = null;
    request.mockImplementation(async (config) => ({ data: config.url.includes('folders/') ? folders : { files } }));
  });

  describe('on a wide screen', () => {
    beforeEach(wide);

    it('opens beside the table from a row click, with the file in the URL', async () => {
      const user = userEvent.setup();
      open();
      await ready();
      expect(frame()).toBeNull();
      await user.click(cell(2));
      const pane = await screen.findByRole('complementary', { name: 'Atoms' });
      expect((await within(pane).findByTitle('Preview of Atoms.pdf')).getAttribute('src')).toBe(
        'https://files.test/atoms.pdf#view=FitH&navpanes=0'
      );
      expect(pane.textContent).toMatch(/Not in a folder.*Saved Mar 2, 2026.*1\.0 MB/);
      expect(within(pane).getByRole('link', { name: 'Open in new tab' }).getAttribute('href')).toBe(
        'https://files.test/atoms.pdf'
      );
      expect(router.location.search).toBe('?file=2');
      expect(rowFor(2).getAttribute('aria-current')).toBe('true');
      expect(screen.getByRole('table')).toBeTruthy();
    });

    it('opens the file in the app from a plain click on its title, and does not follow the link', async () => {
      open();
      await ready();
      const link = screen.getByRole('link', { name: 'Atoms' });
      expect(link.getAttribute('href')).toBe('https://files.test/atoms.pdf');
      expect(link.getAttribute('target')).toBe('_blank');
      expect(fireEvent.click(link)).toBe(false);
      expect(await screen.findByTitle('Preview of Atoms.pdf')).toBeTruthy();
      expect(router.location.search).toBe('?file=2');
      expect(rowFor(2).getAttribute('aria-current')).toBe('true');
      expect(rowFor(1).getAttribute('aria-current')).toBeNull();
    });

    it.each([{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }])(
      'leaves a modified click on the title to the browser (%o)',
      async (modifier) => {
        open();
        await ready();
        const link = screen.getByRole('link', { name: 'Atoms' });
        let prevented;
        document.addEventListener(
          'click',
          (event) => {
            prevented = event.defaultPrevented;
            event.preventDefault();
          },
          { once: true }
        );
        fireEvent.click(link, modifier);
        expect(prevented).toBe(false);
        expect(frame()).toBeNull();
        expect(router.location.search).toBe('');
      }
    );

    it('has an explicit new-tab link on every row that opens nothing in the app', async () => {
      const user = userEvent.setup();
      open();
      await ready();
      const out = screen.getByRole('link', { name: 'Open Atoms.pdf in a new tab' });
      expect(out.getAttribute('href')).toBe('https://files.test/atoms.pdf');
      expect(out.getAttribute('target')).toBe('_blank');
      expect(out.getAttribute('rel')).toBe('noopener noreferrer');
      out.addEventListener('click', (event) => event.preventDefault());
      await user.click(out);
      expect(frame()).toBeNull();
      expect(router.location.search).toBe('');
    });

    it('opens the cursor file in a new tab with o, but not while typing', async () => {
      const user = userEvent.setup();
      const openTab = vi.spyOn(window, 'open').mockImplementation(() => null);
      open();
      await ready();
      await user.type(screen.getByLabelText('Filter files by name'), 'o');
      expect(openTab).not.toHaveBeenCalled();
      await user.clear(screen.getByLabelText('Filter files by name'));
      act(() => rowFor(2).focus());
      await user.keyboard('o');
      expect(openTab).toHaveBeenCalledWith('https://files.test/atoms.pdf', '_blank', 'noopener');
      expect(frame()).toBeNull();
      openTab.mockRestore();
    });

    it('marks only the open file as the active row', async () => {
      const user = userEvent.setup();
      open('/files?file=1');
      await screen.findByTitle('Preview of Waves.pdf');
      expect(rowFor(1).getAttribute('aria-current')).toBe('true');
      expect(rowFor(1).className).toContain('inset_2px_0_0_var(--primary)');
      expect(rowFor(2).className).not.toContain('inset_2px_0_0_var(--primary)');
      await user.click(cell(3));
      await screen.findByTitle('Preview of Bonds.pdf');
      expect(rowFor(1).getAttribute('aria-current')).toBeNull();
      expect(rowFor(3).getAttribute('aria-current')).toBe('true');
    });

    it('renames the open file from the pane', async () => {
      const user = userEvent.setup();
      open('/files?file=2');
      const pane = await screen.findByRole('complementary', { name: 'Atoms' });
      await user.click(within(pane).getByRole('button', { name: 'Rename' }));
      const input = await screen.findByLabelText('File name');
      expect(input.value).toBe('Atoms');
      await user.clear(input);
      await user.type(input, 'Atomic structure{Enter}');
      await waitFor(() =>
        expect(mutations('patch')).toEqual([
          expect.objectContaining({ data: { file_id: 2, new_name: 'Atomic structure.pdf' } }),
        ])
      );
    });

    it('leaves the checkbox alone', async () => {
      const user = userEvent.setup();
      open();
      await ready();
      await user.click(screen.getByLabelText('Select Atoms.pdf'));
      expect(frame()).toBeNull();
      expect(router.location.search).toBe('');
    });

    it('closes from the close button and returns focus to the row', async () => {
      const user = userEvent.setup();
      open();
      await ready();
      await user.click(cell(2));
      await user.click(await screen.findByRole('button', { name: 'Close preview' }));
      await waitFor(() => expect(frame()).toBeNull());
      expect(router.location.search).toBe('');
      await waitFor(() => expect(document.activeElement).toBe(rowFor(2)));
    });

    it('closes on Escape, before it clears the selection', async () => {
      const user = userEvent.setup();
      open();
      await ready();
      await user.click(screen.getByLabelText('Select Waves.pdf'));
      await user.click(cell(2));
      await screen.findByTitle('Preview of Atoms.pdf');
      act(() => rowFor(2).focus());
      await user.keyboard('{Escape}');
      await waitFor(() => expect(frame()).toBeNull());
      expect(screen.getByText('1 selected')).toBeTruthy();
      await user.keyboard('{Escape}');
      expect(screen.queryByText('1 selected')).toBeNull();
    });

    it.each(['{Enter}', ' '])('opens the focused row with %j', async (key) => {
      const user = userEvent.setup();
      open();
      await ready();
      act(() => rowFor(1).focus());
      await user.keyboard(key);
      expect(await screen.findByTitle('Preview of Waves.pdf')).toBeTruthy();
      expect(screen.queryByText('1 selected')).toBeNull();
    });

    it('follows the selection with arrows and j/k', async () => {
      const user = userEvent.setup();
      open();
      await ready();
      act(() => rowFor(1).focus());
      await user.keyboard('{Enter}');
      await screen.findByTitle('Preview of Waves.pdf');
      await user.keyboard('{ArrowDown}');
      expect((await screen.findByTitle('Preview of Atoms.pdf')).getAttribute('src')).toBe(
        'https://files.test/atoms.pdf#view=FitH&navpanes=0'
      );
      expect(document.activeElement).toBe(rowFor(2));
      await user.keyboard('j');
      expect((await screen.findByTitle('Preview of Bonds.pdf')).getAttribute('src')).toBe(
        'https://files.test/bonds.pdf#view=FitH&navpanes=0'
      );
      await user.keyboard('k');
      await screen.findByTitle('Preview of Atoms.pdf');
      await user.keyboard('{ArrowUp}');
      await screen.findByTitle('Preview of Waves.pdf');
      expect(document.querySelectorAll('iframe')).toHaveLength(1);
    });

    it('does not open anything when arrows move through a closed list', async () => {
      const user = userEvent.setup();
      open();
      await ready();
      act(() => rowFor(1).focus());
      await user.keyboard('{ArrowDown}');
      expect(frame()).toBeNull();
    });

    it('shares pins between the file menu and the preview', async () => {
      userId = 17;
      const user = userEvent.setup();
      open('/files?file=2');
      const pane = await screen.findByRole('complementary', { name: 'Atoms' });
      await user.click(screen.getByRole('button', { name: 'Actions for Atoms.pdf' }));
      await user.click(screen.getByRole('menuitem', { name: 'Pin' }));
      await user.click(within(pane).getByRole('button', { name: 'Unpin file' }));
      await user.click(screen.getByRole('button', { name: 'Actions for Atoms.pdf' }));
      expect(screen.getByRole('menuitem', { name: 'Pin' })).toBeTruthy();
    });

    it('uses the visible sort order for previous and next file', async () => {
      const user = userEvent.setup();
      open('/files?file=2');
      const pane = await screen.findByRole('complementary', { name: 'Atoms' });
      await user.click(within(pane).getByRole('button', { name: 'Previous file' }));
      expect(router.location.search).toBe('?file=1');
      expect(within(pane).getByRole('button', { name: 'Previous file' }).disabled).toBe(true);
      await user.click(within(pane).getByRole('button', { name: 'Next file' }));
      await user.click(within(pane).getByRole('button', { name: 'Next file' }));
      expect(router.location.search).toBe('?file=3');
      expect(within(pane).getByRole('button', { name: 'Next file' }).disabled).toBe(true);
    });

    it('restores the file from ?file= and makes it the current row', async () => {
      open('/files?file=3');
      expect(await screen.findByTitle('Preview of Bonds.pdf')).toBeTruthy();
      await waitFor(() => expect(rowFor(3).tabIndex).toBe(0));
    });

    it('closes a restored preview with Escape before anything is focused', async () => {
      const user = userEvent.setup();
      open('/files?file=3');
      await screen.findByTitle('Preview of Bonds.pdf');
      await user.keyboard('{Escape}');
      await waitFor(() => expect(frame()).toBeNull());
      expect(router.location.search).toBe('');
    });

    it('drops a ?file= that is not in the library', async () => {
      open('/files?file=999');
      await ready();
      await waitFor(() => expect(router.location.search).toBe(''));
      expect(frame()).toBeNull();
    });

    it('closes on Back after several files were looked at, and reopens on Forward', async () => {
      const user = userEvent.setup();
      open();
      await ready();
      await user.click(cell(1));
      await screen.findByTitle('Preview of Waves.pdf');
      await user.click(cell(3));
      await screen.findByTitle('Preview of Bonds.pdf');
      await act(() => router.navigate(-1));
      await waitFor(() => expect(frame()).toBeNull());
      expect(router.location.pathname + router.location.search).toBe('/files');
      await act(() => router.navigate(1));
      expect(await screen.findByTitle('Preview of Bonds.pdf')).toBeTruthy();
    });

    it('shows a skeleton until the frame loads', async () => {
      open('/files?file=1');
      const iframe = await screen.findByTitle('Preview of Waves.pdf');
      expect(screen.getByRole('status', { name: 'Loading preview' })).toBeTruthy();
      fireEvent.load(iframe);
      expect(screen.queryByRole('status', { name: 'Loading preview' })).toBeNull();
      expect(screen.queryByText('Preview isn’t available here.')).toBeNull();
    });

    it('offers a new tab when the frame has not loaded after 8 seconds', async () => {
      const timer = vi.spyOn(window, 'setTimeout');
      try {
        open('/files?file=1');
        const iframe = await screen.findByTitle('Preview of Waves.pdf');
        await waitFor(() => expect(timer).toHaveBeenCalledWith(expect.any(Function), 8000));
        expect(screen.queryByText('Preview isn’t available here.')).toBeNull();
        const [expire] = timer.mock.calls.find(([, delay]) => delay === 8000);
        act(() => expire());
        const message = screen.getByText('Preview isn’t available here.');
        expect(within(message.parentElement).getByRole('link', { name: 'Open in new tab' }).getAttribute('href')).toBe(
          'https://files.test/waves.pdf'
        );
        fireEvent.load(iframe);
        expect(screen.queryByText('Preview isn’t available here.')).toBeNull();
      } finally {
        timer.mockRestore();
      }
    });

    it('moves the file from the pane', async () => {
      const user = userEvent.setup();
      open('/files?file=2');
      const pane = await screen.findByRole('complementary', { name: 'Atoms' });
      await user.click(within(pane).getByRole('button', { name: 'Move to folder' }));
      await user.click(
        within(await screen.findByRole('dialog', { name: 'Move to folder' })).getByRole('button', { name: 'Chemistry' })
      );
      await waitFor(() =>
        expect(mutations('patch')).toEqual([expect.objectContaining({ data: { file_id: 2, folder_id: 8 } })])
      );
    });

    it('deletes the file from the pane after confirmation and closes the pane', async () => {
      const user = userEvent.setup();
      open('/files?file=2');
      const pane = await screen.findByRole('complementary', { name: 'Atoms' });
      await user.click(within(pane).getByRole('button', { name: 'Delete' }));
      expect(mutations('delete')).toEqual([]);
      await user.click(
        within(screen.getByRole('dialog', { name: 'Delete file?' })).getByRole('button', { name: 'Delete file' })
      );
      await waitFor(() => expect(frame()).toBeNull());
      expect(mutations('delete')).toEqual([expect.objectContaining({ data: { file_id: 2 } })]);
      await waitFor(() => expect(router.location.search).toBe(''));
    });

    it('downloads the file under its own name', async () => {
      const user = userEvent.setup();
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, blob: async () => new Blob(['pdf']) }));
      URL.createObjectURL = vi.fn(() => 'blob:test');
      URL.revokeObjectURL = vi.fn();
      const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
        expect(this.download).toBe('Atoms.pdf');
      });
      try {
        open('/files?file=2');
        await user.click(await screen.findByRole('button', { name: 'Download' }));
        await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
        expect(fetch).toHaveBeenCalledWith('https://files.test/atoms.pdf');
      } finally {
        click.mockRestore();
        vi.unstubAllGlobals();
        delete URL.createObjectURL;
        delete URL.revokeObjectURL;
      }
    });

    it('says so when a download fails, and offers a new tab', async () => {
      const user = userEvent.setup();
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
      try {
        open('/files?file=2');
        await user.click(await screen.findByRole('button', { name: 'Download' }));
        await waitFor(() =>
          expect(toast.error).toHaveBeenCalledWith(
            expect.stringMatching(/couldn’t be downloaded/),
            expect.objectContaining({ action: expect.objectContaining({ label: 'Open in new tab' }) })
          )
        );
      } finally {
        vi.unstubAllGlobals();
      }
    });
  });

  describe('below lg', () => {
    it('hides the new-tab header and cells when the table is compact', async () => {
      open();
      await ready();
      const header = await screen.findByRole('columnheader', { name: 'Open in a new tab' });
      const link = screen.getByRole('link', { name: 'Open Atoms.pdf in a new tab' });
      for (const cell of [header, link.closest('td')]) {
        expect(cell.classList.contains('hidden')).toBe(true);
        expect(cell.classList.contains('@lg:table-cell')).toBe(true);
      }
    });

    it('keeps the new-tab link in More when the mobile reader falls back', async () => {
      const user = userEvent.setup();
      open();
      await ready();
      await user.click(cell(2));
      const sheet = await screen.findByRole('dialog', { name: 'Atoms' });
      expect(await screen.findByText('Showing the basic viewer')).toBeTruthy();
      await user.click(within(sheet).getByRole('button', { name: 'More' }));
      const link = screen.getByRole('menuitem', { name: 'Open in new tab' });
      expect(link.getAttribute('href')).toBe('https://files.test/atoms.pdf');
      expect(link.getAttribute('target')).toBe('_blank');
      expect(router.location.search).toBe('?file=2');
    });

    it('opens the details sheet from a plain click on the title', async () => {
      const user = userEvent.setup();
      open();
      await ready();
      await user.click(screen.getByRole('link', { name: 'Atoms' }));
      expect(await screen.findByRole('dialog', { name: 'Atoms' })).toBeTruthy();
      expect(await screen.findByText('Showing the basic viewer')).toBeTruthy();
      expect(router.location.search).toBe('?file=2');
    });

    it('opens the sheet from the row menu', async () => {
      const user = userEvent.setup();
      open();
      await ready();
      await user.click(screen.getByRole('button', { name: 'Actions for Waves.pdf' }));
      await user.click(screen.getByRole('menuitem', { name: 'Details' }));
      expect(await screen.findByRole('dialog', { name: 'Waves' })).toBeTruthy();
      expect(await screen.findByText('Showing the basic viewer')).toBeTruthy();
    });

    it('closes the sheet back to the row', async () => {
      const user = userEvent.setup();
      open();
      await ready();
      act(() => rowFor(3).focus());
      await user.keyboard('{Enter}');
      const sheet = await screen.findByRole('dialog', { name: 'Bonds' });
      await user.click(within(sheet).getByRole('button', { name: 'Close details' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(router.location.search).toBe('');
      await waitFor(() => expect(document.activeElement).toBe(rowFor(3)));
    });

    it('opens from ?file= too, and renames from the sheet', async () => {
      const user = userEvent.setup();
      open('/files?file=2');
      const sheet = await screen.findByRole('dialog', { name: 'Atoms' });
      expect(await screen.findByText('Showing the basic viewer')).toBeTruthy();
      await user.click(within(sheet).getByRole('button', { name: 'More' }));
      await user.click(screen.getByRole('menuitem', { name: 'Rename' }));
      const input = await screen.findByLabelText('File name');
      await user.clear(input);
      await user.type(input, 'Atomic structure{Enter}');
      await waitFor(() =>
        expect(mutations('patch')).toEqual([
          expect.objectContaining({ data: { file_id: 2, new_name: 'Atomic structure.pdf' } }),
        ])
      );
    });
  });
});
