import { useTheme } from 'react-native-paper';
import type { AppTheme } from '@/constants/theme';

/** Typed accessor for the GymOS theme (Paper MD3 colors + GymOS tokens). */
export const useAppTheme = (): AppTheme => useTheme<AppTheme>();
