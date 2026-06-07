import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { IconName } from '@/types/icons';

interface EmptyStateProps {
  icon: IconName;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
}

/** Friendly empty-state used by every list screen. */
export function EmptyState({
  icon,
  title,
  message,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  const t = useAppTheme();
  return (
    <View style={styles.container}>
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
          size={40}
          color={t.colors.primary}
        />
      </View>
      <Text variant="titleMedium" style={[styles.title, { color: t.colors.text }]}>
        {title}
      </Text>
      {message ? (
        <Text
          variant="bodyMedium"
          style={[styles.message, { color: t.colors.textSecondary }]}
        >
          {message}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <Button mode="contained" onPress={onAction} style={styles.button}>
          {actionLabel}
        </Button>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center', padding: 32 },
  iconWrap: {
    width: 84,
    height: 84,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: { fontWeight: '700', textAlign: 'center' },
  message: { textAlign: 'center', marginTop: 6, maxWidth: 300 },
  button: { marginTop: 20 },
});
