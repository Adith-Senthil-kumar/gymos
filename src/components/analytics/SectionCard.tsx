import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from 'react-native-paper';
import { Card } from '@/components/ui';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { IconName } from '@/types/icons';

interface SectionCardProps {
  title: string;
  icon?: IconName;
  iconColor?: string;
  /** Optional element rendered on the right of the header (e.g. a button). */
  right?: ReactNode;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** A titled analytics card: leading icon chip + title row, then content. */
export function SectionCard({
  title,
  icon,
  iconColor,
  right,
  children,
  style,
}: SectionCardProps) {
  const t = useAppTheme();
  const c = iconColor ?? t.colors.primary;
  return (
    <Card style={[styles.card, style]}>
      <View style={styles.header}>
        {icon ? (
          <View style={[styles.chip, { backgroundColor: `${c}1A` }]}>
            <MaterialCommunityIcons name={icon} size={16} color={c} />
          </View>
        ) : null}
        <Text style={[styles.title, { color: t.colors.text }]}>{title}</Text>
        {right ? <View style={styles.right}>{right}</View> : null}
      </View>
      {children}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 14 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 14 },
  chip: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 15, fontWeight: '800', flex: 1 },
  right: { marginLeft: 'auto' },
});
