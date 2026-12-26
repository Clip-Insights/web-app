import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import CommandPalette from './CommandPalette';
import { setTheme } from '@/lib/theme';

let library;
const toggleSidebar = vi.fn();
vi.mock('@/components/ui/sidebar', () => ({ useSidebar: () => ({ toggleSidebar }) }));
vi.mock('@/hooks/useTheme', () => ({ useThemePreference: () => 'dark' }));
vi.mock('@/lib/theme', () => ({ setTheme: vi.fn() }));
vi.mock('../../hooks/useLibrary', () => ({ default: () => library }));

const files = Array.from({ length: 7 }, (_, index) => ({
  id: index + 1,
  name: `Lecture ${index + 1}.pdf`,
  path: `https://files.example/${index + 1}.pdf`,
  folder_id: index % 2 ? 2 : null,
  created_date: `2026-01-0${index + 1}T00:00:00Z`,
}));

function Where() {
  const location = useLocation();
  return <p data-testid="where">{location.pathname + location.search}</p>;
}
function show(onOpenChange = vi.fn()) {
  render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route
          path="*"
          element={
            <>
              <Where />
              <CommandPalette open onOpenChange={onOpenChange} />
            </>
          }
        />
      </Routes>
    </MemoryRouter>
  );
  return { dialog: screen.getByRole('dialog', { name: 'Search' }), onOpenChange };
}

beforeEach(() => {
  library = {
    status: 'ready',
    files,
    folders: [
      { id: 2, name: 'Physics', tone: 'red' },
      { id: 3, name: 'Biology', tone: 'blue' },
    ],
    unfiledCount: 4,
    createFolder: vi.fn(),
  };
  vi.spyOn(window, 'open').mockImplementation(() => null);
});

describe('CommandPalette', () => {
  it('lists the newest five files, folders and pages before anything is typed', () => {
    const { dialog } = show();
    const groups = ['Recent files', 'Folders', 'Actions', 'Pages'].map((name) =>
      within(dialog).getByRole('group', { name })
    );
    expect(within(dialog).getAllByRole('group')).toEqual(groups);
    const recent = within(dialog).getByRole('group', { name: 'Recent files' });
    const names = within(recent)
      .getAllByRole('option')
      .map((option) => option.textContent);
    expect(names).toHaveLength(5);
    expect(names[0]).toMatch(/^Lecture 7/);
    expect(
      within(within(dialog).getByRole('group', { name: 'Folders' })).getByRole('option', { name: 'Physics' })
    ).toBeTruthy();
    expect(within(dialog).getByRole('option', { name: 'Pricing' })).toBeTruthy();
  });

  it('searches every file by name once something is typed, and opens the file in the library', async () => {
    const user = userEvent.setup();
    const { dialog, onOpenChange } = show();
    await user.type(within(dialog).getByRole('combobox'), 'lecture 1');
    const option = within(dialog).getByRole('option', { name: /Lecture 1\b/ });
    expect(option.textContent).toMatch(/Not in a folder/);
    await user.keyboard('{Enter}');
    expect(screen.getByTestId('where').textContent).toBe('/files?file=1');
    expect(window.open).not.toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it.each([
    ['sat', '/files?file=8'],
    ['set', '/settings'],
  ])('opens the best match for %s with Enter', async (query, path) => {
    library.files = [...files, { id: 8, name: 'Saturn and its rings.pdf' }];
    const user = userEvent.setup();
    const { dialog } = show();
    await user.type(within(dialog).getByRole('combobox'), query);
    await user.keyboard('{Enter}');
    expect(screen.getByTestId('where').textContent).toBe(path);
  });

  it('resets the selection to the best match when replacing a query', async () => {
    const user = userEvent.setup();
    const { dialog } = show();
    const input = within(dialog).getByRole('combobox');
    await user.type(input, 'dark');
    expect(within(dialog).getByRole('option', { name: /Theme: Dark/, selected: true })).toBeTruthy();
    await user.clear(input);
    await user.type(input, 'theme');
    await user.type(input, '{Control>}a{/Control}set');
    await user.keyboard('{Enter}');
    expect(screen.getByTestId('where').textContent).toBe('/settings');
  });

  it('opens a folder or page in the app', async () => {
    const user = userEvent.setup();
    const { dialog } = show();
    await user.click(within(dialog).getByRole('option', { name: 'Settings' }));
    expect(screen.getByTestId('where').textContent).toBe('/settings');
    await user.click(within(dialog).getByRole('option', { name: /^Physics/ }));
    expect(screen.getByTestId('where').textContent).toBe('/files/2');
  });

  it('says when nothing matches, without matching file ids', async () => {
    const user = userEvent.setup();
    const { dialog } = show();
    await user.type(within(dialog).getByRole('combobox'), 'zzzz');
    expect(within(dialog).getByText('Nothing matches “zzzz”.')).toBeTruthy();
  });

  it('sorts folders by name and keeps each folder tone', () => {
    const { dialog } = show();
    const group = within(dialog).getByRole('group', { name: 'Folders' });
    const options = within(group).getAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual(['Biology', 'Physics', 'Not in a folder']);
    expect(options[0].querySelector('span').style.backgroundColor).toBe('blue');
  });

  it('checks the current theme and runs theme and sidebar actions', async () => {
    const user = userEvent.setup();
    const { dialog } = show();
    const actions = within(dialog).getByRole('group', { name: 'Actions' });
    expect(within(actions).getByRole('option', { name: /Theme: Dark Current theme/ })).toBeTruthy();
    await user.click(within(actions).getByRole('option', { name: 'Theme: Light' }));
    expect(setTheme).toHaveBeenCalledWith('light');
    await user.click(within(actions).getByRole('option', { name: 'Toggle sidebar' }));
    expect(toggleSidebar).toHaveBeenCalledOnce();
  });

  it.each([
    ['New folder', 'new-folder'],
    ['Upload PDF', 'upload'],
  ])('launches %s in All files', async (label, action) => {
    const user = userEvent.setup();
    const { dialog } = show();
    await user.click(within(dialog).getByRole('option', { name: label }));
    expect(await screen.findByText(`/files?action=${action}`)).toBeTruthy();
  });
});
