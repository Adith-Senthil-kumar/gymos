import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Menu, Text } from 'react-native-paper';
import { useAppTheme } from '@/hooks/useAppTheme';

export interface DropdownOption {
  key: string;
  label: string;
  /** Optional accent color (shown as a dot on the field when selected). */
  color?: string;
}

interface DropdownProps {
  value: string;
  options: DropdownOption[];
  onSelect: (key: string) => void;
  placeholder?: string;
  /** Show a small color dot reflecting the selected option's color. */
  showDot?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Compact tap-to-open dropdown (Paper Menu) used for filters and form fields. */
export function Dropdown({
  value,
  options,
  onSelect,
  placeholder,
  showDot,
  style,
}: DropdownProps) {
  const t = useAppTheme();
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.key === value);
  const dot = showDot ? current?.color : undefined;

  return (
    <Menu
      visible={open}
      onDismiss={() => setOpen(false)}
      anchor={
        <Pressable
          onPress={() => setOpen(true)}
          style={[
            styles.field,
            { backgroundColor: t.colors.surfaceVariant, borderColor: t.colors.border },
            style,
          ]}
        >
          {dot ? <View style={[styles.dot, { backgroundColor: dot }]} /> : null}
          <Text
            numberOfLines={1}
            style={[styles.label, { color: t.colors.text }]}
          >
            {current?.label ?? placeholder ?? 'Select'}
          </Text>
          <MaterialCommunityIcons
            name="chevron-down"
            size={18}
            color={t.colors.textSecondary}
          />
        </Pressable>
      }
    >
      {options.map((o) => (
        <Menu.Item
          key={o.key}
          title={o.label}
          trailingIcon={value === o.key ? 'check' : undefined}
          onPress={() => {
            onSelect(o.key);
            setOpen(false);
          }}
        />
      ))}
    </Menu>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  label: { flex: 1, fontWeight: '600', fontSize: 14 },
});
