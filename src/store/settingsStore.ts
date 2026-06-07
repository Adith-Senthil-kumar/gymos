import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { ThemeMode } from '@/constants/theme';

export type WeightUnit = 'kg' | 'lbs';
export type MeasureUnit = 'cm' | 'inches';
export type Sex = 'male' | 'female';
export type ActivityLevel =
  | 'sedentary'
  | 'light'
  | 'moderate'
  | 'active'
  | 'very_active';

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
  // Appearance
  theme: ThemeMode;
  // Nutrition goals
  calorieGoal: number;
  proteinPct: number;
  carbsPct: number;
  fatPct: number;
  waterGoalMl: number;
  // Notifications
  notificationsEnabled: boolean;
  workoutReminders: boolean;
  waterReminders: boolean;
  weighInReminders: boolean;
  // Profile (TDEE inputs)
  profile: UserProfile;
  // Lifecycle
  firstLaunch: boolean;
  /** Set true by persist middleware once AsyncStorage has been read. */
  _hasHydrated: boolean;

  // Actions
  setWeightUnit: (unit: WeightUnit) => void;
  setMeasureUnit: (unit: MeasureUnit) => void;
  setTheme: (theme: ThemeMode) => void;
  setCalorieGoal: (kcal: number) => void;
  setMacros: (protein: number, carbs: number, fat: number) => void;
  setWaterGoalMl: (ml: number) => void;
  setNotificationsEnabled: (value: boolean) => void;
  setReminder: (
    key: 'workoutReminders' | 'waterReminders' | 'weighInReminders',
    value: boolean,
  ) => void;
  setProfile: (patch: Partial<UserProfile>) => void;
  completeFirstLaunch: () => void;
  setHasHydrated: (value: boolean) => void;
  reset: () => void;
}

const DEFAULTS = {
  weightUnit: 'kg' as WeightUnit,
  measureUnit: 'cm' as MeasureUnit,
  theme: 'system' as ThemeMode,
  calorieGoal: 2200,
  proteinPct: 30,
  carbsPct: 40,
  fatPct: 30,
  waterGoalMl: 3000,
  notificationsEnabled: true,
  workoutReminders: true,
  waterReminders: true,
  weighInReminders: true,
  profile: {
    age: null,
    heightCm: null,
    bodyWeightKg: null,
    sex: 'male',
    activityLevel: 'moderate',
  } as UserProfile,
  firstLaunch: true,
};

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULTS,
      _hasHydrated: false,

      setWeightUnit: (weightUnit) => set({ weightUnit }),
      setMeasureUnit: (measureUnit) => set({ measureUnit }),
      setTheme: (theme) => set({ theme }),
      setCalorieGoal: (calorieGoal) => set({ calorieGoal }),
      setMacros: (proteinPct, carbsPct, fatPct) =>
        set({ proteinPct, carbsPct, fatPct }),
      setWaterGoalMl: (waterGoalMl) => set({ waterGoalMl }),
      setNotificationsEnabled: (notificationsEnabled) =>
        set({ notificationsEnabled }),
      setReminder: (key, value) => set({ [key]: value } as Partial<SettingsState>),
      setProfile: (patch) =>
        set((state) => ({ profile: { ...state.profile, ...patch } })),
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
