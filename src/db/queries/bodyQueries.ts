import { desc, eq, isNotNull } from 'drizzle-orm';
import { db } from '@/db/client';
import {
  bodyMeasurements,
  progressPhotos,
  type NewBodyMeasurement,
  type NewProgressPhoto,
  type ProgressPhoto,
} from '@/db/schema';

/* ----- Body measurements -------------------------------------------------- */

/**
 * Save today's (or `date`'s) measurements. A second log on the same day fills
 * in / corrects that day's row, so history keeps one row per day.
 */
export async function saveMeasurement(
  date: string,
  values: Omit<NewBodyMeasurement, 'id' | 'date'>,
): Promise<void> {
  const entered = Object.fromEntries(
    Object.entries(values).filter(([, v]) => v != null),
  );
  if (Object.keys(entered).length === 0) return;
  const [existing] = await db
    .select({ id: bodyMeasurements.id })
    .from(bodyMeasurements)
    .where(eq(bodyMeasurements.date, date))
    .orderBy(desc(bodyMeasurements.id))
    .limit(1);
  if (existing) {
    await db
      .update(bodyMeasurements)
      .set(entered)
      .where(eq(bodyMeasurements.id, existing.id));
  } else {
    await db.insert(bodyMeasurements).values({ date, ...entered });
  }
}

export async function deleteMeasurement(id: number): Promise<void> {
  await db.delete(bodyMeasurements).where(eq(bodyMeasurements.id, id));
}

export interface BodyStats {
  weightKg: number | null;
  bodyFatPct: number | null;
}

/** Most recent weight and body fat, each from the last row that recorded it. */
export async function getLatestBodyStats(): Promise<BodyStats> {
  const [weight] = await db
    .select({ value: bodyMeasurements.weightKg })
    .from(bodyMeasurements)
    .where(isNotNull(bodyMeasurements.weightKg))
    .orderBy(desc(bodyMeasurements.date), desc(bodyMeasurements.id))
    .limit(1);
  const [fat] = await db
    .select({ value: bodyMeasurements.bodyFatPct })
    .from(bodyMeasurements)
    .where(isNotNull(bodyMeasurements.bodyFatPct))
    .orderBy(desc(bodyMeasurements.date), desc(bodyMeasurements.id))
    .limit(1);
  return { weightKg: weight?.value ?? null, bodyFatPct: fat?.value ?? null };
}

/* ----- Progress photos ---------------------------------------------------- */

export async function addProgressPhoto(
  data: Omit<NewProgressPhoto, 'id' | 'createdAt'>,
): Promise<void> {
  await db.insert(progressPhotos).values(data);
}

export async function getProgressPhotos(): Promise<ProgressPhoto[]> {
  return db
    .select()
    .from(progressPhotos)
    .orderBy(desc(progressPhotos.date));
}

export async function deleteProgressPhoto(id: number): Promise<void> {
  await db.delete(progressPhotos).where(eq(progressPhotos.id, id));
}
