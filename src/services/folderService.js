import { getApiUrl } from './apiService';
import { parseFolder, parseFolderListResponse } from './httpContracts';

/**
 * @typedef {import('./apiService').AuthRequest} AuthRequest
 * @typedef {{ id: number | string, name: string }} Folder
 */

const FOLDERS_URL = () => getApiUrl('userspace/folders/');

/**
 * @param {AuthRequest} authRequest
 * @returns {Promise<Folder[]>}
 */
export async function fetchFolders(authRequest) {
  const response = await authRequest({ method: 'get', url: FOLDERS_URL() });
  return parseFolderListResponse(response?.data);
}

/**
 * @param {AuthRequest} authRequest
 * @param {string} name
 * @returns {Promise<Folder>}
 */
export async function createFolderRequest(authRequest, name) {
  const response = await authRequest({ method: 'post', url: FOLDERS_URL(), data: { name } });
  return parseFolder(response?.data);
}

/**
 * Resolves to the saved name: the server adds a number when the name is taken.
 * @param {AuthRequest} authRequest
 * @param {Folder['id']} folderId
 * @param {string} name
 * @returns {Promise<string>}
 */
export async function renameFolderRequest(authRequest, folderId, name) {
  const response = await authRequest({
    method: 'patch',
    url: FOLDERS_URL(),
    data: { folder_id: folderId, new_name: name },
  });
  return response?.data?.new_folder_name || name;
}

/**
 * The server deletes the folder's files with it. When storage fails for some of
 * them it answers 207 with `success: false` and keeps the folder, so that rejects.
 * @param {AuthRequest} authRequest
 * @param {Folder['id']} folderId
 * @returns {Promise<void>}
 */
export async function deleteFolderRequest(authRequest, folderId) {
  const response = await authRequest({ method: 'delete', url: FOLDERS_URL(), data: { folder_id: folderId } });
  if (response?.data?.success === false) throw new Error('Folder only partly deleted');
}
