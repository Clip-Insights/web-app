import { getApiUrl } from './apiService';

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
  if (!Array.isArray(response?.data)) throw new Error('Unexpected folders response');
  return response.data;
}

/**
 * @param {AuthRequest} authRequest
 * @param {string} name
 * @returns {Promise<Folder>}
 */
export async function createFolderRequest(authRequest, name) {
  const response = await authRequest({ method: 'post', url: FOLDERS_URL(), data: { name } });
  if (!response.data?.id) throw new Error('Empty create response');
  return response.data;
}

/**
 * @param {AuthRequest} authRequest
 * @param {Folder['id']} folderId
 * @param {string} name
 * @returns {Promise<void>}
 */
export async function renameFolderRequest(authRequest, folderId, name) {
  await authRequest({ method: 'patch', url: FOLDERS_URL(), data: { folder_id: folderId, new_name: name } });
}

/**
 * The server deletes the folder's files with it.
 * @param {AuthRequest} authRequest
 * @param {Folder['id']} folderId
 * @returns {Promise<void>}
 */
export async function deleteFolderRequest(authRequest, folderId) {
  await authRequest({ method: 'delete', url: FOLDERS_URL(), data: { folder_id: folderId } });
}
