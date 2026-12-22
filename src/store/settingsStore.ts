import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { ThemeMode } from '@/constants/theme';

export type WeightUnit = 'kg' | 'lbs';
export type MeasureUnit = 'cm' | 'inches';
export type HapticIntensity = 'off' | 'light' | 'strong';
export type DietPhase = 'maintenance' | 'bulk' | 'cut' | 'recomp';
export type Sex = 'male' | 'female';
export type ActivityLevel =
  | 'sedentary'
  | 'light'
  | 'moderate'
  | 'active'
  | 'very_active';

export type WeightStepKey =
  | 'barbell'
  | 'legs'
  | 'dumbbell'
  | 'lightDumbbell'
  | 'machine';
/** Smallest weight jump per kind of equipment, in the unit it's kept under. */
export type WeightSteps = Record<WeightStepKey, number>;

export const DEFAULT_WEIGHT_STEPS: Record<WeightUnit, WeightSteps> = {
  kg: { barbell: 2.5, legs: 5, dumbbell: 2, lightDumbbell: 1, machine: 2.5 },
  lbs: { barbell: 5, legs: 10, dumbbell: 5, lightDumbbell: 2.5, machine: 5 },
};

export interface UserProfile {
  age: number | null;
  heightCm: number | null;
  bodyWeightKg: number | null;
  sex: Sex;
  activityLevel: ActivityLevel;
}

interface SettingsState {
  // Units
  weightUnit: WeightUnit;
  measureUnit: MeasureUnit;
  weightSteps: Record<WeightUnit, WeightSteps>;
  /** Sex for strength-standard comparisons (independent of the TDEE profile). */
  strengthSex: Sex;
  // Appearance
  theme: ThemeMode;
  // Feedback
  hapticIntensity: HapticIntensity;
  // Nutrition goals
  calorieGoal: number;
  proteinPct: number;
  carbsPct: number;
  fatPct: number;
  waterGoalMl: number;
  stepGoal: number;
  /** Selected diet phase — drives the calorie/macro presets. */
  dietPhase: DietPhase;
  // Food search
  usdaApiKey: string;
  // Notifications
  notificationsEnabled: boolean;
  workoutReminders: boolean;
  waterReminders: boolean;
  /** When water reminders are on, adapt times to logging gaps instead of every 2h. */
  smartWaterReminders: boolean;
  weighInReminders: boolean;
  // Profile (TDEE inputs)
  profile: UserProfile;
  // Backup
  /** Epoch ms of the last full backup; null = never. */
  lastBackupAt: number | null;
  /** Epoch ms until which the backup reminder stays hidden. */
  backupSnoozedUntil: number;
  /** First day (YYYY-MM-DD) of the last week whose review was opened or hidden. */
  lastReviewSeen: string;
  // Lifecycle
  firstLaunch: boolean;
  /** Set true by persist middleware once AsyncStorage has been read. */
  _hasHydrated: boolean;

  // Actions
  setWeightUnit: (unit: WeightUnit) => void;
  setMeasureUnit: (unit: MeasureUnit) => void;
  setWeightStep: (unit: WeightUnit, key: WeightStepKey, value: number) => void;
  setStrengthSex: (sex: Sex) => void;
  setTheme: (theme: ThemeMode) => void;
  setHapticIntensity: (intensity: HapticIntensity) => void;
  setCalorieGoal: (kcal: number) => void;
  setMacros: (protein: number, carbs: number, fat: number) => void;
  setWaterGoalMl: (ml: number) => void;
  setStepGoal: (steps: number) => void;
  setDietPhase: (phase: DietPhase) => void;
  setUsdaApiKey: (key: string) => void;
  setNotificationsEnabled: (value: boolean) => void;
  setReminder: (
    key:
      | 'workoutReminders'
      | 'waterReminders'
      | 'smartWaterReminders'
      | 'weighInReminders',
    value: boolean,
  ) => void;
  setProfile: (patch: Partial<UserProfile>) => void;
  markBackedUp: () => void;
  snoozeBackupReminder: (days: number) => void;
  markReviewSeen: (week: string) => void;
  completeFirstLaunch: () => void;
  setHasHydrated: (value: boolean) => void;
  reset: () => void;
}

