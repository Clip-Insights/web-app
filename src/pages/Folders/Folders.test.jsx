import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import Folders from './Folders';
import { LibraryProvider } from '../../context/LibraryContext';

const request = vi.fn();
vi.mock('../../context/useAuth', () => ({ useAuth: () => ({ authRequest: request, isAuthenticated: true }) }));

const chemistry = () => [
  { id: 2, name: 'Chemistry', created_date: '2024-01-02' },
  { id: 4, name: 'Chemistry', created_date: '2024-01-01' },
];
const files = () =>
  [2, 2, 2, 4].map((folder_id, index) => ({
    id: index + 10,
    name: `Notes ${index}.pdf`,
    path: '#',
    size: 1024 * 1024,
    created_date: '2024-02-01',
    folder_id,
  }));
const reply = (config) => ({
  data: config.url.includes('folders/') ? (config.method === 'get' ? chemistry() : { ok: true }) : { files: files() },
});
const calls = (method) => request.mock.calls.map(([config]) => config).filter((config) => config.method === method);
const rowText = (name) => screen.getByRole('link', { name }).closest('tr').textContent;
const folderLinks = (name, options) => screen.getAllByRole('link', { name, ...options });
const show = async () => {
  render(
    <MemoryRouter>
      <LibraryProvider>
        <Folders />
      </LibraryProvider>
    </MemoryRouter>
  );
  await screen.findAllByRole('link', { name: 'Chemistry' });
};
const openDelete = async (user, index = 1) => {
  await user.click(screen.getAllByRole('button', { name: 'Actions for Chemistry' })[index]);
  await user.click(screen.getByRole('menuitem', { name: 'Delete' }));
  return screen.findByRole('dialog', { name: 'Delete folder?' });
};

beforeEach(() => {
  vi.resetAllMocks();
  request.mockImplementation(async (config) => reply(config));
});

describe('folders with the same name', () => {
  it('deletes only the folder whose row was used', async () => {
    const user = userEvent.setup();
    await show();
    const dialog = await openDelete(user);
    await user.click(within(dialog).getByRole('button', { name: 'Delete folder' }));
    await waitFor(() => expect(folderLinks('Chemistry')).toHaveLength(1));
    expect(calls('delete').map((config) => config.data)).toEqual([{ folder_id: 4 }]);
    expect(rowText('Chemistry')).toMatch(/^Chemistry3/);
  });

  it('renames only the folder whose row was used', async () => {
    const user = userEvent.setup();
    await show();
    await user.click(screen.getAllByRole('button', { name: 'Actions for Chemistry' })[1]);
    await user.click(screen.getByRole('menuitem', { name: 'Rename' }));
    const input = await screen.findByLabelText('Folder name');
    await user.clear(input);
    await user.type(input, 'Organic chemistry');
    await user.click(screen.getByRole('button', { name: 'Save name' }));
    await screen.findByRole('link', { name: 'Organic chemistry' });
    expect(calls('patch').map((config) => config.data)).toEqual([{ folder_id: 4, new_name: 'Organic chemistry' }]);
    expect(rowText('Organic chemistry')).toMatch(/^Organic chemistry1/);
    expect(rowText('Chemistry')).toMatch(/^Chemistry3/);
  });
});

