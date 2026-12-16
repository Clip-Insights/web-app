import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '../context/useAuth';
import { useAccountUsage } from '../context/useAccountUsage';
import { getApiUrl } from '../services/apiService';
import { applyFileOperation, validateUpload } from '../services/fileService';
import { fetchMyPlan } from '../services/planService';
import { isUnfiled, sameId, withTones } from '@/lib/library';

const plural = (count, noun) => `${count} ${noun}${count === 1 ? '' : 's'}`;

/** Holds the one library the workspace shares; see LibraryProvider. */
export const LibraryContext = createContext(null);

/**
 * The library from LibraryProvider (in MainLayout), so the sidebar's folder list
 * and the pages always show the same files and folders.
 */
export default function useLibrary() {
  return useContext(LibraryContext);
}

/**
 * The whole library (every file and folder) with the operations on it. All files
 * load at once, so switching folders is instant and "Not in a folder" is a filter.
 * Folder counts and sizes are worked out from the files, so they stay right after
 * moves, uploads and deletes. Operations reject on failure so the dialog that
 * started them can stay open and offer a retry.
 */
export function useLibraryState({ enabled = true } = {}) {
  const { authRequest } = useAuth();
  const accountUsage = useAccountUsage();
  const [files, setFiles] = useState([]);
  const [rawFolders, setRawFolders] = useState([]);
  const [status, setStatus] = useState(enabled ? 'loading' : 'idle');
  const [foldersError, setFoldersError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // The ids of the last completed move. Moves can start outside the file list (a drop
  // on a sidebar folder), and the list uses this to deselect what has moved.
  const [lastMoved, setLastMoved] = useState(null);

  const load = useCallback(() => Promise.allSettled([
    authRequest({ method: 'get', url: getApiUrl('userspace/files/') }),
    authRequest({ method: 'get', url: getApiUrl('userspace/folders/') }),
  ]), [authRequest]);

  useEffect(() => {
    if (!enabled) { setStatus('idle'); setFiles([]); setRawFolders([]); return undefined; }
    let active = true;
    setStatus('loading'); setFoldersError(false);
    load().then(([filesResult, foldersResult]) => {
      if (!active) return;
      if (foldersResult.status === 'fulfilled') setRawFolders(Array.isArray(foldersResult.value?.data) ? foldersResult.value.data : []);
      else setFoldersError(true);
      if (filesResult.status === 'fulfilled') { setFiles(filesResult.value?.data?.files || []); setStatus('ready'); }
      else setStatus('error');
    });
    return () => { active = false; };
  }, [enabled, load, attempt]);

  // Files saved from the extension arrive while the app is open in another tab.
  // A quiet reload keeps what's shown and ignores failures; the next one may work.
  const refreshing = useRef(false);
  const refresh = useCallback(async () => {
    if (!enabled || status !== 'ready' || refreshing.current) return;
    refreshing.current = true;
    try {
      const [filesResult, foldersResult] = await load();
      if (filesResult.status === 'fulfilled') setFiles(filesResult.value?.data?.files || []);
      if (foldersResult.status === 'fulfilled' && Array.isArray(foldersResult.value?.data)) { setRawFolders(foldersResult.value.data); setFoldersError(false); }
    } finally { refreshing.current = false; }
  }, [enabled, status, load]);

  // When only the files request failed, the folders still list but their counts and
  // sizes are unknown (null), never zero.
  const filesFailed = status === 'error';
  const folders = useMemo(() => withTones(rawFolders).map(folder => {
    if (filesFailed) return { ...folder, items: null, size: null };
    const inside = files.filter(file => sameId(file.folder_id, folder.id));
    return { ...folder, items: inside.length, size: inside.reduce((sum, file) => sum + (Number(file.size) || 0), 0) };
  }), [rawFolders, files, filesFailed]);

  const folderById = useCallback((id) => folders.find(folder => sameId(folder.id, id)) ?? null, [folders]);
  const unfiledCount = useMemo(() => files.filter(isUnfiled).length, [files]);

  const rename = useCallback(async (fileId, name) => {
    try {
      await authRequest({ method: 'patch', url: getApiUrl('userspace/files/'), data: { file_id: fileId, new_name: name } });
    } catch (error) {
      toast.error('The name couldn’t be saved. Please try again.');
      throw error;
    }
    setFiles(previous => previous.map(file => (sameId(file.id, fileId) ? { ...file, name } : file)));
    toast.success('File renamed');
  }, [authRequest]);

  // Per-file requests: a partial failure keeps the files that failed, so they can be retried.
  const move = useCallback(async (ids, folderId) => {
    const result = await applyFileOperation(authRequest, ids, 'move', folderId);
    const moved = new Set(result.successfulIds.map(String));
    if (moved.size) setLastMoved(result.successfulIds);
    setFiles(previous => previous.map(file => (moved.has(String(file.id)) ? { ...file, folder_id: folderId } : file)));
    const destination = folderById(folderId)?.name ?? 'the folder';
    if (result.failedIds.length) {
      toast.error(`${plural(result.failedIds.length, 'file')} couldn’t be moved. ${result.successfulIds.length ? `${plural(result.successfulIds.length, 'file')} moved to ${destination}.` : ''}`.trim());
      if (!result.successfulIds.length) throw new Error('Move failed');
    } else toast.success(`${plural(result.successfulIds.length, 'file')} moved to ${destination}`);
    return result;
  }, [authRequest, folderById]);

  const remove = useCallback(async (ids) => {
    const result = await applyFileOperation(authRequest, ids, 'delete');
    const deleted = new Set(result.successfulIds.map(String));
    setFiles(previous => previous.filter(file => !deleted.has(String(file.id))));
    if (result.successfulIds.length) accountUsage?.refresh();
    if (result.failedIds.length) {
      toast.error(`${plural(result.failedIds.length, 'file')} couldn’t be deleted. Please try again.`);
      if (!result.successfulIds.length) throw new Error('Delete failed');
    } else toast.success(`${plural(result.successfulIds.length, 'file')} deleted`);
    return result;
  }, [authRequest, accountUsage]);

  /** Returns an error message for the page to show, or null once uploaded. */
  const upload = useCallback(async (file, folderId = null) => {
    try {
      // The plan decides the per-file limit; read it fresh in case it just changed.
      const plan = accountUsage?.plan?.data ?? (await fetchMyPlan(authRequest)).plan;
      const problem = validateUpload(file, plan);
      if (problem) return problem;
      const form = new FormData();
      form.append('file', file);
      if (folderId != null) form.append('folder_id', folderId);
      const response = await authRequest({ method: 'post', url: getApiUrl('userspace/files/'), data: form, headers: { 'Content-Type': 'multipart/form-data' } });
      const saved = response.data.file;
      setFiles(previous => [{ id: saved.id, name: saved.name, path: saved.path, created_date: saved.created_date, folder_id: saved.folder_id, size: saved.size }, ...previous]);
      accountUsage?.refresh();
      toast.success(`${saved.name} uploaded`);
      return null;
    } catch (error) {
      // Plan-limit rejections (429) carry a user-facing message from the backend.
      const detail = error.response?.data;
      return detail?.message || detail?.error || 'Your file couldn’t be uploaded. Check your connection and try again.';
    }
  }, [authRequest, accountUsage]);

  const createFolder = useCallback(async (name) => {
    const response = await authRequest({ method: 'post', url: getApiUrl('userspace/folders/'), data: { name } });
    if (!response.data?.id) throw new Error('Empty create response');
    setRawFolders(previous => [...previous, response.data]);
    toast.success(`Folder “${name}” created`);
    return response.data;
  }, [authRequest]);

  const renameFolder = useCallback(async (folderId, name) => {
    await authRequest({ method: 'patch', url: getApiUrl('userspace/folders/'), data: { folder_id: folderId, new_name: name } });
    setRawFolders(previous => previous.map(folder => (sameId(folder.id, folderId) ? { ...folder, name } : folder)));
    toast.success(`Folder renamed to ${name}`);
  }, [authRequest]);

  // The server deletes the folder's files with it.
  const deleteFolder = useCallback(async (folderId) => {
    await authRequest({ method: 'delete', url: getApiUrl('userspace/folders/'), data: { folder_id: folderId } });
    setRawFolders(previous => previous.filter(folder => !sameId(folder.id, folderId)));
    setFiles(previous => previous.filter(file => !sameId(file.folder_id, folderId)));
    accountUsage?.refresh();
    toast.success('Folder deleted');
  }, [authRequest, accountUsage]);

  const retry = useCallback(() => setAttempt(value => value + 1), []);
  return useMemo(() => ({
    status, files, folders, foldersError, unfiledCount, folderById, lastMoved,
    retry, refresh, rename, move, remove, upload, createFolder, renameFolder, deleteFolder,
  }), [status, files, folders, foldersError, unfiledCount, folderById, lastMoved, retry, refresh, rename, move, remove, upload, createFolder, renameFolder, deleteFolder]);
}
