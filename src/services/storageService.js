import { getApiUrl } from './apiService';
import { parseStorageInfo } from './httpContracts';

const MB = 1024 * 1024;

/**
 * The account's cloud storage, in megabytes. Pass AuthContext's authRequest.
 * @param {import('./apiService').AuthRequest} authRequest
 */
export async function fetchStorage(authRequest) {
  const response = await authRequest({ method: 'get', url: getApiUrl('userspace/storage-info/') });
  const storage = parseStorageInfo(response?.data);
  return { totalMb: storage.allowed_space / MB, usedMb: storage.used_space / MB };
}
