import { useState, useEffect, useCallback, useRef } from "react";
import SessionLoading from "../components/Loading/SessionLoading";
import PropTypes from "prop-types";
import { apiRequest, logoutSession, refreshSession } from "../services/apiService";
import { handleError, handleSuccess } from "../services/Utils";
import { AuthContext } from "./useAuth";


// Refresh slightly before the JWT actually expires so a token that would lapse
// mid-request is renewed up front instead of failing with a 401. Matters now
// that access tokens only live 5 minutes.
const EXPIRY_BUFFER_MS = 30_000;

function tokenPayload(token) {
  if (!token) return null;
  try {
    return JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
  } catch {
    return null;
  }
}

function isTokenExpired(token) {
  const expires = tokenPayload(token)?.exp;
  return !Number.isFinite(expires) || Date.now() >= expires * 1000 - EXPIRY_BUFFER_MS;
}

// Only the refresh token is persisted (plain: any key the browser could use to
// encrypt it would ship in the bundle too, see #25). The access token lives in
// memory and is renewed from the refresh token on every page load.
const REFRESH_KEY = "refresh";
// Older builds also persisted the access token under this key.
const LEGACY_ACCESS_KEY = "access";
// Start of CryptoJS AES output ("Salted__" in base64): how older builds stored tokens.
const LEGACY_PREFIX = "U2FsdGVkX1";
const isLegacy = (value) => typeof value === "string" && value.startsWith(LEGACY_PREFIX);

// Reads the stored session at startup, converting what older builds saved:
// encrypted values are decrypted once (an undecryptable one is discarded), the
// refresh token is re-stored in plain form and the access token is moved to memory.
async function loadStoredTokens() {
  let refresh = localStorage.getItem(REFRESH_KEY);
  let access = localStorage.getItem(LEGACY_ACCESS_KEY);
  if (isLegacy(refresh) || isLegacy(access)) {
    let decryptLegacyToken;
    try {
      ({ decryptLegacyToken } = await import("../services/legacyTokens"));
    } catch {
      // The decrypter couldn't be downloaded (e.g. offline). Keep the stored
      // values so the next load can migrate them, and start signed out for now.
      return { refresh: null, access: null };
    }
    if (isLegacy(refresh)) {
      refresh = decryptLegacyToken(refresh);
      if (refresh) localStorage.setItem(REFRESH_KEY, refresh);
      else localStorage.removeItem(REFRESH_KEY);
    }
    access = isLegacy(access) ? decryptLegacyToken(access) : null;
  } else {
    access = null;
  }
  localStorage.removeItem(LEGACY_ACCESS_KEY);
  return { refresh, access };
}

