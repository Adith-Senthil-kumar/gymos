import { MaterialCommunityIcons } from '@expo/vector-icons';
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
import { Button, Switch, Text } from 'react-native-paper';
import { Card, Segmented } from '@/components/ui';
import { TdeeCalculator } from '@/components/diet/TdeeCalculator';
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
  exportFullBackupJSON,
  exportNutritionCSV,
  exportWorkoutsCSV,
  importBackupJSON,
} from '@/utils/dataExport';
import {
  cancelAllNotifications,
  ensureNotificationPermissions,
  scheduleSmartWaterReminders,
  scheduleWaterReminder,
  scheduleWeighInReminder,
  scheduleWorkoutReminder,
} from '@/utils/notifications';
import { getWaterLogTimes } from '@/db/queries';
import { computeAdaptiveWaterReminders } from '@/utils/waterReminders';
import { computeMacroGoals, computeTDEE } from '@/utils/nutrition';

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

  const [calStr, setCalStr] = useState(String(calorieGoal));
  const [tdeeVisible, setTdeeVisible] = useState(false);
  const [usdaKeyStr, setUsdaKeyStr] = useState(usdaApiKey);

  useEffect(() => {
    setCalStr(String(calorieGoal));
  }, [calorieGoal]);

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
      Alert.alert(
        'Add your details first',
        'Fill in the TDEE calculator below so phases can suggest your calories.',
      );
      return;
    }
    setDietPhase(phase);
    setCalorieGoal(Math.round(tdee + preset.calorieOffset));
    setMacros(preset.protein, preset.carbs, preset.fat);
  };

  // Re-apply the notification schedule whenever any preference changes.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await cancelAllNotifications();
      if (cancelled || !notificationsEnabled) return;
      if (workoutReminders) await scheduleWorkoutReminder(18, 0);
      if (waterReminders) {
        if (smartWaterReminders) {
          const times = computeAdaptiveWaterReminders(await getWaterLogTimes(14));
          if (!cancelled) await scheduleSmartWaterReminders(times);
        } else {
          await scheduleWaterReminder(120);
        }
      }
      if (cancelled) return;
      if (weighInReminders) await scheduleWeighInReminder(8, 0);
    })();
    return () => {
      cancelled = true;
    };
  }, [
    notificationsEnabled,
    workoutReminders,
    waterReminders,
    smartWaterReminders,
    weighInReminders,
  ]);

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
    { key: 'waterReminders' as const, label: 'Water reminder', value: waterReminders },
    { key: 'weighInReminders' as const, label: 'Daily weigh-in (8:00 AM)', value: weighInReminders },
  ];

  const DATA_ACTIONS: { title: string; icon: IconName; run: () => void }[] = [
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

      <SectionTitle icon="palette-outline">Appearance</SectionTitle>
      <Card style={styles.card}>
        <View style={styles.themeRow}>
          {THEME_OPTIONS.map((opt) => {
            const active = theme === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => setTheme(opt.value)}
                style={[
                  styles.themeChip,
                  {
                    backgroundColor: active
                      ? t.colors.primary
                      : t.colors.surfaceVariant,
                    borderColor: active ? t.colors.primary : t.colors.border,
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name={opt.icon}
                  size={15}
                  color={active ? t.colors.onPrimary : t.colors.textSecondary}
                />
                <Text
                  style={{
                    color: active ? t.colors.onPrimary : t.colors.textSecondary,
                    fontWeight: '600',
                    fontSize: 13,
                  }}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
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

      <SectionTitle icon="nutrition">Nutrition Goals</SectionTitle>
      <Card style={styles.card}>
        <Text style={[styles.rowLabel, { color: t.colors.text }]}>Diet phase</Text>
        <View style={styles.themeRow}>
          {DIET_PHASE_ORDER.map((phase) => {
            const preset = DIET_PHASES[phase];
            const active = dietPhase === phase;
            return (
              <Pressable
                key={phase}
                onPress={() => applyPhase(phase)}
                style={[
                  styles.themeChip,
                  {
                    backgroundColor: active
                      ? preset.color
                      : t.colors.surfaceVariant,
                    borderColor: active ? preset.color : t.colors.border,
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name={preset.icon}
                  size={15}
                  color={active ? '#FFFFFF' : t.colors.textSecondary}
                />
                <Text
                  style={{
                    color: active ? '#FFFFFF' : t.colors.textSecondary,
                    fontWeight: '600',
                    fontSize: 13,
                  }}
                >
                  {preset.label}
                </Text>
              </Pressable>
            );
          })}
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
          <Text style={{ color: t.colors.textMuted, fontWeight: '600' }}>kcal</Text>
        </View>

        <Text style={[styles.rowLabel, { color: t.colors.text, marginTop: 18 }]}>
          Macro split
        </Text>
        <View style={styles.macroRow}>
          {[
            { key: 'p' as const, label: 'Protein', val: proteinPct, g: macros.protein, color: '#34D399' },
            { key: 'c' as const, label: 'Carbs', val: carbsPct, g: macros.carbs, color: '#FBBF24' },
            { key: 'f' as const, label: 'Fat', val: fatPct, g: macros.fat, color: '#F87171' },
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
      <Card style={styles.card} padded={false}>
        {DATA_ACTIONS.map((a, i) => (
          <Pressable
            key={a.title}
            onPress={a.run}
            style={[
              styles.dataRow,
              i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.colors.border },
            ]}
          >
            <View style={[styles.dataIcon, { backgroundColor: `${t.colors.primary}1A` }]}>
              <MaterialCommunityIcons name={a.icon} size={18} color={t.colors.primary} />
            </View>
            <Text style={{ color: t.colors.text, flex: 1, fontWeight: '600' }}>
              {a.title}
            </Text>
            <MaterialCommunityIcons
              name="chevron-right"
              size={20}
              color={t.colors.textMuted}
            />
          </Pressable>
        ))}
      </Card>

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
  themeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
  },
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
  dataRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  dataIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aboutCard: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  aboutIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
