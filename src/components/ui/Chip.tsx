import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  Pressable,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Text } from 'react-native-paper';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { IconName } from '@/types/icons';

interface ChipProps {
  label: string;
  active?: boolean;
  onPress: () => void;
  icon?: IconName;
  /** Fill colour when active (defaults to the theme primary). */
  color?: string;
  style?: StyleProp<ViewStyle>;
}

/** Selectable pill — the one chip style used across the app. */
export function Chip({
  label,
  active = false,
  onPress,
  icon,
  color,
  style,
}: ChipProps) {
  const t = useAppTheme();
  const fill = color ?? t.colors.primary;
  const fg = active
    ? color
      ? '#FFFFFF'
      : t.colors.onPrimary
    : t.colors.textSecondary;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={[
        styles.chip,
        {
          backgroundColor: active ? fill : t.colors.surfaceVariant,
          borderColor: active ? fill : t.colors.border,
        },
        style,
      ]}
    >
      {icon ? <MaterialCommunityIcons name={icon} size={15} color={fg} /> : null}
      <Text style={[styles.label, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
  },
  label: { fontWeight: '600', fontSize: 13 },
});
