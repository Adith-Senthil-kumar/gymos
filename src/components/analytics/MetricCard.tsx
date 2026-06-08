import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { Card } from '@/components/ui';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { IconName } from '@/types/icons';

interface MetricCardProps {
  icon: IconName;
  label: string;
  value: string;
  color?: string;
}

export function MetricCard({ icon, label, value, color }: MetricCardProps) {
  const t = useAppTheme();
  const c = color ?? t.colors.primary;
  return (
    <Card style={styles.card}>
      <View style={[styles.chip, { backgroundColor: `${c}1A` }]}>
        <MaterialCommunityIcons name={icon} size={20} color={c} />
      </View>
      <Text style={[styles.value, { color: t.colors.text }]} numberOfLines={1}>
        {value}
      </Text>
      <Text
        style={[styles.label, { color: t.colors.textSecondary }]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexGrow: 1, flexBasis: '45%', gap: 8 },
  chip: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: { fontSize: 22, fontWeight: '800' },
  label: { fontSize: 12 },
});
