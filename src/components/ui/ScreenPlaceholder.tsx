import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useAppTheme } from '@/hooks/useAppTheme';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

interface ScreenPlaceholderProps {
  icon: IconName;
  title: string;
  subtitle?: string;
}

/**
 * Centered placeholder used by screens that are scaffolded in Phase 1 and
 * implemented in later phases.
 */
export function ScreenPlaceholder({
  icon,
  title,
  subtitle,
}: ScreenPlaceholderProps) {
  const t = useAppTheme();
  return (
    <View
      style={[
        styles.container,
        { backgroundColor: t.colors.background, padding: t.spacing.xl },
      ]}
    >
      <View
        style={[
          styles.iconWrap,
          {
            backgroundColor: t.colors.primaryContainer,
            borderRadius: t.radius.full,
          },
        ]}
      >
        <MaterialCommunityIcons
          name={icon}
          size={48}
          color={t.colors.primary}
        />
      </View>
      <Text variant="headlineSmall" style={[styles.title, { color: t.colors.text }]}>
        {title}
      </Text>
      {subtitle ? (
        <Text
          variant="bodyMedium"
          style={[styles.subtitle, { color: t.colors.textSecondary }]}
        >
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  iconWrap: {
    width: 96,
    height: 96,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  title: { fontWeight: '700', textAlign: 'center' },
  subtitle: { marginTop: 8, textAlign: 'center' },
});
