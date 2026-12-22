/** Editing and deleting things that history already points at. */
jest.mock('@/db/client', () => require('../../../testing/createTestDb')());

import { db } from '@/db/client';
import * as q from '@/db/queries';
import { mealEntries } from '@/db/schema';
import {
  blankSet,
  cycleSetType,
  draftFromSets,
  isUnfilled,
  parseDraftSet,
  sessionTimes,
} from '@/utils/sessionEdit';
import { isBackupDue } from '@/utils/backupReminder';
import { kgToLbs } from '@/utils/format';
import { nextRoutineDay } from '@/utils/routine';

const newExercise = (name: string) =>
  q.createCustomExercise({
    name,
    muscleGroup: 'chest',
    equipment: 'barbell',
    category: 'compound',
  });
/** A finished one-exercise workout of [weight, reps] sets. */
async function workout(exerciseId: number, sets: [number, number][]) {
  const id = await q.startSession({ name: 'Push' });
  for (const [i, [weightKg, reps]] of sets.entries()) {
    const pr = await q.getPRForExercise(exerciseId);
    const e1rm = reps === 1 ? weightKg : weightKg * (1 + reps / 30);
    await q.logSet(id, exerciseId, {
      setNumber: i + 1,
      weightKg,
      reps,
      isPr: e1rm > (pr?.estimatedOneRM ?? 0) + 0.01,
    });
  }
  await q.finishSession(id, { endedAt: new Date(), totalVolumeKg: 0 });
  return id;
}
const detail = async (id: number) => (await q.getSessionDetail(id))!;
const prFlags = async (id: number) => (await detail(id)).sets.map((s) => s.isPr);

