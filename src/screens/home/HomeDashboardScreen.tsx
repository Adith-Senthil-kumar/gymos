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
import { AnimatedCounter, Card, GradientButton } from '@/components/ui';
import {
  addWaterEntry,
  getActiveRoutine,
  getDailyNutrition,
  getRecentPRs,
  getWaterForDate,
  getWorkoutStats,
  startSession,
  type DailyNutrition,
  type RecentPR,
} from '@/db/queries';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useSettingsStore } from '@/store/settingsStore';
import {
  selectIsSessionActive,
  useWorkoutStore,
} from '@/store/workoutStore';
import type { RootTabParamList } from '@/types/navigation';
import { todayKey } from '@/utils/date';
import { formatWeight } from '@/utils/format';
import { deriveSetTargets, groupRoutineDays } from '@/utils/routine';
import { DayPickerSheet, type DayOption } from '@/components/workout/DayPickerSheet';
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
  const isSessionActive = useWorkoutStore(selectIsSessionActive);
  const startStore = useWorkoutStore((s) => s.startSession);
  const setSessionId = useWorkoutStore((s) => s.setSessionId);

  const [nutrition, setNutrition] = useState<DailyNutrition>({
    calories: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
  });
  const [water, setWater] = useState(0);
  const [streak, setStreak] = useState(0);
  const [routine, setRoutine] = useState<ActiveRoutine>(undefined);
  const [prs, setPrs] = useState<RecentPR[]>([]);

  const loadWater = useCallback(() => {
    getWaterForDate(todayKey()).then(setWater).catch(() => undefined);
  }, []);

  const load = useCallback(() => {
    const today = todayKey();
    getDailyNutrition(today).then(setNutrition).catch(() => undefined);
    getWaterForDate(today).then(setWater).catch(() => undefined);
    getWorkoutStats()
      .then((s) => setStreak(s.currentStreak))
      .catch(() => undefined);
    getActiveRoutine().then(setRoutine).catch(() => undefined);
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
    await addWaterEntry(todayKey(), 250);
    loadWater();
  };

  const [dayPicker, setDayPicker] = useState<DayOption[] | null>(null);

  const startDay = async (
    rows: NonNullable<ActiveRoutine>['exercises'],
    dayLabel?: string,
  ) => {
    if (!routine) return;
    haptic();
    const sessionName = dayLabel ? `${routine.name} · ${dayLabel}` : routine.name;
    const id = await startSession({ routineId: routine.id, name: sessionName });
    startStore({
      routineId: routine.id,
      name: sessionName,
      exercises: rows.map((re) => ({
        exerciseId: re.exerciseId,
        name: re.exercise.name,
        muscleGroup: re.exercise.muscleGroup,
        targetSets: re.sets,
        targetReps: re.reps,
        setTargets: deriveSetTargets(re),
        restSeconds: re.restSeconds,
        groupId: re.groupId,
        groupOrder: re.groupOrder,
        intraGroupRestSeconds: re.intraGroupRestSeconds,
      })),
    });
    setSessionId(id);
    navigation.navigate('WorkoutTab', { screen: 'ActiveWorkout' });
  };

  const startPlanned = () => {
    if (!routine) return;
    const groups = groupRoutineDays(routine.exercises);
    if (groups.length <= 1) {
      void startDay(groups[0]?.exercises ?? routine.exercises);
    } else {
      setDayPicker(
        groups.map((g) => ({
          label: g.label,
          exerciseCount: g.exercises.length,
        })),
      );
    }
  };

  const handlePickDay = (label: string) => {
    if (!routine) return;
    const group = groupRoutineDays(routine.exercises).find(
      (g) => g.label === label,
    );
    if (group) void startDay(group.exercises, label);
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

      {isSessionActive ? (
        <Pressable
          onPress={() =>
            navigation.navigate('WorkoutTab', { screen: 'ActiveWorkout' })
          }
        >
          <Card style={{ backgroundColor: t.colors.success }}>
            <View style={styles.activeRow}>
              <MaterialCommunityIcons name="play-circle" size={26} color="#fff" />
              <Text style={{ color: '#fff', fontWeight: '700', flex: 1 }}>
                Workout in progress — tap to continue
              </Text>
            </View>
          </Card>
        </Pressable>
      ) : null}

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
          Today's workout
        </Text>
        {routine ? (
          <>
            <Text style={{ color: t.colors.primary, fontWeight: '700', fontSize: 16 }}>
              {routine.name}
            </Text>
            <Text style={{ color: t.colors.textMuted, fontSize: 12, marginTop: 2 }}>
              {routine.daysPerWeek ?? '–'} days/week ·{' '}
              {routine.exercises.length} exercises
            </Text>
            <Text style={{ color: t.colors.textSecondary, marginTop: 8 }} numberOfLines={1}>
              {routine.exercises
                .slice(0, 3)
                .map((re) => re.exercise.name)
                .join(', ')}
              {routine.exercises.length > 3 ? '…' : ''}
            </Text>
            <GradientButton
              label="Start"
              icon="play"
              style={{ marginTop: 14 }}
              onPress={startPlanned}
            />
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
                {formatWeight(pr.weightKg, useSettingsStore.getState().weightUnit)} × {pr.reps}
              </Text>
              <Text style={{ color: t.colors.textMuted, fontSize: 11, marginLeft: 8 }}>
                {format(pr.date, 'd MMM')}
              </Text>
            </View>
          ))}
        </Card>
      ) : null}

      {/* Quick water log (everything else lives in the tabs) */}
      <Pressable
        onPress={addWater}
        style={[styles.waterQuick, { backgroundColor: t.colors.surfaceVariant }]}
      >
        <MaterialCommunityIcons
          name="water-plus"
          size={20}
          color={t.colors.info}
        />
        <Text style={{ color: t.colors.info, fontWeight: '700' }}>
          Log 250 ml water
        </Text>
      </Pressable>

      {dayPicker && routine ? (
        <DayPickerSheet
          visible
          routineName={routine.name}
          days={dayPicker}
          onPick={handlePickDay}
          onDismiss={() => setDayPicker(null)}
        />
      ) : null}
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
  activeRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  streakRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  streakNum: { fontSize: 28, fontWeight: '900' },
  noRoutine: { flexDirection: 'row', alignItems: 'center' },
  prRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5 },
  waterQuick: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderRadius: 16,
    marginTop: 4,
  },
});
