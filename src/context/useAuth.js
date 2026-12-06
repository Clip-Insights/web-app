import { createContext, useContext } from "react";

// Lives apart from AuthProvider so AuthContext.jsx exports only a component,
// which React Fast Refresh needs to hot-reload it without losing state.
export const AuthContext = createContext();

export function useAuth() {
  return useContext(AuthContext);
}