describe('naming a new folder', () => {
  it('explains that the name is taken, then accepts another one', async () => {
    const user = userEvent.setup();
    await show();
    request.mockImplementation(async (config) =>
      config.method === 'post' ? { data: { id: 9, name: config.data.name, created_date: '2024-03-01' } } : reply(config)
    );
    await user.click(screen.getByRole('button', { name: 'New folder' }));
    const input = await screen.findByLabelText('Folder name');
    await user.type(input, '  chemistry ');
    await user.click(screen.getByRole('button', { name: 'Create folder' }));
    expect((await screen.findByRole('alert')).textContent).toBe(
      'You already have a folder called “Chemistry”. Choose another name.'
    );
    expect(calls('post')).toHaveLength(0);
    await user.type(input, 'lab');
    expect(screen.queryByRole('alert')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Create folder' }));
    await screen.findByRole('link', { name: 'chemistry lab' });
    expect(calls('post').map((config) => config.data)).toEqual([{ name: 'chemistry lab' }]);
  });
});

describe('folder delete confirmation', () => {
  it('names the folder and its file count, and Cancel or Escape sends nothing', async () => {
    const user = userEvent.setup();
    await show();
    let dialog = await openDelete(user, 0);
    expect(dialog.textContent).toMatch(/“Chemistry” and the 3 files in it/);
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getAllByRole('button', { name: 'Actions for Chemistry' })[0])
    );
    dialog = await openDelete(user, 0);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(calls('delete')).toHaveLength(0);
    expect(folderLinks('Chemistry')).toHaveLength(2);
  });

  it('sends exactly one DELETE and shows progress while it runs', async () => {
    let finish;
    request.mockImplementation((config) =>
      config.method === 'delete'
        ? new Promise((resolve) => {
            finish = () => resolve({ data: { ok: true } });
          })
        : Promise.resolve(reply(config))
    );
    const user = userEvent.setup();
    await show();
    const dialog = await openDelete(user);
    const confirm = within(dialog).getByRole('button', { name: 'Delete folder' });
    await user.dblClick(confirm);
    expect(confirm.textContent).toBe('Deleting…');
    expect(confirm.disabled).toBe(true);
    expect(within(dialog).getByRole('button', { name: 'Cancel' }).disabled).toBe(true);
    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBeTruthy();
    finish();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(calls('delete')).toHaveLength(1);
    expect(folderLinks('Chemistry')).toHaveLength(1);
  });

  it('keeps the folder and reloads its files when only some of them were deleted', async () => {
    let left = files();
    request.mockImplementation(async (config) => {
      if (config.method === 'delete') {
        left = left.filter((file) => file.id !== 10);
        return { status: 207, data: { success: false, files_deleted: 1, files_remaining: 2 } };
      }
      return config.url.includes('folders/') ? reply(config) : { data: { files: left } };
    });
    const user = userEvent.setup();
    await show();
    const dialog = await openDelete(user, 0);
    await user.click(within(dialog).getByRole('button', { name: 'Delete folder' }));
    expect((await within(dialog).findByRole('alert')).textContent).toMatch(/couldn’t be deleted/);
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.getAllByRole('link', { name: 'Chemistry' })).toHaveLength(2);
    await waitFor(() =>
      expect(screen.getAllByRole('link', { name: 'Chemistry' })[0].closest('tr').textContent).toMatch(/2 files/)
    );
  });

  it('keeps the dialog open with an error when the delete fails', async () => {
    request.mockImplementation(async (config) => {
      if (config.method === 'delete') throw new Error('Network Error');
      return reply(config);
    });
    const user = userEvent.setup();
    await show();
    const dialog = await openDelete(user);
    await user.click(within(dialog).getByRole('button', { name: 'Delete folder' }));
    expect((await within(dialog).findByRole('alert')).textContent).toMatch(/couldn’t be deleted/);
    expect(within(dialog).getByRole('button', { name: 'Delete folder' }).disabled).toBe(false);
    expect(folderLinks('Chemistry', { hidden: true })).toHaveLength(2);
  });
});

describe('folders table', () => {
  it('links each folder to its files and shows its share of the space', async () => {
    await show();
    const [first, second] = folderLinks('Chemistry');
    expect(first.getAttribute('href')).toBe('/files/2');
    expect(second.getAttribute('href')).toBe('/files/4');
    expect(first.closest('tr').textContent).toMatch(/75%/);
    expect(second.closest('tr').textContent).toMatch(/25%/);
    expect(screen.queryByRole('link', { name: 'Not in a folder' })).toBeNull();
  });

  it('counts files that are not in a folder, in their own row and in every share', async () => {
    const loose = {
      id: 99,
      name: 'Loose.pdf',
      path: '#',
      size: 4 * 1024 * 1024,
      created_date: '2024-02-01',
      folder_id: null,
    };
    request.mockImplementation(async (config) =>
      config.url.includes('folders/') ? reply(config) : { data: { files: [...files(), loose] } }
    );
    await show();
    const [first, second] = folderLinks('Chemistry');
    expect(first.closest('tr').textContent).toMatch(/38%/);
    expect(second.closest('tr').textContent).toMatch(/13%/);
    const unfiled = screen.getByRole('link', { name: 'Not in a folder' });
    expect(unfiled.getAttribute('href')).toBe('/files/unfiled');
    expect(unfiled.closest('tr').textContent).toMatch(/50%/);
  });
});
