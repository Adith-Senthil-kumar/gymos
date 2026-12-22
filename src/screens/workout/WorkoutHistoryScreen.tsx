import { useNavigation } from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import { format } from 'date-fns';
import { desc, isNotNull } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useLayoutEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, IconButton, Text } from 'react-native-paper';
import { Card, EmptyState } from '@/components/ui';
import { db } from '@/db/client';
import { workoutSessions, type WorkoutSession } from '@/db/schema';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useSettingsStore } from '@/store/settingsStore';
import type { WorkoutStackParamList } from '@/types/navigation';
import {
  addMonths,
  getMonthMatrix,
  isSameDay,
  monthLabel,
  parseDateKey,
  toDateKey,
  WEEKDAY_LABELS,
} from '@/utils/date';
import { formatDuration, formatVolume } from '@/utils/format';

type Nav = StackNavigationProp<WorkoutStackParamList, 'WorkoutHistory'>;

interface DayEntry {
  count: number;
  volume: number;
  sessions: WorkoutSession[];
}

export default function WorkoutHistoryScreen() {
  const t = useAppTheme();
  const navigation = useNavigation<Nav>();
  const weightUnit = useSettingsStore((s) => s.weightUnit);

  const now = new Date();
  const [view, setView] = useState({
    year: now.getFullYear(),
    month: now.getMonth(),
  });
  const [selected, setSelected] = useState<string | null>(null);

  const { data: sessions } = useLiveQuery(
    db
      .select()
      .from(workoutSessions)
      .where(isNotNull(workoutSessions.endedAt))
      .orderBy(desc(workoutSessions.startedAt)),
  );

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Button
          icon="plus"
          compact
          textColor={t.colors.primary}
          onPress={() =>
            navigation.navigate('EditWorkout', { date: selected ?? undefined })
          }
        >
          Add
        </Button>
      ),
    });
  }, [navigation, selected, t.colors.primary]);

  const byDate = useMemo(() => {
    const map = new Map<string, DayEntry>();
    for (const s of sessions) {
      const key = toDateKey(s.startedAt);
      const entry = map.get(key) ?? { count: 0, volume: 0, sessions: [] };
      entry.count += 1;
      entry.volume += s.totalVolumeKg;
      entry.sessions.push(s);
      map.set(key, entry);
    }
    return map;
  }, [sessions]);

  const maxVolume = useMemo(
    () =>
      Math.max(
        1,
        ...Array.from(byDate.values()).map((v) => v.volume),
      ),
    [byDate],
  );

  const weeks = useMemo(
    () => getMonthMatrix(view.year, view.month),
    [view],
  );

  const selectedEntry = selected ? byDate.get(selected) : undefined;

  return (
    <ScrollView
      style={{ backgroundColor: t.colors.background }}
      contentContainerStyle={styles.content}
    >
      <Card>
        <View style={styles.monthHeader}>
          <IconButton
            icon="chevron-left"
            accessibilityLabel="Previous month"
            onPress={() => setView((v) => addMonths(v.year, v.month, -1))}
          />
          <Text style={[styles.monthLabel, { color: t.colors.text }]}>
            {monthLabel(view.year, view.month)}
          </Text>
          <IconButton
            icon="chevron-right"
            accessibilityLabel="Next month"
            onPress={() => setView((v) => addMonths(v.year, v.month, 1))}
          />
        </View>

        <View style={styles.weekRow}>
          {WEEKDAY_LABELS.map((d, i) => (
            <Text
              key={`${d}-${i}`}
              style={[styles.weekday, { color: t.colors.textMuted }]}
            >
              {d}
            </Text>
          ))}
        </View>

        {weeks.map((week, wi) => (
          <View key={wi} style={styles.weekRow}>
            {week.map((day) => {
              const key = toDateKey(day);
              const entry = byDate.get(key);
              const inMonth = day.getMonth() === view.month;
              const isToday = isSameDay(day, now);
              const isSelected = selected === key;
              const intensity = entry
                ? 0.35 + 0.65 * (entry.volume / maxVolume)
                : 0;
              return (
                <Pressable
                  key={key}
                  disabled={key > toDateKey(now)}
                  accessibilityRole="button"
                  accessibilityLabel={`${format(day, 'd MMMM')}${entry ? `, ${entry.count} logged` : ''}`}
                  onPress={() => setSelected(key)}
                  style={styles.dayCell}
                >
                  <View
                    style={[
                      styles.dayInner,
                      isSelected && {
                        borderColor: t.colors.primary,
                        borderWidth: 2,
                      },
                      isToday && !isSelected && {
                        borderColor: t.colors.border,
                        borderWidth: 1,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: inMonth ? t.colors.text : t.colors.textMuted,
                        fontWeight: isToday ? '800' : '500',
                        fontSize: 13,
                      }}
                    >
                      {day.getDate()}
                    </Text>
                    <View
                      style={[
                        styles.dot,
                        {
                          backgroundColor: entry
                            ? t.colors.primary
                            : 'transparent',
                          opacity: intensity,
                        },
                      ]}
                    />
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
      </Card>

      {selectedEntry ? (
        <View style={styles.dayList}>
          <Text style={[styles.dayListTitle, { color: t.colors.text }]}>
            {selected ? format(parseDateKey(selected), 'EEEE, d MMM') : ''}
          </Text>
          {selectedEntry.sessions.map((s) => {
            const duration =
              s.endedAt && s.startedAt
                ? Math.round(
                    (s.endedAt.getTime() - s.startedAt.getTime()) / 1000,
                  )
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
                    <Text style={{ color: t.colors.text, fontWeight: '600', flex: 1 }}>
                      {s.name ?? 'Freestyle workout'}
                    </Text>
                    <Text style={{ color: t.colors.textSecondary }}>
                      {formatVolume(s.totalVolumeKg, weightUnit)} ·{' '}
                      {formatDuration(duration)}
                    </Text>
                  </View>
                </Card>
              </Pressable>
            );
          })}
        </View>
      ) : selected ? (
        <EmptyState
          icon="calendar-plus"
          title={format(parseDateKey(selected), 'EEEE, d MMM')}
          message="Nothing logged. Forgot to track a workout?"
          actionLabel="Add workout"
          onAction={() => navigation.navigate('EditWorkout', { date: selected })}
        />
      ) : sessions.length === 0 ? (
        <EmptyState
          icon="calendar-blank"
          title="No workouts logged"
          message="Finish a workout and it'll show up on your calendar."
        />
      ) : (
        <Text style={[styles.hint, { color: t.colors.textMuted }]}>
          Tap a day to see its workouts or add one you forgot.
        </Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40 },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  monthLabel: { fontSize: 17, fontWeight: '800' },
  weekRow: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '700', paddingVertical: 6 },
  dayCell: { flex: 1, aspectRatio: 1, padding: 2 },
  dayInner: {
    flex: 1,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 3 },
  dayList: { marginTop: 20 },
  dayListTitle: { fontSize: 16, fontWeight: '800', marginBottom: 8 },
  sessionCard: { marginTop: 8 },
  sessionRow: { flexDirection: 'row', alignItems: 'center' },
  hint: { textAlign: 'center', marginTop: 24, fontSize: 13 },
});
