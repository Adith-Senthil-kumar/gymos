import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { format } from 'date-fns';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Modal, Portal, Searchbar, Text } from 'react-native-paper';
import { SimpleBarChart } from '@/components/charts/SimpleBarChart';
import { StrengthLineChart } from '@/components/charts/StrengthLineChart';
import { SectionCard } from '@/components/analytics/SectionCard';
import { Segmented } from '@/components/ui';
import { db } from '@/db/client';
import {
  getAllTimePRs,
  getStrengthProgress,
  type RepPR,
  type StrengthPoint,
} from '@/db/queries';
import { exercises as exercisesTable } from '@/db/schema';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useSettingsStore } from '@/store/settingsStore';
import { formatWeight } from '@/utils/format';

const PERIODS = ['1M', '3M', '6M', '1Y', 'All'] as const;
type Period = (typeof PERIODS)[number];

function sinceFor(period: Period): Date | undefined {
  if (period === 'All') return undefined;
  const days =
    period === '1M' ? 30 : period === '3M' ? 90 : period === '6M' ? 180 : 365;
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d;
}

export default function StrengthProgressScreen() {
  const t = useAppTheme();
  const weightUnit = useSettingsStore((s) => s.weightUnit);
  const { data: allExercises } = useLiveQuery(
    db.select().from(exercisesTable).orderBy(exercisesTable.name),
  );

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [period, setPeriod] = useState<Period>('3M');
  const [points, setPoints] = useState<StrengthPoint[]>([]);
  const [prs, setPrs] = useState<RepPR[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');

  useEffect(() => {
    if (selectedId == null && allExercises.length > 0) {
      const bench = allExercises.find((e) => e.name === 'Bench Press');
      setSelectedId(bench?.id ?? allExercises[0]?.id ?? null);
    }
  }, [allExercises, selectedId]);

  const loadAll = useCallback(() => {
    if (selectedId == null) return;
    getStrengthProgress(selectedId, sinceFor(period))
      .then(setPoints)
      .catch(() => undefined);
    getAllTimePRs(selectedId).then(setPrs).catch(() => undefined);
  }, [selectedId, period]);

  useEffect(loadAll, [loadAll]);
  useFocusEffect(loadAll);

  const selectedName =
    allExercises.find((e) => e.id === selectedId)?.name ?? 'Select exercise';

  const lineData = points.map((p, i) => ({
    x: i,
    y: Math.round(p.estimatedOneRM),
    label: format(p.date, 'd MMM'),
    detail: `${formatWeight(p.weightKg, weightUnit)} × ${p.reps}`,
  }));

  const volStep = Math.max(1, Math.ceil(points.length / 6));
  const volumeData = points.map((p, i) => ({
    label: i % volStep === 0 ? format(p.date, 'd/M') : '',
    value: Math.round(p.volume),
  }));

  const lastPoint = points[points.length - 1];
  const firstPoint = points[0];
  const currentKg = lastPoint?.estimatedOneRM ?? 0;
  const deltaKg = currentKg - (firstPoint?.estimatedOneRM ?? 0);

  const recentRange = useMemo(() => {
    const dated = prs.filter((p) => p.date);
    dated.sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0));
    return dated[0]?.repRange ?? null;
  }, [prs]);

  const pickerMatches = allExercises.filter((e) =>
    e.name.toLowerCase().includes(pickerQuery.trim().toLowerCase()),
  );

  return (
    <ScrollView
      style={{ backgroundColor: t.colors.background }}
      contentContainerStyle={styles.content}
    >
      <Pressable
        onPress={() => setPickerOpen(true)}
        style={[
          styles.picker,
          { backgroundColor: t.colors.card, borderColor: t.colors.border },
        ]}
      >
        <View style={[styles.pickerIcon, { backgroundColor: `${t.colors.primary}1A` }]}>
          <MaterialCommunityIcons name="arm-flex" size={18} color={t.colors.primary} />
        </View>
        <Text style={{ color: t.colors.text, fontWeight: '700', flex: 1 }}>
          {selectedName}
        </Text>
        <MaterialCommunityIcons name="chevron-down" size={22} color={t.colors.textMuted} />
      </Pressable>

      <Segmented
        style={styles.periods}
        value={period}
        onChange={setPeriod}
        options={PERIODS.map((p) => ({ value: p, label: p }))}
      />

      <SectionCard
        title="Estimated 1RM"
        icon="trending-up"
        right={
          <Text style={{ color: t.colors.text, fontWeight: '800', fontSize: 16 }}>
            {currentKg > 0 ? formatWeight(currentKg, weightUnit) : '—'}
          </Text>
        }
      >
        <StrengthLineChart data={lineData} unitLabel={weightUnit} />
        {points.length > 1 && Math.abs(deltaKg) >= 0.5 ? (
          <Text
            style={{
              color: deltaKg >= 0 ? t.colors.success : t.colors.danger,
              fontSize: 12,
              marginTop: 8,
              fontWeight: '600',
            }}
          >
            {deltaKg >= 0 ? '▲' : '▼'} {formatWeight(Math.abs(deltaKg), weightUnit)} over {period}
          </Text>
        ) : null}
      </SectionCard>

      <SectionCard title="Volume per session" icon="chart-bar">
        <SimpleBarChart data={volumeData} color={t.colors.info} height={180} />
      </SectionCard>

      <SectionCard title="All-time PRs" icon="trophy">
        {prs.every((p) => p.weightKg === 0) ? (
          <Text style={{ color: t.colors.textMuted }}>
            Log sets for this exercise to see PRs.
          </Text>
        ) : (
          prs.map((pr) => (
            <View key={pr.repRange} style={styles.prRow}>
              <View style={[styles.rangeChip, { backgroundColor: t.colors.surfaceVariant }]}>
                <Text style={{ color: t.colors.textSecondary, fontWeight: '800', fontSize: 12 }}>
                  {pr.repRange}RM
                </Text>
              </View>
              <Text style={{ color: t.colors.text, fontWeight: '700', flex: 1 }}>
                {pr.weightKg > 0 ? formatWeight(pr.weightKg, weightUnit) : '—'}
              </Text>
              <Text style={{ color: t.colors.textMuted, fontSize: 12 }}>
                {pr.date ? format(pr.date, 'd MMM yy') : ''}
              </Text>
              {recentRange === pr.repRange && pr.weightKg > 0 ? (
                <View style={[styles.badge, { backgroundColor: t.colors.warning }]}>
                  <Text style={styles.badgeText}>New PR</Text>
                </View>
              ) : null}
            </View>
          ))
        )}
      </SectionCard>

      <Portal>
        <Modal
          visible={pickerOpen}
          onDismiss={() => setPickerOpen(false)}
          contentContainerStyle={[
            styles.modal,
            { backgroundColor: t.colors.surface, borderRadius: t.radius.lg },
          ]}
        >
          <Searchbar
            placeholder="Search exercise"
            value={pickerQuery}
            onChangeText={setPickerQuery}
            style={{ backgroundColor: t.colors.surfaceVariant }}
            inputStyle={{ color: t.colors.text }}
          />
          <ScrollView style={{ maxHeight: 360, marginTop: 8 }}>
            {pickerMatches.map((e) => (
              <Pressable
                key={e.id}
                onPress={() => {
                  setSelectedId(e.id);
                  setPickerOpen(false);
                  setPickerQuery('');
                }}
                style={styles.pickerItem}
              >
                <Text style={{ color: t.colors.text }}>{e.name}</Text>
                {e.id === selectedId ? (
                  <MaterialCommunityIcons
                    name="check"
                    size={18}
                    color={t.colors.primary}
                  />
                ) : null}
              </Pressable>
            ))}
          </ScrollView>
        </Modal>
      </Portal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32 },
  picker: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    padding: 10,
  },
  pickerIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  periods: { marginTop: 12 },
  prRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7 },
  rangeChip: {
    minWidth: 46,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    alignItems: 'center',
  },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  modal: { margin: 20, padding: 16, maxHeight: '80%' },
  pickerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
});
