import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet } from 'react-native';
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
  return (
    <Card style={styles.card}>
      <MaterialCommunityIcons
        name={icon}
        size={24}
        color={color ?? t.colors.primary}
      />
      <Text style={[styles.value, { color: t.colors.text }]} numberOfLines={1}>
        {value}
      </Text>
      <Text style={{ color: t.colors.textSecondary, fontSize: 12 }}>{label}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexGrow: 1, flexBasis: '45%', gap: 6 },
  value: { fontSize: 20, fontWeight: '800' },
});
