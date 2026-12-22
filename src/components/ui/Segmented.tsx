import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Text } from 'react-native-paper';
import { useAppTheme } from '@/hooks/useAppTheme';

interface SegmentedProps<T extends string> {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  style?: StyleProp<ViewStyle>;
}

/** Compact segmented control — equal-flex pills that always fit the row. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  style,
}: SegmentedProps<T>) {
  const t = useAppTheme();
  return (
    <View
      style={[styles.row, { backgroundColor: t.colors.surfaceVariant }, style]}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={[
              styles.seg,
              active && { backgroundColor: t.colors.primary },
            ]}
          >
            <Text
              numberOfLines={1}
              style={{
                color: active ? t.colors.onPrimary : t.colors.textSecondary,
                fontWeight: '700',
                fontSize: 13,
              }}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', borderRadius: 12, padding: 3, gap: 3 },
  seg: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
