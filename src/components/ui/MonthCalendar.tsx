import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useAppTheme } from '@/hooks/useAppTheme';
import {
  addMonths,
  getMonthMatrix,
  monthLabel,
  parseDateKey,
  todayKey,
  toDateKey,
  WEEKDAY_LABELS,
} from '@/utils/date';

interface MonthCalendarProps {
  /** Day the calendar opens on, shown filled in (YYYY-MM-DD). */
  selectedKey: string;
  /** Extra condition for a day to be pickable; future days never are. */
  isEnabled?: (key: string) => boolean;
  /** First and last day of the month being shown, whenever it changes. */
  onMonthChange?: (first: string, last: string) => void;
  onPick: (key: string) => void;
}

/** Month grid for picking a day up to today. */
export function MonthCalendar({
  selectedKey,
  isEnabled,
  onMonthChange,
  onPick,
}: MonthCalendarProps) {
  const t = useAppTheme();
  const [cursor, setCursor] = useState(() => {
    const d = parseDateKey(selectedKey);
    return { year: d.getFullYear(), month: d.getMonth() };
  });

  const move = (delta: number) => {
    const next = addMonths(cursor.year, cursor.month, delta);
    setCursor(next);
    onMonthChange?.(
      toDateKey(new Date(next.year, next.month, 1)),
      toDateKey(new Date(next.year, next.month + 1, 0)),
    );
  };

  const arrow = (delta: 1 | -1) => (
    <Pressable
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={delta < 0 ? 'Previous month' : 'Next month'}
      onPress={() => move(delta)}
    >
      <MaterialCommunityIcons
        name={delta < 0 ? 'chevron-left' : 'chevron-right'}
        size={26}
        color={t.colors.textSecondary}
      />
    </Pressable>
  );

  return (
    <View>
      <View style={styles.monthRow}>
        {arrow(-1)}
        <Text style={{ color: t.colors.text, fontWeight: '800', fontSize: 15 }}>
          {monthLabel(cursor.year, cursor.month)}
        </Text>
        {arrow(1)}
      </View>
      <View style={styles.weekHead}>
        {WEEKDAY_LABELS.map((w, i) => (
          <Text
            key={`${w}-${i}`}
            style={[styles.weekday, { color: t.colors.textMuted }]}
          >
            {w}
          </Text>
        ))}
      </View>
      {getMonthMatrix(cursor.year, cursor.month).map((week, wi) => (
        <View key={wi} style={styles.week}>
          {week.map((day) => {
            const key = toDateKey(day);
            const inMonth = day.getMonth() === cursor.month;
            const selected = key === selectedKey;
            const enabled =
              inMonth && key <= todayKey() && (isEnabled?.(key) ?? true);
            return (
              <Pressable
                key={key}
                disabled={!enabled}
                accessibilityRole="button"
                accessibilityLabel={day.toDateString()}
                accessibilityState={{ selected, disabled: !enabled }}
                onPress={() => onPick(key)}
                style={[
                  styles.day,
                  enabled && { backgroundColor: `${t.colors.primary}1A` },
                  selected && inMonth && { backgroundColor: t.colors.primary },
                ]}
              >
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: enabled ? '800' : '500',
                    opacity: inMonth ? 1 : 0.35,
                    color:
                      selected && inMonth
                        ? t.colors.onPrimary
                        : enabled
                          ? t.colors.primary
                          : t.colors.textMuted,
                  }}
                >
                  {day.getDate()}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  weekHead: { flexDirection: 'row', marginBottom: 4 },
  weekday: { flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '700' },
  week: { flexDirection: 'row' },
  day: {
    flex: 1,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    margin: 2,
    borderRadius: 10,
  },
});
