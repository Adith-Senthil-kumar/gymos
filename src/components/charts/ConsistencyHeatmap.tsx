import { format } from 'date-fns';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useSettingsStore } from '@/store/settingsStore';
import { formatVolume } from '@/utils/format';
import { MONTH_NAMES, parseDateKey, toDateKey } from '@/utils/date';

const CELL = 13;
const GAP = 3;
const ROW = CELL + GAP;
const MONTH_ROW = 16;
const WEEKS = 53;

interface HeatmapDatum {
  date: string;
  value: number;
}

interface ConsistencyHeatmapProps {
  /** One row per training day; value is volume in kg (0 = bodyweight only). */
  data: HeatmapDatum[];
}

function hexAlpha(hex: string, intensity: number): string {
  const a = Math.round(Math.max(0, Math.min(1, intensity)) * 255)
    .toString(16)
    .padStart(2, '0');
  return `${hex}${a}`;
}

function HeatColumn({ index, children }: { index: number; children: React.ReactNode }) {
  const opacity = useSharedValue(0);
  useEffect(() => {
    opacity.value = withDelay(index * 8, withTiming(1, { duration: 220 }));
  }, [index, opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[{ gap: GAP }, style]}>{children}</Animated.View>;
}

export function ConsistencyHeatmap({ data }: ConsistencyHeatmapProps) {
  const t = useAppTheme();
  const [selected, setSelected] = useState<string | null>(null);

  const valueMap = useMemo(
    () => new Map(data.map((d) => [d.date, d.value])),
    [data],
  );
  const maxValue = useMemo(
    () => Math.max(1, ...data.map((d) => d.value)),
    [data],
  );

  const weightUnit = useSettingsStore((s) => s.weightUnit);
  const scrollRef = useRef<ScrollView>(null);
  const selectedValue = selected ? valueMap.get(selected) : undefined;

  const { columns, monthLabels } = useMemo(() => {
    const today = new Date();
    const start = new Date(today);
    start.setDate(today.getDate() - today.getDay() - (WEEKS - 1) * 7);
    const cols: { key: string; date: Date; future: boolean }[][] = [];
    const labels: string[] = [];
    const cursor = new Date(start);
    let lastMonth = -1;
    for (let w = 0; w < WEEKS; w += 1) {
      const week: { key: string; date: Date; future: boolean }[] = [];
      const firstMonth = cursor.getMonth();
      labels.push(
        firstMonth !== lastMonth ? (MONTH_NAMES[firstMonth] ?? '').slice(0, 3) : '',
      );
      lastMonth = firstMonth;
      for (let d = 0; d < 7; d += 1) {
        week.push({
          key: toDateKey(cursor),
          date: new Date(cursor),
          future: cursor.getTime() > today.getTime(),
        });
        cursor.setDate(cursor.getDate() + 1);
      }
      cols.push(week);
    }
    // Two labels a week apart would overlap.
    if (labels[1]) labels[0] = '';
    return { columns: cols, monthLabels: labels };
  }, []);

  const cellColor = (value: number | undefined, future: boolean) => {
    if (future) return 'transparent';
    if (value === undefined) return t.colors.surfaceVariant;
    return hexAlpha(t.colors.primary, 0.3 + 0.7 * (value / maxValue));
  };

  return (
    <View>
      <View style={styles.row}>
        {/* Day labels */}
        <View style={{ marginRight: 4 }}>
          <View style={{ height: MONTH_ROW }} />
          {['', 'Mon', '', 'Wed', '', 'Fri', ''].map((d, i) => (
            <View key={i} style={{ height: ROW, justifyContent: 'center' }}>
              <Text style={{ color: t.colors.textMuted, fontSize: 9 }}>{d}</Text>
            </View>
          ))}
        </View>

        <ScrollView
          ref={scrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          // Open on the most recent weeks; older ones are a swipe away.
          onContentSizeChange={() =>
            scrollRef.current?.scrollToEnd({ animated: false })
          }
        >
          <View>
            <View style={[styles.monthRow, { height: MONTH_ROW }]}>
              {monthLabels.map((m, i) => (
                <View key={i} style={styles.monthSlot}>
                  {m ? (
                    <Text
                      style={[styles.monthLabel, { color: t.colors.textMuted }]}
                    >
                      {m}
                    </Text>
                  ) : null}
                </View>
              ))}
            </View>
            <View style={styles.columns}>
              {columns.map((week, wi) => (
                <HeatColumn key={wi} index={wi}>
                  {week.map((cell) => (
                    <Pressable
                      key={cell.key}
                      disabled={cell.future}
                      onPress={() => setSelected(cell.key)}
                      style={{
                        width: CELL,
                        height: CELL,
                        borderRadius: 3,
                        backgroundColor: cellColor(
                          valueMap.get(cell.key),
                          cell.future,
                        ),
                      }}
                    />
                  ))}
                </HeatColumn>
              ))}
            </View>
          </View>
        </ScrollView>
      </View>

      {selected ? (
        <Text style={[styles.tooltip, { color: t.colors.textSecondary }]}>
          {format(parseDateKey(selected), 'EEE, d MMM yyyy')} —{' '}
          {selectedValue === undefined
            ? 'no workout'
            : selectedValue > 0
              ? `${formatVolume(selectedValue, weightUnit)} volume`
              : 'workout logged'}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  monthRow: { flexDirection: 'row' },
  monthSlot: { width: ROW },
  // Wider than its one-week slot, so names aren't clipped.
  monthLabel: { width: 30, fontSize: 9 },
  columns: { flexDirection: 'row', gap: GAP },
  tooltip: { marginTop: 10, fontSize: 12 },
});
