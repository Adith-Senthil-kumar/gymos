import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect, useRoute, type RouteProp } from '@react-navigation/native';
import { format } from 'date-fns';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { IconButton, Text } from 'react-native-paper';
import { MetricCard } from '@/components/analytics/MetricCard';
import { SectionCard } from '@/components/analytics/SectionCard';
import { MacroBar } from '@/components/diet/MacroBar';
import { Card, EmptyState } from '@/components/ui';
import { MUSCLE_COLORS, MUSCLE_LABELS } from '@/constants/muscles';
import { getPlannedDays, getWeekData, type WeekData } from '@/db/queries';
import { MUSCLE_GROUPS } from '@/db/schema';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useSettingsStore } from '@/store/settingsStore';
import type { AnalyticsStackParamList } from '@/types/navigation';
import { addDays, parseDateKey, toDateKey, weekStart } from '@/utils/date';
import { formatVolume, formatWeight, toDisplayWeight, trimNumber } from '@/utils/format';
import { calorieStatusColor, computeMacroGoals, MACRO_COLORS } from '@/utils/nutrition';
import { percentChange, weeklyTakeaways } from '@/utils/weeklyReview';

type Rt = RouteProp<AnalyticsStackParamList, 'WeeklyReview'>;

/** "+12%", "−4%", or "" when there's nothing to compare with. */
function changeLabel(now: number, before: number): string {
  const pct = percentChange(now, before);
  if (pct == null) return '';
  return ` · ${pct < 0 ? '−' : '+'}${Math.abs(pct)}%`;
}

