import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '../context/useAuth';
import { useAccountUsage } from '../context/useAccountUsage';
import { applyFileOperation, fetchFiles, renameFile, uploadFile, validateUpload } from '../services/fileService';
import { createFolderRequest, deleteFolderRequest, fetchFolders, renameFolderRequest } from '../services/folderService';
import { fetchMyPlan } from '../services/planService';
import { assertFolderNameFree, isUnfiled, sameId, withTones } from '@/lib/library';

const plural = (count, noun) => `${count} ${noun}${count === 1 ? '' : 's'}`;

export const LibraryContext = createContext(null);

export default function useLibrary() {
  return useContext(LibraryContext);
}

export function useLibraryState({ enabled = true } = {}) {
  const { authRequest } = useAuth();
  const accountUsage = useAccountUsage();
  const [files, setFiles] = useState([]);
  const [rawFolders, setRawFolders] = useState([]);
  const [status, setStatus] = useState(enabled ? 'loading' : 'idle');
  const [foldersError, setFoldersError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [lastMoved, setLastMoved] = useState(null);

  const load = useCallback(
    () => Promise.allSettled([fetchFiles(authRequest), fetchFolders(authRequest)]),
    [authRequest]
  );

  useEffect(() => {
    if (!enabled) {
      setStatus('idle');
      setFiles([]);
      setRawFolders([]);
      return undefined;
    }
    let active = true;
    setStatus('loading');
    setFoldersError(false);
    load().then(([filesResult, foldersResult]) => {
      if (!active) return;
      if (foldersResult.status === 'fulfilled') setRawFolders(foldersResult.value);
      else setFoldersError(true);
      if (filesResult.status === 'fulfilled') {
        setFiles(filesResult.value);
        setStatus('ready');
      } else setStatus('error');
    });
    return () => {
      active = false;
    };
  }, [enabled, load, attempt]);

  const refreshing = useRef(false);
  const refresh = useCallback(async () => {
    if (!enabled || status !== 'ready' || refreshing.current) return;
    refreshing.current = true;
    try {
      const [filesResult, foldersResult] = await load();
      if (filesResult.status === 'fulfilled') setFiles(filesResult.value);
      if (foldersResult.status === 'fulfilled') {
        setRawFolders(foldersResult.value);
        setFoldersError(false);
      }
    } finally {
      refreshing.current = false;
    }
  }, [enabled, status, load]);

  const filesFailed = status === 'error';
  const folders = useMemo(
    () =>
      withTones(rawFolders).map((folder) => {
        if (filesFailed) return { ...folder, items: null, size: null };
        const inside = files.filter((file) => sameId(file.folder_id, folder.id));
        return {
          ...folder,
          items: inside.length,
          size: inside.reduce((sum, file) => sum + (Number(file.size) || 0), 0),
        };
      }),
    [rawFolders, files, filesFailed]
  );

  const folderById = useCallback((id) => folders.find((folder) => sameId(folder.id, id)) ?? null, [folders]);
  const unfiledCount = useMemo(() => files.filter(isUnfiled).length, [files]);

  const rename = useCallback(
    async (fileId, name) => {
      try {
        await renameFile(authRequest, fileId, name);
      } catch (error) {
        toast.error('The name couldn’t be saved. Please try again.');
        throw error;
      }
      setFiles((previous) => previous.map((file) => (sameId(file.id, fileId) ? { ...file, name } : file)));
      toast.success('File renamed');
    },
    [authRequest]
  );

  const move = useCallback(
    async (ids, folderId) => {
      const result = await applyFileOperation(authRequest, ids, 'move', folderId);
      const moved = new Set(result.successfulIds.map(String));
      if (moved.size) setLastMoved(result.successfulIds);
      setFiles((previous) =>
        previous.map((file) => (moved.has(String(file.id)) ? { ...file, folder_id: folderId } : file))
      );
      const destination = folderById(folderId)?.name ?? 'the folder';
      if (result.failedIds.length) {
        toast.error(
          `${plural(result.failedIds.length, 'file')} couldn’t be moved. ${result.successfulIds.length ? `${plural(result.successfulIds.length, 'file')} moved to ${destination}.` : ''}`.trim()
        );
        if (!result.successfulIds.length) throw new Error('Move failed');
      } else toast.success(`${plural(result.successfulIds.length, 'file')} moved to ${destination}`);
      return result;
    },
    [authRequest, folderById]
  );

  const remove = useCallback(
    async (ids) => {
      const result = await applyFileOperation(authRequest, ids, 'delete');
      const deleted = new Set(result.successfulIds.map(String));
      setFiles((previous) => previous.filter((file) => !deleted.has(String(file.id))));
      if (result.successfulIds.length) accountUsage?.refresh();
      if (result.failedIds.length) {
        toast.error(`${plural(result.failedIds.length, 'file')} couldn’t be deleted. Please try again.`);
        if (!result.successfulIds.length) throw new Error('Delete failed');
      } else toast.success(`${plural(result.successfulIds.length, 'file')} deleted`);
      return result;
    },
    [authRequest, accountUsage]
  );

  const upload = useCallback(
    async (file, folderId = null) => {
      try {
        const plan = accountUsage?.plan?.data ?? (await fetchMyPlan(authRequest)).plan;
        const problem = validateUpload(file, plan);
        if (problem) return problem;
        const saved = await uploadFile(authRequest, file, folderId);
        setFiles((previous) => [
          {
            id: saved.id,
            name: saved.name,
            path: saved.path,
            created_date: saved.created_date,
            folder_id: saved.folder_id,
            size: saved.size,
          },
          ...previous,
        ]);
        accountUsage?.refresh();
        toast.success(`${saved.name} uploaded`);
        return null;
      } catch (error) {
        const detail = error.response?.data;
        return (
          detail?.message || detail?.error || 'Your file couldn’t be uploaded. Check your connection and try again.'
        );
      }
    },
    [authRequest, accountUsage]
  );

  const createFolder = useCallback(
    async (name) => {
      assertFolderNameFree(rawFolders, name);
      const created = await createFolderRequest(authRequest, name);
      setRawFolders((previous) => [...previous, created]);
      toast.success(`Folder “${created.name}” created`);
      return created;
    },
    [authRequest, rawFolders]
  );

  const renameFolder = useCallback(
    async (folderId, name) => {
      assertFolderNameFree(rawFolders, name, folderId);
      const savedName = await renameFolderRequest(authRequest, folderId, name);
      setRawFolders((previous) =>
        previous.map((folder) => (sameId(folder.id, folderId) ? { ...folder, name: savedName } : folder))
      );
      toast.success(`Folder renamed to ${savedName}`);
    },
    [authRequest, rawFolders]
  );

  const deleteFolder = useCallback(
    async (folderId) => {
      try {
        await deleteFolderRequest(authRequest, folderId);
      } catch (error) {
        // Some of its files may be gone already: show what the server still has.
        refresh();
        throw error;
      }
      setRawFolders((previous) => previous.filter((folder) => !sameId(folder.id, folderId)));
      setFiles((previous) => previous.filter((file) => !sameId(file.folder_id, folderId)));
      accountUsage?.refresh();
      toast.success('Folder deleted');
    },
    [authRequest, accountUsage, refresh]
  );

  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  return useMemo(
    () => ({
      status,
      files,
      folders,
      foldersError,
      unfiledCount,
      folderById,
      lastMoved,
      retry,
      refresh,
      rename,
      move,
      remove,
      upload,
      createFolder,
      renameFolder,
      deleteFolder,
    }),
    [
      status,
      files,
      folders,
      foldersError,
      unfiledCount,
      folderById,
      lastMoved,
      retry,
      refresh,
      rename,
      move,
      remove,
      upload,
      createFolder,
      renameFolder,
      deleteFolder,
    ]
  );
}
