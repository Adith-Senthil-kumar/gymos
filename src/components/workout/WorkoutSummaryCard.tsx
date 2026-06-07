import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { WeightUnit } from '@/store/settingsStore';
import type { IconName } from '@/types/icons';
import { formatDuration, formatVolume } from '@/utils/format';

interface WorkoutSummaryCardProps {
  durationSeconds: number;
  totalVolumeKg: number;
  setsCount: number;
  exercisesCount: number;
  prCount: number;
  weightUnit: WeightUnit;
}

interface Stat {
  icon: IconName;
  value: string;
  label: string;
  color?: string;
}

export function WorkoutSummaryCard({
  durationSeconds,
  totalVolumeKg,
  setsCount,
  exercisesCount,
  prCount,
  weightUnit,
}: WorkoutSummaryCardProps) {
  const t = useAppTheme();
  const stats: Stat[] = [
    { icon: 'clock-outline', value: formatDuration(durationSeconds), label: 'Duration' },
    { icon: 'weight', value: formatVolume(totalVolumeKg, weightUnit), label: 'Volume' },
    { icon: 'format-list-numbered', value: String(setsCount), label: 'Sets' },
    { icon: 'dumbbell', value: String(exercisesCount), label: 'Exercises' },
  ];
  if (prCount > 0) {
    stats.push({
      icon: 'trophy',
      value: String(prCount),
      label: prCount === 1 ? 'New PR' : 'New PRs',
      color: t.colors.warning,
    });
  }

  return (
    <View style={styles.grid}>
      {stats.map((s) => (
        <View
          key={s.label}
          style={[
            styles.tile,
            {
              backgroundColor: t.colors.surfaceVariant,
              borderRadius: t.radius.md,
            },
          ]}
        >
          <MaterialCommunityIcons
            name={s.icon}
            size={22}
            color={s.color ?? t.colors.primary}
          />
          <Text style={[styles.value, { color: t.colors.text }]}>
            {s.value}
          </Text>
          <Text style={[styles.label, { color: t.colors.textSecondary }]}>
            {s.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    flexGrow: 1,
    flexBasis: '30%',
    alignItems: 'center',
    paddingVertical: 16,
  },
  value: { fontSize: 18, fontWeight: '800', marginTop: 6 },
  label: { fontSize: 12, marginTop: 2 },
});
