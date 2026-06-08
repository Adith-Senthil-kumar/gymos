import { useFocusEffect } from '@react-navigation/native';
import { format } from 'date-fns';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text } from 'react-native-paper';
import { MuscleMapBody } from '@/components/analytics/MuscleMapBody';
import { SectionCard } from '@/components/analytics/SectionCard';
import { Segmented } from '@/components/ui';
import { getLastTrainedByMuscle, getWeeklyVolumeByMuscle } from '@/db/queries';
import {
  MUSCLE_COLORS,
  MUSCLE_HEAT,
  MUSCLE_LABELS,
  muscleHeatColor,
} from '@/constants/muscles';
import { useAppTheme } from '@/hooks/useAppTheme';
import { MUSCLE_GROUPS, type MuscleGroup } from '@/db/schema';
import { parseDateKey } from '@/utils/date';

type Period = 'this' | 'last' | '30d';

function periodRange(p: Period): { start: Date; end: Date } {
  const now = new Date();
  if (p === '30d') {
    const s = new Date(now);
    s.setDate(s.getDate() - 29);
    s.setHours(0, 0, 0, 0);
    return { start: s, end: now };
  }
  const startThis = new Date(now);
  startThis.setHours(0, 0, 0, 0);
  startThis.setDate(now.getDate() - now.getDay());
  if (p === 'this') return { start: startThis, end: now };
  const startLast = new Date(startThis);
  startLast.setDate(startThis.getDate() - 7);
  const endLast = new Date(startThis);
  endLast.setSeconds(endLast.getSeconds() - 1);
  return { start: startLast, end: endLast };
}

const LEGEND = [
  { label: '0', sets: 0 },
  { label: '1-6', sets: 4 },
  { label: '7-12', sets: 9 },
  { label: '13-20', sets: 16 },
  { label: '20+', sets: 22 },
];

const RECOVERY_LEGEND = [
  { label: 'Today', color: MUSCLE_HEAT[3] },
  { label: '1d', color: MUSCLE_HEAT[2] },
  { label: '2d', color: MUSCLE_HEAT[1] },
  { label: '3d+', color: MUSCLE_HEAT[0] },
];

/** Whole days since a YYYY-MM-DD key; null when never trained. */
function daysSince(dateKey: string | undefined): number | null {
  if (!dateKey) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const then = parseDateKey(dateKey);
  return Math.max(0, Math.round((today.getTime() - then.getTime()) / 86400000));
}

/** Recovery intensity 1-4 (4 = trained today / most fatigued). */
function recoveryIntensity(days: number | null): number {
  if (days == null || days >= 3) return 1;
  if (days === 0) return 4;
  if (days === 1) return 3;
  return 2;
}

function recoveryColor(days: number | null): string {
  return MUSCLE_HEAT[recoveryIntensity(days) - 1] ?? MUSCLE_HEAT[0];
}

