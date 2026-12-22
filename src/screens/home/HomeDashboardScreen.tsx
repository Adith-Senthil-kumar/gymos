import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { format } from 'date-fns';
import { useHaptics } from '@/hooks/useHaptics';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { MacroBar } from '@/components/diet/MacroBar';
import { MacroRing } from '@/components/diet/MacroRing';
import { BackupReminderCard } from '@/components/home/BackupReminderCard';
import { WeeklyReviewCard } from '@/components/home/WeeklyReviewCard';
import { AnimatedCounter, Card, GradientButton } from '@/components/ui';
import {
  addWaterEntry,
  getActiveRoutine,
  getDailyLog,
  getDailyNutrition,
  getRecentPRs,
  getRecentRoutineSessions,
  getWaterForDate,
  getWorkoutStats,
  type DailyNutrition,
  type RecentPR,
} from '@/db/queries';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useStartWorkout } from '@/hooks/useStartWorkout';
import { useSettingsStore } from '@/store/settingsStore';
import type { RootTabParamList } from '@/types/navigation';
import { todayKey } from '@/utils/date';
import { notifyDbError } from '@/utils/dbSafe';
import { formatWeight } from '@/utils/format';
import { groupRoutineDays, nextRoutineDay, toSessionExercises } from '@/utils/routine';
import { DayPickerSheet, type DayOption } from '@/components/workout/DayPickerSheet';
import { ResumeWorkoutCard } from '@/components/workout/ResumeWorkoutCard';
import { GRADIENTS } from '@/constants/colors';
import {
  calorieStatusColor,
  calorieStatusGradient,
  computeMacroGoals,
  MACRO_COLORS,
} from '@/utils/nutrition';

type Nav = BottomTabNavigationProp<RootTabParamList>;
type ActiveRoutine = Awaited<ReturnType<typeof getActiveRoutine>>;

