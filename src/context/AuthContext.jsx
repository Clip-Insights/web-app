import { useState, useEffect, useCallback, useRef } from "react";
import SessionLoading from "../components/Loading/SessionLoading";
import PropTypes from "prop-types";
import { apiRequest, logoutSession, refreshSession } from "../services/apiService";
import { handleError, handleSuccess } from "../services/Utils";
import { storePendingActivation } from "../lib/pendingActivation";
import { withRefreshLock } from "./authLock";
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

function tokenUserId(token) {
  const id = tokenPayload(token)?.user_id;
  return typeof id === "number" || (typeof id === "string" && id !== "") ? String(id) : null;
}

function isAccountMismatch(expectedUserId, candidateToken) {
  const candidateUserId = tokenUserId(candidateToken);
  if (expectedUserId && candidateUserId) return candidateUserId !== expectedUserId;
  if (expectedUserId && !candidateUserId) return true;
  if (!expectedUserId && candidateUserId) return true;
  return false;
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
  const sessionUserIdRef = useRef(null);
  const sessionRefreshRef = useRef(null);
  const isAuthenticatedRef = useRef(false);

  const clearLocalSession = useCallback((expired = false) => {
    sessionGeneration.current += 1;
    refreshInFlight.current = null;
    accessTokenRef.current = null;
    sessionUserIdRef.current = null;
    sessionRefreshRef.current = null;
    isAuthenticatedRef.current = false;
    setUserId(null);
    setSessionExpired(expired);
    setIsAuthenticated(false);
    storePendingActivation(null);
  }, []);

  const clearSession = useCallback(
    (expired = false, { expectedRefresh, expectedUserId } = {}) => {
      const stored = localStorage.getItem(REFRESH_KEY);
      const shouldRemoveStored =
        stored !== null &&
        (expectedRefresh !== undefined
          ? stored === expectedRefresh
          : expectedUserId !== undefined
            ? !isAccountMismatch(expectedUserId, stored)
            : true);

      if (shouldRemoveStored) {
        localStorage.removeItem(LEGACY_ACCESS_KEY);
        localStorage.removeItem(REFRESH_KEY);
      } else if (stored === null) {
        localStorage.removeItem(LEGACY_ACCESS_KEY);
      }
      clearLocalSession(expired);
    },
    [clearLocalSession]
  );

  const login = (tokens) => {
    if (tokens?.access && tokens?.refresh) {
      sessionGeneration.current += 1;
      refreshInFlight.current = null;
      accessTokenRef.current = tokens.access;
      sessionUserIdRef.current = tokenUserId(tokens.access) ?? tokenUserId(tokens.refresh);
      sessionRefreshRef.current = tokens.refresh;
      isAuthenticatedRef.current = true;
      setUserId(tokenPayload(tokens.access)?.user_id ?? tokenPayload(tokens.refresh)?.user_id ?? null);
      localStorage.setItem(REFRESH_KEY, tokens.refresh);
      localStorage.removeItem(LEGACY_ACCESS_KEY);
      setIsAuthenticated(true);
      setSessionExpired(false);
    }
  };

  const logout = useCallback(async () => {
    const expectedUserId = sessionUserIdRef.current;
    const knownRefresh = sessionRefreshRef.current;
    const accessToken = accessTokenRef.current;
    const storedRefresh = localStorage.getItem(REFRESH_KEY);
    const ownsStored = Boolean(storedRefresh) && !isAccountMismatch(expectedUserId, storedRefresh);
    const refreshToRevoke = ownsStored ? storedRefresh : knownRefresh;

    if (ownsStored) {
      clearSession(false, { expectedRefresh: storedRefresh });
    } else {
      clearLocalSession(false);
    }

    if (!refreshToRevoke) {
      handleSuccess("Logged out successfully!");
      return;
    }

    try {
      await logoutSession(refreshToRevoke, accessToken);
      handleSuccess("Logged out successfully!");
    } catch (error) {
      console.error("Logout error:", error.message);
      handleError("You have been logged out locally.");
    }
  }, [clearLocalSession, clearSession]);

  useEffect(() => {
    const onStorage = (event) => {
      if (event.key !== REFRESH_KEY && event.key !== null) return;
      const currentStored = localStorage.getItem(REFRESH_KEY);
      if (!currentStored) {
        if (isAuthenticatedRef.current) clearLocalSession(false);
        return;
      }
      if (!isAuthenticatedRef.current) return;
      if (isAccountMismatch(sessionUserIdRef.current, currentStored)) {
        clearLocalSession(true);
      } else {
        sessionRefreshRef.current = currentStored;
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [clearLocalSession]);

  const refreshTokens = useCallback(() => {
    const generation = sessionGeneration.current;
    const expectedUserId = sessionUserIdRef.current;

    const currentInFlight = refreshInFlight.current;
    if (
      currentInFlight &&
      currentInFlight.generation === generation &&
      currentInFlight.userId === expectedUserId
    ) {
      return currentInFlight.promise;
    }

    const attemptRefresh = async (tokenToUse, allowCrossTabRetry) => {
      try {
        const { access, refresh: rotatedRefresh } = await refreshSession(tokenToUse);
        const nextRefresh =
          typeof rotatedRefresh === "string" && rotatedRefresh.trim() ? rotatedRefresh : null;

        if (generation !== sessionGeneration.current) return null;

        const currentStored = localStorage.getItem(REFRESH_KEY);
        if (!currentStored) {
          clearLocalSession(false);
          return null;
        }
        if (isAccountMismatch(expectedUserId, currentStored)) {
          clearLocalSession(true);
          return null;
        }
        if (
          isAccountMismatch(expectedUserId, access) ||
          (nextRefresh && isAccountMismatch(expectedUserId, nextRefresh))
        ) {
          clearLocalSession(true);
          return null;
        }

        accessTokenRef.current = access;
        if (nextRefresh && currentStored === tokenToUse) {
          localStorage.setItem(REFRESH_KEY, nextRefresh);
          sessionRefreshRef.current = nextRefresh;
        } else {
          sessionRefreshRef.current = currentStored;
        }
        setUserId(
          tokenPayload(access)?.user_id ??
            tokenPayload(nextRefresh || tokenToUse)?.user_id ??
            null
        );
        return access;
      } catch (error) {
        if ([400, 401, 403].includes(error.response?.status)) {
          if (generation !== sessionGeneration.current) return null;
          const latestRefresh = localStorage.getItem(REFRESH_KEY);
          if (!latestRefresh) {
            clearLocalSession(false);
            return null;
          }
          if (isAccountMismatch(expectedUserId, latestRefresh)) {
            clearLocalSession(true);
            return null;
          }
          if (
            allowCrossTabRetry &&
            latestRefresh !== tokenToUse &&
            !isTokenExpired(latestRefresh)
          ) {
            return attemptRefresh(latestRefresh, false);
          }
          clearSession(true, { expectedRefresh: tokenToUse });
          return null;
        }
        throw error;
      }
    };

    const entry = { generation, userId: expectedUserId, promise: null };
    const run = async () => {
      try {
        return await withRefreshLock(async () => {
          if (generation !== sessionGeneration.current) return null;
          const refreshToken = localStorage.getItem(REFRESH_KEY);
          if (!refreshToken) {
            clearLocalSession(false);
            return null;
          }
          if (isAccountMismatch(expectedUserId, refreshToken)) {
            clearLocalSession(true);
            return null;
          }
          if (isTokenExpired(refreshToken)) {
            clearSession(true, { expectedRefresh: refreshToken });
            return null;
          }
          return await attemptRefresh(refreshToken, true);
        });
      } finally {
        if (refreshInFlight.current === entry) {
          refreshInFlight.current = null;
        }
      }
    };

    entry.promise = run();
    refreshInFlight.current = entry;
    return entry.promise;
  }, [clearLocalSession, clearSession]);

  const ensureAccessToken = useCallback(async () => {
    if (!isTokenExpired(accessTokenRef.current)) return accessTokenRef.current;
    return refreshTokens();
  }, [refreshTokens]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { refresh, access } = await loadStoredTokens();
      if (cancelled) return;
      if (refresh && isTokenExpired(refresh)) {
        clearSession(true, { expectedRefresh: refresh });
      } else if (refresh) {
        accessTokenRef.current = access;
        sessionUserIdRef.current = tokenUserId(access) ?? tokenUserId(refresh);
        sessionRefreshRef.current = refresh;
        isAuthenticatedRef.current = true;
        setUserId(tokenPayload(access)?.user_id ?? tokenPayload(refresh)?.user_id ?? null);
        setIsAuthenticated(true);
        await ensureAccessToken().catch(() => null);
      }
      if (!cancelled) setIsLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [clearSession, ensureAccessToken]);

  const authRequest = useCallback(
    async (requestConfig) => {
      const generation = sessionGeneration.current;
      const expectedUserId = sessionUserIdRef.current;
      const accessToken = await ensureAccessToken();
      if (
        !accessToken ||
        generation !== sessionGeneration.current ||
        isAccountMismatch(expectedUserId, accessToken)
      ) {
        const error = new Error("Your session has expired. Please log in again.");
        error.isAuthError = true;
        throw error;
      }

      const effectiveUserId = expectedUserId ?? tokenUserId(accessToken);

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

        const storedRefresh = localStorage.getItem(REFRESH_KEY);
        if (!storedRefresh || isAccountMismatch(effectiveUserId, storedRefresh)) {
          clearLocalSession(Boolean(storedRefresh));
          throw error;
        }

        const current = accessTokenRef.current;
        const freshToken =
          current &&
          current !== accessToken &&
          !isTokenExpired(current) &&
          !isAccountMismatch(effectiveUserId, current)
            ? current
            : await refreshTokens();
        if (
          !freshToken ||
          generation !== sessionGeneration.current ||
          isAccountMismatch(effectiveUserId, freshToken)
        ) {
          throw error;
        }
        try {
          return await send(freshToken);
        } catch (retryError) {
          if (retryError.response?.status === 401 && generation === sessionGeneration.current) {
            const currentStored = localStorage.getItem(REFRESH_KEY);
            if (currentStored && isAccountMismatch(effectiveUserId, currentStored)) {
              clearLocalSession(true);
            } else {
              clearSession(true, { expectedUserId: effectiveUserId });
            }
          }
          throw retryError;
        }
      }
    },
    [ensureAccessToken, refreshTokens, clearLocalSession, clearSession]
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
