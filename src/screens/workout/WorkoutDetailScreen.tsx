import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import {
  useFocusEffect,
  useNavigation,
  useRoute,
  type CompositeNavigationProp,
  type RouteProp,
} from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import { format } from 'date-fns';
import { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, IconButton, Text } from 'react-native-paper';
import { Card, ConfirmDialog, EmptyState } from '@/components/ui';
import { WorkoutSummaryCard } from '@/components/workout/WorkoutSummaryCard';
import { MUSCLE_COLORS, MUSCLE_LABELS } from '@/constants/muscles';
import { ENERGY_EMOJIS, MOOD_EMOJIS } from '@/constants/ratings';
import { deleteSession, getSessionDetail } from '@/db/queries';
import type { MuscleGroup } from '@/db/schema';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useSettingsStore } from '@/store/settingsStore';
import type { RootTabParamList, WorkoutStackParamList } from '@/types/navigation';
import { notifyDbError } from '@/utils/dbSafe';
import { formatWeight, trimNumber } from '@/utils/format';

type Rt = RouteProp<WorkoutStackParamList, 'WorkoutDetail'>;
type Nav = CompositeNavigationProp<
  StackNavigationProp<WorkoutStackParamList, 'WorkoutDetail'>,
  BottomTabNavigationProp<RootTabParamList>
>;
type SessionDetail = NonNullable<Awaited<ReturnType<typeof getSessionDetail>>>;
type DetailSet = SessionDetail['sets'][number];

/** "W" / "D" for warm-up and drop sets, else the working-set number. */
function setLabel(sets: DetailSet[], index: number): string {
  const s = sets[index];
  if (s?.isWarmup) return 'W';
  if (s?.isDropSet) return 'D';
  return String(
    sets.slice(0, index + 1).filter((x) => !x.isWarmup && !x.isDropSet).length,
  );
}