function StreakFire({ pulse, color }: { pulse: boolean; color: string }) {
  const scale = useSharedValue(1);
  useEffect(() => {
    if (pulse) {
      scale.value = withRepeat(
        withSequence(
          withTiming(1.18, { duration: 600 }),
          withTiming(1, { duration: 600 }),
        ),
        -1,
        false,
      );
    } else {
      scale.value = 1;
    }
  }, [pulse, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={style}>
      <MaterialCommunityIcons name="fire" size={28} color={color} />
    </Animated.View>
  );
}

function greetingFor(hour: number): string {
  if (hour < 12) return 'Good morning 💪';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function HomeDashboardScreen() {
  const t = useAppTheme();
  const haptic = useHaptics();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const calorieGoal = useSettingsStore((s) => s.calorieGoal);
  const proteinPct = useSettingsStore((s) => s.proteinPct);
  const carbsPct = useSettingsStore((s) => s.carbsPct);
  const fatPct = useSettingsStore((s) => s.fatPct);
  const waterGoalMl = useSettingsStore((s) => s.waterGoalMl);
  const bodyWeightKg = useSettingsStore((s) => s.profile.bodyWeightKg);
  const weightUnit = useSettingsStore((s) => s.weightUnit);
  const { startWorkout, openActiveWorkout, resumeDialog } = useStartWorkout();

  const [nutrition, setNutrition] = useState<DailyNutrition>({
    calories: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
  });
  const [water, setWater] = useState(0);
  const [steps, setSteps] = useState(0);
  const [streak, setStreak] = useState(0);
  const [routine, setRoutine] = useState<ActiveRoutine>(undefined);
  const [nextDay, setNextDay] = useState<string | undefined>();
  const [prs, setPrs] = useState<RecentPR[]>([]);

  const loadWater = useCallback(() => {
    getWaterForDate(todayKey()).then(setWater).catch(() => undefined);
  }, []);

  const load = useCallback(() => {
    const today = todayKey();
    getDailyNutrition(today).then(setNutrition).catch(() => undefined);
    getWaterForDate(today).then(setWater).catch(() => undefined);
    getDailyLog(today)
      .then((l) => setSteps(l?.steps ?? 0))
      .catch(() => undefined);
    getWorkoutStats()
      .then((s) => setStreak(s.currentStreak))
      .catch(() => undefined);
    getActiveRoutine()
      .then(async (r) => {
        const recent = r ? await getRecentRoutineSessions(r.id) : [];
        const labels = groupRoutineDays(r?.exercises ?? []).map((g) => g.label);
        setNextDay(nextRoutineDay(labels, recent));
        setRoutine(r);
      })
      .catch(() => undefined);
    getRecentPRs(3).then(setPrs).catch(() => undefined);
  }, []);

  useFocusEffect(load);

  const goals = computeMacroGoals({
    calorieGoal,
    proteinPct,
    carbsPct,
    fatPct,
    bodyWeightKg,
  });
  const ringColor = calorieStatusColor(nutrition.calories, calorieGoal);
  const greeting = greetingFor(new Date().getHours());

  const addWater = async () => {
    haptic();
    try {
      await addWaterEntry(todayKey(), 250);
      loadWater();
    } catch (e) {
      notifyDbError(e);
    }
  };

  const [dayPicker, setDayPicker] = useState<DayOption[] | null>(null);

  const startDay = (
    rows: NonNullable<ActiveRoutine>['exercises'],
    dayLabel?: string,
  ) => {
    if (!routine) return;
    haptic();
    void startWorkout({
      routineId: routine.id,
      name: dayLabel ? `${routine.name} · ${dayLabel}` : routine.name,
      dayLabel,
      exercises: toSessionExercises(rows),
    });
  };

  const days = groupRoutineDays(routine?.exercises ?? []);
  const next = days.find((d) => d.label === nextDay) ?? days[0];

  const startPlanned = () => {
    if (next) startDay(next.exercises, days.length > 1 ? next.label : undefined);
  };

  const pickOtherDay = () =>
    setDayPicker(
      days.map((g) => ({ label: g.label, exerciseCount: g.exercises.length })),
    );

  const handlePickDay = (label: string) => {
    if (!routine) return;
    const group = days.find((g) => g.label === label);
    if (group) startDay(group.exercises, label);
    setDayPicker(null);
  };

  return (
    <ScrollView
      style={{ backgroundColor: t.colors.background }}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 8 }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.greetingBlock}>
        <Text style={[styles.greeting, { color: t.colors.text }]}>
          {greeting}
        </Text>
        <Text style={{ color: t.colors.textMuted, fontSize: 13 }}>
          {format(new Date(), 'EEEE, d MMMM')}
        </Text>
      </View>

      <ResumeWorkoutCard onPress={openActiveWorkout} />
      <WeeklyReviewCard />
      <BackupReminderCard />

      {/* Today summary */}
      <Card
        gradient={t.scheme === 'light' ? GRADIENTS.heroLight : GRADIENTS.heroDark}
        style={[styles.card, styles.summary]}
      >
        <MacroRing
          consumed={nutrition.calories}
          goal={calorieGoal}
          color={ringColor}
          gradientColors={calorieStatusGradient(nutrition.calories, calorieGoal)}
          size={104}
        >
          <AnimatedCounter
            value={Math.round(nutrition.calories)}
            style={[styles.ringValue, { color: t.colors.text }]}
          />
          <Text style={{ color: t.colors.textMuted, fontSize: 11 }}>
            / {calorieGoal} kcal
          </Text>
        </MacroRing>
        <View style={styles.summaryRight}>
          <MacroBar
            label="Protein"
            value={nutrition.protein}
            goal={goals.protein}
            color={MACRO_COLORS.protein}
          />
          <MacroBar
            label="Water"
            value={water}
            goal={waterGoalMl}
            color={t.colors.info}
            unit="ml"
          />
        </View>
      </Card>

      {/* Streak */}
      <Card style={styles.card}>
        <View style={styles.streakRow}>
          <StreakFire pulse={streak > 7} color={t.colors.warning} />
          <AnimatedCounter
            value={streak}
            style={[styles.streakNum, { color: t.colors.text }]}
          />
          <Text style={{ color: t.colors.textSecondary, fontSize: 16 }}>
            day streak
          </Text>
        </View>
      </Card>

      {/* Planned workout */}
      <Card style={styles.card}>
        <Text style={[styles.cardTitle, { color: t.colors.text }]}>
          Next workout
        </Text>
        {routine ? (
          <>
            <Text style={{ color: t.colors.primary, fontWeight: '700', fontSize: 16 }}>
              {days.length > 1 ? next?.label : routine.name}
            </Text>
            <Text style={{ color: t.colors.textMuted, fontSize: 12, marginTop: 2 }}>
              {days.length > 1 ? `${routine.name} · ` : ''}
              {next?.exercises.length ?? 0} exercise
              {next?.exercises.length === 1 ? '' : 's'}
            </Text>
            <Text style={{ color: t.colors.textSecondary, marginTop: 8 }} numberOfLines={1}>
              {next?.exercises
                .slice(0, 3)
                .map((re) => re.exercise.name)
                .join(', ')}
              {(next?.exercises.length ?? 0) > 3 ? '…' : ''}
            </Text>
            <GradientButton
              label={days.length > 1 ? `Start ${next?.label ?? ''}` : 'Start'}
              icon="play"
              style={{ marginTop: 14 }}
              disabled={!next}
              onPress={startPlanned}
            />
            {days.length > 1 ? (
              <Button style={{ marginTop: 4 }} onPress={pickOtherDay}>
                Choose another day
              </Button>
            ) : null}
          </>
        ) : (
          <View style={styles.noRoutine}>
            <Text style={{ color: t.colors.textSecondary, flex: 1 }}>
              No active routine yet.
            </Text>
            <Button
              onPress={() =>
                navigation.navigate('WorkoutTab', { screen: 'WorkoutHome' })
              }
            >
              Set up
            </Button>
          </View>
        )}
      </Card>

      {/* Recent PRs */}
      {prs.length > 0 ? (
        <Card style={styles.card}>
          <Text style={[styles.cardTitle, { color: t.colors.text }]}>
            Recent PRs
          </Text>
          {prs.map((pr, i) => (
            <View key={i} style={styles.prRow}>
              <MaterialCommunityIcons name="trophy" size={18} color={t.colors.warning} />
              <Text style={{ color: t.colors.text, flex: 1 }} numberOfLines={1}>
                {pr.exerciseName}
              </Text>
              <Text style={{ color: t.colors.textSecondary }}>
                {formatWeight(pr.weightKg, weightUnit)} × {pr.reps}
              </Text>
              <Text style={{ color: t.colors.textMuted, fontSize: 11, marginLeft: 8 }}>
                {format(pr.date, 'd MMM')}
              </Text>
            </View>
          ))}
        </Card>
      ) : null}

      {/* Quick logs (everything else lives in the tabs) */}
      <View style={styles.quickRow}>
        <Pressable
          onPress={addWater}
          accessibilityRole="button"
          style={[styles.quick, { backgroundColor: t.colors.surfaceVariant }]}
        >
          <MaterialCommunityIcons
            name="water-plus"
            size={20}
            color={t.colors.info}
          />
          <Text style={{ color: t.colors.info, fontWeight: '700' }}>
            250 ml water
          </Text>
        </Pressable>
        <Pressable
          onPress={() =>
            navigation.navigate('MoreTab', {
              screen: 'HealthAndRecovery',
              initial: false,
            })
          }
          accessibilityRole="button"
          style={[styles.quick, { backgroundColor: t.colors.surfaceVariant }]}
        >
          <MaterialCommunityIcons name="shoe-print" size={20} color={t.colors.success} />
          <Text style={{ color: t.colors.success, fontWeight: '700' }}>
            {steps > 0 ? `${steps.toLocaleString()} steps` : 'Log steps'}
          </Text>
        </Pressable>
      </View>

      {dayPicker && routine ? (
        <DayPickerSheet
          visible
          routineName={routine.name}
          days={dayPicker}
          nextLabel={next?.label}
          onPick={handlePickDay}
          onDismiss={() => setDayPicker(null)}
        />
      ) : null}
      {resumeDialog}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32, gap: 14 },
  greetingBlock: { marginBottom: 2 },
  greeting: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  card: {},
  cardTitle: { fontSize: 15, fontWeight: '700', marginBottom: 8 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  ringValue: { fontSize: 24, fontWeight: '800' },
  summaryRight: { flex: 1 },
  streakRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  streakNum: { fontSize: 28, fontWeight: '900' },
  noRoutine: { flexDirection: 'row', alignItems: 'center' },
  prRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5 },
  quickRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  quick: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderRadius: 16,
  },
});
