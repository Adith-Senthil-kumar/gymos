import { desc, eq } from 'drizzle-orm';
import { db } from '@/db/client';
import {
  bodyMeasurements,
  progressPhotos,
  type BodyMeasurement,
  type NewBodyMeasurement,
  type NewProgressPhoto,
  type ProgressPhoto,
} from '@/db/schema';

/* ----- Body measurements -------------------------------------------------- */

export async function addMeasurement(
  data: Omit<NewBodyMeasurement, 'id'>,
): Promise<void> {
  await db.insert(bodyMeasurements).values(data);
}

export async function deleteMeasurement(id: number): Promise<void> {
  await db.delete(bodyMeasurements).where(eq(bodyMeasurements.id, id));
}

export async function getLatestMeasurement(): Promise<
  BodyMeasurement | undefined
> {
  const [row] = await db
    .select()
    .from(bodyMeasurements)
    .orderBy(desc(bodyMeasurements.date))
    .limit(1);
  return row;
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