export default function WeeklyReviewScreen() {
  const t = useAppTheme();
  const params = useRoute<Rt>().params;
  const weightUnit = useSettingsStore((s) => s.weightUnit);
  const calorieGoal = useSettingsStore((s) => s.calorieGoal);
  const proteinPct = useSettingsStore((s) => s.proteinPct);
  const carbsPct = useSettingsStore((s) => s.carbsPct);
  const fatPct = useSettingsStore((s) => s.fatPct);
  const dietPhase = useSettingsStore((s) => s.dietPhase);
  const markReviewSeen = useSettingsStore((s) => s.markReviewSeen);

  const thisWeek = toDateKey(weekStart(new Date()));
  const lastWeek = toDateKey(addDays(weekStart(new Date()), -7));
  const [key, setKey] = useState(params?.week ?? lastWeek);
  const [data, setData] = useState<{
    key: string;
    week: WeekData;
    before: WeekData;
    plannedDays: number | null;
  } | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const start = parseDateKey(key);
      Promise.all([
        getWeekData(start),
        getWeekData(addDays(start, -7)),
        getPlannedDays(),
      ])
        .then(([week, before, plannedDays]) => {
          if (active) setData({ key, week, before, plannedDays });
        })
        .catch(() => undefined);
      if (key === lastWeek) markReviewSeen(key);
      return () => {
        active = false;
      };
    }, [key, lastWeek, markReviewSeen]),
  );

  const start = parseDateKey(key);
  const inProgress = key === thisWeek;
  const move = (weeks: number) => setKey(toDateKey(addDays(start, weeks * 7)));

  const header = (
    <Card style={styles.header}>
      <IconButton
        icon="chevron-left"
        accessibilityLabel="Previous week"
        onPress={() => move(-1)}
      />
      <View style={styles.headerText}>
        <Text style={{ color: t.colors.text, fontWeight: '800', fontSize: 16 }}>
          {inProgress ? 'This week so far' : key === lastWeek ? 'Last week' : 'Week of'}
        </Text>
        <Text style={{ color: t.colors.textMuted, fontSize: 13, marginTop: 2 }}>
          {format(start, 'd MMM')} – {format(addDays(start, 6), 'd MMM yyyy')}
        </Text>
      </View>
      <IconButton
        icon="chevron-right"
        accessibilityLabel="Next week"
        disabled={inProgress}
        onPress={() => move(1)}
      />
    </Card>
  );

  const render = () => {
    if (!data || data.key !== key) return null;
    const { week, before, plannedDays } = data;
    if (
      week.workouts === 0 &&
      week.foodDays === 0 &&
      week.avgWeightKg == null &&
      week.avgSleepHours == null &&
      week.avgSteps == null
    ) {
      return (
        <EmptyState
          icon="calendar-blank"
          title="Nothing logged"
          message="Workouts, food, weigh-ins and sleep from this week would show up here."
        />
      );
    }

    const proteinG = computeMacroGoals({
      calorieGoal,
      proteinPct,
      carbsPct,
      fatPct,
    }).protein;
    // A half-finished week always looks worse than a full one, so don't judge it.
    const takeaways = inProgress
      ? []
      : weeklyTakeaways(week, before, {
          plannedDays,
          calories: calorieGoal,
          proteinG,
          dietPhase,
        });
    const change = (now: number, then: number) =>
      inProgress ? '' : changeLabel(now, then);
    const muscles = MUSCLE_GROUPS.filter(
      (m) => week.setsByMuscle[m] || before.setsByMuscle[m],
    ).sort((a, b) => (week.setsByMuscle[b] ?? 0) - (week.setsByMuscle[a] ?? 0));
    const maxSets = Math.max(1, ...muscles.map((m) => week.setsByMuscle[m] ?? 0));
    const weightDelta =
      week.avgWeightKg != null && before.avgWeightKg != null
        ? toDisplayWeight(week.avgWeightKg - before.avgWeightKg, weightUnit)
        : null;
    const body: [string, string][] = [];
    if (week.avgWeightKg != null) {
      const delta =
        weightDelta == null
          ? ''
          : ` (${weightDelta < 0 ? '−' : '+'}${trimNumber(Math.abs(weightDelta))})`;
      body.push(['Average weight', formatWeight(week.avgWeightKg, weightUnit) + delta]);
    }
    if (week.avgSleepHours != null) {
      body.push(['Average sleep', `${trimNumber(week.avgSleepHours)} h`]);
    }
    if (week.avgSteps != null) {
      body.push(['Average steps', Math.round(week.avgSteps).toLocaleString()]);
    }

    return (
      <>
        {takeaways.length > 0 ? (
          <SectionCard title="Takeaways" icon="lightbulb-on-outline">
            <View style={{ gap: 10 }}>
              {takeaways.map((x) => (
                <View key={x.text} style={styles.takeaway}>
                  <MaterialCommunityIcons
                    name={x.good ? 'check-circle' : 'alert-circle-outline'}
                    size={18}
                    color={x.good ? t.colors.success : t.colors.warning}
                  />
                  <Text style={{ color: t.colors.text, flex: 1 }}>{x.text}</Text>
                </View>
              ))}
            </View>
          </SectionCard>
        ) : null}

        <View style={styles.grid}>
          <MetricCard
            icon="dumbbell"
            label={plannedDays ? `Training days of ${plannedDays}` : 'Training days'}
            value={String(week.trainingDays)}
          />
          <MetricCard
            icon="weight"
            label={`Volume${change(week.volumeKg, before.volumeKg)}`}
            value={formatVolume(week.volumeKg, weightUnit)}
          />
          <MetricCard
            icon="format-list-numbered"
            label={`Working sets${change(week.sets, before.sets)}`}
            value={String(week.sets)}
          />
          <MetricCard
            icon="timer-outline"
            label="Time training"
            value={
              week.minutes >= 60
                ? `${Math.floor(week.minutes / 60)}h ${week.minutes % 60}m`
                : `${week.minutes}m`
            }
          />
        </View>

        {week.prs.length > 0 ? (
          <SectionCard title="New records" icon="trophy" iconColor={t.colors.warning}>
            {week.prs.map((pr) => (
              <View key={pr.exerciseId} style={styles.row}>
                <Text style={{ color: t.colors.text, flex: 1 }} numberOfLines={1}>
                  {pr.name}
                </Text>
                <Text style={{ color: t.colors.textSecondary, fontWeight: '700' }}>
                  {formatWeight(pr.weightKg, weightUnit)} × {pr.reps}
                </Text>
              </View>
            ))}
          </SectionCard>
        ) : null}

        {muscles.length > 0 ? (
          <SectionCard title="Sets per muscle" icon="human-handsup">
            {muscles.map((m) => {
              const sets = week.setsByMuscle[m] ?? 0;
              return (
                <View key={m} style={styles.row}>
                  <Text style={{ color: t.colors.text, width: 78, fontSize: 13 }}>
                    {MUSCLE_LABELS[m]}
                  </Text>
                  <View style={[styles.track, { backgroundColor: t.colors.surfaceVariant }]}>
                    <View
                      style={{
                        width: `${(sets / maxSets) * 100}%`,
                        height: '100%',
                        borderRadius: 5,
                        backgroundColor: MUSCLE_COLORS[m],
                      }}
                    />
                  </View>
                  <Text style={[styles.sets, { color: t.colors.text }]}>{sets}</Text>
                  <Text style={[styles.was, { color: t.colors.textMuted }]}>
                    was {before.setsByMuscle[m] ?? 0}
                  </Text>
                </View>
              );
            })}
          </SectionCard>
        ) : null}

        {week.foodDays > 0 ? (
          <SectionCard title="Food, daily average" icon="food-apple">
            <MacroBar
              label="Calories"
              value={Math.round(week.avgCalories)}
              goal={calorieGoal}
              color={calorieStatusColor(week.avgCalories, calorieGoal)}
              unit=" kcal"
            />
            <MacroBar
              label="Protein"
              value={week.avgProtein}
              goal={proteinG}
              color={MACRO_COLORS.protein}
            />
            <Text style={{ color: t.colors.textMuted, fontSize: 12, marginTop: 8 }}>
              Based on {week.foodDays} logged day{week.foodDays === 1 ? '' : 's'}.
            </Text>
          </SectionCard>
        ) : null}

        {body.length > 0 ? (
          <SectionCard title="Body and recovery" icon="heart-pulse">
            {body.map(([label, value]) => (
              <View key={label} style={styles.row}>
                <Text style={{ color: t.colors.textSecondary, flex: 1 }}>{label}</Text>
                <Text style={{ color: t.colors.text, fontWeight: '700' }}>{value}</Text>
              </View>
            ))}
          </SectionCard>
        ) : null}
      </>
    );
  };

  return (
    <ScrollView
      style={{ backgroundColor: t.colors.background }}
      contentContainerStyle={styles.content}
    >
      {header}
      {render()}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32 },
  header: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  headerText: { flex: 1, alignItems: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 14 },
  takeaway: { flexDirection: 'row', gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
  track: { flex: 1, height: 9, borderRadius: 5, overflow: 'hidden' },
  sets: { width: 26, textAlign: 'right', fontSize: 13, fontWeight: '700' },
  was: { width: 48, textAlign: 'right', fontSize: 12 },
});
