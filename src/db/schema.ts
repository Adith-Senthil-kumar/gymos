import { relations, sql } from 'drizzle-orm';
import {
  index,
  integer,
  real,
  sqliteTable,
  text,
} from 'drizzle-orm/sqlite-core';

/* ============================================================================
 * Enums
 * SQLite has no native enum type, so these are stored as text and enforced at
 * the TypeScript layer via Drizzle's `{ enum }` column option. Exported as
 * const tuples so screens/pickers/filters can iterate the canonical values.
 * ========================================================================== */

export const MUSCLE_GROUPS = [
  'chest',
  'back',
  'shoulders',
  'biceps',
  'triceps',
  'legs',
  'core',
  'cardio',
] as const;

export const EQUIPMENT = [
  'barbell',
  'dumbbell',
  'cable',
  'machine',
  'bodyweight',
  'other',
] as const;

export const EXERCISE_CATEGORIES = ['compound', 'isolation', 'cardio'] as const;

export const MEAL_TYPES = [
  'breakfast',
  'lunch',
  'dinner',
  'snack',
  'pre_workout',
  'post_workout',
] as const;

export const PHOTO_POSES = ['front', 'back', 'side_left', 'side_right'] as const;

export const GOAL_TYPES = ['weight', 'strength', 'body_fat', 'habit'] as const;

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];
export type Equipment = (typeof EQUIPMENT)[number];
export type ExerciseCategory = (typeof EXERCISE_CATEGORIES)[number];
export type MealType = (typeof MEAL_TYPES)[number];
export type PhotoPose = (typeof PHOTO_POSES)[number];
export type GoalType = (typeof GOAL_TYPES)[number];

/** Shared timestamp column: stored as unix seconds, surfaced as a JS Date. */
const createdAt = () =>
  integer('created_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`);

/* ============================================================================
 * Workout domain
 * ========================================================================== */

export const exercises = sqliteTable(
  'exercises',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    name: text('name').notNull(),
    muscleGroup: text('muscle_group', { enum: MUSCLE_GROUPS }).notNull(),
    equipment: text('equipment', { enum: EQUIPMENT }).notNull(),
    category: text('category', { enum: EXERCISE_CATEGORIES }).notNull(),
    instructions: text('instructions'),
    // Extension: distinguishes seeded library exercises from user-created ones.
    isCustom: integer('is_custom', { mode: 'boolean' }).notNull().default(false),
    /** Deleted by the user; the row stays because logged history points at it. */
    archivedAt: integer('archived_at', { mode: 'timestamp' }),
    createdAt: createdAt(),
  },
  (t) => ({
    muscleIdx: index('exercises_muscle_idx').on(t.muscleGroup),
    nameIdx: index('exercises_name_idx').on(t.name),
  }),
);

export const routines = sqliteTable('routines', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  description: text('description'),
  daysPerWeek: integer('days_per_week'),
  // Extension: drives the "active routine" surfaced on Home / Workout tabs.
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(false),
  createdAt: createdAt(),
});

/**
 * Per-set prescription stored on a routine exercise as JSON (`set_scheme`).
 * An ordered list — one entry per planned set — so a routine can prescribe
 * warm-ups, rep ranges, per-set reps (e.g. 5/5/5/3/1), weights, and RPE.
 * Null/absent on legacy rows, which fall back to the flat `sets`/`reps` columns.
 */
export interface RoutineSetTarget {
  /** Target reps (the floor of a range, or the exact target). */
  reps: number;
  /** Upper bound of a rep range (e.g. 12 in "8–12"); null = single target. */
  repsMax: number | null;
  /** Optional prescribed weight in kg; null = leave it to the lifter. */
  weightKg: number | null;
  /** Optional target RPE (1–10, half-points allowed); null = none. */
  rpe: number | null;
  /** Warm-up set — excluded from working-set counts and volume planning. */
  isWarmup: boolean;
}

