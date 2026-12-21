import { useSyncExternalStore } from 'react';
import { readTheme, resolvedTheme, subscribeToTheme } from '@/lib/theme';

/** The saved preference: 'system', 'light' or 'dark'. */
export function useThemePreference() {
  return useSyncExternalStore(subscribeToTheme, readTheme);
}

/** What is on screen now: 'light' or 'dark'. For widgets that take a theme prop. */
export function useResolvedTheme() {
  return useSyncExternalStore(subscribeToTheme, resolvedTheme);
}
