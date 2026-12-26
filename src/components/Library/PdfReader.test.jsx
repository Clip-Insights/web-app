import { afterEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { getDocument } from 'pdfjs-dist';
import PreviewPane from './PreviewPane';

vi.mock('pdfjs-dist', () => ({ GlobalWorkerOptions: {}, getDocument: vi.fn() }));

const file = { id: 1, name: 'Lecture.pdf', path: 'https://files.test/lecture.pdf' };
const show = (props) =>
  render(
    <PreviewPane
      file={file}
      onClose={vi.fn()}
      onDownload={vi.fn()}
      onRename={vi.fn()}
      onMove={vi.fn()}
      onDelete={vi.fn()}
      {...props}
    />
  );
const button = (name) => screen.getByRole('button', { name });

afterEach(() => vi.unstubAllGlobals());

it('shows the page count, navigates with buttons and keys, and accepts a typed page', async () => {
  const user = userEvent.setup();
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect() {}
    }
  );
  getDocument.mockReturnValue({
    promise: Promise.resolve({
      numPages: 3,
      getPage: async () => ({ getViewport: () => ({ width: 612, height: 792 }) }),
    }),
    destroy: vi.fn().mockResolvedValue(),
  });
  show();
  await screen.findByText('/ 3');
  const input = screen.getByRole('textbox', { name: 'Page number' });
  expect(input.value).toBe('1');
  expect(button('Previous page').disabled).toBe(true);
  await user.click(button('Next page'));
  expect(input.value).toBe('2');
  await user.click(button('Previous page'));
  expect(input.value).toBe('1');
  await user.clear(input);
  await user.type(input, '3{Enter}');
  expect(input.value).toBe('3');
  expect(button('Next page').disabled).toBe(true);
  fireEvent.keyDown(screen.getByRole('region', { name: 'PDF pages' }), { key: 'PageUp' });
  expect(input.value).toBe('2');
  await user.click(button('Zoom in'));
  expect(button('Fit width').getAttribute('aria-pressed')).toBe('false');
  fireEvent.keyDown(button('Zoom in'), { key: '0' });
  expect(button('Fit width').getAttribute('aria-pressed')).toBe('true');
});

it('shows the basic viewer and preserves file actions when PDF.js cannot load the document', async () => {
  getDocument.mockReturnValue({
    promise: Promise.reject(new Error('PDF blocked by CORS')),
    destroy: vi.fn().mockResolvedValue(),
  });
  show();
  await screen.findByText('Showing the basic viewer');
  expect(screen.getByTitle('Preview of Lecture.pdf').getAttribute('src')).toBe(`${file.path}#view=FitH&navpanes=0`);
  expect(screen.getByRole('link', { name: 'Open in new tab' }).getAttribute('href')).toBe(file.path);
  expect(button('Download')).toBeTruthy();
});

it.each([401, 403, 404, 410])(
  'keeps the reader error and mobile actions for HTTP %i and reloads on retry',
  async (status) => {
    const user = userEvent.setup();
    const unauthorized = () => ({
      promise: Promise.reject(Object.assign(new Error('PDF unavailable'), { status })),
      destroy: vi.fn().mockResolvedValue(),
    });
    getDocument.mockReset().mockImplementation(unauthorized);
    const refresh = vi.fn().mockResolvedValue();
    const download = vi.fn();
    show({ mobile: true, onRefreshFile: refresh, onDownload: download });
    const message = /This file couldn’t be opened. It may have been removed, or the link has expired./;
    expect(await screen.findByText(message)).toBeTruthy();
    expect(screen.queryByTitle('Preview of Lecture.pdf')).toBeNull();
    await user.click(button('More'));
    await user.click(screen.getByRole('menuitem', { name: 'Download' }));
    expect(download).toHaveBeenCalledOnce();
    await user.click(button('Try again'));
    expect(await screen.findByText(message)).toBeTruthy();
    expect(refresh).toHaveBeenCalledOnce();
    expect(getDocument).toHaveBeenCalledTimes(2);
  }
);

it('runs mobile More actions and remembers the original colours choice', async () => {
  const user = userEvent.setup();
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect() {}
    }
  );
  getDocument.mockReturnValue({
    promise: Promise.resolve({
      numPages: 2,
      getPage: async () => ({ getViewport: () => ({ width: 612, height: 792 }) }),
    }),
    destroy: vi.fn().mockResolvedValue(),
  });
  const actions = {
    Download: vi.fn(),
    Rename: vi.fn(),
    'Move to folder': vi.fn(),
    Pin: vi.fn(),
    Delete: vi.fn(),
  };
  show({
    mobile: true,
    onDownload: actions.Download,
    onRename: actions.Rename,
    onMove: actions['Move to folder'],
    onTogglePin: actions.Pin,
    onDelete: actions.Delete,
  });
  await screen.findByText('/ 2');
  for (const [name, action] of Object.entries(actions)) {
    await user.click(button('More'));
    await user.click(screen.getByRole('menuitem', { name }));
    expect(action).toHaveBeenCalledOnce();
  }
  await user.click(button('More'));
  await user.click(screen.getByRole('menuitemcheckbox', { name: 'Original colours', checked: false }));
  await user.click(button('More'));
  expect(screen.getByRole('menuitemcheckbox', { name: 'Original colours', checked: true })).toBeTruthy();
});
