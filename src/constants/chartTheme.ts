import { palette } from './colors';

export interface ChartTheme {
  line: string;
  secondary: string;
  grid: string;
  label: string;
  tooltipBg: string;
  fontSize: number;
}

/** Centralised Victory Native chart styling, theme-aware. */
export function getChartTheme(isDark: boolean): ChartTheme {
  return {
    line: palette.primary,
    secondary: isDark ? '#7A7A8C' : '#8A8A99',
    grid: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,15,20,0.08)',
    label: isDark ? '#B8B8C8' : '#4B4B57',
    tooltipBg: isDark ? '#1A1A2E' : '#FFFFFF',
    fontSize: 11,
  };
}