export default function MuscleMapScreen() {
  const t = useAppTheme();
  const { width: winW } = useWindowDimensions();
  const [period, setPeriod] = useState<Period>('this');
  const [setsByMuscle, setSetsByMuscle] = useState<
    Partial<Record<MuscleGroup, number>>
  >({});
  const [lastTrained, setLastTrained] = useState<
    Partial<Record<MuscleGroup, string>>
  >({});
  const [selected, setSelected] = useState<MuscleGroup | null>(null);
  const [mode, setMode] = useState<'volume' | 'recovery'>('volume');

  const load = useCallback(() => {
    const { start, end } = periodRange(period);
    getWeeklyVolumeByMuscle(start, end)
      .then((rows) => {
        const map: Partial<Record<MuscleGroup, number>> = {};
        for (const r of rows) map[r.muscleGroup] = r.totalSets;
        setSetsByMuscle(map);
      })
      .catch(() => undefined);
    getLastTrainedByMuscle().then(setLastTrained).catch(() => undefined);
  }, [period]);

  useFocusEffect(load);

  const maxSets = useMemo(
    () => Math.max(1, ...MUSCLE_GROUPS.map((m) => setsByMuscle[m] ?? 0)),
    [setsByMuscle],
  );

  const sortedBalance = useMemo(
    () =>
      [...MUSCLE_GROUPS].sort(
        (a, b) => (setsByMuscle[b] ?? 0) - (setsByMuscle[a] ?? 0),
      ),
    [setsByMuscle],
  );

  const recoveryIntensityByMuscle = useMemo(() => {
    const map: Partial<Record<MuscleGroup, number>> = {};
    for (const m of MUSCLE_GROUPS) {
      map[m] = recoveryIntensity(daysSince(lastTrained[m]));
    }
    return map;
  }, [lastTrained]);

  const recoverySorted = useMemo(
    () =>
      [...MUSCLE_GROUPS]
        .filter((m) => m !== 'cardio')
        .sort(
          (a, b) =>
            (daysSince(lastTrained[a]) ?? Infinity) -
            (daysSince(lastTrained[b]) ?? Infinity),
        ),
    [lastTrained],
  );

  return (
    <ScrollView
      style={{ backgroundColor: t.colors.background }}
      contentContainerStyle={styles.content}
    >
      <Segmented
        value={mode}
        onChange={(m) => {
          setMode(m);
          setSelected(null);
        }}
        options={[
          { value: 'volume', label: 'Volume' },
          { value: 'recovery', label: 'Recovery' },
        ]}
      />

      {mode === 'volume' ? (
        <Segmented
          style={styles.modeGap}
          value={period}
          onChange={setPeriod}
          options={[
            { value: 'this', label: 'This Week' },
            { value: 'last', label: 'Last Week' },
            { value: '30d', label: '30 Days' },
          ]}
        />
      ) : null}

      <SectionCard
        title={mode === 'recovery' ? 'Recovery status' : 'Muscle activation'}
        icon={mode === 'recovery' ? 'heart-pulse' : 'human-handsup'}
      >
        <View style={styles.bodyWrap}>
          <MuscleMapBody
            setsByMuscle={setsByMuscle}
            intensityByMuscle={
              mode === 'recovery' ? recoveryIntensityByMuscle : undefined
            }
            selected={selected}
            onSelect={(m) => setSelected((cur) => (cur === m ? null : m))}
            width={Math.min(340, winW - 72)}
          />
        </View>

        {selected ? (
          <View
            style={[
              styles.tooltip,
              { backgroundColor: t.colors.surfaceVariant, borderRadius: t.radius.md },
            ]}
          >
            {mode === 'recovery'
              ? (() => {
                  const days = daysSince(lastTrained[selected]);
                  const ready = days == null || days >= 3;
                  const color = recoveryColor(days);
                  return (
                    <>
                      <View style={styles.tooltipHead}>
                        <View style={[styles.dot, { backgroundColor: color }]} />
                        <Text style={{ color: t.colors.text, fontWeight: '700' }}>
                          {MUSCLE_LABELS[selected]}
                        </Text>
                      </View>
                      <Text
                        style={{ color, fontSize: 14, fontWeight: '800', marginTop: 4 }}
                      >
                        {ready ? 'Ready to train' : 'Needs rest'}
                      </Text>
                      <Text style={{ color: t.colors.textMuted, fontSize: 12, marginTop: 2 }}>
                        {days == null
                          ? 'Not trained yet'
                          : days === 0
                            ? 'Trained today'
                            : `Trained ${days} day${days === 1 ? '' : 's'} ago`}
                      </Text>
                    </>
                  );
                })()
              : (
                  <>
                    <View style={styles.tooltipHead}>
                      <View
                        style={[styles.dot, { backgroundColor: MUSCLE_COLORS[selected] }]}
                      />
                      <Text style={{ color: t.colors.text, fontWeight: '700' }}>
                        {MUSCLE_LABELS[selected]}
                      </Text>
                    </View>
                    <Text
                      style={{ color: t.colors.textSecondary, fontSize: 13, marginTop: 4 }}
                    >
                      {setsByMuscle[selected] ?? 0} sets this period
                    </Text>
                    <Text style={{ color: t.colors.textMuted, fontSize: 12 }}>
                      Last trained:{' '}
                      {lastTrained[selected]
                        ? format(
                            parseDateKey(lastTrained[selected] as string),
                            'd MMM yyyy',
                          )
                        : 'never'}
                    </Text>
                  </>
                )}
          </View>
        ) : (
          <Text style={[styles.hint, { color: t.colors.textMuted }]}>
            {mode === 'recovery'
              ? 'Tap a muscle to check recovery'
              : 'Tap a muscle to see details'}
          </Text>
        )}

        <View style={styles.legend}>
          {mode === 'recovery'
            ? RECOVERY_LEGEND.map((l) => (
                <View key={l.label} style={styles.legendItem}>
                  <View style={[styles.swatch, { backgroundColor: l.color }]} />
                  <Text style={{ color: t.colors.textMuted, fontSize: 11 }}>
                    {l.label}
                  </Text>
                </View>
              ))
            : LEGEND.map((l) => (
                <View key={l.label} style={styles.legendItem}>
                  <View
                    style={[
                      styles.swatch,
                      {
                        backgroundColor: muscleHeatColor(
                          l.sets,
                          t.colors.surfaceVariant,
                        ),
                      },
                    ]}
                  />
                  <Text style={{ color: t.colors.textMuted, fontSize: 11 }}>
                    {l.label}
                  </Text>
                </View>
              ))}
        </View>
      </SectionCard>

      {mode === 'recovery' ? (
        <SectionCard title="Recovery by muscle" icon="heart-pulse">
          {recoverySorted.map((m) => {
            const days = daysSince(lastTrained[m]);
            const ready = days == null || days >= 3;
            const color = recoveryColor(days);
            return (
              <View key={m} style={styles.balanceRow}>
                <View style={[styles.dot, { backgroundColor: color }]} />
                <Text style={{ color: t.colors.text, width: 78, fontSize: 13 }}>
                  {MUSCLE_LABELS[m]}
                </Text>
                <Text style={{ color, flex: 1, fontSize: 13, fontWeight: '700' }}>
                  {ready ? 'Ready' : 'Resting'}
                </Text>
                <Text
                  style={{ color: t.colors.textMuted, width: 60, textAlign: 'right', fontSize: 12 }}
                >
                  {days == null ? 'never' : days === 0 ? 'today' : `${days}d ago`}
                </Text>
              </View>
            );
          })}
        </SectionCard>
      ) : (
        <SectionCard title="Muscle balance" icon="scale-balance">
          {sortedBalance.map((m) => {
            const sets = setsByMuscle[m] ?? 0;
            return (
              <View key={m} style={styles.balanceRow}>
                <View style={[styles.dot, { backgroundColor: MUSCLE_COLORS[m] }]} />
                <Text style={{ color: t.colors.text, width: 78, fontSize: 13 }}>
                  {MUSCLE_LABELS[m]}
                </Text>
                <View style={[styles.balanceTrack, { backgroundColor: t.colors.surfaceVariant }]}>
                  <View
                    style={{
                      width: `${(sets / maxSets) * 100}%`,
                      height: '100%',
                      borderRadius: 5,
                      backgroundColor: MUSCLE_COLORS[m],
                    }}
                  />
                </View>
                <Text style={{ color: t.colors.textSecondary, width: 46, textAlign: 'right', fontSize: 13 }}>
                  {sets}
                </Text>
              </View>
            );
          })}
        </SectionCard>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32 },
  modeGap: { marginTop: 10 },
  bodyWrap: { alignItems: 'center' },
  tooltip: { padding: 12, marginTop: 12 },
  tooltipHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  hint: { textAlign: 'center', marginTop: 12 },
  legend: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  legendItem: { alignItems: 'center', gap: 4 },
  swatch: { width: 22, height: 14, borderRadius: 3 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  balanceRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
  balanceTrack: { flex: 1, height: 9, borderRadius: 5, overflow: 'hidden' },
});
