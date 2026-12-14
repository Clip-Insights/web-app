import { getApiUrl } from './apiService';

const MB = 1024 * 1024;

/** The account's cloud storage, in megabytes. Pass AuthContext's authRequest. */
export async function fetchStorage(authRequest) {
  const response = await authRequest({ method: 'get', url: getApiUrl('userspace/storage-info/') });
  if (response.data?.message !== 'success') throw new Error('Storage unavailable');
  return { totalMb: response.data.allowed_space / MB, usedMb: response.data.used_space / MB };
}