export const routineExercises = sqliteTable(
  'routine_exercises',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    routineId: integer('routine_id')
      .notNull()
      .references(() => routines.id, { onDelete: 'cascade' }),
    exerciseId: integer('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'cascade' }),
    sets: integer('sets').notNull().default(3),
    reps: integer('reps').notNull().default(10),
    restSeconds: integer('rest_seconds').notNull().default(90),
    orderIndex: integer('order_index').notNull().default(0),
    /** Day this exercise belongs to within the routine (e.g. "Push", "Day 1"). */
    dayLabel: text('day_label'),
    /** Shared UUID across exercises in the same superset / circuit; null = standalone. */
    groupId: text('group_id'),
    /** Position within the superset / circuit group. */
    groupOrder: integer('group_order'),
    /** Optional rest (seconds) between exercises within a group; null/0 = none. */
    intraGroupRestSeconds: integer('intra_group_rest_seconds'),
    notes: text('notes'),
    /** Ordered per-set prescription (warm-ups, ranges, RPE, per-set reps). */
    setScheme: text('set_scheme', { mode: 'json' }).$type<RoutineSetTarget[]>(),
  },
  (t) => ({
    routineIdx: index('routine_exercises_routine_idx').on(t.routineId),
  }),
);

export const workoutSessions = sqliteTable(
  'workout_sessions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    routineId: integer('routine_id').references(() => routines.id, {
      onDelete: 'set null',
    }),
    name: text('name'),
    /** Routine day this was (e.g. "Push"); drives the next-day suggestion. */
    dayLabel: text('day_label'),
    startedAt: integer('started_at', { mode: 'timestamp' })
      .notNull()
      .default(sql`(unixepoch())`),
    endedAt: integer('ended_at', { mode: 'timestamp' }),
    totalVolumeKg: real('total_volume_kg').notNull().default(0),
    notes: text('notes'),
    mood: integer('mood'), // 1-5
    energy: integer('energy'), // 1-5
  },
  (t) => ({
    startedIdx: index('workout_sessions_started_idx').on(t.startedAt),
  }),
);

export const workoutSets = sqliteTable(
  'workout_sets',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    sessionId: integer('session_id')
      .notNull()
      .references(() => workoutSessions.id, { onDelete: 'cascade' }),
    exerciseId: integer('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'cascade' }),
    setNumber: integer('set_number').notNull(),
    weightKg: real('weight_kg').notNull().default(0),
    reps: integer('reps').notNull().default(0),
    rpe: real('rpe'), // 1-10, nullable (half-points allowed)
    isWarmup: integer('is_warmup', { mode: 'boolean' }).notNull().default(false),
    isDropSet: integer('is_drop_set', { mode: 'boolean' })
      .notNull()
      .default(false),
    isPr: integer('is_pr', { mode: 'boolean' }).notNull().default(false),
    completedAt: integer('completed_at', { mode: 'timestamp' })
      .notNull()
      .default(sql`(unixepoch())`),
    /** Soft-delete marker: non-null = awaiting hard-delete (undo window). */
    deletedAt: integer('deleted_at', { mode: 'timestamp' }),
  },
  (t) => ({
    sessionIdx: index('workout_sets_session_idx').on(t.sessionId),
    exerciseIdx: index('workout_sets_exercise_idx').on(t.exerciseId),
  }),
);

/* ============================================================================
 * Diet domain
 * Nutrition values on food_items are stored per 100g (Open Food Facts base);
 * servingSizeG is the default serving size. meal_entries store the resolved
 * macros for the logged quantity (per-100g value × quantityG / 100).
 * ========================================================================== */

export const foodItems = sqliteTable(
  'food_items',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    barcode: text('barcode'),
    name: text('name').notNull(),
    brand: text('brand'),
    servingSizeG: real('serving_size_g').notNull().default(100),
    calories: real('calories').notNull().default(0),
    proteinG: real('protein_g').notNull().default(0),
    carbsG: real('carbs_g').notNull().default(0),
    fatG: real('fat_g').notNull().default(0),
    fiberG: real('fiber_g').notNull().default(0),
    sugarG: real('sugar_g').notNull().default(0),
    isCustom: integer('is_custom', { mode: 'boolean' }).notNull().default(false),
    /** Deleted by the user; the row stays because logged history points at it. */
    archivedAt: integer('archived_at', { mode: 'timestamp' }),
    createdAt: createdAt(),
  },
  (t) => ({
    barcodeIdx: index('food_items_barcode_idx').on(t.barcode),
    nameIdx: index('food_items_name_idx').on(t.name),
  }),
);

