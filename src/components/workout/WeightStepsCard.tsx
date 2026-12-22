import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { Card } from '@/components/ui';
import { useAppTheme } from '@/hooks/useAppTheme';
import {
  DEFAULT_WEIGHT_STEPS,
  useSettingsStore,
  type WeightStepKey,
  type WeightUnit,
} from '@/store/settingsStore';
import { trimNumber } from '@/utils/format';
import { LIGHT_DUMBBELL, parseWeightStep } from '@/utils/progression';

function StepRow({
  label,
  description,
  value,
  unit,
  onCommit,
}: {
  label: string;
  description?: string;
  value: number;
  unit: WeightUnit;
  onCommit: (value: number) => void;
}) {
  const t = useAppTheme();
  const [text, setText] = useState(trimNumber(value));
  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.colors.text, fontWeight: '600' }}>{label}</Text>
        {description ? (
          <Text style={{ color: t.colors.textMuted, fontSize: 12, marginTop: 1 }}>
            {description}
          </Text>
        ) : null}
      </View>
      <TextInput
        value={text}
        onChangeText={setText}
        onBlur={() => {
          // Anything unusable puts the old value back.
          const next = parseWeightStep(text) ?? value;
          setText(trimNumber(next));
          if (next !== value) onCommit(next);
        }}
        selectTextOnFocus
        keyboardType="decimal-pad"
        accessibilityLabel={`${label} step in ${unit}`}
        style={[
          styles.input,
          {
            color: t.colors.text,
            backgroundColor: t.colors.surfaceVariant,
            borderColor: t.colors.border,
          },
        ]}
      />
      <Text style={{ color: t.colors.textMuted, width: 26 }}>{unit}</Text>
    </View>
  );
}

/** Settings card: how much weight a suggestion adds, per kind of equipment. */
export function WeightStepsCard() {
  const t = useAppTheme();
  const unit = useSettingsStore((s) => s.weightUnit);
  const steps = useSettingsStore((s) => s.weightSteps[unit]);
  const setWeightStep = useSettingsStore((s) => s.setWeightStep);
  const defaults = DEFAULT_WEIGHT_STEPS[unit];

  const rows: { key: WeightStepKey; label: string; description?: string }[] = [
    { key: 'barbell', label: 'Barbell', description: 'Also weight added to dips, pull-ups and similar' },
    { key: 'legs', label: 'Big leg lifts', description: 'Squats, leg press and similar' },
    { key: 'dumbbell', label: 'Dumbbells' },
    {
      key: 'lightDumbbell',
      label: 'Light dumbbells',
      description: `Under ${LIGHT_DUMBBELL[unit]} ${unit}`,
    },
    { key: 'machine', label: 'Machines and cables' },
  ];
  const changed = rows.some(({ key }) => steps[key] !== defaults[key]);

  return (
    <Card>
      <Text style={{ color: t.colors.textMuted, fontSize: 12, marginBottom: 6 }}>
        How much a suggestion adds when you're ready for more. Match it to the
        plates and dumbbells at your gym.
      </Text>
      {rows.map(({ key, ...row }) => (
        <StepRow
          // Remount when the unit or the stored value changes.
          key={`${key}-${unit}-${steps[key]}`}
          {...row}
          unit={unit}
          value={steps[key]}
          onCommit={(value) => setWeightStep(unit, key, value)}
        />
      ))}
      {changed ? (
        <Button
          style={{ alignSelf: 'flex-start', marginTop: 4 }}
          compact
          onPress={() => rows.forEach(({ key }) => setWeightStep(unit, key, defaults[key]))}
        >
          Reset to defaults
        </Button>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  input: {
    width: 76,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 8,
    fontSize: 16,
    textAlign: 'center',
  },
});
