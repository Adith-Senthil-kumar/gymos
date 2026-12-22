import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Switch, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Rect } from 'react-native-svg';
import { TdeeCalculator } from '@/components/diet/TdeeCalculator';
import { clearActiveRoutine, getRoutines, setActiveRoutine } from '@/db/queries';
import type { Routine } from '@/db/schema';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useSettingsStore, type DietPhase } from '@/store/settingsStore';
import { ensureNotificationPermissions } from '@/utils/notifications';
import { safeWrite } from '@/utils/dbSafe';

const CALORIE_PRESETS: {
  key: DietPhase;
  label: string;
  sub: string;
  value: number;
}[] = [
  { key: 'cut', label: 'Weight Loss', sub: 'Calorie deficit', value: 1800 },
  { key: 'maintenance', label: 'Maintenance', sub: 'Stay the same', value: 2200 },
  { key: 'bulk', label: 'Muscle Gain', sub: 'Calorie surplus', value: 2700 },
];

const MACRO_PRESETS = [
  { key: 'protein', label: 'Protein-first', p: 40, c: 30, f: 30 },
  { key: 'balanced', label: 'Balanced', p: 30, c: 40, f: 30 },
  { key: 'carb', label: 'Carb-heavy', p: 25, c: 50, f: 25 },
];

function AnimatedLogo() {
  const t = useAppTheme();
  const scale = useSharedValue(0.8);
  const opacity = useSharedValue(0);
  useEffect(() => {
    scale.value = withSpring(1, { damping: 9, stiffness: 120 });
    opacity.value = withTiming(1, { duration: 600 });
  }, [scale, opacity]);
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));
  return (
    <Animated.View style={style}>
      <Svg width={120} height={120} viewBox="0 0 100 100">
        <Rect x={42} y={44} width={16} height={12} rx={3} fill={t.colors.primary} />
        <Rect x={20} y={36} width={8} height={28} rx={3} fill={t.colors.primary} />
        <Rect x={30} y={30} width={8} height={40} rx={3} fill={t.colors.primary} />
        <Rect x={62} y={30} width={8} height={40} rx={3} fill={t.colors.primary} />
        <Rect x={72} y={36} width={8} height={28} rx={3} fill={t.colors.primary} />
      </Svg>
    </Animated.View>
  );
}

