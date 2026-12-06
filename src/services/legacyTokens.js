// Migration for sessions saved before #25. Older builds stored the JWTs in
// localStorage AES-encrypted with the key below. That key shipped in the public
// bundle, so the encryption never protected anything; it remains here only so
// those stored sessions can be read once and re-stored in plain form, keeping
// existing users signed in. AuthContext loads this module with a dynamic
// import() only when it finds a legacy value, so crypto-js and the key stay out
// of the main bundle.
// Delete this file (and the migration in AuthContext) once every session saved
// by an older build has expired, i.e. one refresh-token lifetime after release.
import AES from "crypto-js/aes";
import Utf8 from "crypto-js/enc-utf8";

const LEGACY_KEY = "your-secret-key";

// Returns the decrypted JWT, or null when the value can't be decrypted into one
// (the caller then discards it and the user signs in again).
export function decryptLegacyToken(value) {
  try {
    const token = AES.decrypt(value, LEGACY_KEY).toString(Utf8);
    return token.split(".").length === 3 ? token : null;
  } catch {
    return null;
  }
}
