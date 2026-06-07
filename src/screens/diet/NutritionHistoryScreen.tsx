import { useFocusEffect } from '@react-navigation/native';
import { format } from 'date-fns';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SegmentedButtons, Text } from 'react-native-paper';
import { MacroPieChart } from '@/components/charts/MacroPieChart';
import { SimpleBarChart } from '@/components/charts/SimpleBarChart';
import { SimpleLineChart } from '@/components/charts/SimpleLineChart';
import { Card } from '@/components/ui';
import { getNutritionHistory, type DayNutrition } from '@/db/queries';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useSettingsStore } from '@/store/settingsStore';
import { MACRO_COLORS } from '@/utils/nutrition';
import { toDateKey } from '@/utils/date';

export default function NutritionHistoryScreen() {
  const t = useAppTheme();
  const calorieGoal = useSettingsStore((s) => s.calorieGoal);
  const [period, setPeriod] = useState(7);
  const [history, setHistory] = useState<DayNutrition[]>([]);

  const load = useCallback(() => {
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - (period - 1));
    getNutritionHistory(toDateKey(start), toDateKey(end))
      .then(setHistory)
      .catch(() => undefined);
  }, [period]);

  useFocusEffect(load);

  const byDay = useMemo(
    () => new Map(history.map((h) => [h.date, h])),
    [history],
  );

  const range = useMemo(() => {
    const arr: { key: string; d: Date }[] = [];
    const today = new Date();
    for (let i = period - 1; i >= 0; i -= 1) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      arr.push({ key: toDateKey(d), d });
    }
    return arr;
  }, [period]);

  const step = period === 7 ? 1 : period === 30 ? 5 : 15;
  const labelFor = (d: Date, i: number) =>
    period === 7
      ? format(d, 'EEEEE')
      : i % step === 0
        ? format(d, 'd')
        : '';

  const calData = range.map((r, i) => ({
    label: labelFor(r.d, i),
    value: Math.round(byDay.get(r.key)?.calories ?? 0),
  }));
  const proteinData = range.map((r, i) => ({
    label: labelFor(r.d, i),
    value: Math.round(byDay.get(r.key)?.protein ?? 0),
  }));

  const n = history.length;
  const avgCal = n
    ? Math.round(history.reduce((s, h) => s + h.calories, 0) / n)
    : 0;
  const avgProtein = n
    ? Math.round(history.reduce((s, h) => s + h.protein, 0) / n)
    : 0;
  const avgCarbs = n ? history.reduce((s, h) => s + h.carbs, 0) / n : 0;
  const avgFat = n ? history.reduce((s, h) => s + h.fat, 0) / n : 0;
  const onTarget = history.filter(
    (h) => h.calories >= calorieGoal * 0.9 && h.calories <= calorieGoal * 1.1,
  ).length;
  const over = history.filter((h) => h.calories > calorieGoal * 1.1).length;

  const stats = [
    { label: 'Avg calories', value: `${avgCal}` },
    { label: 'Avg protein', value: `${avgProtein}g` },
    { label: 'Days on target', value: `${onTarget}` },
    { label: 'Days over', value: `${over}` },
  ];

  return (
    <ScrollView
      style={{ backgroundColor: t.colors.background }}
      contentContainerStyle={styles.content}
    >
      <SegmentedButtons
        value={String(period)}
        onValueChange={(v) => setPeriod(Number(v))}
        buttons={[
          { value: '7', label: '7 days' },
          { value: '30', label: '30 days' },
          { value: '90', label: '90 days' },
        ]}
      />

      <Card style={styles.card}>
        <Text style={[styles.cardTitle, { color: t.colors.text }]}>
          Calories (goal {calorieGoal})
        </Text>
        <SimpleBarChart data={calData} goal={calorieGoal} />
      </Card>

      <Card style={styles.card}>
        <Text style={[styles.cardTitle, { color: t.colors.text }]}>
          Protein trend
        </Text>
        <SimpleLineChart data={proteinData} color={MACRO_COLORS.protein} />
      </Card>

      <View style={styles.statsGrid}>
        {stats.map((s) => (
          <Card key={s.label} style={styles.statTile} padded>
            <Text style={[styles.statValue, { color: t.colors.text }]}>
              {s.value}
            </Text>
            <Text style={{ color: t.colors.textSecondary, fontSize: 12 }}>
              {s.label}
            </Text>
          </Card>
        ))}
      </View>

      <Card style={styles.card}>
        <Text style={[styles.cardTitle, { color: t.colors.text }]}>
          Average macros
        </Text>
        <View style={styles.pieRow}>
          <MacroPieChart protein={avgProtein} carbs={avgCarbs} fat={avgFat} />
          <View style={styles.legend}>
            {[
              { label: 'Protein', value: avgProtein, color: MACRO_COLORS.protein },
              { label: 'Carbs', value: avgCarbs, color: MACRO_COLORS.carbs },
              { label: 'Fat', value: avgFat, color: MACRO_COLORS.fat },
            ].map((m) => (
              <View key={m.label} style={styles.legendRow}>
                <View style={[styles.dot, { backgroundColor: m.color }]} />
                <Text style={{ color: t.colors.textSecondary }}>
                  {m.label}: {Math.round(m.value)}g
                </Text>
              </View>
            ))}
          </View>
        </View>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40 },
  card: { marginTop: 16 },
  cardTitle: { fontSize: 15, fontWeight: '700', marginBottom: 12 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 },
  statTile: { flexGrow: 1, flexBasis: '45%', alignItems: 'center' },
  statValue: { fontSize: 20, fontWeight: '800' },
  pieRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  legend: { flex: 1, gap: 8 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 12, height: 12, borderRadius: 6 },
});
