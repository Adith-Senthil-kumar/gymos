import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { SheetModal } from '@/components/ui';
import { getNutritionHistory } from '@/db/queries';
import { useAppTheme } from '@/hooks/useAppTheme';
import {
  addMonths,
  getMonthMatrix,
  isSameDay,
  monthLabel,
  parseDateKey,
  toDateKey,
  WEEKDAY_LABELS,
} from '@/utils/date';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
type Step = 'menu' | 'calendar' | 'mode';

interface Props {
  visible: boolean;
  onDismiss: () => void;
  /** The day we're copying INTO (yyyy-mm-dd). */
  currentDateKey: string;
  /** Whether the current day already has entries (drives the add/replace step). */
  targetHasEntries: boolean;
  /** Fired once a source day and copy mode are chosen. */
  onConfirm: (sourceDateKey: string, mode: 'add' | 'replace') => void;
}

function OptionRow({
  icon,
  label,
  sub,
  onPress,
  danger,
}: {
  icon: IconName;
  label: string;
  sub?: string;
  onPress: () => void;
  danger?: boolean;
}) {
  const t = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.option,
        {
          backgroundColor: t.colors.surfaceVariant,
          borderColor: t.colors.border,
          borderRadius: t.radius.md,
        },
      ]}
    >
      <MaterialCommunityIcons
        name={icon}
        size={22}
        color={danger ? t.colors.danger : t.colors.primary}
      />
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.colors.text, fontWeight: '700', fontSize: 15 }}>
          {label}
        </Text>
        {sub ? (
          <Text style={{ color: t.colors.textMuted, fontSize: 12, marginTop: 2 }}>
            {sub}
          </Text>
        ) : null}
      </View>
      <MaterialCommunityIcons
        name="chevron-right"
        size={20}
        color={t.colors.textMuted}
      />
    </Pressable>
  );
}

export function CopyDaySheet({
  visible,
  onDismiss,
  currentDateKey,
  targetHasEntries,
  onConfirm,
}: Props) {
  const t = useAppTheme();
  const [step, setStep] = useState<Step>('menu');
  const [picked, setPicked] = useState<string | null>(null);
  const [cursor, setCursor] = useState(() => {
    const d = parseDateKey(currentDateKey);
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const [loggedDays, setLoggedDays] = useState<Set<string>>(new Set());

  // Reset to the first step each time the sheet (re)opens.
  useEffect(() => {
    if (!visible) return;
    const d = parseDateKey(currentDateKey);
    setStep('menu');
    setPicked(null);
    setCursor({ year: d.getFullYear(), month: d.getMonth() });
  }, [visible, currentDateKey]);

  // Which days in the visible month have logged food (only those are selectable).
  useEffect(() => {
    if (!visible || step !== 'calendar') return;
    let active = true;
    const first = toDateKey(new Date(cursor.year, cursor.month, 1));
    const last = toDateKey(new Date(cursor.year, cursor.month + 1, 0));
    getNutritionHistory(first, last)
      .then((rows) => {
        if (active) setLoggedDays(new Set(rows.map((r) => r.date)));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [visible, step, cursor.year, cursor.month]);

  const pickSource = (key: string) => {
    setPicked(key);
    if (targetHasEntries) setStep('mode');
    else onConfirm(key, 'add');
  };

  const copyYesterday = () => {
    const d = parseDateKey(currentDateKey);
    d.setDate(d.getDate() - 1);
    pickSource(toDateKey(d));
  };

  const today = new Date();
  const weeks = getMonthMatrix(cursor.year, cursor.month);

  return (
    <SheetModal
      visible={visible}
      onDismiss={onDismiss}
      title={step === 'mode' ? 'This day already has food' : 'Copy a day'}
      subtitle={
        step === 'mode'
          ? 'Add the copied items or replace what’s logged?'
          : 'Duplicate another day’s meals into this one'
      }
    >
      {step === 'menu' ? (
        <View style={{ gap: 10 }}>
          <OptionRow
            icon="calendar-arrow-left"
            label="Copy from yesterday"
            onPress={copyYesterday}
          />
          <OptionRow
            icon="calendar-month-outline"
            label="Copy from another day"
            sub="Pick a day with logged food"
            onPress={() => setStep('calendar')}
          />
        </View>
      ) : step === 'calendar' ? (
        <View>
          <View style={styles.monthRow}>
            <Pressable
              hitSlop={8}
              onPress={() =>
                setCursor((c) => addMonths(c.year, c.month, -1))
              }
            >
              <MaterialCommunityIcons
                name="chevron-left"
                size={26}
                color={t.colors.textSecondary}
              />
            </Pressable>
            <Text style={{ color: t.colors.text, fontWeight: '800', fontSize: 15 }}>
              {monthLabel(cursor.year, cursor.month)}
            </Text>
            <Pressable
              hitSlop={8}
              onPress={() => setCursor((c) => addMonths(c.year, c.month, 1))}
            >
              <MaterialCommunityIcons
                name="chevron-right"
                size={26}
                color={t.colors.textSecondary}
              />
            </Pressable>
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

          {weeks.map((week, wi) => (
            <View key={wi} style={styles.week}>
              {week.map((day) => {
                const key = toDateKey(day);
                const inMonth = day.getMonth() === cursor.month;
                const isFuture = day > today && !isSameDay(day, today);
                const isCurrent = key === currentDateKey;
                const enabled =
                  inMonth && loggedDays.has(key) && !isFuture && !isCurrent;
                return (
                  <Pressable
                    key={key}
                    disabled={!enabled}
                    onPress={() => pickSource(key)}
                    style={[
                      styles.day,
                      enabled && {
                        backgroundColor: `${t.colors.primary}1A`,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: enabled ? '800' : '500',
                        opacity: inMonth ? 1 : 0.35,
                        color: enabled
                          ? t.colors.primary
                          : isCurrent
                            ? t.colors.textSecondary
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

          <Text style={[styles.legend, { color: t.colors.textMuted }]}>
            Only highlighted days have logged food.
          </Text>
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          <OptionRow
            icon="plus-circle-outline"
            label="Add to existing"
            sub="Keep today’s food and append the copied items"
            onPress={() => {
              if (picked) onConfirm(picked, 'add');
            }}
          />
          <OptionRow
            icon="swap-horizontal"
            label="Replace existing"
            sub="Delete today’s food first, then copy"
            danger
            onPress={() => {
              if (picked) onConfirm(picked, 'replace');
            }}
          />
        </View>
      )}
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderWidth: 1,
  },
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
  legend: { fontSize: 12, marginTop: 12, textAlign: 'center' },
});
