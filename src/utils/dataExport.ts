import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { and, eq, isNull } from 'drizzle-orm';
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
import { pickBackupSettings, useSettingsStore } from '@/store/settingsStore';
import { useWorkoutStore } from '@/store/workoutStore';
import {
  packBackup,
  readBackupHeader,
  unpackPhotos,
  type PackedPhoto,
} from './backupFile';
import { toDateKey, todayKey } from './date';
import { newPhotoFile, photoDir, photoFile } from './photoFiles';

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

async function share(file: File, mimeType: string): Promise<void> {
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: file.name });
  }
}

async function shareCsv(filename: string, content: string): Promise<void> {
  const file = new File(Paths.cache, filename);
  file.create({ overwrite: true });
  file.write(content);
  await share(file, 'text/csv');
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
    .where(isNull(workoutSets.deletedAt))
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
  await shareCsv('gymos-workouts.csv', csv);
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
    .where(and(eq(meals.isTemplate, false), isNull(mealEntries.deletedAt)))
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
  await shareCsv('gymos-nutrition.csv', csv);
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
  await shareCsv(
    'gymos-body.csv',
    `MEASUREMENTS\n${measureCsv}\n\nDAILY LOGS\n${logCsv}`,
  );
}

type BackupRow = Record<string, Cell>;

/** Every table, the settings and the progress photos, in one file. */
export async function exportFullBackup(): Promise<void> {
  const data: Record<string, BackupRow[]> = {};
  for (const table of TABLE_ORDER) {
    data[table] = expoDb.getAllSync<BackupRow>(`SELECT * FROM ${table}`);
  }
  const photos = (data.progress_photos ?? []).flatMap((row) => {
    const file = photoFile(String(row.file_uri));
    return file.exists ? [{ file, size: file.size }] : [];
  });
  const json = JSON.stringify({
    app: 'GymOS',
    version: 2,
    data,
    settings: pickBackupSettings({ ...useSettingsStore.getState() }),
    photos: photos.map(({ file, size }): PackedPhoto => ({ name: file.name, size })),
  });
  const target = new File(Paths.cache, `gymos-backup-${todayKey()}.gymos`);
  try {
    await packBackup(target, json, photos);
    await share(target, 'application/octet-stream');
    // The share sheet doesn't say whether a copy was really kept.
    useSettingsStore.getState().markBackedUp();
  } catch (e) {
    // Don't leave half a backup taking up space.
    if (target.exists) target.delete();
    throw e;
  }
}

export interface Backup {
  data: Partial<Record<(typeof TABLE_ORDER)[number], BackupRow[]>>;
  settings?: Record<string, unknown>;
  photos: PackedPhoto[];
}

/** Parse a backup's JSON; null when it isn't a GymOS backup. */
export function parseBackup(json: string): Backup | null {
  try {
    const parsed = JSON.parse(json) as Partial<Backup> | null;
    const data = parsed?.data;
    if (!data || !Array.isArray(data.exercises)) return null;
    const photos = Array.isArray(parsed?.photos) ? parsed.photos : [];
    if (photos.some((p) => typeof p?.name !== 'string' || !(p.size >= 0))) {
      return null;
    }
    return { data, settings: parsed?.settings, photos };
  } catch {
    return null;
  }
}

export interface OpenedBackup extends Backup {
  file: File;
  photosAt: number;
}

/** Read and check a backup file; null when it isn't one or it is incomplete. */
export function openBackup(file: File): OpenedBackup | null {
  const { json, photosAt } = readBackupHeader(file);
  const backup = parseBackup(json);
  if (!backup) return null;
  const photoBytes = backup.photos.reduce((sum, p) => sum + p.size, 0);
  if (photoBytes > 0 && photosAt + photoBytes !== file.size) return null;
  return { ...backup, file, photosAt };
}

export type PickedBackup =
  | { status: 'cancelled' }
  | { status: 'invalid' }
  | { status: 'ok'; backup: OpenedBackup };

/** Let the user choose a backup file. Reads and checks it; changes nothing. */
export async function pickBackup(): Promise<PickedBackup> {
  const picked = await DocumentPicker.getDocumentAsync({
    // File providers disagree on a backup's type, so the content is checked.
    type: '*/*',
    copyToCacheDirectory: true,
  });
  const asset = picked.assets?.[0];
  if (picked.canceled || !asset) return { status: 'cancelled' };
  const backup = openBackup(new File(asset.uri));
  return backup ? { status: 'ok', backup } : { status: 'invalid' };
}

/** Photo rows to restore, pointing at the unpacked files. */
function photoRows(rows: unknown, unpacked: Map<string, File>): BackupRow[] {
  if (!Array.isArray(rows)) return [];
  return (rows as BackupRow[]).flatMap((row) => {
    const local = photoFile(String(row.file_uri));
    // Older backups hold no photos; keep those still on this device.
    const file = unpacked.get(local.name) ?? (local.exists ? local : null);
    return file ? [{ ...row, file_uri: file.uri }] : [];
  });
}

/**
 * Replace everything on the device with the backup. All-or-nothing: any failure
 * leaves the current data and photos as they were, and throws.
 */
export async function restoreBackup(backup: OpenedBackup): Promise<void> {
  const unpacked = new Map<string, File>();
  let photos: BackupRow[];
  try {
    await unpackPhotos(backup.file, backup.photosAt, backup.photos, (p, i) => {
      const file = newPhotoFile(`_${i}`);
      unpacked.set(p.name, file);
      return file;
    });
    photos = photoRows(backup.data.progress_photos, unpacked);
    replaceTables({ ...backup.data, progress_photos: photos });
  } catch (e) {
    for (const file of unpacked.values()) if (file.exists) file.delete();
    throw e;
  }
  removeOtherPhotos(photos.map((row) => photoFile(String(row.file_uri)).name));
  // Everything on the device is now in that file.
  useSettingsStore.getState().markBackedUp();
  // The running workout pointed at a session that no longer exists.
  useWorkoutStore.getState().endSession();
  if (backup.settings && typeof backup.settings === 'object') {
    useSettingsStore.setState(pickBackupSettings(backup.settings));
  }
}

/** Delete photo files the restored data no longer mentions. */
function removeOtherPhotos(keep: string[]): void {
  try {
    const dir = photoDir();
    if (!dir.exists) return;
    for (const entry of dir.list()) {
      if (entry instanceof File && !keep.includes(entry.name)) entry.delete();
    }
  } catch {
    // The restore itself worked; leftover files only cost space.
  }
}

function replaceTables(data: Backup['data']): void {
  expoDb.withTransactionSync(() => {
    // Delete in reverse (child → parent) order.
    for (let i = TABLE_ORDER.length - 1; i >= 0; i -= 1) {
      expoDb.runSync(`DELETE FROM ${TABLE_ORDER[i]}`);
    }
    // Insert in parent → child order.
    for (const table of TABLE_ORDER) {
      const rows = data[table];
      if (!Array.isArray(rows)) continue;
      // Only real columns reach the SQL; names in the file are untrusted.
      const known = new Set(
        expoDb
          .getAllSync<{ name: string }>(`PRAGMA table_info(${table})`)
          .map((c) => c.name),
      );
      for (const row of rows) {
        const cols = Object.keys(row).filter((c) => known.has(c));
        if (cols.length === 0) continue;
        expoDb.runSync(
          `INSERT INTO ${table} (${cols.map((c) => `"${c}"`).join(',')}) VALUES (${cols
            .map(() => '?')
            .join(',')})`,
          cols.map((c) => row[c] ?? null),
        );
      }
    }
  });
}
