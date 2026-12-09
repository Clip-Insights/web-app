import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '../context/useAuth';
import { useAccountUsage } from '../context/useAccountUsage';
import { getApiUrl } from '../services/apiService';
import { applyFileOperation, validateUpload } from '../services/fileService';
import { fetchMyPlan } from '../services/planService';
import { isUnfiled, sameId, withTones } from '@/lib/library';

const plural = (count, noun) => `${count} ${noun}${count === 1 ? '' : 's'}`;

/**
 * The whole library (every file and folder) with the operations on it. All files
 * load at once, so switching folders is instant and "Not in a folder" is a filter.
 * Folder counts and sizes are worked out from the files, so they stay right after
 * moves, uploads and deletes. Operations reject on failure so the dialog that
 * started them can stay open and offer a retry.
 */
export default function useLibrary() {
  const { authRequest } = useAuth();
  const accountUsage = useAccountUsage();
  const [files, setFiles] = useState([]);
  const [rawFolders, setRawFolders] = useState([]);
  const [status, setStatus] = useState('loading');
  const [foldersError, setFoldersError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setStatus('loading'); setFoldersError(false);
    const filesRequest = authRequest({ method: 'get', url: getApiUrl('userspace/files/') });
    const foldersRequest = authRequest({ method: 'get', url: getApiUrl('userspace/folders/') });
    Promise.allSettled([filesRequest, foldersRequest]).then(([filesResult, foldersResult]) => {
      if (!active) return;
      if (foldersResult.status === 'fulfilled') setRawFolders(Array.isArray(foldersResult.value.data) ? foldersResult.value.data : []);
      else setFoldersError(true);
      if (filesResult.status === 'fulfilled') { setFiles(filesResult.value.data?.files || []); setStatus('ready'); }
      else setStatus('error');
    });
    return () => { active = false; };
  }, [authRequest, attempt]);

  const folders = useMemo(() => withTones(rawFolders).map(folder => {
    const inside = files.filter(file => sameId(file.folder_id, folder.id));
    return { ...folder, items: inside.length, size: inside.reduce((sum, file) => sum + (Number(file.size) || 0), 0) };
  }), [rawFolders, files]);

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

  return {
    status, files, folders, foldersError, unfiledCount, folderById,
    retry: () => setAttempt(value => value + 1),
    rename, move, remove, upload, createFolder, renameFolder, deleteFolder,
  };
}
