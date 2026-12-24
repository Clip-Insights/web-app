import { useSyncExternalStore } from 'react';
import { readTheme, resolvedTheme, subscribeToTheme } from '@/lib/theme';

export function useThemePreference() {
  return useSyncExternalStore(subscribeToTheme, readTheme);
}

export function useResolvedTheme() {
  return useSyncExternalStore(subscribeToTheme, resolvedTheme);
}
