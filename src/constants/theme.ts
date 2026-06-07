import {
  MD3DarkTheme,
  MD3LightTheme,
  type MD3Theme,
} from 'react-native-paper';
import {
  DarkTheme as NavDarkTheme,
  DefaultTheme as NavLightTheme,
  type Theme as NavigationTheme,
} from '@react-navigation/native';
import {
  amoledColors,
  darkColors,
  lightColors,
  type SemanticColors,
} from './colors';

export type ThemeMode = 'light' | 'dark' | 'amoled' | 'system';
export type ResolvedScheme = 'light' | 'dark' | 'amoled';

/** Spacing scale (px): 4 / 8 / 12 / 16 / 24 / 32 / 48. */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

/** Corner radii. `lg` (16) is the standard rounded-2xl card radius. */
export const radius = {
  sm: 8,
  md: 14,
  lg: 20,
  xl: 28,
  pill: 999,
  full: 9999,
} as const;

/** Type scale: hero / title / body / label / caption. */
export const fontSize = {
  hero: 28,
  title: 20,
  body: 16,
  label: 14,
  caption: 12,
} as const;

export const fontWeight = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
} as const;

/** Minimum interactive tap target (px) per the design system. */
export const HIT_TARGET = 44;

export type Spacing = typeof spacing;
export type Radius = typeof radius;
export type FontSizes = typeof fontSize;

/** Paper's MD3 colors plus GymOS's extra semantic keys. */
export type AppColors = MD3Theme['colors'] & {
  success: string;
  warning: string;
  danger: string;
  info: string;
  card: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  divider: string;
};

/**
 * GymOS theme = React Native Paper MD3 theme extended with our semantic
 * colors and layout tokens, so a single `useAppTheme()` exposes everything
 * a component needs (Paper colors, our colors, spacing, radius, type scale).
 */
export interface AppTheme extends Omit<MD3Theme, 'colors'> {
  colors: AppColors;
  scheme: ResolvedScheme;
  isAmoled: boolean;
  spacing: Spacing;
  radius: Radius;
  fontSize: FontSizes;
  /** Raw semantic palette for the active scheme. */
  c: SemanticColors;
}

function buildColors(base: MD3Theme['colors'], c: SemanticColors): AppColors {
  return {
    ...base,
    primary: c.primary,
    onPrimary: c.onPrimary,
    primaryContainer: c.primaryContainer,
    onPrimaryContainer: c.onPrimaryContainer,
    secondary: c.info,
    onSecondary: c.onPrimary,
    tertiary: c.success,
    onTertiary: c.onPrimary,
    background: c.background,
    onBackground: c.text,
    surface: c.surface,
    onSurface: c.text,
    surfaceVariant: c.surfaceVariant,
    onSurfaceVariant: c.textSecondary,
    surfaceDisabled: c.surfaceVariant,
    onSurfaceDisabled: c.textMuted,
    outline: c.border,
    outlineVariant: c.divider,
    error: c.danger,
    onError: c.onPrimary,
    backdrop: c.overlay,
    elevation: {
      level0: 'transparent',
      level1: c.surface,
      level2: c.card,
      level3: c.elevated,
      level4: c.elevated,
      level5: c.elevated,
    },
    // GymOS extras
    success: c.success,
    warning: c.warning,
    danger: c.danger,
    info: c.info,
    card: c.card,
    text: c.text,
    textSecondary: c.textSecondary,
    textMuted: c.textMuted,
    border: c.border,
    divider: c.divider,
  };
}

export function getTheme(scheme: ResolvedScheme): AppTheme {
  const isDark = scheme === 'dark' || scheme === 'amoled';
  const base = isDark ? MD3DarkTheme : MD3LightTheme;
  const c =
    scheme === 'amoled'
      ? amoledColors
      : scheme === 'dark'
        ? darkColors
        : lightColors;
  return {
    ...base,
    dark: isDark,
    roundness: 14,
    colors: buildColors(base.colors, c),
    scheme,
    isAmoled: scheme === 'amoled',
    spacing,
    radius,
    fontSize,
    c,
  };
}

/** Map an AppTheme onto a React Navigation v7 theme (includes `fonts`). */
export function getNavigationTheme(theme: AppTheme): NavigationTheme {
  const base = theme.dark ? NavDarkTheme : NavLightTheme;
  return {
    dark: theme.dark,
    fonts: base.fonts,
    colors: {
      ...base.colors,
      primary: theme.colors.primary,
      background: theme.colors.background,
      card: theme.colors.surface,
      text: theme.colors.text,
      border: theme.colors.border,
      notification: theme.colors.danger,
    },
  };
}
