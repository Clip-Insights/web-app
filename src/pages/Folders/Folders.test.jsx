import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import Folders from './Folders';

const request = vi.fn();
vi.mock('../../context/useAuth', () => ({ useAuth: () => ({ authRequest: request }) }));

// Two folders share a name; the "Latest" sort puts id 2 first and id 4 second.
const chemistry = () => [
  { id: 2, name: 'Chemistry', items: 3, size: 0, created_date: '2024-01-02' },
  { id: 4, name: 'Chemistry', items: 1, size: 0, created_date: '2024-01-01' },
];
const calls = method => request.mock.calls.map(([config]) => config).filter(config => config.method === method);
const cardText = name => screen.getByRole('heading', { name }).closest('article').textContent;
const show = async () => {
  render(<MemoryRouter><Folders /></MemoryRouter>);
  await screen.findAllByRole('heading', { name: 'Chemistry' });
};
const openDelete = async (user, index = 1) => {
  await user.click(screen.getAllByRole('button', { name: 'Actions for Chemistry' })[index]);
  await user.click(screen.getByRole('menuitem', { name: 'Delete' }));
  return screen.findByRole('dialog', { name: 'Delete folder?' });
};

beforeEach(() => {
  vi.resetAllMocks();
  request.mockImplementation(async config => ({ data: config.method === 'get' ? chemistry() : { ok: true } }));
});

describe('folders with the same name', () => {
  it('deletes only the folder whose card was used', async () => {
    const user = userEvent.setup();
    await show();
    const dialog = await openDelete(user);
    await user.click(within(dialog).getByRole('button', { name: 'Delete folder' }));
    await waitFor(() => expect(screen.getAllByRole('heading', { name: 'Chemistry' })).toHaveLength(1));
    expect(calls('delete').map(config => config.data)).toEqual([{ folder_id: 4 }]);
    expect(cardText('Chemistry')).toMatch(/3 files/);
  });

  it('renames only the folder whose card was used', async () => {
    const user = userEvent.setup();
    await show();
    await user.click(screen.getAllByRole('button', { name: 'Actions for Chemistry' })[1]);
    await user.click(screen.getByRole('menuitem', { name: 'Rename' }));
    const input = await screen.findByLabelText('Folder name');
    await user.clear(input);
    await user.type(input, 'Organic chemistry');
    await user.click(screen.getByRole('button', { name: 'Save name' }));
    await screen.findByRole('heading', { name: 'Organic chemistry' });
    expect(calls('patch').map(config => config.data)).toEqual([{ folder_id: 4, new_name: 'Organic chemistry' }]);
    expect(cardText('Organic chemistry')).toMatch(/1 file\b/);
    expect(cardText('Chemistry')).toMatch(/3 files/);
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
    await waitFor(() => expect(document.activeElement).toBe(screen.getAllByRole('button', { name: 'Actions for Chemistry' })[0]));
    dialog = await openDelete(user, 0);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(calls('delete')).toHaveLength(0);
    expect(screen.getAllByRole('heading', { name: 'Chemistry' })).toHaveLength(2);
  });

  it('sends exactly one DELETE and shows progress while it runs', async () => {
    let finish;
    request.mockImplementation(config => config.method === 'delete'
      ? new Promise(resolve => { finish = () => resolve({ data: { ok: true } }); })
      : Promise.resolve({ data: chemistry() }));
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
    expect(screen.getAllByRole('heading', { name: 'Chemistry' })).toHaveLength(1);
  });

  it('keeps the dialog open with an error when the delete fails', async () => {
    request.mockImplementation(async config => {
      if (config.method === 'delete') throw new Error('Network Error');
      return { data: chemistry() };
    });
    const user = userEvent.setup();
    await show();
    const dialog = await openDelete(user);
    await user.click(within(dialog).getByRole('button', { name: 'Delete folder' }));
    expect((await within(dialog).findByRole('alert')).textContent).toMatch(/couldn’t be deleted/);
    expect(within(dialog).getByRole('button', { name: 'Delete folder' }).disabled).toBe(false);
    expect(screen.getAllByRole('heading', { name: 'Chemistry', hidden: true })).toHaveLength(2);
  });
});
