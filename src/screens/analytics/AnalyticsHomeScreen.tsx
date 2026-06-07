import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { List } from 'react-native-paper';
import { MetricCard } from '@/components/analytics/MetricCard';
import {
  getAvgDailyCalories,
  getWorkoutStats,
  type WorkoutStats,
} from '@/db/queries';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useSettingsStore } from '@/store/settingsStore';
import type { AnalyticsStackParamList } from '@/types/navigation';
import { formatVolume } from '@/utils/format';

type Nav = StackNavigationProp<AnalyticsStackParamList, 'AnalyticsHome'>;

const LINKS: {
  route: 'StrengthProgress' | 'BodyProgress' | 'MuscleMap' | 'WorkoutStats';
  title: string;
  description: string;
  icon: string;
}[] = [
  { route: 'StrengthProgress', title: 'Strength Progress', description: 'Estimated 1RM and volume per exercise', icon: 'arm-flex' },
  { route: 'BodyProgress', title: 'Body Progress', description: 'Weight, measurements, and photos', icon: 'human' },
  { route: 'MuscleMap', title: 'Muscle Map', description: 'Weekly volume by muscle group', icon: 'human-handsup' },
  { route: 'WorkoutStats', title: 'Workout Stats', description: 'Consistency, trends, and breakdowns', icon: 'chart-bar' },
];

export default function AnalyticsHomeScreen() {
  const t = useAppTheme();
  const navigation = useNavigation<Nav>();
  const weightUnit = useSettingsStore((s) => s.weightUnit);
  const [stats, setStats] = useState<WorkoutStats | null>(null);
  const [avgCal, setAvgCal] = useState(0);

  const load = useCallback(() => {
    getWorkoutStats().then(setStats).catch(() => undefined);
    getAvgDailyCalories(30).then(setAvgCal).catch(() => undefined);
  }, []);

  useFocusEffect(load);

  return (
    <ScrollView
      style={{ backgroundColor: t.colors.background }}
      contentContainerStyle={styles.content}
    >
      <View style={styles.grid}>
        <MetricCard
          icon="dumbbell"
          label="Total workouts"
          value={String(stats?.totalSessions ?? 0)}
        />
        <MetricCard
          icon="weight"
          label="Total volume"
          value={formatVolume(stats?.totalVolume ?? 0, weightUnit)}
        />
        <MetricCard
          icon="fire"
          label="Avg calories/day"
          value={avgCal ? `${avgCal}` : '—'}
          color={t.colors.warning}
        />
        <MetricCard
          icon="lightning-bolt"
          label="Current streak"
          value={`${stats?.currentStreak ?? 0}d`}
          color={t.colors.success}
        />
      </View>

      <List.Section>
        {LINKS.map((l) => (
          <List.Item
            key={l.route}
            title={l.title}
            description={l.description}
            titleStyle={{ color: t.colors.text }}
            descriptionStyle={{ color: t.colors.textSecondary }}
            left={(props) => (
              <List.Icon {...props} icon={l.icon} color={t.colors.primary} />
            )}
            right={(props) => <List.Icon {...props} icon="chevron-right" />}
            onPress={() => navigation.navigate(l.route)}
          />
        ))}
      </List.Section>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
});