export default function WorkoutDetailScreen() {
  const t = useAppTheme();
  const route = useRoute<Rt>();
  const navigation = useNavigation<Nav>();
  const weightUnit = useSettingsStore((s) => s.weightUnit);
  const { sessionId } = route.params;

  const [session, setSession] = useState<SessionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirmVisible, setConfirmVisible] = useState(false);

  const found = session !== null;
  useLayoutEffect(() => {
    if (!found) return;
    navigation.setOptions({
      headerRight: () => (
        <Button
          icon="pencil"
          compact
          textColor={t.colors.primary}
          onPress={() => navigation.navigate('EditWorkout', { sessionId })}
        >
          Edit
        </Button>
      ),
    });
  }, [navigation, found, sessionId, t.colors.primary]);

  const handleDelete = async () => {
    setConfirmVisible(false);
    try {
      await deleteSession(sessionId);
      navigation.goBack();
    } catch (e) {
      notifyDbError(e);
    }
  };

  // On focus, so edits show when coming back.
  const load = useCallback(() => {
    let active = true;
    getSessionDetail(sessionId)
      .then((s) => {
        if (!active) return;
        setSession(s ?? null);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sessionId]);
  useFocusEffect(load);

  const groups = useMemo(() => {
    if (!session) return [];
    const list: {
      exerciseId: number;
      name: string;
      muscleGroup: MuscleGroup;
      sets: DetailSet[];
    }[] = [];
    for (const s of session.sets) {
      let group = list.find((g) => g.exerciseId === s.exerciseId);
      if (!group) {
        group = {
          exerciseId: s.exerciseId,
          name: s.exercise.name,
          muscleGroup: s.exercise.muscleGroup,
          sets: [],
        };
        list.push(group);
      }
      group.sets.push(s);
    }
    return list;
  }, [session]);

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: t.colors.background }]}>
        <ActivityIndicator color={t.colors.primary} />
      </View>
    );
  }

  if (!session) {
    return (
      <View style={[styles.center, { backgroundColor: t.colors.background }]}>
        <EmptyState
          icon="alert-circle-outline"
          title="Session not found"
          message="This workout may have been deleted."
        />
      </View>
    );
  }

  const duration =
    session.endedAt && session.startedAt
      ? Math.round(
          (session.endedAt.getTime() - session.startedAt.getTime()) / 1000,
        )
      : 0;
  const prCount = session.sets.filter((s) => s.isPr).length;

  return (
    <ScrollView
      style={{ backgroundColor: t.colors.background }}
      contentContainerStyle={styles.content}
    >
      <Text style={[styles.title, { color: t.colors.text }]}>
        {session.name ?? 'Freestyle workout'}
      </Text>
      <Text style={[styles.date, { color: t.colors.textMuted }]}>
        {format(session.startedAt, 'EEEE, d MMM yyyy · h:mm a')}
      </Text>

      <View style={{ marginTop: 16 }}>
        <WorkoutSummaryCard
          durationSeconds={duration}
          totalVolumeKg={session.totalVolumeKg}
          setsCount={session.sets.length}
          exercisesCount={groups.length}
          prCount={prCount}
          weightUnit={weightUnit}
        />
      </View>

      {(session.mood || session.energy) && (
        <View style={styles.moodRow}>
          {session.mood ? (
            <Text style={{ color: t.colors.textSecondary }}>
              Mood {MOOD_EMOJIS[session.mood - 1] ?? ''}
            </Text>
          ) : null}
          {session.energy ? (
            <Text style={{ color: t.colors.textSecondary }}>
              Energy {ENERGY_EMOJIS[session.energy - 1] ?? ''}
            </Text>
          ) : null}
        </View>
      )}

      {session.notes ? (
        <Card style={{ marginTop: 12 }}>
          <Text style={{ color: t.colors.textSecondary, fontStyle: 'italic' }}>
            {session.notes}
          </Text>
        </Card>
      ) : null}

      {groups.map((group) => (
        <Card key={group.exerciseId} style={{ marginTop: 12 }}>
          <View style={styles.exHeader}>
            <Text style={{ color: t.colors.text, fontWeight: '700', fontSize: 16, flex: 1 }}>
              {group.name}
            </Text>
            <IconButton
              icon="chart-line"
              size={18}
              style={{ margin: 0 }}
              iconColor={t.colors.primary}
              accessibilityLabel={`${group.name} progress`}
              onPress={() =>
                navigation.navigate('AnalyticsTab', {
                  screen: 'StrengthProgress',
                  params: { exerciseId: group.exerciseId },
                  initial: false,
                })
              }
            />
            <View
              style={[
                styles.pill,
                { backgroundColor: `${MUSCLE_COLORS[group.muscleGroup]}22` },
              ]}
            >
              <Text
                style={{
                  color: MUSCLE_COLORS[group.muscleGroup],
                  fontSize: 11,
                  fontWeight: '700',
                }}
              >
                {MUSCLE_LABELS[group.muscleGroup]}
              </Text>
            </View>
          </View>
          {group.sets.map((s, i) => (
            <View key={s.id} style={styles.setLine}>
              <Text style={[styles.setNum, { color: t.colors.textMuted }]}>
                {setLabel(group.sets, i)}
              </Text>
              <Text style={{ color: t.colors.text, flex: 1 }}>
                {formatWeight(s.weightKg, weightUnit)} × {s.reps}
                {s.rpe != null ? `  @${trimNumber(s.rpe)}` : ''}
              </Text>
              {s.isPr ? (
                <MaterialCommunityIcons
                  name="trophy"
                  size={16}
                  color={t.colors.warning}
                />
              ) : null}
            </View>
          ))}
        </Card>
      ))}

      <Button
        mode="outlined"
        icon="trash-can-outline"
        textColor={t.colors.danger}
        style={[styles.deleteBtn, { borderColor: t.colors.danger }]}
        onPress={() => setConfirmVisible(true)}
      >
        Delete this workout
      </Button>

      <ConfirmDialog
        visible={confirmVisible}
        icon="trash-can-outline"
        destructive
        title="Delete workout?"
        message="This permanently removes the session and all its logged sets."
        confirmLabel="Delete"
        onConfirm={handleDelete}
        onDismiss={() => setConfirmVisible(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16, paddingBottom: 40 },
  title: { fontSize: 22, fontWeight: '800' },
  date: { fontSize: 13, marginTop: 2 },
  moodRow: { flexDirection: 'row', gap: 20, marginTop: 14 },
  exHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  pill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  setLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 5,
  },
  setNum: { width: 20, fontWeight: '700', fontSize: 13 },
  deleteBtn: { marginTop: 24 },
});