describe('past workouts', () => {
  it('saves changed, added and removed sets with fresh volume and PRs', async () => {
    const bench = await newExercise('Bench A');
    const fly = await newExercise('Fly A');
    const first = await workout(bench.id, [[60, 5], [200, 5]]); // 200 is a typo
    const second = await workout(bench.id, [[70, 5]]);
    expect(await prFlags(second)).toEqual([false]);

    const before = await detail(first);
    const [ex] = draftFromSets(before.sets, 'kg');
    await q.updateSession(first, {
      name: 'Chest',
      notes: 'Fixed',
      mood: 4,
      energy: null,
      startedAt: before.startedAt,
      endedAt: new Date(before.startedAt.getTime() + 45 * 60000),
      exercises: [
        {
          exerciseId: bench.id,
          sets: [parseDraftSet({ ...ex!.sets[1]!, weight: '62,5' }, 'kg')],
        },
        {
          exerciseId: fly.id,
          sets: [
            parseDraftSet({ ...blankSet(), weight: '10', reps: '10', isWarmup: true }, 'kg'),
            parseDraftSet({ ...blankSet(), weight: '15', reps: '10' }, 'kg'),
          ],
        },
      ],
    });

    const after = await detail(first);
    expect(after).toMatchObject({
      name: 'Chest',
      notes: 'Fixed',
      mood: 4,
      totalVolumeKg: 62.5 * 5 + 150,
    });
    expect(after.sets.map((s) => [s.setNumber, s.weightKg, s.reps, s.isPr])).toEqual([
      [1, 62.5, 5, true],
      [1, 10, 10, false],
      [2, 15, 10, true],
    ]);
    // Added sets are dated with the workout, not with the edit.
    expect(after.sets[2]!.completedAt).toEqual(before.sets[1]!.completedAt);
    // The later 70 kg is a record now that the typo is gone.
    expect(await prFlags(second)).toEqual([true]);
  });

  it('moves the sets along when the date changes', async () => {
    const e = await newExercise('Bench E');
    const id = await workout(e.id, [[80, 5]]);
    const later = await workout(e.id, [[85, 5]]);
    expect(await prFlags(later)).toEqual([true]);
    // Moving the 85 kg workout before the 80 kg one takes that PR away.
    const s = await detail(later);
    const start = new Date(2025, 0, 5, 18, 0);
    await q.updateSession(later, {
      name: null,
      notes: null,
      mood: null,
      energy: null,
      startedAt: start,
      endedAt: start,
      exercises: draftFromSets(s.sets, 'kg').map((x) => ({
        exerciseId: x.exerciseId,
        sets: x.sets.map((d) => parseDraftSet(d, 'kg')),
      })),
    });
    const moved = await detail(later);
    expect(moved.startedAt).toEqual(start);
    expect(moved.sets[0]!.completedAt.toDateString()).toBe(start.toDateString());
    expect(await prFlags(later)).toEqual([true]);
    expect(await prFlags(id)).toEqual([false]);
  });

  it('can be added afterwards, dated in the past', async () => {
    const e = await newExercise('Bench F');
    const recent = await workout(e.id, [[80, 5]]);
    const at = new Date(2025, 1, 1, 10, 0);
    const id = await q.addPastSession({
      name: 'Forgot',
      notes: null,
      mood: null,
      energy: null,
      startedAt: at,
      endedAt: new Date(2025, 1, 1, 11, 0),
      exercises: [
        { exerciseId: e.id, sets: [parseDraftSet({ ...blankSet(), weight: '90', reps: '5' }, 'kg')] },
      ],
    });
    const s = await detail(id);
    expect(s).toMatchObject({ name: 'Forgot', startedAt: at, totalVolumeKg: 450 });
    expect(s.sets[0]!.completedAt).toEqual(at);
    expect(await prFlags(recent)).toEqual([false]);
  });

  it('works out times from the edited date and minutes', () => {
    const original = {
      startedAt: new Date(2026, 0, 10, 18, 5, 30),
      endedAt: new Date(2026, 0, 10, 18, 50, 45),
      minutes: '45',
    };
    // Untouched: exactly the same.
    expect(sessionTimes({ date: '2026-01-10', minutes: '45' }, original)).toEqual({
      startedAt: original.startedAt,
      endedAt: original.endedAt,
    });
    expect(sessionTimes({ date: '2026-01-08', minutes: '30' }, original)).toEqual({
      startedAt: new Date(2026, 0, 8, 18, 5, 30),
      endedAt: new Date(2026, 0, 8, 18, 35, 30),
    });
    // Added just after midnight: ends now, never in the future.
    const now = new Date(2026, 0, 10, 0, 15);
    expect(sessionTimes({ date: '2026-01-10', minutes: '60' }, null, now)).toEqual({
      startedAt: new Date(2026, 0, 9, 23, 15),
      endedAt: now,
    });
  });

  it('hands the PR on when the workout holding it is deleted', async () => {
    const e = await newExercise('Bench B');
    const first = await workout(e.id, [[100, 5]]);
    const second = await workout(e.id, [[90, 5]]);
    await q.deleteSession(first);
    expect(await prFlags(second)).toEqual([true]);
  });

  it('counts a heavier single as a PR', async () => {
    const e = await newExercise('Bench C');
    expect(await prFlags(await workout(e.id, [[100, 1], [102, 1]]))).toEqual([true, true]);
  });

  it('leaves untouched weights exact when editing in pounds', async () => {
    const e = await newExercise('Bench D');
    const [ex] = draftFromSets((await detail(await workout(e.id, [[82.53, 5]]))).sets, 'lbs');
    const set = ex!.sets[0]!;
    expect(parseDraftSet(set, 'lbs').weightKg).toBe(82.53);
    expect(kgToLbs(parseDraftSet({ ...set, weight: '185' }, 'lbs').weightKg)).toBeCloseTo(185);
  });

  it('cleans up odd input and cycles the set type', () => {
    expect(
      parseDraftSet({ ...blankSet(), weight: 'x', reps: '', rpe: '14' }, 'kg'),
    ).toMatchObject({ weightKg: 0, reps: 0, rpe: 10 });
    expect(isUnfilled(blankSet())).toBe(true);
    expect(isUnfilled({ ...blankSet(), reps: '12' })).toBe(false);
    const warm = cycleSetType(blankSet());
    const drop = cycleSetType(warm);
    expect([warm, drop, cycleSetType(drop)]).toEqual([
      { isWarmup: true, isDropSet: false },
      { isWarmup: false, isDropSet: true },
      { isWarmup: false, isDropSet: false },
    ]);
  });
});

describe('custom exercises', () => {
  it('can be edited', async () => {
    const e = await newExercise('Typo');
    await q.updateCustomExercise(e.id, { name: 'Fixed', muscleGroup: 'back' });
    expect(await q.getExerciseById(e.id)).toMatchObject({ name: 'Fixed', muscleGroup: 'back' });
  });

  it('leave the library and routines but not the history when deleted', async () => {
    const gone = await newExercise('Gone');
    const partner = await newExercise('Partner');
    const session = await workout(gone.id, [[50, 5]]);
    const routine = await q.createRoutine({
      name: 'R',
      exercises: [gone, partner].map((e, i) => ({
        exerciseId: e.id,
        sets: 3,
        reps: 10,
        restSeconds: 60,
        groupId: 'g1',
        groupOrder: i,
      })),
    });
    await q.archiveCustomExercise(gone.id);
    expect((await q.getAllExercises()).map((e) => e.name)).not.toContain('Gone');
    expect((await q.getSubstituteExercises(partner.id, 99)).map((e) => e.name)).not.toContain('Gone');
    expect((await detail(session)).sets[0]!.exercise.name).toBe('Gone');
    const left = (await q.getRoutineWithExercises(routine))!.exercises;
    expect(left.map((e) => [e.exercise.name, e.groupId])).toEqual([['Partner', null]]);
  });
});

