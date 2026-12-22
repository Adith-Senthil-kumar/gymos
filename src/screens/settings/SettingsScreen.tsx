import { MaterialCommunityIcons } from '@expo/vector-icons';
import { formatDistanceToNowStrict } from 'date-fns';
import Constants from 'expo-constants';
import { useEffect, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { Button, Portal, Snackbar, Switch, Text } from 'react-native-paper';
import {
  Card,
  Chip,
  ConfirmDialog,
  MenuList,
  Segmented,
  type MenuListItem,
} from '@/components/ui';
import { TdeeCalculator } from '@/components/diet/TdeeCalculator';
import { WeightStepsCard } from '@/components/workout/WeightStepsCard';
import { GRADIENTS } from '@/constants/colors';
import { useAppTheme } from '@/hooks/useAppTheme';
import { fireHaptic } from '@/hooks/useHaptics';
import {
  useSettingsStore,
  type DietPhase,
  type MeasureUnit,
  type WeightUnit,
} from '@/store/settingsStore';
import { DIET_PHASES, DIET_PHASE_ORDER } from '@/constants/dietPhases';
import type { ThemeMode } from '@/constants/theme';
import type { IconName } from '@/types/icons';
import {
  exportBodyDataCSV,
  exportFullBackup,
  exportNutritionCSV,
  exportWorkoutsCSV,
  pickBackup,
  restoreBackup,
  type OpenedBackup,
} from '@/utils/dataExport';
import {
  cancelRestNotification,
  ensureNotificationPermissions,
} from '@/utils/notifications';
import { syncReminders } from '@/utils/reminders';
import { computeMacroGoals, computeTDEE, MACRO_COLORS } from '@/utils/nutrition';

const THEME_OPTIONS: { value: ThemeMode; label: string; icon: IconName }[] = [
  { value: 'light', label: 'Light', icon: 'weather-sunny' },
  { value: 'dark', label: 'Dark', icon: 'weather-night' },
  { value: 'system', label: 'System', icon: 'theme-light-dark' },
  { value: 'amoled', label: 'AMOLED', icon: 'brightness-4' },
];

function SectionTitle({ children, icon }: { children: string; icon: IconName }) {
  const t = useAppTheme();
  return (
    <View style={styles.sectionTitleRow}>
      <MaterialCommunityIcons name={icon} size={15} color={t.colors.primary} />
      <Text style={[styles.sectionTitle, { color: t.colors.textSecondary }]}>
        {children}
      </Text>
    </View>
  );
}

export default function SettingsScreen() {
  const t = useAppTheme();
  const weightUnit = useSettingsStore((s) => s.weightUnit);
  const measureUnit = useSettingsStore((s) => s.measureUnit);
  const theme = useSettingsStore((s) => s.theme);
  const hapticIntensity = useSettingsStore((s) => s.hapticIntensity);
  const calorieGoal = useSettingsStore((s) => s.calorieGoal);
  const proteinPct = useSettingsStore((s) => s.proteinPct);
  const carbsPct = useSettingsStore((s) => s.carbsPct);
  const fatPct = useSettingsStore((s) => s.fatPct);
  const setWeightUnit = useSettingsStore((s) => s.setWeightUnit);
  const setMeasureUnit = useSettingsStore((s) => s.setMeasureUnit);
  const setTheme = useSettingsStore((s) => s.setTheme);
  const setHapticIntensity = useSettingsStore((s) => s.setHapticIntensity);
  const setCalorieGoal = useSettingsStore((s) => s.setCalorieGoal);
  const setMacros = useSettingsStore((s) => s.setMacros);
  const dietPhase = useSettingsStore((s) => s.dietPhase);
  const setDietPhase = useSettingsStore((s) => s.setDietPhase);
  const profile = useSettingsStore((s) => s.profile);
  const usdaApiKey = useSettingsStore((s) => s.usdaApiKey);
  const setUsdaApiKey = useSettingsStore((s) => s.setUsdaApiKey);
  const notificationsEnabled = useSettingsStore((s) => s.notificationsEnabled);
  const workoutReminders = useSettingsStore((s) => s.workoutReminders);
  const waterReminders = useSettingsStore((s) => s.waterReminders);
  const smartWaterReminders = useSettingsStore((s) => s.smartWaterReminders);
  const weighInReminders = useSettingsStore((s) => s.weighInReminders);
  const setNotificationsEnabled = useSettingsStore(
    (s) => s.setNotificationsEnabled,
  );
  const setReminder = useSettingsStore((s) => s.setReminder);

  const waterGoalMl = useSettingsStore((s) => s.waterGoalMl);
  const setWaterGoalMl = useSettingsStore((s) => s.setWaterGoalMl);

  const stepGoal = useSettingsStore((s) => s.stepGoal);
  const setStepGoal = useSettingsStore((s) => s.setStepGoal);

  const lastBackupAt = useSettingsStore((s) => s.lastBackupAt);

  const [toast, setToast] = useState<string | null>(null);
  const [pendingBackup, setPendingBackup] = useState<OpenedBackup | null>(null);
  const [waterStr, setWaterStr] = useState(String(waterGoalMl));
  const [stepStr, setStepStr] = useState(String(stepGoal));
  const [calStr, setCalStr] = useState(String(calorieGoal));
  const [tdeeVisible, setTdeeVisible] = useState(false);
  const [usdaKeyStr, setUsdaKeyStr] = useState(usdaApiKey);

  useEffect(() => {
    setCalStr(String(calorieGoal));
  }, [calorieGoal]);

  useEffect(() => {
    setWaterStr(String(waterGoalMl));
  }, [waterGoalMl]);

  useEffect(() => {
    setStepStr(String(stepGoal));
  }, [stepGoal]);

  useEffect(() => {
    setUsdaKeyStr(usdaApiKey);
  }, [usdaApiKey]);

  const tdee =
    profile.age != null &&
    profile.heightCm != null &&
    profile.bodyWeightKg != null
      ? computeTDEE({
          sex: profile.sex,
          weightKg: profile.bodyWeightKg,
          heightCm: profile.heightCm,
          age: profile.age,
          activity: profile.activityLevel,
        })
      : null;

  const applyPhase = (phase: DietPhase) => {
    const preset = DIET_PHASES[phase];
    if (tdee == null) {
      setToast('Fill in the TDEE calculator first');
      setTdeeVisible(true);
      return;
    }
    setDietPhase(phase);
    setCalorieGoal(Math.round(tdee + preset.calorieOffset));
    setMacros(preset.protein, preset.carbs, preset.fat);
  };

  // Re-apply the notification schedule whenever any preference changes.
  const firstRun = useRef(true);
  useEffect(() => {
    // Launch already synced the saved settings (see App.tsx).
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    void syncReminders();
  }, [
    notificationsEnabled,
    workoutReminders,
    waterReminders,
    smartWaterReminders,
    weighInReminders,
  ]);

  const toggleNotifications = async (value: boolean) => {
    if (value && !(await ensureNotificationPermissions())) {
      setToast('Allow notifications for GymOS in system settings first');
      return;
    }
    setNotificationsEnabled(value);
  };

  // Exports and restores can take a while with photos; run one at a time.
  const busy = useRef(false);
  const runExport = async (fn: () => Promise<void>, label: string) => {
    if (busy.current) return;
    busy.current = true;
    try {
      await fn();
    } catch {
      setToast(`Couldn't export ${label}`);
    } finally {
      busy.current = false;
    }
  };

  const chooseBackup = async () => {
    if (busy.current) return;
    try {
      const picked = await pickBackup();
      if (picked.status === 'ok') setPendingBackup(picked.backup);
      else if (picked.status === 'invalid') {
        setToast("That file isn't a complete GymOS backup");
      }
    } catch {
      setToast("Couldn't read that file");
    }
  };

  const confirmRestore = async () => {
    const backup = pendingBackup;
    setPendingBackup(null);
    if (!backup) return;
    busy.current = true;
    setToast('Restoring…');
    try {
      await restoreBackup(backup);
      void cancelRestNotification();
      setToast('Backup restored');
    } catch {
      setToast('Restore failed — your data is unchanged');
    } finally {
      busy.current = false;
    }
  };

  const REMINDERS = [
    { key: 'workoutReminders' as const, label: 'Workout reminder (6:00 PM)', value: workoutReminders },
    { key: 'waterReminders' as const, label: 'Water reminder', value: waterReminders },
    { key: 'weighInReminders' as const, label: 'Daily weigh-in (8:00 AM)', value: weighInReminders },
  ];

  const dataActions: MenuListItem[] = [
    { title: 'Export Workouts (CSV)', icon: 'dumbbell', onPress: () => runExport(exportWorkoutsCSV, 'workouts') },
    { title: 'Export Nutrition (CSV)', icon: 'food-apple', onPress: () => runExport(exportNutritionCSV, 'nutrition') },
    { title: 'Export Body Data (CSV)', icon: 'human', onPress: () => runExport(exportBodyDataCSV, 'body data') },
    { title: 'Backup All', description: `Data, settings and photos in one file · Last: ${lastBackupAt == null ? 'never' : `${formatDistanceToNowStrict(lastBackupAt)} ago`}`, icon: 'database-export', onPress: () => runExport(exportFullBackup, 'backup') },
    { title: 'Restore from Backup', description: 'Replaces what is on this device', icon: 'database-import', onPress: chooseBackup },
  ];

  const bodyWeightKg = useSettingsStore((s) => s.profile.bodyWeightKg);
  const macros = computeMacroGoals({
    calorieGoal,
    proteinPct,
    carbsPct,
    fatPct,
    bodyWeightKg,
  });
  const splitTotal = proteinPct + carbsPct + fatPct;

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
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <SectionTitle icon="scale">Units</SectionTitle>
      <Card style={styles.card}>
        <Text style={[styles.rowLabel, { color: t.colors.text }]}>Weight</Text>
        <Segmented
          value={weightUnit}
          onChange={setWeightUnit as (v: WeightUnit) => void}
          options={[
            { value: 'kg', label: 'kg' },
            { value: 'lbs', label: 'lbs' },
          ]}
        />
        <Text style={[styles.rowLabel, { color: t.colors.text, marginTop: 16 }]}>
          Measurements
        </Text>
        <Segmented
          value={measureUnit}
          onChange={setMeasureUnit as (v: MeasureUnit) => void}
          options={[
            { value: 'cm', label: 'cm' },
            { value: 'inches', label: 'inches' },
          ]}
        />
      </Card>

      <SectionTitle icon="trending-up">Weight Steps</SectionTitle>
      <WeightStepsCard />

      <SectionTitle icon="palette-outline">Appearance</SectionTitle>
      <Card style={styles.card}>
        <View style={styles.themeRow}>
          {THEME_OPTIONS.map((opt) => (
            <Chip
              key={opt.value}
              label={opt.label}
              icon={opt.icon}
              active={theme === opt.value}
              onPress={() => setTheme(opt.value)}
            />
          ))}
        </View>
        <Text style={[styles.rowLabel, { color: t.colors.text, marginTop: 18 }]}>
          Haptics
        </Text>
        <Segmented
          value={hapticIntensity}
          onChange={(v) => {
            setHapticIntensity(v);
            fireHaptic(v);
          }}
          options={[
            { value: 'off', label: 'Off' },
            { value: 'light', label: 'Light' },
            { value: 'strong', label: 'Strong' },
          ]}
        />
      </Card>

      <SectionTitle icon="nutrition">Daily Goals</SectionTitle>
      <Card style={styles.card}>
        <Text style={[styles.rowLabel, { color: t.colors.text }]}>Diet phase</Text>
        <View style={styles.themeRow}>
          {DIET_PHASE_ORDER.map((phase) => (
            <Chip
              key={phase}
              label={DIET_PHASES[phase].label}
              icon={DIET_PHASES[phase].icon}
              color={DIET_PHASES[phase].color}
              active={dietPhase === phase}
              onPress={() => applyPhase(phase)}
            />
          ))}
        </View>
        <Text style={[styles.note, { color: t.colors.textMuted }]}>
          {tdee != null
            ? `Tap to pre-fill from your TDEE (~${tdee.toLocaleString()} kcal) — edit anytime.`
            : 'Set up the TDEE calculator below to use phases.'}
        </Text>

        <Text style={[styles.rowLabel, { color: t.colors.text, marginTop: 18 }]}>
          Daily calorie goal
        </Text>
        <View style={styles.calRow}>
          <TextInput
            value={calStr}
            onChangeText={setCalStr}
            onBlur={() => {
              const next = parseInt(calStr, 10) || calorieGoal;
              setCalorieGoal(next);
              setCalStr(String(next));
            }}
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
          <Text style={{ color: t.colors.textMuted, fontWeight: '600' }}>kcal</Text>
        </View>

        <Text style={[styles.rowLabel, { color: t.colors.text, marginTop: 18 }]}>
          Daily water goal
        </Text>
        <View style={styles.calRow}>
          <TextInput
            value={waterStr}
            onChangeText={setWaterStr}
            onBlur={() => {
              const next = parseInt(waterStr, 10) || waterGoalMl;
              setWaterGoalMl(next);
              setWaterStr(String(next));
            }}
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
          <Text style={{ color: t.colors.textMuted, fontWeight: '600' }}>ml</Text>
        </View>

        <Text style={[styles.rowLabel, { color: t.colors.text, marginTop: 18 }]}>
          Daily step goal
        </Text>
        <View style={styles.calRow}>
          <TextInput
            value={stepStr}
            onChangeText={setStepStr}
            onBlur={() => {
              const next = parseInt(stepStr, 10) || stepGoal;
              setStepGoal(next);
              setStepStr(String(next));
            }}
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
          <Text style={{ color: t.colors.textMuted, fontWeight: '600' }}>steps</Text>
        </View>

        <Text style={[styles.rowLabel, { color: t.colors.text, marginTop: 18 }]}>
          Macro split
        </Text>
        <View style={styles.macroRow}>
          {[
            { key: 'p' as const, label: 'Protein', val: proteinPct, g: macros.protein, color: MACRO_COLORS.protein },
            { key: 'c' as const, label: 'Carbs', val: carbsPct, g: macros.carbs, color: MACRO_COLORS.carbs },
            { key: 'f' as const, label: 'Fat', val: fatPct, g: macros.fat, color: MACRO_COLORS.fat },
          ].map((m) => (
            <View
              key={`${m.key}-${m.val}`}
              style={[styles.macroCol, { backgroundColor: t.colors.surfaceVariant }]}
            >
              <View style={styles.macroHead}>
                <View style={[styles.macroDot, { backgroundColor: m.color }]} />
                <Text style={{ color: t.colors.textSecondary, fontSize: 12 }}>
                  {m.label}
                </Text>
              </View>
              <TextInput
                defaultValue={String(m.val)}
                onEndEditing={(e) => commitMacro(m.key)(e.nativeEvent.text)}
                keyboardType="number-pad"
                style={[styles.macroInput, { color: t.colors.text }]}
              />
              <Text style={{ color: t.colors.textMuted, fontSize: 11 }}>{m.g}g</Text>
            </View>
          ))}
        </View>
        <Text
          style={[
            styles.note,
            { color: splitTotal === 100 ? t.colors.success : t.colors.warning },
          ]}
        >
          Split totals {splitTotal}%{splitTotal === 100 ? '' : ' — aim for 100%'}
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

      <SectionTitle icon="magnify">Food Search</SectionTitle>
      <Card style={styles.card}>
        <Text style={[styles.rowLabel, { color: t.colors.text }]}>
          USDA API key
        </Text>
        <TextInput
          value={usdaKeyStr}
          onChangeText={setUsdaKeyStr}
          onBlur={() => setUsdaApiKey(usdaKeyStr.trim() || 'DEMO_KEY')}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="DEMO_KEY"
          placeholderTextColor={t.colors.textMuted}
          style={[
            styles.input,
            {
              color: t.colors.text,
              backgroundColor: t.colors.surfaceVariant,
              borderColor: t.colors.border,
            },
          ]}
        />
        <Text style={{ color: t.colors.textMuted, fontSize: 12, marginTop: 10, lineHeight: 17 }}>
          Powers the "Generic foods" results (USDA FoodData Central). The shared
          DEMO_KEY works but is rate-limited — get a free key at
          fdc.nal.usda.gov/api-key-signup.html
        </Text>
      </Card>

      <SectionTitle icon="bell-outline">Notifications</SectionTitle>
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
              <View key={r.key}>
                <View style={styles.switchRow}>
                  <Text style={{ color: t.colors.textSecondary }}>{r.label}</Text>
                  <Switch
                    value={r.value}
                    onValueChange={(v) => setReminder(r.key, v)}
                  />
                </View>
                {r.key === 'waterReminders' && waterReminders ? (
                  <View style={[styles.switchRow, styles.subRow]}>
                    <View style={{ flex: 1, paddingRight: 12 }}>
                      <Text
                        style={{ color: t.colors.text, fontWeight: '600', fontSize: 13 }}
                      >
                        Smart reminders
                      </Text>
                      <Text
                        style={{ color: t.colors.textMuted, fontSize: 12, marginTop: 1 }}
                      >
                        Adapt to gaps in your logging instead of every 2h
                      </Text>
                    </View>
                    <Switch
                      value={smartWaterReminders}
                      onValueChange={(v) => setReminder('smartWaterReminders', v)}
                    />
                  </View>
                ) : null}
              </View>
            ))
          : null}
      </Card>

      <SectionTitle icon="database-outline">Data</SectionTitle>
      <MenuList items={dataActions} />

      <SectionTitle icon="information-outline">About</SectionTitle>
      <Card
        gradient={t.scheme === 'light' ? GRADIENTS.heroLight : GRADIENTS.heroDark}
        style={styles.aboutCard}
      >
        <View style={[styles.aboutIcon, { backgroundColor: `${t.colors.primary}22` }]}>
          <MaterialCommunityIcons name="dumbbell" size={24} color={t.colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.colors.text, fontWeight: '800', fontSize: 18 }}>
            GymOS
          </Text>
          <Text style={{ color: t.colors.textSecondary, marginTop: 1 }}>
            Version {Constants.expoConfig?.version ?? '1.0.0'}
          </Text>
          <Text style={{ color: t.colors.textMuted, fontSize: 12, marginTop: 6 }}>
            Built with ❤️ for personal use
          </Text>
        </View>
      </Card>

      <TdeeCalculator
        visible={tdeeVisible}
        onDismiss={() => setTdeeVisible(false)}
      />

      <ConfirmDialog
        visible={pendingBackup !== null}
        destructive
        icon="database-import"
        title="Replace all data?"
        message={`This backup has ${pendingBackup?.data.workout_sessions?.length ?? 0} workouts, ${pendingBackup?.data.meal_entries?.length ?? 0} food entries and ${pendingBackup?.photos.length ?? 0} photos. Everything on this device now will be deleted and can't be recovered.`}
        confirmLabel="Replace"
        onConfirm={confirmRestore}
        onDismiss={() => setPendingBackup(null)}
      />
      <Portal>
        <Snackbar
          visible={toast !== null}
          onDismiss={() => setToast(null)}
          duration={3500}
        >
          {toast ?? ''}
        </Snackbar>
      </Portal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40 },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 22,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  card: {},
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  subRow: { paddingLeft: 14, paddingVertical: 4 },
  rowLabel: { fontSize: 15, fontWeight: '600', marginBottom: 8 },
  calRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: { flex: 1, borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 16 },
  themeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  macroRow: { flexDirection: 'row', gap: 10 },
  macroCol: { flex: 1, alignItems: 'center', gap: 5, paddingVertical: 12, borderRadius: 14 },
  macroHead: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  macroDot: { width: 8, height: 8, borderRadius: 4 },
  macroInput: {
    width: '80%',
    height: 42,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '800',
  },
  note: { fontSize: 12, marginTop: 10, fontWeight: '600' },
  aboutCard: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  aboutIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
