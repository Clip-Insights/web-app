import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useLibraryState } from './useLibrary';

const request = vi.fn();
const refreshUsage = vi.fn();
vi.mock('../context/useAuth', () => ({ useAuth: () => ({ authRequest: request }) }));
vi.mock('../context/useAccountUsage', () => ({ useAccountUsage: () => ({ refresh: refreshUsage, plan: { data: { max_file_size_mb: 5 } } }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const FILES = [{ id: 1, name: 'a.pdf', folder_id: 7, size: 10 }, { id: 2, name: 'b.pdf', folder_id: null, size: 20 }];
const FOLDERS = [{ id: 7, name: 'Chem' }];
const isFolders = config => config.url.includes('folders/');
let filesReply;
let foldersReply;

beforeEach(() => {
  vi.resetAllMocks();
  filesReply = () => ({ data: { files: FILES } });
  foldersReply = () => ({ data: FOLDERS });
  request.mockImplementation(async config => (isFolders(config) ? foldersReply(config) : filesReply(config)));
});

describe('library loading', () => {
  it('loads files and folders and derives folder counts', async () => {
    const { result } = renderHook(() => useLibraryState());
    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.files).toHaveLength(2);
    expect(result.current.folders[0]).toMatchObject({ id: 7, items: 1, size: 10 });
    expect(result.current.unfiledCount).toBe(1);
    expect(result.current.foldersError).toBe(false);
  });

  it('still loads folders when the files request fails', async () => {
    filesReply = () => { throw new Error('files down'); };
    const { result } = renderHook(() => useLibraryState());
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.folders.map(folder => folder.id)).toEqual([7]);
    expect(result.current.foldersError).toBe(false);
  });

  it('still loads files when the folders request fails, then recovers folders on refresh', async () => {
    foldersReply = () => { throw new Error('folders down'); };
    const { result } = renderHook(() => useLibraryState());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.files).toHaveLength(2);
    expect(result.current.foldersError).toBe(true);
    foldersReply = () => ({ data: FOLDERS });
    await act(() => result.current.refresh());
    expect(result.current.foldersError).toBe(false);
    expect(result.current.folders).toHaveLength(1);
  });

  it('keeps what is shown when a quiet refresh fails', async () => {
    const { result } = renderHook(() => useLibraryState());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    filesReply = () => { throw new Error('down'); };
    foldersReply = () => { throw new Error('down'); };
    await act(() => result.current.refresh());
    expect(result.current.status).toBe('ready');
    expect(result.current.files).toHaveLength(2);
    expect(result.current.folders).toHaveLength(1);
  });

  it('keeps existing folders and does not clear foldersError when a refresh returns a non-array body', async () => {
    const { result } = renderHook(() => useLibraryState());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    foldersReply = () => ({ data: '<html>proxy error</html>' });
    await act(() => result.current.refresh());
    expect(result.current.folders).toHaveLength(1);
    expect(result.current.folders[0].id).toBe(7);

    // Also verify initial malformed non-array marks foldersError instead of silently showing empty.
    const second = renderHook(() => useLibraryState());
    await waitFor(() => expect(second.result.current.status).toBe('ready'));
    expect(second.result.current.foldersError).toBe(true);
    await act(() => second.result.current.refresh());
    expect(second.result.current.foldersError).toBe(true);
  });
});

describe('library operations', () => {
  it('keeps partially moved files and throws only when nothing moved', async () => {
    const { result } = renderHook(() => useLibraryState());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    request.mockImplementation(async config => {
      if (config.method === 'patch' && config.data.file_id === 2) throw new Error('nope');
      return { data: {} };
    });
    let outcome;
    await act(async () => { outcome = await result.current.move([1, 2], 7); });
    expect(outcome).toEqual({ successfulIds: [1], failedIds: [2] });
    request.mockRejectedValue(new Error('nope'));
    await act(async () => { await expect(result.current.remove([1])).rejects.toThrow('Delete failed'); });
  });

  it('creates, renames and deletes folders through the folder endpoints', async () => {
    const { result } = renderHook(() => useLibraryState());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    request.mockImplementation(async config => ({ data: config.method === 'post' ? { id: 9, name: 'New' } : {} }));
    await act(async () => { await result.current.createFolder('New'); });
    await act(async () => { await result.current.renameFolder(9, 'Newer'); });
    expect(result.current.folders.find(folder => folder.id === 9).name).toBe('Newer');
    await act(async () => { await result.current.deleteFolder(7); });
    expect(result.current.folders.map(folder => folder.id)).toEqual([9]);
    expect(result.current.files.map(file => file.id)).toEqual([2]);
    expect(refreshUsage).toHaveBeenCalled();
  });

  it('uploads through the file service and reports plan-limit messages', async () => {
    const { result } = renderHook(() => useLibraryState());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    const pdf = new File(['x'], 'c.pdf', { type: 'application/pdf' });
    request.mockImplementation(async () => ({ data: { file: { id: 3, name: 'c.pdf', folder_id: null, size: 1 } } }));
    let problem;
    await act(async () => { problem = await result.current.upload(pdf); });
    expect(problem).toBeNull();
    expect(result.current.files[0].id).toBe(3);
    request.mockRejectedValue({ response: { data: { message: 'Limit reached' } } });
    await act(async () => { problem = await result.current.upload(pdf); });
    expect(problem).toBe('Limit reached');
  });
});
