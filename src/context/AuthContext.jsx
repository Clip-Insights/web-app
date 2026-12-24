import { useState, useEffect, useCallback, useRef } from "react";
import SessionLoading from "../components/Loading/SessionLoading";
import PropTypes from "prop-types";
import { apiRequest, logoutSession, refreshSession } from "../services/apiService";
import { handleError, handleSuccess } from "../services/Utils";
import { storePendingActivation } from "../lib/pendingActivation";
import { AuthContext } from "./useAuth";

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

const REFRESH_KEY = "refresh";
const LEGACY_ACCESS_KEY = "access";
const LEGACY_PREFIX = "U2FsdGVkX1";
const isLegacy = (value) => typeof value === "string" && value.startsWith(LEGACY_PREFIX);

async function loadStoredTokens() {
  let refresh = localStorage.getItem(REFRESH_KEY);
  let access = localStorage.getItem(LEGACY_ACCESS_KEY);
  if (isLegacy(refresh) || isLegacy(access)) {
    let decryptLegacyToken;
    try {
      ({ decryptLegacyToken } = await import("../services/legacyTokens"));
    } catch {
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

export function AuthProvider({ children }) {
  const [userId, setUserId] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const refreshInFlight = useRef(null);
  const accessTokenRef = useRef(null);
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
    storePendingActivation(null);
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = localStorage.getItem(REFRESH_KEY);
    const accessToken = accessTokenRef.current;
    clearSession();
    try {
      await logoutSession(refreshToken, accessToken);
      handleSuccess("Logged out successfully!");
    } catch (error) {
      console.error("Logout error:", error.message);
      handleError("You have been logged out locally.");
    }
  }, [clearSession]);

  useEffect(() => {
    const onStorage = (event) => {
      if ((event.key === REFRESH_KEY || event.key === null) && !localStorage.getItem(REFRESH_KEY)) clearSession();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [clearSession]);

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
        if (generation !== sessionGeneration.current) return null;
        accessTokenRef.current = access;
        setUserId(tokenPayload(access)?.user_id ?? tokenPayload(refreshToken)?.user_id ?? null);
        return access;
      } catch (error) {
        if ([400, 401, 403].includes(error.response?.status)) {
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

  const ensureAccessToken = useCallback(async () => {
    if (!isTokenExpired(accessTokenRef.current)) return accessTokenRef.current;
    return refreshTokens();
  }, [refreshTokens]);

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
        await ensureAccessToken().catch(() => null);
      }
      if (!cancelled) setIsLoading(false);
    })();
    return () => { cancelled = true; };
  }, [clearSession, ensureAccessToken]);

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
        if (generation !== sessionGeneration.current) throw error;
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
