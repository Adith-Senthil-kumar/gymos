import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useAppTheme } from '@/hooks/useAppTheme';

interface CardProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
  /** Optional two-stop gradient background for hero/featured cards. */
  gradient?: readonly [string, string, ...string[]];
}

/** Themed surface card — soft radius, gentle depth (light only), airy padding. */
export function Card({ children, style, padded = true, gradient }: CardProps) {
  const t = useAppTheme();
  const base: StyleProp<ViewStyle> = [
    styles.card,
    {
      // Before `style`, so callers can tint a card.
      backgroundColor: gradient ? undefined : t.colors.card,
      borderColor: t.colors.border,
      borderRadius: t.radius.lg,
      padding: padded ? 18 : 0,
    },
    t.scheme === 'light' ? styles.shadow : null,
    style,
  ];

  if (gradient) {
    return (
      <LinearGradient
        colors={gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={base}
      >
        {children}
      </LinearGradient>
    );
  }

  return <View style={base}>{children}</View>;
}

const styles = StyleSheet.create({
  card: { borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  shadow: {
    elevation: 1,
    shadowColor: '#1A1A2E',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
});
