import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text, TextInput } from 'react-native-paper';
import { Chip, GradientButton, Segmented, SheetModal } from '@/components/ui';
import { DIET_PHASES } from '@/constants/dietPhases';
import { useAppTheme } from '@/hooks/useAppTheme';
import {
  useSettingsStore,
  type ActivityLevel,
  type Sex,
} from '@/store/settingsStore';
import { toDisplayWeight, toKg, trimNumber } from '@/utils/format';
import {
  ACTIVITY_LABELS,
  computeTDEE,
  macroGramsFromCalories,
} from '@/utils/nutrition';

const CM_PER_INCH = 2.54;
const ACTIVITIES: ActivityLevel[] = [
  'sedentary',
  'light',
  'moderate',
  'active',
  'very_active',
];

const parse = (s: string): number => {
  const n = parseFloat(s.replace(',', '.'));
  return Number.isFinite(n) ? Math.max(0, n) : 0;
};

interface TdeeCalculatorProps {
  visible: boolean;
  onDismiss: () => void;
}

export function TdeeCalculator({ visible, onDismiss }: TdeeCalculatorProps) {
  return (
    <SheetModal
      visible={visible}
      onDismiss={onDismiss}
      title="TDEE calculator"
      subtitle="Estimate how much energy you burn in a day"
    >
      {/* Mounted per open, so fields always start from the saved profile. */}
      {visible ? <TdeeForm onDone={onDismiss} /> : null}
    </SheetModal>
  );
}

function TdeeForm({ onDone }: { onDone: () => void }) {
  const t = useAppTheme();
  const profile = useSettingsStore((s) => s.profile);
  const weightUnit = useSettingsStore((s) => s.weightUnit);
  const measureUnit = useSettingsStore((s) => s.measureUnit);
  const phase = DIET_PHASES[useSettingsStore((s) => s.dietPhase)];
  const proteinPct = useSettingsStore((s) => s.proteinPct);
  const carbsPct = useSettingsStore((s) => s.carbsPct);
  const fatPct = useSettingsStore((s) => s.fatPct);
  const setProfile = useSettingsStore((s) => s.setProfile);
  const setCalorieGoal = useSettingsStore((s) => s.setCalorieGoal);

  const cmPerUnit = measureUnit === 'inches' ? CM_PER_INCH : 1;
  const [age, setAge] = useState(profile.age ? String(profile.age) : '');
  const [sex, setSex] = useState<Sex>(profile.sex);
  const [activity, setActivity] = useState<ActivityLevel>(
    profile.activityLevel,
  );
  const [heightStr, setHeightStr] = useState(
    profile.heightCm ? trimNumber(profile.heightCm / cmPerUnit) : '',
  );
  const [weightStr, setWeightStr] = useState(
    profile.bodyWeightKg
      ? trimNumber(toDisplayWeight(profile.bodyWeightKg, weightUnit))
      : '',
  );

  const ageN = parse(age);
  const heightCm = parse(heightStr) * cmPerUnit;
  const weightKg = toKg(parse(weightStr), weightUnit);
  const valid = ageN > 0 && heightCm > 0 && weightKg > 0;
  const tdee = valid
    ? computeTDEE({ sex, weightKg, heightCm, age: ageN, activity })
    : 0;
  // Same rule as picking a phase in Settings: the phase shifts the target.
  const goal = tdee + phase.calorieOffset;
  const macros = macroGramsFromCalories(goal, proteinPct, carbsPct, fatPct);

  const apply = () => {
    if (!valid) return;
    setProfile({
      age: ageN,
      heightCm,
      bodyWeightKg: weightKg,
      sex,
      activityLevel: activity,
    });
    setCalorieGoal(goal);
    onDone();
  };

  return (
    <View>
      <TextInput
        mode="outlined"
        label="Age"
        value={age}
        onChangeText={setAge}
        keyboardType="number-pad"
      />

      <Text style={[styles.label, { color: t.colors.textSecondary }]}>Sex</Text>
      <Segmented
        value={sex}
        onChange={setSex}
        options={[
          { value: 'male', label: 'Male' },
          { value: 'female', label: 'Female' },
        ]}
      />

      <TextInput
        mode="outlined"
        label={`Height (${measureUnit === 'inches' ? 'in' : 'cm'})`}
        value={heightStr}
        onChangeText={setHeightStr}
        keyboardType="decimal-pad"
        style={styles.field}
      />
      <TextInput
        mode="outlined"
        label={`Weight (${weightUnit})`}
        value={weightStr}
        onChangeText={setWeightStr}
        keyboardType="decimal-pad"
        style={styles.field}
      />

      <Text style={[styles.label, { color: t.colors.textSecondary }]}>
        Activity level
      </Text>
      <View style={styles.chips}>
        {ACTIVITIES.map((a) => (
          <Chip
            key={a}
            label={ACTIVITY_LABELS[a]}
            active={activity === a}
            onPress={() => setActivity(a)}
          />
        ))}
      </View>

      {valid ? (
        <View
          style={[
            styles.result,
            { backgroundColor: `${t.colors.primary}14`, borderRadius: t.radius.md },
          ]}
        >
          <Text style={{ color: t.colors.textSecondary }}>
            {phase.calorieOffset === 0
              ? 'Estimated daily energy'
              : `${phase.label} target (you burn ~${tdee.toLocaleString()} kcal)`}
          </Text>
          <Text style={[styles.tdee, { color: t.colors.primary }]}>
            {goal.toLocaleString()} kcal
          </Text>
          <Text style={{ color: t.colors.textSecondary, fontSize: 13 }}>
            {macros.protein}g P · {macros.carbs}g C · {macros.fat}g F
          </Text>
        </View>
      ) : (
        <Text style={[styles.hint, { color: t.colors.textMuted }]}>
          Enter age, height, and weight to calculate.
        </Text>
      )}

      <GradientButton
        label="Set as my goal"
        icon="check"
        style={{ marginTop: 20 }}
        disabled={!valid}
        onPress={apply}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 13, fontWeight: '600', marginTop: 16, marginBottom: 8 },
  field: { marginTop: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  result: { padding: 16, marginTop: 20, alignItems: 'center' },
  tdee: { fontSize: 30, fontWeight: '900', marginVertical: 4 },
  hint: { marginTop: 16, textAlign: 'center' },
});