export const meals = sqliteTable(
  'meals',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    name: text('name'),
    date: text('date').notNull(), // YYYY-MM-DD (device local date)
    mealType: text('meal_type', { enum: MEAL_TYPES }).notNull(),
    // Extension: reusable meal templates (MealPlannerScreen).
    isTemplate: integer('is_template', { mode: 'boolean' })
      .notNull()
      .default(false),
    createdAt: createdAt(),
  },
  (t) => ({
    dateIdx: index('meals_date_idx').on(t.date),
  }),
);

export const mealEntries = sqliteTable(
  'meal_entries',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    mealId: integer('meal_id')
      .notNull()
      .references(() => meals.id, { onDelete: 'cascade' }),
    foodItemId: integer('food_item_id')
      .notNull()
      .references(() => foodItems.id, { onDelete: 'cascade' }),
    quantityG: real('quantity_g').notNull().default(0),
    calories: real('calories').notNull().default(0),
    proteinG: real('protein_g').notNull().default(0),
    carbsG: real('carbs_g').notNull().default(0),
    fatG: real('fat_g').notNull().default(0),
    /** Soft-delete marker: non-null = awaiting hard-delete (undo window). */
    deletedAt: integer('deleted_at', { mode: 'timestamp' }),
  },
  (t) => ({
    mealIdx: index('meal_entries_meal_idx').on(t.mealId),
  }),
);

/* ============================================================================
 * Body / health domain
 * ========================================================================== */

export const bodyMeasurements = sqliteTable(
  'body_measurements',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    date: text('date').notNull(),
    weightKg: real('weight_kg'),
    bodyFatPct: real('body_fat_pct'),
    chestCm: real('chest_cm'),
    waistCm: real('waist_cm'),
    hipsCm: real('hips_cm'),
    leftArmCm: real('left_arm_cm'),
    rightArmCm: real('right_arm_cm'),
    leftThighCm: real('left_thigh_cm'),
    rightThighCm: real('right_thigh_cm'),
    notes: text('notes'),
  },
  (t) => ({
    dateIdx: index('body_measurements_date_idx').on(t.date),
  }),
);

export const progressPhotos = sqliteTable(
  'progress_photos',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    date: text('date').notNull(),
    fileUri: text('file_uri').notNull(),
    pose: text('pose', { enum: PHOTO_POSES }).notNull(),
    notes: text('notes'),
    createdAt: createdAt(),
  },
  (t) => ({
    dateIdx: index('progress_photos_date_idx').on(t.date),
  }),
);

export const dailyLogs = sqliteTable('daily_logs', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  date: text('date').notNull().unique(), // one log row per calendar day
  waterMl: integer('water_ml').notNull().default(0),
  steps: integer('steps').notNull().default(0),
  sleepHours: real('sleep_hours'),
  sleepQuality: integer('sleep_quality'), // 1-5
  energyLevel: integer('energy_level'), // 1-5
  mood: integer('mood'), // 1-5
  sorenessLevel: integer('soreness_level'), // 1-5
  notes: text('notes'),
});

export const goals = sqliteTable('goals', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  type: text('type', { enum: GOAL_TYPES }).notNull(),
  title: text('title'),
  targetValue: real('target_value').notNull(),
  currentValue: real('current_value').notNull().default(0),
  /** Value when the goal was set; gives progress a direction (null = legacy). */
  startValue: real('start_value'),
  unit: text('unit'),
  deadline: text('deadline'), // YYYY-MM-DD
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  completedAt: integer('completed_at', { mode: 'timestamp' }),
  createdAt: createdAt(),
});

export const waterEntries = sqliteTable(
  'water_entries',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    date: text('date').notNull(),
    amountMl: integer('amount_ml').notNull(),
    loggedAt: integer('logged_at', { mode: 'timestamp' })
      .notNull()
      .default(sql`(unixepoch())`),
    /** Soft-delete marker: non-null = awaiting hard-delete (undo window). */
    deletedAt: integer('deleted_at', { mode: 'timestamp' }),
  },
  (t) => ({
    dateIdx: index('water_entries_date_idx').on(t.date),
  }),
);