// Auth Provider Component
export function AuthProvider({ children }) {
  const [userId, setUserId] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  // Single-flight refresh: concurrent 401s share one refresh call instead of
  // racing several (SimpleJWT would accept them all, but it's wasted round-trips).
  const refreshInFlight = useRef(null);
  const accessTokenRef = useRef(null);
  // Bumped whenever a session starts or ends, so a refresh that was in flight
  // at that moment can't put the old session's access token back in memory.
  const sessionGeneration = useRef(0);

  const login = (tokens) => {
    if (tokens?.access && tokens?.refresh) {
      sessionGeneration.current += 1;
      accessTokenRef.current = tokens.access;
      setUserId(tokenPayload(tokens.access)?.user_id ?? tokenPayload(tokens.refresh)?.user_id ?? null);
      localStorage.setItem(REFRESH_KEY, tokens.refresh);
      localStorage.removeItem(LEGACY_ACCESS_KEY);
      setIsAuthenticated(true);
      setSessionExpired(false);
    }
  };

  const clearSession = useCallback((expired = false) => {
    sessionGeneration.current += 1;
    accessTokenRef.current = null;
    setUserId(null);
    setSessionExpired(expired);
    localStorage.removeItem(LEGACY_ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    setIsAuthenticated(false);
    try { sessionStorage.removeItem('clipinsights-pending-activation'); } catch { /* Local sign-out still completes. */ }
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = localStorage.getItem(REFRESH_KEY);
    const accessToken = accessTokenRef.current;
    // The session ends locally no matter what the server says.
    clearSession();
    try {
      await logoutSession(refreshToken, accessToken);
      handleSuccess("Logged out successfully!");
    } catch (error) {
      // Only the message: an axios error's config holds the Bearer token.
      console.error("Logout error:", error.message);
      handleError("You have been logged out locally.");
    }
  }, [clearSession]);

  // Signing out in another tab removes the refresh token. End the session here
  // too, or this tab's in-memory access token would keep working until it expires.
  useEffect(() => {
    const onStorage = (event) => {
      if ((event.key === REFRESH_KEY || event.key === null) && !localStorage.getItem(REFRESH_KEY)) clearSession();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [clearSession]);

  // Exchange the refresh token for a new access token. Returns the new access
  // token, or null (and ends the session) when the refresh token is unusable.
  const refreshTokens = useCallback(() => {
    if (refreshInFlight.current) return refreshInFlight.current;

    refreshInFlight.current = Promise.resolve().then(async () => {
      const generation = sessionGeneration.current;
      try {
        const refreshToken = localStorage.getItem(REFRESH_KEY);
        if (!refreshToken || isTokenExpired(refreshToken)) {
          clearSession(true);
          return null;
        }
        const response = await refreshSession(refreshToken);
        const { access } = response.data;
        if (!access) throw new Error('The session could not be refreshed. Please try again.');
        // Signed out (or in again) while the request was out: don't use or keep it.
        if (generation !== sessionGeneration.current) return null;
        accessTokenRef.current = access;
        setUserId(tokenPayload(access)?.user_id ?? tokenPayload(refreshToken)?.user_id ?? null);
        return access;
      } catch (error) {
        if ([400, 401, 403].includes(error.response?.status)) {
          // Only end the session this refresh belonged to, not a newer one.
          if (generation === sessionGeneration.current) clearSession(true);
          return null;
        }
        throw error;
      } finally {
        refreshInFlight.current = null;
      }
    });

    return refreshInFlight.current;
  }, [clearSession]);

  // A valid access token, refreshing proactively when it is (nearly) expired.
  const ensureAccessToken = useCallback(async () => {
    if (!isTokenExpired(accessTokenRef.current)) return accessTokenRef.current;
    return refreshTokens();
  }, [refreshTokens]);

  // On app load the session is alive as long as the *refresh* token is valid.
  // The access token isn't stored, so get one before the app renders (children
  // wait for isLoading): guarded pages then never redirect mid-refresh, their
  // first requests find a token ready, and a revoked session goes straight to
  // sign-in with the "expired" notice.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { refresh, access } = await loadStoredTokens();
      if (cancelled) return;
      if (refresh && isTokenExpired(refresh)) clearSession(true);
      else if (refresh) {
        accessTokenRef.current = access;
        setUserId(tokenPayload(access)?.user_id ?? tokenPayload(refresh)?.user_id ?? null);
        setIsAuthenticated(true);
        // A network or server failure keeps the session: the first request
        // retries the refresh. Invalid credentials end it inside refreshTokens.
        try { await ensureAccessToken(); } catch { /* Kept signed in; see above. */ }
      }
      if (!cancelled) setIsLoading(false);
    })();
    return () => { cancelled = true; };
  }, [clearSession, ensureAccessToken]);

  // Authenticated request with the standard token lifecycle:
  // ensure a fresh token -> request -> on 401 refresh once and retry.
  // Always resolves to a full axios response (never a bare payload).
  const authRequest = useCallback(
    async (requestConfig) => {
      const generation = sessionGeneration.current;
      const accessToken = await ensureAccessToken();
      if (!accessToken) {
        const error = new Error("Your session has expired. Please log in again.");
        error.isAuthError = true;
        throw error;
      }
      if (generation !== sessionGeneration.current) {
        const error = new Error("Your session has expired. Please log in again.");
        error.isAuthError = true;
        throw error;
      }

      const send = (token) =>
        apiRequest({
          ...requestConfig,
          headers: { ...requestConfig.headers, Authorization: `Bearer ${token}` },
        });

      try {
        return await send(accessToken);
      } catch (error) {
        if (error.response?.status !== 401) throw error;
        // Never refresh or retry a request that belongs to an older session
        // (e.g. after sign-out or switching accounts while the call was in flight).
        if (generation !== sessionGeneration.current) throw error;
        // Another request in the same session already replaced the token this
        // one was sent with: retry with that one instead of refreshing again.
        const current = accessTokenRef.current;
        const freshToken = current && current !== accessToken && !isTokenExpired(current)
          ? current
          : await refreshTokens();
        if (!freshToken || generation !== sessionGeneration.current) throw error;
        try { return await send(freshToken); }
        catch (retryError) {
          if (retryError.response?.status === 401 && generation === sessionGeneration.current) {
            clearSession(true);
          }
          throw retryError;
        }
      }
    },
    [ensureAccessToken, refreshTokens, clearSession]
  );

  return (
    <AuthContext.Provider
      value={{
        userId,
        isAuthenticated,
        isLoading,
        sessionExpired,
        login,
        logout,
        refreshTokens,
        authRequest,
      }}
    >
      {isLoading ? <SessionLoading /> : children}
    </AuthContext.Provider>
  );
}

AuthProvider.propTypes = { children: PropTypes.node.isRequired };