describe('custom foods', () => {
  it('editing updates templates but not logged meals', async () => {
    const f = await q.saveFoodItem({ name: 'Shake', calories: 100, isCustom: true });
    await q.addMealEntry(await q.getOrCreateMeal('2026-02-01', 'lunch'), f.id, 200);
    await q.createMealTemplate('T', [{ foodItemId: f.id, quantityG: 50 }]);
    await q.updateFoodItem(f.id, { name: 'Big shake', calories: 300 });
    expect((await q.getDailyNutrition('2026-02-01')).calories).toBe(200);
    expect((await q.getMealTemplates())[0]!.entries[0]!.calories).toBe(150);
  });

  it('removing one keeps the meals it was logged in', async () => {
    const f = await q.saveFoodItem({ name: 'Old', calories: 100, isCustom: true });
    await q.addMealEntry(await q.getOrCreateMeal('2026-02-02', 'lunch'), f.id, 100);
    await q.removeCustomFood(f.id);
    expect((await q.getCustomFoods()).map((x) => x.name)).not.toContain('Old');
    expect((await q.getRecentFoods(99)).map((x) => x.name)).not.toContain('Old');
    expect((await q.getDailyNutrition('2026-02-02')).calories).toBe(100);
    expect(await db.select().from(mealEntries)).not.toHaveLength(0);
  });

  it('frees the barcode of a removed food for the next scan', async () => {
    const f = await q.saveFoodItem({ name: 'Bar', barcode: '123', isCustom: true });
    expect((await q.getFoodByBarcode('123'))?.name).toBe('Bar');
    await q.removeCustomFood(f.id);
    expect(await q.getFoodByBarcode('123')).toBeUndefined();
    const again = await q.saveFoodItem({ name: 'Bar v2', barcode: '123' });
    expect(again.id).not.toBe(f.id);
  });
});

it('a day with only steps is not a check-in', async () => {
  await q.saveDailyLog({ date: '2026-02-01', steps: 9000 });
  const log = (await q.getDailyLog('2026-02-01'))!;
  expect(q.hasCheckIn(log)).toBe(false);
  await q.saveDailyLog({ date: '2026-02-01', mood: 4 });
  expect(await q.getDailyLog('2026-02-01')).toMatchObject({ steps: 9000, mood: 4 });
});

describe('next routine day', () => {
  const days = ['Push', 'Pull', 'Legs'];
  const done = (dayLabel: string | null, name: string | null = null) => ({ dayLabel, name });

  it('follows the last one trained and wraps around', () => {
    expect(nextRoutineDay(days, [])).toBe('Push');
    expect(nextRoutineDay(days, [done('Push')])).toBe('Pull');
    expect(nextRoutineDay(days, [done('Legs'), done('Push')])).toBe('Push');
  });

  it('reads the day from the name of older workouts and skips unknown ones', () => {
    expect(nextRoutineDay(days, [done(null, 'PPL · Pull')])).toBe('Legs');
    expect(nextRoutineDay(days, [done('Arms'), done('Push')])).toBe('Pull');
    expect(nextRoutineDay([], [done('Push')])).toBeUndefined();
  });

  it('uses finished workouts of that routine only', async () => {
    const r = await q.createRoutine({ name: 'PPL', exercises: [] });
    const id = await q.startSession({ routineId: r, name: 'PPL · Push', dayLabel: 'Push' });
    await q.finishSession(id, { endedAt: new Date(), totalVolumeKg: 0 });
    await q.startSession({ routineId: r, name: 'PPL · Pull', dayLabel: 'Pull' });
    await q.startSession({ name: 'Other', dayLabel: 'Legs' });
    expect(nextRoutineDay(days, await q.getRecentRoutineSessions(r))).toBe('Pull');
  });
});

it('building your own leaves no routine active until you create one', async () => {
  await q.clearActiveRoutine();
  expect(await q.getActiveRoutine()).toBeUndefined();
  const id = await q.createRoutine({ name: 'Mine', exercises: [] });
  expect((await q.getActiveRoutine())?.id).toBe(id);
});

it('reminds about backups only when there is something to lose', () => {
  const day = 86400000;
  const base = { lastBackupAt: null, snoozedUntil: 0, firstLogAt: 0, now: 14 * day };
  expect(isBackupDue(base)).toBe(true);
  expect(isBackupDue({ ...base, firstLogAt: null })).toBe(false);
  expect(isBackupDue({ ...base, now: 13 * day })).toBe(false);
  expect(isBackupDue({ ...base, lastBackupAt: day })).toBe(false);
  expect(isBackupDue({ ...base, snoozedUntil: 15 * day })).toBe(false);
});
