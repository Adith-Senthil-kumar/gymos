import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { MonthCalendar, SheetModal } from '@/components/ui';
import { getNutritionHistory } from '@/db/queries';
import { useAppTheme } from '@/hooks/useAppTheme';
import { parseDateKey, toDateKey } from '@/utils/date';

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

/** First and last day of the month `key` falls in. */
function monthRange(key: string): { first: string; last: string } {
  const d = parseDateKey(key);
  return {
    first: toDateKey(new Date(d.getFullYear(), d.getMonth(), 1)),
    last: toDateKey(new Date(d.getFullYear(), d.getMonth() + 1, 0)),
  };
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
  const [range, setRange] = useState(() => monthRange(currentDateKey));
  const [loggedDays, setLoggedDays] = useState<Set<string>>(new Set());

  // Reset to the first step each time the sheet (re)opens.
  useEffect(() => {
    if (!visible) return;
    setStep('menu');
    setPicked(null);
    setRange(monthRange(currentDateKey));
  }, [visible, currentDateKey]);

  // Which days in the visible month have logged food (only those are selectable).
  useEffect(() => {
    if (!visible || step !== 'calendar') return;
    let active = true;
    getNutritionHistory(range.first, range.last)
      .then((rows) => {
        if (active) setLoggedDays(new Set(rows.map((r) => r.date)));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [visible, step, range]);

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
          <MonthCalendar
            selectedKey={currentDateKey}
            isEnabled={(key) => loggedDays.has(key) && key !== currentDateKey}
            onMonthChange={(first, last) => setRange({ first, last })}
            onPick={pickSource}
          />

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
  legend: { fontSize: 12, marginTop: 12, textAlign: 'center' },
});
