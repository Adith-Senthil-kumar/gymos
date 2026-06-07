import type { MealType } from '@/db/schema';
import type { IconName } from '@/types/icons';

export const MEAL_ORDER: MealType[] = [
  'breakfast',
  'lunch',
  'dinner',
  'snack',
  'pre_workout',
  'post_workout',
];

export const MEAL_LABELS: Record<MealType, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snacks',
  pre_workout: 'Pre-Workout',
  post_workout: 'Post-Workout',
};

export const MEAL_ICONS: Record<MealType, IconName> = {
  breakfast: 'weather-sunset-up',
  lunch: 'white-balance-sunny',
  dinner: 'weather-night',
  snack: 'food-apple',
  pre_workout: 'flash',
  post_workout: 'food-drumstick',
};
