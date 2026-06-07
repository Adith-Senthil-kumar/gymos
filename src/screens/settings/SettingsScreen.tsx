import Constants from 'expo-constants';
import { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { Button, List, SegmentedButtons, Switch, Text } from 'react-native-paper';
import { Card } from '@/components/ui';
import { TdeeCalculator } from '@/components/diet/TdeeCalculator';
import { useAppTheme } from '@/hooks/useAppTheme';
import {
  useSettingsStore,
  type MeasureUnit,
  type WeightUnit,
} from '@/store/settingsStore';
import type { ThemeMode } from '@/constants/theme';
import {
  exportBodyDataCSV,
  exportFullBackupJSON,
  exportNutritionCSV,
  exportWorkoutsCSV,
  importBackupJSON,
} from '@/utils/dataExport';
import {
  cancelAllNotifications,
  ensureNotificationPermissions,
  scheduleWaterReminder,
  scheduleWeighInReminder,
  scheduleWorkoutReminder,
} from '@/utils/notifications';
import { computeMacroGoals } from '@/utils/nutrition';

const THEME_OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
  { value: 'amoled', label: 'AMOLED' },
];

function SectionTitle({ children }: { children: string }) {
  const t = useAppTheme();
  return (
    <Text style={[styles.sectionTitle, { color: t.colors.textSecondary }]}>
      {children}
    </Text>
  );
}

