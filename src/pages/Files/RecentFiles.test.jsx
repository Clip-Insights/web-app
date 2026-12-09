import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import RecentFiles from './RecentFiles';

const request = vi.fn();
vi.mock('../../context/useAuth', () => ({ useAuth: () => ({ authRequest: request }) }));

const name = 'Linear algebra lecture 4.pdf';
const twins = [1, 2].map(id => ({ id, name, path: '#', size: 1000 }));
const mutations = method => request.mock.calls.map(([config]) => config).filter(config => config.method === method);
const show = () => render(<MemoryRouter><RecentFiles /></MemoryRouter>);

beforeEach(() => {
  vi.resetAllMocks();
  request.mockImplementation(async config => ({ data: config.url.includes('folders/') ? [] : { files: twins } }));
});

describe('recent files that share a name', () => {
  it('renames only the clicked file', async () => {
    const user = userEvent.setup();
    show();
    const menus = await screen.findAllByRole('button', { name: `Actions for ${name}` });
    await user.click(menus[1]);
    await user.click(screen.getByRole('menuitem', { name: 'Rename' }));
    const input = screen.getByLabelText('File name');
    await user.clear(input);
    await user.type(input, 'Lecture 4 notes');
    await user.click(screen.getByRole('button', { name: 'Save name' }));
    await screen.findByRole('button', { name: 'Actions for Lecture 4 notes.pdf' });
    expect(mutations('patch')).toEqual([expect.objectContaining({ data: { file_id: 2, new_name: 'Lecture 4 notes.pdf' } })]);
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows.map(row => row.querySelector('h2').title)).toEqual([name, 'Lecture 4 notes.pdf']);
  });

  it('deletes only the clicked file', async () => {
    const user = userEvent.setup();
    show();
    const menus = await screen.findAllByRole('button', { name: `Actions for ${name}` });
    await user.click(menus[1]);
    await user.click(screen.getByRole('menuitem', { name: 'Delete' }));
    expect(mutations('delete')).toEqual([]);
    await user.click(await screen.findByRole('button', { name: 'Delete file' }));
    await waitFor(() => expect(screen.getAllByRole('button', { name: `Actions for ${name}` })).toHaveLength(1));
    expect(mutations('delete')).toEqual([expect.objectContaining({ data: { file_id: 2 } })]);
  });
});