export function OnboardingScreen() {
  const t = useAppTheme();
  const calorieGoal = useSettingsStore((s) => s.calorieGoal);
  const dietPhase = useSettingsStore((s) => s.dietPhase);
  const setDietPhase = useSettingsStore((s) => s.setDietPhase);
  const setCalorieGoal = useSettingsStore((s) => s.setCalorieGoal);
  const setMacros = useSettingsStore((s) => s.setMacros);
  const setNotificationsEnabled = useSettingsStore(
    (s) => s.setNotificationsEnabled,
  );
  const setReminder = useSettingsStore((s) => s.setReminder);
  const completeFirstLaunch = useSettingsStore((s) => s.completeFirstLaunch);

  const [step, setStep] = useState(0);
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [macroPreset, setMacroPreset] = useState('balanced');
  const [routineId, setRoutineId] = useState<number | null | undefined>();
  const [tdeeOpen, setTdeeOpen] = useState(false);
  const [notif, setNotif] = useState({
    master: true,
    workout: true,
    water: false,
    weighIn: true,
  });

  useEffect(() => {
    getRoutines().then(setRoutines).catch(() => undefined);
  }, []);

  const finish = async () => {
    if (notif.master) {
      setNotificationsEnabled(await ensureNotificationPermissions());
    } else {
      setNotificationsEnabled(false);
    }
    setReminder('workoutReminders', notif.workout);
    setReminder('waterReminders', notif.water);
    setReminder('weighInReminders', notif.weighIn);
    // App.tsx schedules the reminders once onboarding is done.
    completeFirstLaunch();
  };

  const skip = () => {
    // Nothing was granted, so don't claim reminders are on.
    setNotificationsEnabled(false);
    completeFirstLaunch();
  };

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: t.colors.background }]}>
      {step < 3 ? (
        <Pressable style={styles.skip} onPress={skip}>
          <Text style={{ color: t.colors.textMuted }}>Skip</Text>
        </Pressable>
      ) : null}

      <ScrollView contentContainerStyle={styles.content}>
        {step === 0 ? (
          <View style={styles.welcome}>
            <AnimatedLogo />
            <Text style={[styles.appName, { color: t.colors.primary }]}>
              GymOS
            </Text>
            <Text style={[styles.tagline, { color: t.colors.text }]}>
              Your gym. Your data. Your progress.
            </Text>
            <Text style={[styles.subtitle, { color: t.colors.textSecondary }]}>
              Everything stays on your device. No accounts. No ads.
            </Text>
          </View>
        ) : null}

        {step === 1 ? (
          <View>
            <Text style={[styles.heading, { color: t.colors.text }]}>
              What's your daily calorie goal?
            </Text>
            {CALORIE_PRESETS.map((p) => (
              <Pressable
                key={p.key}
                onPress={() => {
                  setDietPhase(p.key);
                  setCalorieGoal(p.value);
                }}
                style={[
                  styles.optionCard,
                  {
                    backgroundColor: t.colors.card,
                    borderColor:
                      dietPhase === p.key ? t.colors.primary : t.colors.border,
                    borderWidth: dietPhase === p.key ? 2 : 1,
                  },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ color: t.colors.text, fontWeight: '700' }}>
                    {p.label}
                  </Text>
                  <Text style={{ color: t.colors.textMuted, fontSize: 12 }}>
                    {p.sub}
                  </Text>
                </View>
                <Text style={{ color: t.colors.primary, fontWeight: '800' }}>
                  {p.value} kcal
                </Text>
              </Pressable>
            ))}
            <Button
              mode="text"
              icon="calculator"
              onPress={() => setTdeeOpen(true)}
            >
              Calculate for me
            </Button>
            <Text style={[styles.current, { color: t.colors.text }]}>
              Your goal: {calorieGoal.toLocaleString()} kcal
            </Text>
            <Text style={[styles.subheading, { color: t.colors.textSecondary }]}>
              Macro split
            </Text>
            <View style={styles.macroRow}>
              {MACRO_PRESETS.map((m) => (
                <Pressable
                  key={m.key}
                  onPress={() => {
                    setMacroPreset(m.key);
                    setMacros(m.p, m.c, m.f);
                  }}
                  style={[
                    styles.macroChip,
                    {
                      backgroundColor:
                        macroPreset === m.key
                          ? t.colors.primary
                          : t.colors.surfaceVariant,
                      borderColor:
                        macroPreset === m.key ? t.colors.primary : t.colors.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color:
                        macroPreset === m.key
                          ? t.colors.onPrimary
                          : t.colors.textSecondary,
                      fontWeight: '600',
                      fontSize: 12,
                    }}
                  >
                    {m.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        {step === 2 ? (
          <View>
            <Text style={[styles.heading, { color: t.colors.text }]}>
              Pick a starter routine
            </Text>
            {routines.map((r) => (
              <Pressable
                key={r.id}
                onPress={() => {
                  setRoutineId(r.id);
                  safeWrite(setActiveRoutine(r.id));
                }}
                style={[
                  styles.optionCard,
                  {
                    backgroundColor: t.colors.card,
                    borderColor:
                      routineId === r.id ? t.colors.primary : t.colors.border,
                    borderWidth: routineId === r.id ? 2 : 1,
                  },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ color: t.colors.text, fontWeight: '700' }}>
                    {r.name}
                  </Text>
                  {r.description ? (
                    <Text style={{ color: t.colors.textMuted, fontSize: 12 }}>
                      {r.description}
                    </Text>
                  ) : null}
                </View>
              </Pressable>
            ))}
            <Pressable
              onPress={() => {
                setRoutineId(null);
                safeWrite(clearActiveRoutine());
              }}
              style={[
                styles.optionCard,
                {
                  backgroundColor: t.colors.card,
                  borderColor:
                    routineId === null ? t.colors.primary : t.colors.border,
                  borderWidth: routineId === null ? 2 : 1,
                },
              ]}
            >
              <Text style={{ color: t.colors.textSecondary }}>
                I'll build my own
              </Text>
            </Pressable>
          </View>
        ) : null}

        {step === 3 ? (
          <View>
            <Text style={[styles.heading, { color: t.colors.text }]}>
              Stay on track with smart reminders
            </Text>
            <ReminderToggle
              label="Enable notifications"
              value={notif.master}
              onChange={(v) => setNotif((n) => ({ ...n, master: v }))}
            />
            {notif.master ? (
              <>
                <ReminderToggle
                  label="Workout reminder (6:00 PM)"
                  value={notif.workout}
                  onChange={(v) => setNotif((n) => ({ ...n, workout: v }))}
                />
                <ReminderToggle
                  label="Water reminders (every 2h)"
                  value={notif.water}
                  onChange={(v) => setNotif((n) => ({ ...n, water: v }))}
                />
                <ReminderToggle
                  label="Daily weigh-in (8:00 AM)"
                  value={notif.weighIn}
                  onChange={(v) => setNotif((n) => ({ ...n, weighIn: v }))}
                />
              </>
            ) : null}
          </View>
        ) : null}
      </ScrollView>

      <View style={styles.footer}>
        <View style={styles.dots}>
          {[0, 1, 2, 3].map((i) => (
            <View
              key={i}
              style={[
                styles.dot,
                {
                  backgroundColor: i === step ? t.colors.primary : t.colors.border,
                  width: i === step ? 22 : 8,
                },
              ]}
            />
          ))}
        </View>
        <View style={styles.navButtons}>
          {step > 0 ? (
            <Button onPress={() => setStep((s) => s - 1)}>Back</Button>
          ) : (
            <View style={{ width: 64 }} />
          )}
          {step < 3 ? (
            <Button mode="contained" onPress={() => setStep((s) => s + 1)}>
              {step === 0 ? 'Get Started' : 'Next'}
            </Button>
          ) : (
            <Button mode="contained" onPress={finish}>
              {notif.master ? 'Enable & Finish' : 'Finish'}
            </Button>
          )}
        </View>
      </View>

      <TdeeCalculator visible={tdeeOpen} onDismiss={() => setTdeeOpen(false)} />
    </SafeAreaView>
  );
}

function ReminderToggle({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  const t = useAppTheme();
  return (
    <View style={styles.toggleRow}>
      <Text style={{ color: t.colors.text }}>{label}</Text>
      <Switch value={value} onValueChange={onChange} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  skip: { alignSelf: 'flex-end', padding: 16 },
  content: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  welcome: { alignItems: 'center' },
  appName: { fontSize: 36, fontWeight: '900', marginTop: 16 },
  tagline: { fontSize: 20, fontWeight: '700', marginTop: 12, textAlign: 'center' },
  subtitle: { fontSize: 14, marginTop: 8, textAlign: 'center', maxWidth: 280 },
  heading: { fontSize: 24, fontWeight: '800', marginBottom: 20 },
  current: { textAlign: 'center', fontWeight: '700' },
  subheading: { fontSize: 14, fontWeight: '600', marginTop: 16, marginBottom: 10 },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
  },
  macroRow: { flexDirection: 'row', gap: 8 },
  macroChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  footer: { padding: 24, gap: 16 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { height: 8, borderRadius: 4 },
  navButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
