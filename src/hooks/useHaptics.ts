import * as Haptics from 'expo-haptics';
import { useCallback } from 'react';
import {
  useSettingsStore,
  type HapticIntensity,
} from '@/store/settingsStore';

/** Fire a single impact at the given intensity (no-op when Off). */
export function fireHaptic(intensity: HapticIntensity): void {
  if (intensity === 'off') return;
  Haptics.impactAsync(
    intensity === 'strong'
      ? Haptics.ImpactFeedbackStyle.Heavy
      : Haptics.ImpactFeedbackStyle.Light,
  ).catch(() => undefined);
}

/**
 * Central haptics gate. Returns a function that fires a single impact whose
 * strength follows the user's Haptics setting — Light, Heavy (Strong), or
 * nothing when Off. Use this everywhere instead of calling expo-haptics
 * directly so the setting is respected app-wide.
 */
export function useHaptics(): () => void {
  const intensity = useSettingsStore((s) => s.hapticIntensity);
  return useCallback(() => fireHaptic(intensity), [intensity]);
}
