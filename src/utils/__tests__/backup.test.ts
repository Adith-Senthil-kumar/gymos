jest.mock('@/db/client', () => require('../../../testing/createTestDb')());
jest.mock('expo-file-system', () => require('../../../testing/fakeFileSystem')());
jest.mock('expo-sharing', () => ({ isAvailableAsync: async () => false }));
jest.mock('expo-document-picker', () => ({}));

import { readFileSync, truncateSync, writeFileSync } from 'fs';
import { File, Paths } from 'expo-file-system';
import { db } from '@/db/client';
import * as q from '@/db/queries';
import { exercises, foodItems, progressPhotos } from '@/db/schema';
import { useSettingsStore } from '@/store/settingsStore';
import { useWorkoutStore } from '@/store/workoutStore';
import { todayKey } from '../date';
import { exportFullBackup, openBackup, restoreBackup } from '../dataExport';
import { newPhotoFile, photoDir, photoFile } from '../photoFiles';

const local = (f: File) => f.uri.replace('file://', '');
const makeBackup = async () => {
  await exportFullBackup();
  return new File(Paths.cache, `gymos-backup-${todayKey()}.gymos`);
};
// Over the 1 MB copy chunk, and full of newline bytes.
const picture = (seed: number) =>
  Uint8Array.from({ length: 1_500_000 }, (_, i) => (i % 97 === 0 ? 10 : (i * seed) % 256));
const addPhoto = async (name: string, bytes: Uint8Array) => {
  const file = newPhotoFile(name);
  writeFileSync(local(file), bytes);
  await q.addProgressPhoto({ date: '2026-01-01', fileUri: file.uri, pose: 'front' });
  return file;
};

beforeAll(async () => {
  await db.insert(exercises).values({
    name: "Farmer's wålk",
    muscleGroup: 'back',
    equipment: 'dumbbell',
    category: 'compound',
  });
  const food = await q.saveFoodItem({ name: 'Rice', calories: 130 });
  await q.addMealEntry(await q.getOrCreateMeal('2026-01-01', 'lunch'), food.id, 200);
});

it('restores data and settings, and drops the running workout', async () => {
  useSettingsStore.setState({ calorieGoal: 2345, usdaApiKey: 'secret' });
  const file = await makeBackup();
  expect(readFileSync(local(file), 'utf8')).not.toContain('secret');

  await db.delete(foodItems);
  useSettingsStore.setState({ calorieGoal: 1000 });
  useWorkoutStore.getState().startSession({ routineId: null, name: null, exercises: [] });
  await restoreBackup(openBackup(file)!);

  expect((await q.getDailyNutrition('2026-01-01')).calories).toBe(260);
  expect((await db.select().from(exercises)).map((e) => e.name)).toEqual(["Farmer's wålk"]);
  expect(useSettingsStore.getState()).toMatchObject({
    calorieGoal: 2345,
    usdaApiKey: 'secret',
  });
  expect(useWorkoutStore.getState().startedAt).toBeNull();
});

it('ignores columns this version does not have', async () => {
  const backup = openBackup(await makeBackup())!;
  backup.data.food_items![0]!['x") --'] = 1;
  await restoreBackup(backup);
  expect(await db.select().from(foodItems)).toHaveLength(1);
});

it('rejects files that are not backups', () => {
  const file = new File(Paths.cache, 'other.json');
  for (const text of ['', 'nope', 'null', '{"data":{}}']) {
    file.write(text);
    expect(openBackup(file)).toBeNull();
  }
});

describe('progress photos', () => {
  beforeEach(async () => {
    await db.delete(progressPhotos);
    for (const f of photoDir().exists ? photoDir().list() : []) f.delete();
  });

  it('come back byte for byte, replacing the ones on the device', async () => {
    const files = [await addPhoto('_a', picture(3)), await addPhoto('_b', picture(7))];
    const backup = await makeBackup();
    for (const f of files) f.delete();
    await db.delete(progressPhotos);
    const other = await addPhoto('_other', picture(5));

    await restoreBackup(openBackup(backup)!);

    const rows = await db.select().from(progressPhotos).orderBy(progressPhotos.id);
    expect(rows).toHaveLength(2);
    const bytes = rows.map((r) => readFileSync(local(photoFile(r.fileUri))));
    expect(bytes[0]!.equals(picture(3))).toBe(true);
    expect(bytes[1]!.equals(picture(7))).toBe(true);
    expect(other.exists).toBe(false);
    expect(photoDir().list()).toHaveLength(2);
  });

  it('rejects a backup that was cut short', async () => {
    await addPhoto('_a', picture(3));
    const backup = await makeBackup();
    truncateSync(local(backup), backup.size - 1);
    expect(openBackup(backup)).toBeNull();
  });

  it('changes nothing when a row is bad', async () => {
    const photo = await addPhoto('_a', picture(3));
    const backup = openBackup(await makeBackup())!;
    backup.data.goals = [{ id: 1 }]; // type is required; goals come near the end
    await expect(restoreBackup(backup)).rejects.toThrow();
    expect((await q.getDailyNutrition('2026-01-01')).calories).toBe(260);
    expect(photoDir().list().map((f) => f.name)).toEqual([photo.name]);
  });

  it('keeps photos on this device when an older backup has none', async () => {
    const photo = await addPhoto('_a', picture(3));
    const { data } = openBackup(await makeBackup())!;
    const gone = { ...data.progress_photos![0]!, id: 99, file_uri: 'file:///x/gone.jpg' };
    const old = new File(Paths.cache, 'old.json');
    old.write(
      JSON.stringify({ data: { ...data, progress_photos: [...data.progress_photos!, gone] } }),
    );
    await restoreBackup(openBackup(old)!);
    expect(photo.exists).toBe(true);
    expect(await db.select().from(progressPhotos)).toHaveLength(1);
  });
});
