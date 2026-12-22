import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import { format } from 'date-fns';
import { desc, isNotNull } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useLayoutEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, IconButton, Menu, Text } from 'react-native-paper';
import { Card, ConfirmDialog, EmptyState, GradientButton } from '@/components/ui';
import { DayPickerSheet, type DayOption } from '@/components/workout/DayPickerSheet';
import { ResumeWorkoutCard } from '@/components/workout/ResumeWorkoutCard';
import { groupRoutineDays, nextRoutineDay, toSessionExercises } from '@/utils/routine';
import { db } from '@/db/client';
import {
  deleteRoutine,
  getRecentRoutineSessions,
  getRoutineWithExercises,
  setActiveRoutine,
} from '@/db/queries';
import { routines as routinesTable, workoutSessions } from '@/db/schema';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useStartWorkout } from '@/hooks/useStartWorkout';
import { useSettingsStore } from '@/store/settingsStore';
import type { WorkoutStackParamList } from '@/types/navigation';
import { notifyDbError, safeWrite } from '@/utils/dbSafe';
import { formatDuration, formatVolume } from '@/utils/format';

type Nav = StackNavigationProp<WorkoutStackParamList, 'WorkoutHome'>;
type RoutineDetail = NonNullable<
  Awaited<ReturnType<typeof getRoutineWithExercises>>
>;
type RoutineExerciseRow = RoutineDetail['exercises'][number];

export default function WorkoutHomeScreen() {
  const t = useAppTheme();
  const navigation = useNavigation<Nav>();
  const { startWorkout, openActiveWorkout, resumeDialog } = useStartWorkout();
  const weightUnit = useSettingsStore((s) => s.weightUnit);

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
            accessibilityLabel="Exercise library"
            onPress={() =>
              navigation.navigate('ExerciseLibrary', { mode: 'browse' })
            }
          />
          <IconButton
            icon="calendar-month"
            accessibilityLabel="Workout history"
            onPress={() => navigation.navigate('WorkoutHistory')}
          />
        </View>
      ),
    });
  }, [navigation]);

  const [dayPicker, setDayPicker] = useState<{
    routine: RoutineDetail;
    days: DayOption[];
    nextLabel?: string;
  } | null>(null);

  const startDay = (
    routine: RoutineDetail,
    rows: RoutineExerciseRow[],
    dayLabel?: string,
  ) => {
    void startWorkout({
      routineId: routine.id,
      name: dayLabel ? `${routine.name} · ${dayLabel}` : routine.name,
      dayLabel,
      exercises: toSessionExercises(rows),
    });
  };

  const [menuFor, setMenuFor] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: number;
    name: string;
  } | null>(null);

  const startFromRoutine = async (routineId: number) => {
    const r = await getRoutineWithExercises(routineId).catch((e: unknown) => {
      notifyDbError(e);
      return undefined;
    });
    if (!r) return;
    const groups = groupRoutineDays(r.exercises);
    if (groups.length <= 1) {
      startDay(r, groups[0]?.exercises ?? r.exercises);
    } else {
      const recentDays = await getRecentRoutineSessions(r.id).catch(() => []);
      setDayPicker({
        routine: r,
        nextLabel: nextRoutineDay(
          groups.map((g) => g.label),
          recentDays,
        ),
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
      <ResumeWorkoutCard onPress={openActiveWorkout} />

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
                    {r.isActive ? 'Active' : `${r.daysPerWeek ?? '–'}d/wk`}
                  </Text>
                </View>
                <Menu
                  visible={menuFor === r.id}
                  onDismiss={() => setMenuFor(null)}
                  anchor={
                    <IconButton
                      icon="dots-vertical"
                      size={18}
                      style={styles.editBtn}
                      iconColor={t.colors.textMuted}
                      accessibilityLabel={`Options for ${r.name}`}
                      onPress={() => setMenuFor(r.id)}
                    />
                  }
                >
                  <Menu.Item
                    leadingIcon="star-outline"
                    title="Set as active"
                    disabled={r.isActive}
                    onPress={() => {
                      setMenuFor(null);
                      safeWrite(setActiveRoutine(r.id));
                    }}
                  />
                  <Menu.Item
                    leadingIcon="pencil"
                    title="Edit"
                    onPress={() => {
                      setMenuFor(null);
                      navigation.navigate('RoutineBuilder', { routineId: r.id });
                    }}
                  />
                  <Menu.Item
                    leadingIcon="trash-can-outline"
                    title="Delete"
                    onPress={() => {
                      setMenuFor(null);
                      setDeleteTarget({ id: r.id, name: r.name });
                    }}
                  />
                </Menu>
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
          nextLabel={dayPicker.nextLabel}
          onPick={handlePickDay}
          onDismiss={() => setDayPicker(null)}
        />
      ) : null}

      <ConfirmDialog
        visible={deleteTarget !== null}
        icon="trash-can-outline"
        destructive
        title="Delete routine?"
        message={`"${deleteTarget?.name ?? ''}" will be removed. Workouts you logged with it are kept.`}
        confirmLabel="Delete"
        onConfirm={() => {
          if (deleteTarget) safeWrite(deleteRoutine(deleteTarget.id));
          setDeleteTarget(null);
        }}
        onDismiss={() => setDeleteTarget(null)}
      />
      {resumeDialog}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40, gap: 4 },
  freestyle: { marginTop: 12, borderRadius: 16 },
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
