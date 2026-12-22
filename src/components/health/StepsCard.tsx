import { format, subDays } from 'date-fns';
import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { SectionCard } from '@/components/analytics/SectionCard';
import { SimpleBarChart } from '@/components/charts/SimpleBarChart';
import { MacroBar } from '@/components/diet/MacroBar';
import { Segmented } from '@/components/ui';
import type { DailyLog } from '@/db/schema';
import { useAppTheme } from '@/hooks/useAppTheme';
import { toDateKey } from '@/utils/date';

type Day = 'today' | 'yesterday';

interface StepsCardProps {
  /** Recent daily logs, any order. */
  logs: DailyLog[];
  goal: number;
  onSave: (date: string, steps: number) => void;
}

/** Daily step total against the goal, typed in from a phone or watch. */
export function StepsCard({ logs, goal, onSave }: StepsCardProps) {
  const t = useAppTheme();
  const [day, setDay] = useState<Day>('today');
  const [text, setText] = useState('');

  const now = new Date();
  const stepsOn = (d: Date) =>
    logs.find((l) => l.date === toDateKey(d))?.steps ?? 0;
  const date = day === 'today' ? now : subDays(now, 1);
  const saved = stepsOn(date);

  useEffect(() => {
    setText(saved > 0 ? String(saved) : '');
  }, [saved, day]);

  const week = Array.from({ length: 7 }, (_, i) => {
    const d = subDays(now, 6 - i);
    return { label: format(d, 'EEEEE'), value: stepsOn(d) };
  });
  const entered = parseInt(text, 10) || 0;

  return (
    <SectionCard title="Steps" icon="shoe-print" iconColor={t.colors.success}>
      <MacroBar
        label="Today"
        value={stepsOn(now)}
        goal={goal}
        color={t.colors.success}
        unit=""
      />
      <Segmented
        value={day}
        onChange={setDay}
        options={[
          { value: 'today', label: 'Today' },
          { value: 'yesterday', label: 'Yesterday' },
        ]}
      />
      <View style={styles.row}>
        <TextInput
          value={text}
          onChangeText={(v) => setText(v.replace(/[^0-9]/g, '').slice(0, 6))}
          keyboardType="number-pad"
          placeholder="Total from your phone or watch"
          placeholderTextColor={t.colors.textMuted}
          accessibilityLabel={`Total steps ${day}`}
          style={[
            styles.input,
            {
              color: t.colors.text,
              backgroundColor: t.colors.surfaceVariant,
              borderColor: t.colors.border,
            },
          ]}
        />
        <Button
          mode="contained-tonal"
          disabled={entered === saved}
          onPress={() => onSave(toDateKey(date), entered)}
        >
          Save
        </Button>
      </View>
      {week.some((d) => d.value > 0) ? (
        <View style={{ marginTop: 14 }}>
          <Text style={[styles.caption, { color: t.colors.textMuted }]}>
            Last 7 days
          </Text>
          <SimpleBarChart data={week} goal={goal} height={130} color={t.colors.success} />
        </View>
      ) : null}
    </SectionCard>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
  input: { flex: 1, minWidth: 0, borderWidth: 1, borderRadius: 10, padding: 10, fontSize: 15 },
  caption: { fontSize: 12, fontWeight: '600' },
});
