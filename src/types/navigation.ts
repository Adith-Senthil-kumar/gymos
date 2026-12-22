import type { NavigatorScreenParams } from '@react-navigation/native';
import type { MealType } from '@/db/schema';

/* Per-tab stack param lists ------------------------------------------------ */

export type HomeStackParamList = {
  HomeDashboard: undefined;
};

export type WorkoutStackParamList = {
  WorkoutHome: undefined;
  ExerciseLibrary:
    | { mode?: 'browse' | 'pick'; pickTarget?: 'session' | 'routine' }
    | undefined;
  RoutineBuilder: { routineId?: number } | undefined;
  ActiveWorkout: undefined;
  WorkoutHistory: undefined;
  WorkoutDetail: { sessionId: number };
  /** Without `sessionId`, logs a past workout on `date` (YYYY-MM-DD). */
  EditWorkout: { sessionId?: number; date?: string };
};

export type DietStackParamList = {
  DietHome: undefined;
  FoodSearch: { mealType?: MealType; date?: string } | undefined;
  FoodDetail: {
    foodItemId?: number;
    barcode?: string;
    mealType?: MealType;
    date?: string;
  };
  /** `foodItemId` edits that food; without it a new one is created. */
  CustomFood:
    | {
        mealType?: MealType;
        date?: string;
        foodItemId?: number;
        /** Scanned code to remember with the new food. */
        barcode?: string;
      }
    | undefined;
  BarcodeScanner: { mealType?: MealType; date?: string } | undefined;
  MealPlanner: undefined;
  NutritionHistory: undefined;
};

export type AnalyticsStackParamList = {
  AnalyticsHome: undefined;
  StrengthProgress: { exerciseId?: number } | undefined;
  BodyProgress: undefined;
  MuscleMap: undefined;
  WorkoutStats: undefined;
  /** `week` is the first day (YYYY-MM-DD); last week when left out. */
  WeeklyReview: { week?: string } | undefined;
};

export type MoreStackParamList = {
  MoreHome: undefined;
  HealthAndRecovery: undefined;
  Goals: undefined;
  Settings: undefined;
};

/* Bottom tab param list ---------------------------------------------------- */

export type RootTabParamList = {
  HomeTab: NavigatorScreenParams<HomeStackParamList> | undefined;
  WorkoutTab: NavigatorScreenParams<WorkoutStackParamList> | undefined;
  DietTab: NavigatorScreenParams<DietStackParamList> | undefined;
  AnalyticsTab: NavigatorScreenParams<AnalyticsStackParamList> | undefined;
  MoreTab: NavigatorScreenParams<MoreStackParamList> | undefined;
};

/** Enables `useNavigation()` to be typed app-wide without per-call generics. */
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace ReactNavigation {
    interface RootParamList extends RootTabParamList {}
  }
}
