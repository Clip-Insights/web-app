import AES from 'crypto-js/aes';
import Utf8 from 'crypto-js/enc-utf8';

const LEGACY_KEY = 'your-secret-key';

export function decryptLegacyToken(value) {
  try {
    const token = AES.decrypt(value, LEGACY_KEY).toString(Utf8);
    return token.split('.').length === 3 ? token : null;
  } catch {
    return null;
  }
}
