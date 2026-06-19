import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import { format } from 'date-fns';
import { desc, isNotNull } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useLayoutEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, IconButton, Text } from 'react-native-paper';
import { Card, EmptyState, GradientButton } from '@/components/ui';
import { DayPickerSheet, type DayOption } from '@/components/workout/DayPickerSheet';
import { deriveSetTargets, groupRoutineDays } from '@/utils/routine';
import { db } from '@/db/client';
import { getRoutineWithExercises } from '@/db/queries';
import { routines as routinesTable, workoutSessions } from '@/db/schema';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useStartWorkout } from '@/hooks/useStartWorkout';
import { useSettingsStore } from '@/store/settingsStore';
import {
  selectIsSessionActive,
  useWorkoutStore,
} from '@/store/workoutStore';
import type { WorkoutStackParamList } from '@/types/navigation';
import { formatDuration, formatVolume } from '@/utils/format';

type Nav = StackNavigationProp<WorkoutStackParamList, 'WorkoutHome'>;
type RoutineDetail = NonNullable<
  Awaited<ReturnType<typeof getRoutineWithExercises>>
>;
type RoutineExerciseRow = RoutineDetail['exercises'][number];

export default function WorkoutHomeScreen() {
  const t = useAppTheme();
  const navigation = useNavigation<Nav>();
  const startWorkout = useStartWorkout();
  const weightUnit = useSettingsStore((s) => s.weightUnit);
  const isSessionActive = useWorkoutStore(selectIsSessionActive);

  const { data: routines } = useLiveQuery(
    db.query.routines.findMany({
      with: { exercises: { columns: { id: true } } },
    }),
  );

  const { data: recent } = useLiveQuery(
    db
      .select()
      .from(workoutSessions)
      .where(isNotNull(workoutSessions.endedAt))
      .orderBy(desc(workoutSessions.startedAt))
      .limit(5),
  );

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <View style={{ flexDirection: 'row' }}>
          <IconButton
            icon="bookshelf"
            onPress={() =>
              navigation.navigate('ExerciseLibrary', { mode: 'browse' })
            }
          />
          <IconButton
            icon="calendar-month"
            onPress={() => navigation.navigate('WorkoutHistory')}
          />
        </View>
      ),
    });
  }, [navigation]);

  const [dayPicker, setDayPicker] = useState<{
    routine: RoutineDetail;
    days: DayOption[];
  } | null>(null);

  const startDay = (
    routine: RoutineDetail,
    rows: RoutineExerciseRow[],
    dayLabel?: string,
  ) => {
    void startWorkout({
      routineId: routine.id,
      name: dayLabel ? `${routine.name} · ${dayLabel}` : routine.name,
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
  };

  const startFromRoutine = async (routineId: number) => {
    const r = await getRoutineWithExercises(routineId);
    if (!r) return;
    const groups = groupRoutineDays(r.exercises);
    if (groups.length <= 1) {
      startDay(r, groups[0]?.exercises ?? r.exercises);
    } else {
      setDayPicker({
        routine: r,
        days: groups.map((g) => ({
          label: g.label,
          exerciseCount: g.exercises.length,
        })),
      });
    }
  };

  const handlePickDay = (label: string) => {
    if (!dayPicker) return;
    const group = groupRoutineDays(dayPicker.routine.exercises).find(
      (g) => g.label === label,
    );
    if (group) startDay(dayPicker.routine, group.exercises, label);
    setDayPicker(null);
  };

  return (
    <ScrollView
      style={{ backgroundColor: t.colors.background }}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {isSessionActive ? (
        <Pressable onPress={() => navigation.navigate('ActiveWorkout')}>
          <Card style={{ backgroundColor: t.colors.primary }}>
            <View style={styles.continueRow}>
              <MaterialCommunityIcons
                name="play-circle"
                size={28}
                color={t.colors.onPrimary}
              />
              <View style={{ flex: 1 }}>
                <Text style={{ color: t.colors.onPrimary, fontWeight: '800', fontSize: 16 }}>
                  Continue Workout
                </Text>
                <Text style={{ color: t.colors.onPrimary, opacity: 0.9, fontSize: 13 }}>
                  You have a session in progress
                </Text>
              </View>
              <MaterialCommunityIcons
                name="chevron-right"
                size={24}
                color={t.colors.onPrimary}
              />
            </View>
          </Card>
        </Pressable>
      ) : null}

      <GradientButton
        label="Start Freestyle Workout"
        icon="lightning-bolt"
        style={styles.freestyle}
        onPress={() => startWorkout({ exercises: [] })}
      />

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: t.colors.text }]}>
          Routines
        </Text>
        <Button
          compact
          icon="plus"
          onPress={() => navigation.navigate('RoutineBuilder')}
        >
          New
        </Button>
      </View>

      {routines.length === 0 ? (
        <EmptyState
          icon="playlist-plus"
          title="No routines yet"
          message="Create a routine to start workouts faster."
          actionLabel="Create Routine"
          onAction={() => navigation.navigate('RoutineBuilder')}
        />
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.routineScroll}
        >
          {routines.map((r) => (
            <Pressable
              key={r.id}
              onPress={() => startFromRoutine(r.id)}
              style={[
                styles.routineCard,
                {
                  backgroundColor: t.colors.card,
                  borderColor: t.colors.border,
                  borderRadius: t.radius.lg,
                },
              ]}
            >
              <View style={styles.routineTop}>
                <View
                  style={[
                    styles.daysBadge,
                    { backgroundColor: `${t.colors.primary}22` },
                  ]}
                >
                  <Text style={{ color: t.colors.primary, fontSize: 11, fontWeight: '700' }}>
                    {r.daysPerWeek ?? '–'}d/wk
                  </Text>
                </View>
                <IconButton
                  icon="pencil"
                  size={16}
                  style={styles.editBtn}
                  iconColor={t.colors.textMuted}
                  onPress={() =>
                    navigation.navigate('RoutineBuilder', { routineId: r.id })
                  }
                />
              </View>
              <Text
                numberOfLines={2}
                style={{ color: t.colors.text, fontWeight: '700', fontSize: 16 }}
              >
                {r.name}
              </Text>
              <Text style={{ color: t.colors.textSecondary, fontSize: 13, marginTop: 4 }}>
                {r.exercises.length} exercise
                {r.exercises.length === 1 ? '' : 's'}
              </Text>
              <View style={[styles.startPill, { backgroundColor: t.colors.primary }]}>
                <MaterialCommunityIcons name="play" size={14} color={t.colors.onPrimary} />
                <Text style={{ color: t.colors.onPrimary, fontWeight: '700', fontSize: 12 }}>
                  Start
                </Text>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      )}

      <Text style={[styles.sectionTitle, { color: t.colors.text, marginTop: 24 }]}>
        Recent Sessions
      </Text>
      {recent.length === 0 ? (
        <EmptyState
          icon="history"
          title="No sessions yet"
          message="Your completed workouts will appear here."
        />
      ) : (
        recent.map((s) => {
          const duration =
            s.endedAt && s.startedAt
              ? Math.round((s.endedAt.getTime() - s.startedAt.getTime()) / 1000)
              : 0;
          return (
            <Pressable
              key={s.id}
              onPress={() =>
                navigation.navigate('WorkoutDetail', { sessionId: s.id })
              }
            >
              <Card style={styles.sessionCard}>
                <View style={styles.sessionRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: t.colors.text, fontWeight: '600' }}>
                      {s.name ?? 'Freestyle workout'}
                    </Text>
                    <Text style={{ color: t.colors.textMuted, fontSize: 12, marginTop: 2 }}>
                      {format(s.startedAt, 'EEE, d MMM')}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ color: t.colors.text, fontWeight: '700' }}>
                      {formatVolume(s.totalVolumeKg, weightUnit)}
                    </Text>
                    <Text style={{ color: t.colors.textMuted, fontSize: 12 }}>
                      {formatDuration(duration)}
                    </Text>
                  </View>
                </View>
              </Card>
            </Pressable>
          );
        })
      )}

      {dayPicker ? (
        <DayPickerSheet
          visible
          routineName={dayPicker.routine.name}
          days={dayPicker.days}
          onPick={handlePickDay}
          onDismiss={() => setDayPicker(null)}
        />
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40, gap: 4 },
  continueRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  freestyle: { marginTop: 12, borderRadius: 16 },
  freestyleContent: { paddingVertical: 8 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 24,
  },
  sectionTitle: { fontSize: 18, fontWeight: '800' },
  routineScroll: { gap: 12, paddingVertical: 4, paddingRight: 8 },
  routineCard: {
    width: 170,
    padding: 14,
    borderWidth: 1,
    minHeight: 140,
  },
  routineTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  daysBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  editBtn: { margin: 0 },
  startPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginTop: 12,
  },
  sessionCard: { marginTop: 8 },
  sessionRow: { flexDirection: 'row', alignItems: 'center' },
});
