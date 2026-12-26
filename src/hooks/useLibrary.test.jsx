import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { toast } from 'sonner';
import { useLibraryState } from './useLibrary';

const request = vi.fn();
const refreshUsage = vi.fn();
vi.mock('../context/useAuth', () => ({ useAuth: () => ({ authRequest: request }) }));
let planData = { max_file_size_mb: 5 };
vi.mock('../context/useAccountUsage', () => ({
  useAccountUsage: () => ({ refresh: refreshUsage, plan: { data: planData } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const FILES = [
  { id: 1, name: 'a.pdf', folder_id: 7, size: 10 },
  { id: 2, name: 'b.pdf', folder_id: null, size: 20 },
];
const FOLDERS = [{ id: 7, name: 'Chem' }];
const isFolders = (config) => config.url.includes('folders/');
let filesReply;
let foldersReply;

beforeEach(() => {
  vi.resetAllMocks();
  planData = { max_file_size_mb: 5 };
  filesReply = () => ({ data: { files: FILES } });
  foldersReply = () => ({ data: FOLDERS });
  request.mockImplementation(async (config) => (isFolders(config) ? foldersReply(config) : filesReply(config)));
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
    filesReply = () => {
      throw new Error('files down');
    };
    const { result } = renderHook(() => useLibraryState());
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.folders.map((folder) => folder.id)).toEqual([7]);
    expect(result.current.foldersError).toBe(false);
  });

  it('still loads files when the folders request fails, then recovers folders on refresh', async () => {
    foldersReply = () => {
      throw new Error('folders down');
    };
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
    filesReply = () => {
      throw new Error('down');
    };
    foldersReply = () => {
      throw new Error('down');
    };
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
    request.mockImplementation(async (config) => {
      if (config.method === 'patch' && config.data.file_id === 2) throw new Error('nope');
      return { data: {} };
    });
    let outcome;
    await act(async () => {
      outcome = await result.current.move([1, 2], 7);
    });
    expect(outcome).toEqual({ successfulIds: [1], failedIds: [2] });
    request.mockRejectedValue(new Error('nope'));
    await act(async () => {
      await expect(result.current.remove([1])).rejects.toThrow('Delete failed');
    });
  });

  it('creates, renames and deletes folders through the folder endpoints', async () => {
    const { result } = renderHook(() => useLibraryState());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    request.mockImplementation(async (config) => ({ data: config.method === 'post' ? { id: 9, name: 'New' } : {} }));
    await act(async () => {
      await result.current.createFolder('New');
    });
    await act(async () => {
      await result.current.renameFolder(9, 'Newer');
    });
    expect(result.current.folders.find((folder) => folder.id === 9).name).toBe('Newer');
    await act(async () => {
      await result.current.deleteFolder(7);
    });
    expect(result.current.folders.map((folder) => folder.id)).toEqual([9]);
    expect(result.current.files.map((file) => file.id)).toEqual([2]);
    expect(refreshUsage).toHaveBeenCalled();
  });

  it('uploads through the file service and reports plan-limit messages', async () => {
    const { result } = renderHook(() => useLibraryState());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    const pdf = new File(['x'], 'c.pdf', { type: 'application/pdf' });
    request.mockImplementation(async () => ({ data: { file: { id: 3, name: 'c.pdf', folder_id: null, size: 1 } } }));
    let problem;
    await act(async () => {
      problem = await result.current.upload(pdf);
    });
    expect(problem).toBeNull();
    expect(result.current.files[0].id).toBe(3);
    request.mockRejectedValue({ response: { data: { message: 'Limit reached' } } });
    await act(async () => {
      problem = await result.current.upload(pdf);
    });
    expect(problem).toBe('Limit reached');
  });
});

describe('folder names', () => {
  const ready = async () => {
    const hook = renderHook(() => useLibraryState());
    await waitFor(() => expect(hook.result.current.status).toBe('ready'));
    return hook;
  };
  const writes = () => request.mock.calls.map(([config]) => config).filter((config) => config.method !== 'get');

  it.each(['Chem', 'chem', '  CHEM  '])('refuses to create “%s” when “Chem” exists', async (name) => {
    const { result } = await ready();
    await act(async () => {
      await expect(result.current.createFolder(name)).rejects.toThrow('You already have a folder called “Chem”.');
    });
    expect(writes()).toEqual([]);
    expect(result.current.folders).toHaveLength(1);
  });

  it('finds an older folder that was saved with spaces around its name', async () => {
    foldersReply = () => ({ data: [{ id: 7, name: '   Chem ' }] });
    const { result } = await ready();
    await act(async () => {
      await expect(result.current.createFolder('Chem')).rejects.toThrow('You already have a folder called “Chem”.');
    });
  });

  it('refuses to rename a folder to another folder’s name, but lets it change its own capitals', async () => {
    foldersReply = () => ({
      data: [
        { id: 7, name: 'Chem' },
        { id: 8, name: 'Physics' },
      ],
    });
    const { result } = await ready();
    await act(async () => {
      await expect(result.current.renameFolder(8, 'chem')).rejects.toThrow('You already have a folder called “Chem”.');
    });
    expect(writes()).toEqual([]);
    await act(async () => {
      await result.current.renameFolder(7, 'CHEM');
    });
    expect(writes().map((config) => config.data)).toEqual([{ folder_id: 7, new_name: 'CHEM' }]);
  });

  it('announces the name the server saved', async () => {
    const { result } = await ready();
    request.mockImplementation(async () => ({ data: { id: 9, name: 'Physics (1)' } }));
    await act(async () => {
      await result.current.createFolder('Physics');
    });
    expect(toast.success).toHaveBeenCalledWith('Folder “Physics (1)” created');
  });

  it('shows the name the server saved after a rename', async () => {
    const { result } = await ready();
    request.mockImplementation(async () => ({ data: { success: true, new_folder_name: 'Physics (1)' } }));
    await act(async () => {
      await result.current.renameFolder(7, 'Physics');
    });
    expect(result.current.folders[0].name).toBe('Physics (1)');
    expect(toast.success).toHaveBeenCalledWith('Folder renamed to Physics (1)');
  });
});

const denied = (status) =>
  Object.assign(new Error(`status ${status}`), { response: { status, data: { error: 'rejected' } } });
const pdfOfSize = (name, bytes) => {
  const file = new File(['x'], name, { type: 'application/pdf' });
  Object.defineProperty(file, 'size', { value: bytes });
  return file;
};
const MB = 1024 * 1024;
const writes = () => request.mock.calls.map(([config]) => config).filter((config) => config.method !== 'get');

describe('rejected operations leave the library untouched', () => {
  const ready = async () => {
    const hook = renderHook(() => useLibraryState());
    await waitFor(() => expect(hook.result.current.status).toBe('ready'));
    return hook;
  };

  it.each([403, 404])('keeps files and folders when a file rename is rejected with %i', async (status) => {
    const { result } = await ready();
    const before = { files: result.current.files, folders: result.current.folders };
    request.mockRejectedValue(denied(status));
    await act(async () => {
      await expect(result.current.rename(1, 'stolen.pdf')).rejects.toMatchObject({ response: { status } });
    });
    expect(result.current.files).toBe(before.files);
    expect(result.current.folders).toBe(before.folders);
    expect(writes()).toHaveLength(1);
  });

  it.each([403, 404])(
    'keeps files and folders when folder create, rename and delete are rejected with %i',
    async (status) => {
      const { result } = await ready();
      const before = { files: result.current.files, folders: result.current.folders };
      request.mockRejectedValue(denied(status));
      await act(async () => {
        await expect(result.current.createFolder('Mine')).rejects.toBeTruthy();
        await expect(result.current.renameFolder(7, 'Theirs')).rejects.toBeTruthy();
        await expect(result.current.deleteFolder(7)).rejects.toBeTruthy();
      });
      expect(result.current.files).toBe(before.files);
      expect(result.current.folders).toBe(before.folders);
      expect(refreshUsage).not.toHaveBeenCalled();
    }
  );

  it.each([403, 404, 500])('keeps every file when a full move or delete is rejected with %i', async (status) => {
    const { result } = await ready();
    const before = { files: result.current.files, folders: result.current.folders };
    request.mockRejectedValue(denied(status));
    await act(async () => {
      await expect(result.current.move([1, 2], 7)).rejects.toThrow('Move failed');
      await expect(result.current.remove([1, 2])).rejects.toThrow('Delete failed');
    });
    expect(result.current.files).toStrictEqual(before.files);
    expect(result.current.folders).toStrictEqual(before.folders);
    expect(refreshUsage).not.toHaveBeenCalled();
  });

  it('changes only the files the server accepted when a delete partly fails', async () => {
    const { result } = await ready();
    request.mockImplementation(async (config) => {
      if (config.data.file_id === 2) throw denied(403);
      return { data: {} };
    });
    await act(async () => {
      await result.current.remove([1, 2]);
    });
    expect(result.current.files.map((file) => file.id)).toEqual([2]);
    expect(result.current.folders.map((folder) => folder.id)).toEqual([7]);
  });
});

describe('capability states from the returned plan', () => {
  const ready = async () => {
    const hook = renderHook(() => useLibraryState());
    await waitFor(() => expect(hook.result.current.status).toBe('ready'));
    return hook;
  };
  const accepted = { data: { file: { id: 9, name: 'big.pdf', folder_id: null, size: 1 } } };

  it('enforces the Free per-file limit on the client without sending the file', async () => {
    planData = {
      slug: 'free',
      max_file_size_mb: 5,
      storage_limit_mb: 50,
      daily_summaries: 3,
      daily_chat_messages: 10,
      cloud_sync: false,
    };
    const { result } = await ready();
    let problem;
    await act(async () => {
      problem = await result.current.upload(pdfOfSize('big.pdf', 6 * MB));
    });
    expect(problem).toMatch(/5 MB per-file limit/);
    expect(writes()).toHaveLength(0);
    expect(result.current.files).toHaveLength(2);
    expect(refreshUsage).not.toHaveBeenCalled();
  });

  it('lets a paid plan upload a larger file within its limit and refreshes usage', async () => {
    planData = {
      slug: 'pro',
      max_file_size_mb: 25,
      storage_limit_mb: 1024,
      daily_summaries: 25,
      daily_chat_messages: 100,
      cloud_sync: true,
    };
    const { result } = await ready();
    request.mockImplementation(async () => accepted);
    let problem;
    await act(async () => {
      problem = await result.current.upload(pdfOfSize('big.pdf', 20 * MB));
    });
    expect(problem).toBeNull();
    expect(writes()).toHaveLength(1);
    expect(result.current.files[0].id).toBe(9);
    expect(refreshUsage).toHaveBeenCalledTimes(1);
  });

  it('treats a plan without a usable per-file limit as unconfirmed rather than unlimited', async () => {
    planData = { slug: 'free', storage_limit_mb: 50 };
    const { result } = await ready();
    let problem;
    await act(async () => {
      problem = await result.current.upload(pdfOfSize('any.pdf', 1));
    });
    expect(problem).toMatch(/couldn’t confirm your upload allowance/);
    expect(writes()).toHaveLength(0);
  });

  describe('downgraded account over its new storage limit', () => {
    beforeEach(() => {
      planData = {
        slug: 'free',
        max_file_size_mb: 5,
        storage_limit_mb: 1,
        daily_summaries: 3,
        daily_chat_messages: 10,
        cloud_sync: false,
      };
    });

    it('shows the server quota rejection and leaves retained files and usage untouched', async () => {
      const { result } = await ready();
      const before = result.current.files;
      request.mockRejectedValue(
        Object.assign(new Error('quota'), {
          response: { status: 429, data: { message: 'Storage limit reached. Delete files or upgrade.' } },
        })
      );
      let problem;
      await act(async () => {
        problem = await result.current.upload(pdfOfSize('new.pdf', MB));
      });
      expect(problem).toBe('Storage limit reached. Delete files or upgrade.');
      expect(result.current.files).toBe(before);
      expect(refreshUsage).not.toHaveBeenCalled();
    });

    it('still lets retained files be renamed, moved and deleted, refreshing usage on delete', async () => {
      const { result } = await ready();
      request.mockImplementation(async () => ({ data: {} }));
      await act(async () => {
        await result.current.rename(1, 'kept.pdf');
      });
      expect(result.current.files.find((file) => file.id === 1).name).toBe('kept.pdf');
      await act(async () => {
        await result.current.move([2], 7);
      });
      expect(result.current.files.find((file) => file.id === 2).folder_id).toBe(7);
      expect(refreshUsage).not.toHaveBeenCalled();
      await act(async () => {
        await result.current.remove([1]);
      });
      expect(result.current.files.map((file) => file.id)).toEqual([2]);
      expect(refreshUsage).toHaveBeenCalledTimes(1);
    });
  });
});
