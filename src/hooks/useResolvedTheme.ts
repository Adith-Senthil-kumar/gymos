import { useMemo } from 'react';
import { useColorScheme } from 'react-native';
import {
  getTheme,
  type AppTheme,
  type ResolvedScheme,
} from '@/constants/theme';
import { useSettingsStore } from '@/store/settingsStore';

/** Resolves the user's `theme` setting + OS scheme into a concrete scheme. */
export function useResolvedScheme(): ResolvedScheme {
  const mode = useSettingsStore((s) => s.theme);
  const system = useColorScheme();
  if (mode === 'system') return system === 'dark' ? 'dark' : 'light';
  return mode;
}

/** The fully built AppTheme for the active scheme (memoized). */
export function useResolvedTheme(): AppTheme {
  const scheme = useResolvedScheme();
  return useMemo(() => getTheme(scheme), [scheme]);
}

/**
 * Spec-named theme hook that derives the theme from settingsStore.
 * Equivalent to `useAppTheme`, which instead reads the theme back from Paper's
 * provider context (preferred for components rendered inside <PaperProvider>).
 */
export const useTheme = useResolvedTheme;
