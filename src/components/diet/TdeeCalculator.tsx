import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import {
  Button,
  Modal,
  Portal,
  SegmentedButtons,
  Text,
  TextInput,
} from 'react-native-paper';
import { useAppTheme } from '@/hooks/useAppTheme';
import {
  useSettingsStore,
  type ActivityLevel,
  type Sex,
} from '@/store/settingsStore';
import {
  ACTIVITY_LABELS,
  computeTDEE,
  macroGramsFromCalories,
} from '@/utils/nutrition';

const LBS_PER_KG = 2.2046226218;
const ACTIVITIES: ActivityLevel[] = [
  'sedentary',
  'light',
  'moderate',
  'active',
  'very_active',
];

interface TdeeCalculatorProps {
  visible: boolean;
  onDismiss: () => void;
}

export function TdeeCalculator({ visible, onDismiss }: TdeeCalculatorProps) {
  const t = useAppTheme();
  const profile = useSettingsStore((s) => s.profile);
  const weightUnit = useSettingsStore((s) => s.weightUnit);
  const measureUnit = useSettingsStore((s) => s.measureUnit);
  const setProfile = useSettingsStore((s) => s.setProfile);
  const setCalorieGoal = useSettingsStore((s) => s.setCalorieGoal);
  const setMacros = useSettingsStore((s) => s.setMacros);

  const [age, setAge] = useState(profile.age ? String(profile.age) : '');
  const [sex, setSex] = useState<Sex>(profile.sex);
  const [activity, setActivity] = useState<ActivityLevel>(
    profile.activityLevel,
  );
  const [heightStr, setHeightStr] = useState(
    profile.heightCm
      ? measureUnit === 'inches'
        ? (profile.heightCm / 2.54).toFixed(1)
        : String(profile.heightCm)
      : '',
  );
  const [weightStr, setWeightStr] = useState(
    profile.bodyWeightKg
      ? weightUnit === 'lbs'
        ? (profile.bodyWeightKg * LBS_PER_KG).toFixed(1)
        : String(profile.bodyWeightKg)
      : '',
  );

  const ageN = parseFloat(age) || 0;
  const heightCm =
    measureUnit === 'inches'
      ? (parseFloat(heightStr) || 0) * 2.54
      : parseFloat(heightStr) || 0;
  const weightKg =
    weightUnit === 'lbs'
      ? (parseFloat(weightStr) || 0) / LBS_PER_KG
      : parseFloat(weightStr) || 0;
  const valid = ageN > 0 && heightCm > 0 && weightKg > 0;
  const tdee = valid
    ? computeTDEE({ sex, weightKg, heightCm, age: ageN, activity })
    : 0;
  const macros = macroGramsFromCalories(tdee, 30, 40, 30);

  const apply = () => {
    if (!valid) return;
    setProfile({
      age: ageN,
      heightCm,
      bodyWeightKg: weightKg,
      sex,
      activityLevel: activity,
    });
    setCalorieGoal(tdee);
    setMacros(30, 40, 30);
    onDismiss();
  };

  return (
    <Portal>
      <Modal
        visible={visible}
        onDismiss={onDismiss}
        contentContainerStyle={[
          styles.modal,
          { backgroundColor: t.colors.surface, borderRadius: t.radius.lg },
        ]}
      >
        <ScrollView keyboardShouldPersistTaps="handled">
          <Text variant="titleLarge" style={{ color: t.colors.text, fontWeight: '800' }}>
            TDEE Calculator
          </Text>

          <TextInput
            mode="outlined"
            label="Age"
            value={age}
            onChangeText={setAge}
            keyboardType="number-pad"
            style={styles.field}
          />

          <Text style={[styles.label, { color: t.colors.textSecondary }]}>Gender</Text>
          <SegmentedButtons
            value={sex}
            onValueChange={(v) => setSex(v as Sex)}
            buttons={[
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
              <Pressable
                key={a}
                onPress={() => setActivity(a)}
                style={[
                  styles.chip,
                  {
                    backgroundColor:
                      activity === a ? t.colors.primary : t.colors.surfaceVariant,
                    borderColor:
                      activity === a ? t.colors.primary : t.colors.border,
                  },
                ]}
              >
                <Text
                  style={{
                    color:
                      activity === a
                        ? t.colors.onPrimary
                        : t.colors.textSecondary,
                    fontWeight: '600',
                    fontSize: 12,
                  }}
                >
                  {ACTIVITY_LABELS[a]}
                </Text>
              </Pressable>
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
                Estimated daily energy
              </Text>
              <Text style={[styles.tdee, { color: t.colors.primary }]}>
                {tdee.toLocaleString()} kcal
              </Text>
              <Text style={{ color: t.colors.textSecondary, fontSize: 13 }}>
                Suggested: {macros.protein}g P · {macros.carbs}g C · {macros.fat}g F
              </Text>
            </View>
          ) : (
            <Text style={[styles.hint, { color: t.colors.textMuted }]}>
              Enter age, height, and weight to calculate.
            </Text>
          )}

          <View style={styles.actions}>
            <Button onPress={onDismiss}>Close</Button>
            <Button mode="contained" disabled={!valid} onPress={apply}>
              Set as my goal
            </Button>
          </View>
        </ScrollView>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  modal: { margin: 20, padding: 20, maxHeight: '88%' },
  label: { fontSize: 13, fontWeight: '600', marginTop: 16, marginBottom: 8 },
  field: { marginTop: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  result: { padding: 16, marginTop: 20, alignItems: 'center' },
  tdee: { fontSize: 30, fontWeight: '900', marginVertical: 4 },
  hint: { marginTop: 16, textAlign: 'center' },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 20,
  },
});
