/** The app's real migrations + queries, run on Node's SQLite. */
jest.mock('@/db/client', () => require('../../../testing/createTestDb')());

import { db } from '@/db/client';
import { purgeSoftDeleted } from '@/db/maintenance';
import * as q from '@/db/queries';
import {
  bodyMeasurements,
  goals,
  mealEntries,
  meals,
  waterEntries,
} from '@/db/schema';

const food = (name: string) =>
  q.saveFoodItem({
    name,
    calories: 100,
    proteinG: 10,
    carbsG: 20,
    fatG: 5,
    servingSizeG: 100,
  });
const log = async (date: string, foodId: number, grams: number) =>
  q.addMealEntry(await q.getOrCreateMeal(date, 'lunch'), foodId, grams);

beforeEach(async () => {
  await db.delete(meals);
  await db.delete(bodyMeasurements);
  await db.delete(goals);
  await db.delete(waterEntries);
});

describe('diet', () => {
  it('undoes a "replace" copy completely', async () => {
    const f = await food('Rice');
    await log('2026-01-01', f.id, 200);
    await log('2026-01-02', f.id, 50);
    const res = await q.copyDayEntries('2026-01-01', '2026-01-02', 'replace');
    expect((await q.getDailyNutrition('2026-01-02')).calories).toBe(200);
    await q.deleteMealEntries(res.createdEntryIds);
    await q.restoreMealEntries(res.replacedEntryIds);
    expect((await q.getDailyNutrition('2026-01-02')).calories).toBe(50);
  });

  it('never clears a day when the source day is empty', async () => {
    const f = await food('Rice');
    await log('2026-01-02', f.id, 50);
    await q.copyDayEntries('2026-01-01', '2026-01-02', 'replace');
    expect((await q.getDailyNutrition('2026-01-02')).calories).toBe(50);
  });

  it('rescales macros when an amount is edited', async () => {
    const f = await food('Rice');
    await log('2026-01-01', f.id, 100);
    const [entry] = await db.select().from(mealEntries);
    await q.updateMealEntryQuantity(entry!, 250);
    expect(await q.getDailyNutrition('2026-01-01')).toEqual({
      calories: 250,
      protein: 25,
      carbs: 50,
      fat: 12.5,
    });
  });

  it('lists recent foods by when they were last logged', async () => {
    const a = await food('A');
    const b = await food('B');
    await log('2026-01-01', b.id, 100);
    await log('2026-01-02', a.id, 100);
    const names = (await q.getRecentFoods(2)).map((x) => x.name);
    expect(names).toEqual(['A', 'B']);
  });

  it('purges only soft-deleted rows', async () => {
    await q.addWater('2026-01-01', 250);
    await q.addWater('2026-01-01', 500);
    const [first] = await db.select().from(waterEntries);
    await q.softDeleteWaterEntry(first!.id);
    await purgeSoftDeleted();
    expect((await db.select().from(waterEntries)).map((w) => w.amountMl)).toEqual([500]);
  });
});

describe('body measurements and goals', () => {
  it('keeps one row per day and the latest value per field', async () => {
    await q.saveMeasurement('2026-01-01', { weightKg: 90, bodyFatPct: 20 });
    await q.saveMeasurement('2026-01-02', { weightKg: 89 });
    await q.saveMeasurement('2026-01-02', { waistCm: 85, weightKg: null });
    const rows = await db.select().from(bodyMeasurements);
    expect(rows).toHaveLength(2);
    expect(rows[1]).toMatchObject({ weightKg: 89, waistCm: 85 });
    expect(await q.getLatestBodyStats()).toEqual({ weightKg: 89, bodyFatPct: 20 });
  });

  it('starts and advances a weight goal from logged weights', async () => {
    await q.saveGoal({
      type: 'weight',
      title: 'Cut',
      targetValue: 80,
      currentValue: 0,
      startValue: 0,
      unit: 'kg',
      deadline: null,
      isActive: true,
    });
    await q.saveMeasurement('2026-01-01', { weightKg: 90 });
    await q.syncMeasuredGoals();
    await q.saveMeasurement('2026-01-02', { weightKg: 85 });
    await q.syncMeasuredGoals();
    const [goal] = await q.getActiveGoals();
    expect(goal).toMatchObject({ startValue: 90, currentValue: 85 });
  });
});

describe('workouts', () => {
  it('has exactly one active routine', async () => {
    const make = (name: string) =>
      q.createRoutine({ name, description: null, daysPerWeek: 1, exercises: [] });
    await make('First');
    await make('Second');
    const active = async () =>
      (await q.getRoutines()).filter((r) => r.isActive).map((r) => r.name);
    expect(await active()).toEqual(['First']);
    const second = (await q.getRoutines()).find((r) => r.name === 'Second')!;
    await q.setActiveRoutine(second.id);
    expect(await active()).toEqual(['Second']);
  });
});