/* ============================================================================
 * Relations (enable Drizzle's relational query API: db.query.*)
 * ========================================================================== */

export const exercisesRelations = relations(exercises, ({ many }) => ({
  routineExercises: many(routineExercises),
  sets: many(workoutSets),
}));

export const routinesRelations = relations(routines, ({ many }) => ({
  exercises: many(routineExercises),
  sessions: many(workoutSessions),
}));

export const routineExercisesRelations = relations(
  routineExercises,
  ({ one }) => ({
    routine: one(routines, {
      fields: [routineExercises.routineId],
      references: [routines.id],
    }),
    exercise: one(exercises, {
      fields: [routineExercises.exerciseId],
      references: [exercises.id],
    }),
  }),
);

export const workoutSessionsRelations = relations(
  workoutSessions,
  ({ one, many }) => ({
    routine: one(routines, {
      fields: [workoutSessions.routineId],
      references: [routines.id],
    }),
    sets: many(workoutSets),
  }),
);

export const workoutSetsRelations = relations(workoutSets, ({ one }) => ({
  session: one(workoutSessions, {
    fields: [workoutSets.sessionId],
    references: [workoutSessions.id],
  }),
  exercise: one(exercises, {
    fields: [workoutSets.exerciseId],
    references: [exercises.id],
  }),
}));

export const foodItemsRelations = relations(foodItems, ({ many }) => ({
  entries: many(mealEntries),
}));

export const mealsRelations = relations(meals, ({ many }) => ({
  entries: many(mealEntries),
}));

export const mealEntriesRelations = relations(mealEntries, ({ one }) => ({
  meal: one(meals, { fields: [mealEntries.mealId], references: [meals.id] }),
  foodItem: one(foodItems, {
    fields: [mealEntries.foodItemId],
    references: [foodItems.id],
  }),
}));

/* ============================================================================
 * Inferred row types
 * ========================================================================== */

export type Exercise = typeof exercises.$inferSelect;
export type NewExercise = typeof exercises.$inferInsert;
export type Routine = typeof routines.$inferSelect;
export type NewRoutine = typeof routines.$inferInsert;
export type RoutineExercise = typeof routineExercises.$inferSelect;
export type NewRoutineExercise = typeof routineExercises.$inferInsert;
export type WorkoutSession = typeof workoutSessions.$inferSelect;
export type NewWorkoutSession = typeof workoutSessions.$inferInsert;
export type WorkoutSet = typeof workoutSets.$inferSelect;
export type NewWorkoutSet = typeof workoutSets.$inferInsert;
export type FoodItem = typeof foodItems.$inferSelect;
export type NewFoodItem = typeof foodItems.$inferInsert;
export type Meal = typeof meals.$inferSelect;
export type NewMeal = typeof meals.$inferInsert;
export type MealEntry = typeof mealEntries.$inferSelect;
export type NewMealEntry = typeof mealEntries.$inferInsert;
export type BodyMeasurement = typeof bodyMeasurements.$inferSelect;
export type NewBodyMeasurement = typeof bodyMeasurements.$inferInsert;
export type ProgressPhoto = typeof progressPhotos.$inferSelect;
export type NewProgressPhoto = typeof progressPhotos.$inferInsert;
export type DailyLog = typeof dailyLogs.$inferSelect;
export type NewDailyLog = typeof dailyLogs.$inferInsert;
export type Goal = typeof goals.$inferSelect;
export type NewGoal = typeof goals.$inferInsert;
export type WaterEntry = typeof waterEntries.$inferSelect;
export type NewWaterEntry = typeof waterEntries.$inferInsert;

/** Aggregate of all tables + relations for `drizzle(client, { schema })`. */
export const schema = {
  exercises,
  routines,
  routineExercises,
  workoutSessions,
  workoutSets,
  foodItems,
  meals,
  mealEntries,
  bodyMeasurements,
  progressPhotos,
  dailyLogs,
  goals,
  waterEntries,
  exercisesRelations,
  routinesRelations,
  routineExercisesRelations,
  workoutSessionsRelations,
  workoutSetsRelations,
  foodItemsRelations,
  mealsRelations,
  mealEntriesRelations,
};
