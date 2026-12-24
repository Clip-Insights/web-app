import { getApiUrl } from './apiService';
import { parseFileListResponse, parseUploadedFile } from './httpContracts';

/**
 * @typedef {import('./apiService').AuthRequest} AuthRequest
 * @typedef {{ id: number | string, name: string, path?: string, created_date?: string, folder_id: number | string | null, size?: number | string }} LibraryFile
 * @typedef {{ successfulIds: Array<number | string>, failedIds: Array<number | string> }} FileOperationResult
 * @typedef {Pick<import('./planService').Plan, 'max_file_size_mb'> | null | undefined} UploadPlan
 */

const FILES_URL = () => getApiUrl('userspace/files/');

/**
 * Every file in the account's library.
 * @param {AuthRequest} authRequest
 * @returns {Promise<LibraryFile[]>}
 */
export async function fetchFiles(authRequest) {
  const response = await authRequest({ method: 'get', url: FILES_URL() });
  return parseFileListResponse(response?.data);
}

/**
 * @param {AuthRequest} authRequest
 * @param {LibraryFile['id']} fileId
 * @param {string} name
 * @returns {Promise<void>}
 */
export async function renameFile(authRequest, fileId, name) {
  await authRequest({ method: 'patch', url: FILES_URL(), data: { file_id: fileId, new_name: name } });
}

/**
 * Uploads one file, optionally into a folder, and returns the saved record.
 * @param {AuthRequest} authRequest
 * @param {File} file
 * @param {LibraryFile['folder_id']} [folderId]
 * @returns {Promise<LibraryFile>}
 */
export async function uploadFile(authRequest, file, folderId = null) {
  const form = new FormData();
  form.append('file', file);
  if (folderId != null) form.append('folder_id', String(folderId));
  const response = await authRequest({ method: 'post', url: FILES_URL(), data: form, headers: { 'Content-Type': 'multipart/form-data' } });
  return parseUploadedFile(response?.data);
}

/**
 * Each existing endpoint changes one file; retain per-file results on partial failure.
 * @param {AuthRequest} authRequest
 * @param {Array<number | string>} ids
 * @param {'move' | 'delete'} action
 * @param {LibraryFile['folder_id']} [folderId]
 * @returns {Promise<FileOperationResult>}
 */
export async function applyFileOperation(authRequest, ids, action, folderId) {
  const successfulIds = [];
  const failedIds = [];
  for (const id of ids) {
    try {
      await authRequest({
        method: action === 'delete' ? 'delete' : 'patch',
        url: FILES_URL(),
        data: action === 'delete' ? { file_id: id } : { file_id: id, folder_id: folderId },
      });
      successfulIds.push(id);
    } catch {
      failedIds.push(id);
    }
  }
  return { successfulIds, failedIds };
}

/**
 * @param {{ type: string, size: number }} file
 * @param {UploadPlan} plan
 * @returns {string | null} a message for the user, or null when the upload is allowed
 */
export function validateUpload(file, plan) {
  if (file.type !== 'application/pdf') return 'Choose a PDF file. Other file types aren’t supported for uploads yet.';
  if (!file.size) return 'This file is empty. Choose a PDF with content.';
  const limit = Number(plan?.max_file_size_mb);
  if (!Number.isFinite(limit) || limit <= 0) return 'We couldn’t confirm your upload allowance. Please try again.';
  if (file.size > limit * 1024 * 1024) return `This file exceeds your plan’s ${limit} MB per-file limit. Choose a smaller PDF.`;
  return null;
}

/**
 * Saves a stored PDF to the device. Files live on another origin, where the
 * `download` attribute of a link is ignored, so the bytes are fetched first.
 */
export async function downloadFile(file) {
  const response = await fetch(file.path);
  if (!response.ok) throw new Error(`Download failed (${response.status})`);
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
