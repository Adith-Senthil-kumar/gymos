import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { Pie, PolarChart } from 'victory-native';
import { MetricCard } from '@/components/analytics/MetricCard';
import { SectionCard } from '@/components/analytics/SectionCard';
import { ConsistencyHeatmap } from '@/components/charts/ConsistencyHeatmap';
import { SimpleBarChart } from '@/components/charts/SimpleBarChart';
import { MUSCLE_COLORS, MUSCLE_LABELS } from '@/constants/muscles';
import {
  getConsistencyData,
  getFavoriteExercise,
  getWeeklyVolumeByMuscle,
  getWorkoutStats,
  getWorkoutTimeDistribution,
  type ConsistencyDatum,
  type TimeDistribution,
  type WorkoutStats,
} from '@/db/queries';
import { useAppTheme } from '@/hooks/useAppTheme';

type PieSlice = {
  label: string;
  value: number;
  color: string;
};

export default function WorkoutStatsScreen() {
  const t = useAppTheme();
  const [consistency, setConsistency] = useState<ConsistencyDatum[]>([]);
  const [stats, setStats] = useState<WorkoutStats | null>(null);
  const [timeDist, setTimeDist] = useState<TimeDistribution | null>(null);
  const [favorite, setFavorite] = useState<{ name: string; count: number } | null>(
    null,
  );
  const [pie, setPie] = useState<PieSlice[]>([]);

  const load = useCallback(() => {
    const yearAgo = new Date();
    yearAgo.setFullYear(yearAgo.getFullYear() - 1);
    yearAgo.setHours(0, 0, 0, 0);
    getConsistencyData(yearAgo).then(setConsistency).catch(() => undefined);
    getWorkoutStats().then(setStats).catch(() => undefined);
    getWorkoutTimeDistribution().then(setTimeDist).catch(() => undefined);
    getFavoriteExercise().then(setFavorite).catch(() => undefined);
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - 29);
    getWeeklyVolumeByMuscle(start, end)
      .then((rows) =>
        setPie(
          rows
            .filter((r) => r.totalSets > 0)
            .map((r) => ({
              label: MUSCLE_LABELS[r.muscleGroup],
              value: r.totalSets,
              color: MUSCLE_COLORS[r.muscleGroup],
            })),
        ),
      )
      .catch(() => undefined);
  }, []);

  useFocusEffect(load);

  const timeData = timeDist
    ? [
        { label: 'Morning', value: timeDist.morning },
        { label: 'Afternoon', value: timeDist.afternoon },
        { label: 'Evening', value: timeDist.evening },
      ]
    : [];

  return (
    <ScrollView
      style={{ backgroundColor: t.colors.background }}
      contentContainerStyle={styles.content}
    >
      <View style={styles.grid}>
        <MetricCard
          icon="timer-outline"
          label="Avg duration"
          value={stats ? `${stats.avgDurationMin} min` : '—'}
        />
        <MetricCard
          icon="calendar-week"
          label="Sessions/week"
          value={stats ? `${stats.avgSessionsPerWeek}` : '—'}
        />
        <MetricCard
          icon="star"
          label="Favourite"
          value={favorite?.name ?? '—'}
          color={t.colors.warning}
        />
        <MetricCard
          icon="fire"
          label="Longest streak"
          value={stats ? `${stats.longestStreak}d` : '—'}
          color={t.colors.success}
        />
      </View>

      <SectionCard title="Consistency" icon="calendar-check">
        <ConsistencyHeatmap data={consistency} />
        <Text style={{ color: t.colors.textSecondary, marginTop: 10, fontSize: 13 }}>
          {consistency.length} training day{consistency.length === 1 ? '' : 's'} in the last year
        </Text>
      </SectionCard>

      <SectionCard title="Most trained muscles · 30 days" icon="chart-donut">
        {pie.length > 0 ? (
          <View style={styles.pieRow}>
            <View style={{ width: 150, height: 150 }}>
              <PolarChart
                data={pie}
                labelKey="label"
                valueKey="value"
                colorKey="color"
              >
                <Pie.Chart innerRadius="58%" />
              </PolarChart>
            </View>
            <View style={styles.legend}>
              {pie.map((p) => (
                <View key={p.label} style={styles.legendRow}>
                  <View style={[styles.dot, { backgroundColor: p.color }]} />
                  <Text style={{ color: t.colors.textSecondary, fontSize: 13, flex: 1 }}>
                    {p.label}
                  </Text>
                  <Text style={{ color: t.colors.text, fontWeight: '700', fontSize: 13 }}>
                    {p.value}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ) : (
          <Text style={{ color: t.colors.textMuted }}>
            No sets logged in the last 30 days.
          </Text>
        )}
      </SectionCard>

      <SectionCard title="Preferred workout time" icon="clock-outline">
        <SimpleBarChart data={timeData} height={180} />
      </SectionCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  pieRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  legend: { flex: 1, gap: 8 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 12, height: 12, borderRadius: 6 },
});