const DEFAULTS = {
  weightUnit: 'kg' as WeightUnit,
  measureUnit: 'cm' as MeasureUnit,
  weightSteps: DEFAULT_WEIGHT_STEPS,
  strengthSex: 'male' as Sex,
  theme: 'system' as ThemeMode,
  hapticIntensity: 'light' as HapticIntensity,
  calorieGoal: 2200,
  proteinPct: 30,
  carbsPct: 40,
  fatPct: 30,
  waterGoalMl: 3000,
  stepGoal: 8000,
  dietPhase: 'maintenance' as DietPhase,
  usdaApiKey: 'DEMO_KEY',
  notificationsEnabled: true,
  workoutReminders: true,
  waterReminders: true,
  smartWaterReminders: false,
  weighInReminders: true,
  profile: {
    age: null,
    heightCm: null,
    bodyWeightKg: null,
    sex: 'male',
    activityLevel: 'moderate',
  } as UserProfile,
  lastBackupAt: null as number | null,
  backupSnoozedUntil: 0,
  lastReviewSeen: '',
  firstLaunch: true,
};

/**
 * Preferences that travel in a backup file. The USDA key stays out (backups get
 * shared), and so does what only describes this device.
 */
const DEVICE_ONLY: readonly string[] = [
  'usdaApiKey',
  'lastBackupAt',
  'backupSnoozedUntil',
  'lastReviewSeen',
  'firstLaunch',
];

export const BACKUP_SETTING_KEYS = (
  Object.keys(DEFAULTS) as (keyof typeof DEFAULTS)[]
).filter((k) => !DEVICE_ONLY.includes(k));

/** Keep only known settings whose value has the expected type. */
export function pickBackupSettings(
  source: Record<string, unknown>,
): Partial<typeof DEFAULTS> {
  const out: Record<string, unknown> = {};
  for (const key of BACKUP_SETTING_KEYS) {
    const value = source[key];
    if (value != null && typeof value === typeof DEFAULTS[key]) out[key] = value;
  }
  return out as Partial<typeof DEFAULTS>;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULTS,
      _hasHydrated: false,

      setWeightUnit: (weightUnit) => set({ weightUnit }),
      setMeasureUnit: (measureUnit) => set({ measureUnit }),
      setWeightStep: (unit, key, value) =>
        set(({ weightSteps }) => ({
          weightSteps: {
            ...weightSteps,
            [unit]: { ...weightSteps[unit], [key]: value },
          },
        })),
      setStrengthSex: (strengthSex) => set({ strengthSex }),
      setTheme: (theme) => set({ theme }),
      setHapticIntensity: (hapticIntensity) => set({ hapticIntensity }),
      setCalorieGoal: (calorieGoal) => set({ calorieGoal }),
      setMacros: (proteinPct, carbsPct, fatPct) =>
        set({ proteinPct, carbsPct, fatPct }),
      setWaterGoalMl: (waterGoalMl) => set({ waterGoalMl }),
      setStepGoal: (stepGoal) => set({ stepGoal }),
      setDietPhase: (dietPhase) => set({ dietPhase }),
      setUsdaApiKey: (usdaApiKey) => set({ usdaApiKey }),
      setNotificationsEnabled: (notificationsEnabled) =>
        set({ notificationsEnabled }),
      setReminder: (key, value) => set({ [key]: value } as Partial<SettingsState>),
      setProfile: (patch) =>
        set((state) => ({ profile: { ...state.profile, ...patch } })),
      markBackedUp: () => set({ lastBackupAt: Date.now() }),
      snoozeBackupReminder: (days) =>
        set({ backupSnoozedUntil: Date.now() + days * 86400000 }),
      markReviewSeen: (lastReviewSeen) => set({ lastReviewSeen }),
      completeFirstLaunch: () => set({ firstLaunch: false }),
      setHasHydrated: (value) => set({ _hasHydrated: value }),
      reset: () => set({ ...DEFAULTS }),
    }),
    {
      name: 'gymos-settings',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ _hasHydrated, ...rest }) => rest,
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);
