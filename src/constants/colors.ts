/**
 * GymOS color system — sleek & minimal.
 *
 * Brand colors are constant across every theme; the semantic palette swaps
 * per scheme (light / dark / amoled). Surfaces are kept neutral (no blue tint)
 * for a calm, premium feel; the accent is used sparingly.
 */

export const palette = {
  primary: '#6C63FF',
  primaryDark: '#5A52E0',
  primaryLight: '#8B84FF',
  success: '#22C55E',
  warning: '#F59E0B',
  danger: '#EF4444',
  info: '#3B82F6',
  white: '#FFFFFF',
  black: '#000000',
} as const;

/** Per-scheme semantic colors consumed throughout the UI. */
export interface SemanticColors {
  // Brand accent
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  // Status
  success: string;
  warning: string;
  danger: string;
  info: string;
  // Surfaces
  background: string;
  surface: string;
  surfaceVariant: string;
  card: string;
  elevated: string;
  // Text
  text: string;
  textSecondary: string;
  textMuted: string;
  // Lines / overlays
  border: string;
  divider: string;
  overlay: string;
  skeleton: string;
  // Muscle-map / chart gradient stops (low -> high intensity)
  intensityLow: string;
  intensityHigh: string;
}

export const lightColors: SemanticColors = {
  primary: palette.primary,
  onPrimary: palette.white,
  primaryContainer: '#ECEAFF',
  onPrimaryContainer: '#2A2470',
  success: palette.success,
  warning: palette.warning,
  danger: palette.danger,
  info: palette.info,
  background: '#F6F6F8',
  surface: '#FFFFFF',
  surfaceVariant: '#EEEEF1',
  card: '#FFFFFF',
  elevated: '#FFFFFF',
  text: '#16161A',
  textSecondary: '#5B5B66',
  textMuted: '#9A9AA6',
  border: 'rgba(20,20,28,0.07)',
  divider: 'rgba(20,20,28,0.05)',
  overlay: 'rgba(16,16,22,0.45)',
  skeleton: 'rgba(20,20,28,0.06)',
  intensityLow: '#ECEAFF',
  intensityHigh: palette.primary,
};

export const darkColors: SemanticColors = {
  primary: palette.primaryLight,
  onPrimary: '#15131F',
  primaryContainer: '#2A2470',
  onPrimaryContainer: '#ECEAFF',
  success: '#34D399',
  warning: '#FBBF24',
  danger: '#F87171',
  info: '#60A5FA',
  background: '#0E0E11',
  surface: '#17171C',
  surfaceVariant: '#212128',
  card: '#17171C',
  elevated: '#23232A',
  text: '#F4F4F6',
  textSecondary: '#A6A6B2',
  textMuted: '#6C6C77',
  border: 'rgba(255,255,255,0.07)',
  divider: 'rgba(255,255,255,0.05)',
  overlay: 'rgba(0,0,0,0.6)',
  skeleton: 'rgba(255,255,255,0.06)',
  intensityLow: '#212128',
  intensityHigh: palette.primaryLight,
};

/** Two-stop gradients (start -> end) for premium surfaces & CTAs. */
export const GRADIENTS = {
  primary: ['#8B84FF', '#6C63FF'] as const,
  success: ['#34D399', '#22C55E'] as const,
  water: ['#60A5FA', '#3B82F6'] as const,
  warning: ['#FBBF24', '#F59E0B'] as const,
  danger: ['#F87171', '#EF4444'] as const,
  heroDark: ['#23233B', '#16161C'] as const,
  heroLight: ['#FFFFFF', '#EEEDFF'] as const,
} as const;

/** True-black AMOLED variant: flat, shadowless, maximum battery saving. */
export const amoledColors: SemanticColors = {
  ...darkColors,
  primary: '#7C74FF',
  background: '#000000',
  surface: '#0B0B0D',
  surfaceVariant: '#141417',
  card: '#0B0B0D',
  elevated: '#161619',
  text: '#F2F2F2',
  textSecondary: '#B0B0BC',
  border: 'rgba(255,255,255,0.06)',
  divider: 'rgba(255,255,255,0.04)',
  intensityLow: '#161619',
  intensityHigh: '#7C74FF',
};
