import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { eq } from 'drizzle-orm';
import { db, expoDb } from '@/db/client';
import {
  bodyMeasurements,
  dailyLogs,
  exercises,
  foodItems,
  mealEntries,
  meals,
  workoutSessions,
  workoutSets,
} from '@/db/schema';
import { toDateKey } from './date';

/** Tables in parent → child (FK-safe insert) order. */
const TABLE_ORDER = [
  'exercises',
  'routines',
  'food_items',
  'routine_exercises',
  'workout_sessions',
  'workout_sets',
  'meals',
  'meal_entries',
  'body_measurements',
  'progress_photos',
  'daily_logs',
  'goals',
  'water_entries',
] as const;

type Cell = string | number | boolean | null;

function csvCell(value: Cell): string {
  if (value == null) return '';
  const s = typeof value === 'boolean' ? (value ? 'yes' : 'no') : String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function toCsv(header: string[], rows: Cell[][]): string {
  return [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
}

async function writeAndShare(
  filename: string,
  content: string,
  mimeType: string,
): Promise<void> {
  const uri = `${FileSystem.cacheDirectory}${filename}`;
  await FileSystem.writeAsStringAsync(uri, content, {
    encoding: FileSystem.EncodingType.UTF8,
  });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType, dialogTitle: filename });
  }
}

export async function exportWorkoutsCSV(): Promise<void> {
  const rows = await db
    .select({
      date: workoutSessions.startedAt,
      session: workoutSessions.name,
      exercise: exercises.name,
      setNumber: workoutSets.setNumber,
      weightKg: workoutSets.weightKg,
      reps: workoutSets.reps,
      rpe: workoutSets.rpe,
      isWarmup: workoutSets.isWarmup,
      isPr: workoutSets.isPr,
    })
    .from(workoutSets)
    .innerJoin(workoutSessions, eq(workoutSets.sessionId, workoutSessions.id))
    .innerJoin(exercises, eq(workoutSets.exerciseId, exercises.id))
    .orderBy(workoutSessions.startedAt);

  const csv = toCsv(
    ['Date', 'Session', 'Exercise', 'Set', 'Weight(kg)', 'Reps', 'RPE', 'Warmup', 'PR'],
    rows.map((r) => [
      toDateKey(r.date),
      r.session,
      r.exercise,
      r.setNumber,
      r.weightKg,
      r.reps,
      r.rpe,
      r.isWarmup,
      r.isPr,
    ]),
  );
  await writeAndShare('gymos-workouts.csv', csv, 'text/csv');
}

export async function exportNutritionCSV(): Promise<void> {
  const rows = await db
    .select({
      date: meals.date,
      mealType: meals.mealType,
      food: foodItems.name,
      quantityG: mealEntries.quantityG,
      calories: mealEntries.calories,
      protein: mealEntries.proteinG,
      carbs: mealEntries.carbsG,
      fat: mealEntries.fatG,
    })
    .from(mealEntries)
    .innerJoin(meals, eq(mealEntries.mealId, meals.id))
    .innerJoin(foodItems, eq(mealEntries.foodItemId, foodItems.id))
    .where(eq(meals.isTemplate, false))
    .orderBy(meals.date);

  const csv = toCsv(
    ['Date', 'Meal', 'Food', 'Quantity(g)', 'Calories', 'Protein', 'Carbs', 'Fat'],
    rows.map((r) => [
      r.date,
      r.mealType,
      r.food,
      Math.round(r.quantityG),
      Math.round(r.calories),
      Math.round(r.protein),
      Math.round(r.carbs),
      Math.round(r.fat),
    ]),
  );
  await writeAndShare('gymos-nutrition.csv', csv, 'text/csv');
}

export async function exportBodyDataCSV(): Promise<void> {
  const measures = await db.select().from(bodyMeasurements).orderBy(bodyMeasurements.date);
  const logs = await db.select().from(dailyLogs).orderBy(dailyLogs.date);

  const measureCsv = toCsv(
    ['Date', 'Weight(kg)', 'BodyFat%', 'Chest', 'Waist', 'Hips', 'LArm', 'RArm', 'LThigh', 'RThigh'],
    measures.map((m) => [
      m.date,
      m.weightKg,
      m.bodyFatPct,
      m.chestCm,
      m.waistCm,
      m.hipsCm,
      m.leftArmCm,
      m.rightArmCm,
      m.leftThighCm,
      m.rightThighCm,
    ]),
  );
  const logCsv = toCsv(
    ['Date', 'Water(ml)', 'Steps', 'Sleep(h)', 'SleepQuality', 'Energy', 'Mood', 'Soreness'],
    logs.map((l) => [
      l.date,
      l.waterMl,
      l.steps,
      l.sleepHours,
      l.sleepQuality,
      l.energyLevel,
      l.mood,
      l.sorenessLevel,
    ]),
  );
  await writeAndShare(
    'gymos-body.csv',
    `MEASUREMENTS\n${measureCsv}\n\nDAILY LOGS\n${logCsv}`,
    'text/csv',
  );
}

export async function exportFullBackupJSON(): Promise<void> {
  const data: Record<string, unknown[]> = {};
  for (const table of TABLE_ORDER) {
    data[table] = expoDb.getAllSync(`SELECT * FROM ${table}`);
  }
  const backup = { app: 'GymOS', version: 1, data };
  await writeAndShare(
    'gymos-backup.json',
    JSON.stringify(backup),
    'application/json',
  );
}

export interface ImportResult {
  ok: boolean;
  message: string;
}

export async function importBackupJSON(): Promise<ImportResult> {
  const picked = await DocumentPicker.getDocumentAsync({
    type: 'application/json',
    copyToCacheDirectory: true,
  });
  if (picked.canceled || !picked.assets?.[0]) {
    return { ok: false, message: 'Import cancelled.' };
  }
  try {
    const raw = await FileSystem.readAsStringAsync(picked.assets[0].uri);
    const parsed = JSON.parse(raw) as {
      data?: Record<string, Record<string, Cell>[]>;
    };
    const data = parsed.data;
    if (!data || !Array.isArray(data.exercises)) {
      return { ok: false, message: 'Not a valid GymOS backup file.' };
    }

    expoDb.withTransactionSync(() => {
      // Delete in reverse (child → parent) order.
      for (let i = TABLE_ORDER.length - 1; i >= 0; i -= 1) {
        expoDb.runSync(`DELETE FROM ${TABLE_ORDER[i]}`);
      }
      // Insert in parent → child order.
      for (const table of TABLE_ORDER) {
        const rows = data[table];
        if (!Array.isArray(rows)) continue;
        for (const row of rows) {
          const cols = Object.keys(row);
          if (cols.length === 0) continue;
          const placeholders = cols.map(() => '?').join(',');
          const quoted = cols.map((c) => `"${c}"`).join(',');
          expoDb.runSync(
            `INSERT INTO ${table} (${quoted}) VALUES (${placeholders})`,
            cols.map((c) => row[c] ?? null),
          );
        }
      }
    });
    return { ok: true, message: 'Backup restored successfully.' };
  } catch (e) {
    return {
      ok: false,
      message: e instanceof Error ? e.message : 'Import failed.',
    };
  }
}
