// GymOS real theme colors (from src/constants/colors.ts), used across the video.
export const COLORS = {
  brand: '#6C63FF',
  brandLight: '#8B84FF',
  brandDark: '#5A52E0',
  amoledBrand: '#7C74FF',
  bgAmoled: '#000000',
  bgDark: '#0E0E11',
  surface: '#17171C',
  surfaceAmoled: '#0B0B0D',
  elevated: '#23232A',
  white: '#FFFFFF',
  text: '#F4F4F6',
  textSecondary: '#A6A6B2',
  textMuted: '#6C6C77',
  success: '#34D399',
  warning: '#FBBF24',
  border: 'rgba(255,255,255,0.08)',
} as const;

export const SAFE = 72; // safe margin (px) — > the 60px floor
