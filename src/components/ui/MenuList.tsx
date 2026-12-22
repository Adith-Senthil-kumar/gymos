import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Text } from 'react-native-paper';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { IconName } from '@/types/icons';
import { Card } from './Card';

export interface MenuListItem {
  title: string;
  description?: string;
  icon: IconName;
  onPress: () => void;
}

/** Card of tappable rows (icon chip, title, chevron) for menus and links. */
export function MenuList({
  items,
  style,
}: {
  items: MenuListItem[];
  style?: StyleProp<ViewStyle>;
}) {
  const t = useAppTheme();
  return (
    <Card padded={false} style={style}>
      {items.map((item, i) => (
        <Pressable
          key={item.title}
          onPress={item.onPress}
          accessibilityRole="button"
          style={[
            styles.row,
            i > 0 && {
              borderTopWidth: StyleSheet.hairlineWidth,
              borderTopColor: t.colors.border,
            },
          ]}
        >
          <View style={[styles.icon, { backgroundColor: `${t.colors.primary}1A` }]}>
            <MaterialCommunityIcons
              name={item.icon}
              size={18}
              color={t.colors.primary}
            />
          </View>
          <View style={styles.texts}>
            <Text style={{ color: t.colors.text, fontWeight: '600' }}>
              {item.title}
            </Text>
            {item.description ? (
              <Text
                style={{ color: t.colors.textMuted, fontSize: 12, marginTop: 2 }}
              >
                {item.description}
              </Text>
            ) : null}
          </View>
          <MaterialCommunityIcons
            name="chevron-right"
            size={20}
            color={t.colors.textMuted}
          />
        </Pressable>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  icon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: { flex: 1 },
});