export default function SettingsScreen() {
  const t = useAppTheme();
  const weightUnit = useSettingsStore((s) => s.weightUnit);
  const measureUnit = useSettingsStore((s) => s.measureUnit);
  const theme = useSettingsStore((s) => s.theme);
  const calorieGoal = useSettingsStore((s) => s.calorieGoal);
  const proteinPct = useSettingsStore((s) => s.proteinPct);
  const carbsPct = useSettingsStore((s) => s.carbsPct);
  const fatPct = useSettingsStore((s) => s.fatPct);
  const setWeightUnit = useSettingsStore((s) => s.setWeightUnit);
  const setMeasureUnit = useSettingsStore((s) => s.setMeasureUnit);
  const setTheme = useSettingsStore((s) => s.setTheme);
  const setCalorieGoal = useSettingsStore((s) => s.setCalorieGoal);
  const setMacros = useSettingsStore((s) => s.setMacros);
  const notificationsEnabled = useSettingsStore((s) => s.notificationsEnabled);
  const workoutReminders = useSettingsStore((s) => s.workoutReminders);
  const waterReminders = useSettingsStore((s) => s.waterReminders);
  const weighInReminders = useSettingsStore((s) => s.weighInReminders);
  const setNotificationsEnabled = useSettingsStore(
    (s) => s.setNotificationsEnabled,
  );
  const setReminder = useSettingsStore((s) => s.setReminder);

  const [calStr, setCalStr] = useState(String(calorieGoal));
  const [tdeeVisible, setTdeeVisible] = useState(false);

  useEffect(() => {
    setCalStr(String(calorieGoal));
  }, [calorieGoal]);

  // Re-apply the notification schedule whenever any preference changes.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await cancelAllNotifications();
      if (cancelled || !notificationsEnabled) return;
      if (workoutReminders) await scheduleWorkoutReminder(18, 0);
      if (waterReminders) await scheduleWaterReminder(120);
      if (weighInReminders) await scheduleWeighInReminder(8, 0);
    })();
    return () => {
      cancelled = true;
    };
  }, [notificationsEnabled, workoutReminders, waterReminders, weighInReminders]);

  const toggleNotifications = async (value: boolean) => {
    if (value) {
      const ok = await ensureNotificationPermissions();
      if (!ok) {
        Alert.alert(
          'Notifications',
          'Permission was not granted. Enable it in system settings to receive reminders.',
        );
      }
    }
    setNotificationsEnabled(value);
  };

  const runExport = async (fn: () => Promise<void>, label: string) => {
    try {
      await fn();
    } catch {
      Alert.alert('Export failed', `Could not export ${label}.`);
    }
  };

  const runRestore = async () => {
    const res = await importBackupJSON();
    Alert.alert(res.ok ? 'Restore complete' : 'Restore failed', res.message);
  };

  const REMINDERS = [
    { key: 'workoutReminders' as const, label: 'Workout reminder (6:00 PM)', value: workoutReminders },
    { key: 'waterReminders' as const, label: 'Water reminder (every 2h)', value: waterReminders },
    { key: 'weighInReminders' as const, label: 'Daily weigh-in (8:00 AM)', value: weighInReminders },
  ];

  const DATA_ACTIONS = [
    { title: 'Export Workouts (CSV)', icon: 'dumbbell', run: () => runExport(exportWorkoutsCSV, 'workouts') },
    { title: 'Export Nutrition (CSV)', icon: 'food-apple', run: () => runExport(exportNutritionCSV, 'nutrition') },
    { title: 'Export Body Data (CSV)', icon: 'human', run: () => runExport(exportBodyDataCSV, 'body data') },
    { title: 'Backup All (JSON)', icon: 'database-export', run: () => runExport(exportFullBackupJSON, 'backup') },
    { title: 'Restore from Backup', icon: 'database-import', run: runRestore },
  ];

  const bodyWeightKg = useSettingsStore((s) => s.profile.bodyWeightKg);
  const macros = computeMacroGoals({
    calorieGoal,
    proteinPct,
    carbsPct,
    fatPct,
    bodyWeightKg,
  });

  const commitMacro =
    (which: 'p' | 'c' | 'f') => (text: string) => {
      const n = Math.max(0, Math.min(100, parseInt(text.replace(/[^0-9]/g, ''), 10) || 0));
      if (which === 'p') setMacros(n, carbsPct, fatPct);
      else if (which === 'c') setMacros(proteinPct, n, fatPct);
      else setMacros(proteinPct, carbsPct, n);
    };

  return (
    <ScrollView
      style={{ backgroundColor: t.colors.background }}
      contentContainerStyle={styles.content}
    >
      <SectionTitle>Units</SectionTitle>
      <Card style={styles.card}>
        <Text style={[styles.rowLabel, { color: t.colors.text }]}>Weight</Text>
        <SegmentedButtons
          value={weightUnit}
          onValueChange={(v) => setWeightUnit(v as WeightUnit)}
          buttons={[
            { value: 'kg', label: 'kg' },
            { value: 'lbs', label: 'lbs' },
          ]}
        />
        <Text style={[styles.rowLabel, { color: t.colors.text, marginTop: 16 }]}>
          Measurements
        </Text>
        <SegmentedButtons
          value={measureUnit}
          onValueChange={(v) => setMeasureUnit(v as MeasureUnit)}
          buttons={[
            { value: 'cm', label: 'cm' },
            { value: 'inches', label: 'inches' },
          ]}
        />
      </Card>

      <SectionTitle>Appearance</SectionTitle>
      <Card style={styles.card}>
        <View style={styles.themeRow}>
          {THEME_OPTIONS.map((opt) => (
            <Pressable
              key={opt.value}
              onPress={() => setTheme(opt.value)}
              style={[
                styles.themeChip,
                {
                  backgroundColor:
                    theme === opt.value
                      ? t.colors.primary
                      : t.colors.surfaceVariant,
                  borderColor:
                    theme === opt.value ? t.colors.primary : t.colors.border,
                },
              ]}
            >
              <Text
                style={{
                  color:
                    theme === opt.value
                      ? t.colors.onPrimary
                      : t.colors.textSecondary,
                  fontWeight: '600',
                  fontSize: 13,
                }}
              >
                {opt.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </Card>

      <SectionTitle>Nutrition Goals</SectionTitle>
      <Card style={styles.card}>
        <Text style={[styles.rowLabel, { color: t.colors.text }]}>
          Daily calorie goal
        </Text>
        <TextInput
          value={calStr}
          onChangeText={setCalStr}
          onBlur={() => setCalorieGoal(parseInt(calStr, 10) || calorieGoal)}
          keyboardType="number-pad"
          style={[
            styles.input,
            {
              color: t.colors.text,
              backgroundColor: t.colors.surfaceVariant,
              borderColor: t.colors.border,
            },
          ]}
        />

        <Text style={[styles.rowLabel, { color: t.colors.text, marginTop: 16 }]}>
          Macro split (%)
        </Text>
        <View style={styles.macroRow}>
          {[
            { key: 'p' as const, label: 'Protein', val: proteinPct, g: macros.protein },
            { key: 'c' as const, label: 'Carbs', val: carbsPct, g: macros.carbs },
            { key: 'f' as const, label: 'Fat', val: fatPct, g: macros.fat },
          ].map((m) => (
            <View key={m.key} style={styles.macroCol}>
              <Text style={{ color: t.colors.textSecondary, fontSize: 12 }}>
                {m.label}
              </Text>
              <TextInput
                defaultValue={String(m.val)}
                onEndEditing={(e) => commitMacro(m.key)(e.nativeEvent.text)}
                keyboardType="number-pad"
                style={[
                  styles.macroInput,
                  { color: t.colors.text, borderColor: t.colors.border },
                ]}
              />
              <Text style={{ color: t.colors.textMuted, fontSize: 11 }}>
                {m.g}g
              </Text>
            </View>
          ))}
        </View>
        <Text style={[styles.note, { color: t.colors.textMuted }]}>
          Split totals {proteinPct + carbsPct + fatPct}% (aim for 100%).
        </Text>

        <Button
          mode="contained-tonal"
          icon="calculator"
          style={{ marginTop: 16 }}
          onPress={() => setTdeeVisible(true)}
        >
          TDEE Calculator
        </Button>
      </Card>

      <SectionTitle>Notifications</SectionTitle>
      <Card style={styles.card}>
        <View style={styles.switchRow}>
          <Text style={{ color: t.colors.text, fontWeight: '600' }}>
            Enable notifications
          </Text>
          <Switch
            value={notificationsEnabled}
            onValueChange={toggleNotifications}
          />
        </View>
        {notificationsEnabled
          ? REMINDERS.map((r) => (
              <View key={r.key} style={styles.switchRow}>
                <Text style={{ color: t.colors.textSecondary }}>{r.label}</Text>
                <Switch
                  value={r.value}
                  onValueChange={(v) => setReminder(r.key, v)}
                />
              </View>
            ))
          : null}
      </Card>

      <SectionTitle>Data</SectionTitle>
      <Card style={styles.card} padded={false}>
        {DATA_ACTIONS.map((a) => (
          <List.Item
            key={a.title}
            title={a.title}
            titleStyle={{ color: t.colors.text }}
            left={(props) => (
              <List.Icon {...props} icon={a.icon} color={t.colors.primary} />
            )}
            right={(props) => <List.Icon {...props} icon="chevron-right" />}
            onPress={a.run}
          />
        ))}
      </Card>

      <SectionTitle>About</SectionTitle>
      <Card style={styles.card}>
        <Text style={{ color: t.colors.text, fontWeight: '700', fontSize: 16 }}>
          GymOS
        </Text>
        <Text style={{ color: t.colors.textSecondary, marginTop: 2 }}>
          Version {Constants.expoConfig?.version ?? '1.0.0'}
        </Text>
        <Text style={{ color: t.colors.textMuted, marginTop: 8 }}>
          Built with ❤️ for personal use
        </Text>
      </Card>

      <TdeeCalculator
        visible={tdeeVisible}
        onDismiss={() => setTdeeVisible(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40 },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 20,
    marginBottom: 8,
  },
  card: {},
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  rowLabel: { fontSize: 15, fontWeight: '600', marginBottom: 8 },
  input: { borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 16 },
  themeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  themeChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
  },
  macroRow: { flexDirection: 'row', gap: 12 },
  macroCol: { flex: 1, alignItems: 'center', gap: 4 },
  macroInput: {
    width: '100%',
    height: 44,
    borderWidth: 1,
    borderRadius: 10,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
  },
  note: { fontSize: 12, marginTop: 8 },
  footer: { textAlign: 'center', marginTop: 24, fontSize: 12 },
});
