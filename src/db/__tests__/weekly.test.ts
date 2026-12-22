/** What the weekly review and the progression suggestions read. */
jest.mock('@/db/client', () => require('../../../testing/createTestDb')());

import * as q from '@/db/queries';
import { weekStart } from '@/utils/date';
import { weeklyTakeaways, type WeekGoals } from '@/utils/weeklyReview';

const SUNDAY = new Date(2026, 5, 14);
const set = (weightKg: number, reps: number, over = {}) => ({
  weightKg,
  reps,
  rpe: null,
  isWarmup: false,
  isDropSet: false,
  ...over,
});
const exercise = (name: string, muscleGroup: 'chest' | 'legs') =>
  q.createCustomExercise({ name, muscleGroup, equipment: 'barbell', category: 'compound' });
const log = (exerciseId: number, at: Date, sets: ReturnType<typeof set>[]) =>
  q.addPastSession({
    name: null,
    notes: null,
    mood: null,
    energy: null,
    startedAt: at,
    endedAt: new Date(at.getTime() + 45 * 60000),
    exercises: [{ exerciseId, sets }],
  });

let bench: number;
let squat: number;
beforeAll(async () => {
  bench = (await exercise('W Bench', 'chest')).id;
  squat = (await exercise('W Squat', 'legs')).id;
  await log(squat, new Date(2026, 5, 13, 18), [set(100, 5)]); // Saturday before
  await log(bench, new Date(2026, 5, 14, 0, 5), [set(20, 10, { isWarmup: true }), set(80, 8), set(82.5, 8)]);
  await log(bench, new Date(2026, 5, 20, 23, 40), [set(80, 8), set(60, 10, { isDropSet: true })]);
  await log(bench, new Date(2026, 5, 21, 10), [set(85, 8)]); // Sunday after
  const food = await q.saveFoodItem({ name: 'Rice', calories: 100, proteinG: 10 });
  for (const [date, n] of [['2026-06-14', 1], ['2026-06-20', 3], ['2026-06-21', 9]] as const) {
    const mealId = await q.getOrCreateMeal(date, 'lunch');
    await q.addMealEntry(mealId, food.id, 100 * n);
  }
  await q.saveMeasurement('2026-06-15', { weightKg: 80 });
  await q.saveMeasurement('2026-06-18', { weightKg: 79 });
  await q.upsertDailyLog('2026-06-16', { sleepHours: 6, steps: 0 });
  await q.upsertDailyLog('2026-06-17', { sleepHours: 8, steps: 9000 });
});

it('starts weeks on Sunday', () => {
  expect(weekStart(new Date(2026, 5, 20, 23, 59))).toEqual(SUNDAY);
  expect(weekStart(SUNDAY)).toEqual(SUNDAY);
});

it('collects exactly one week, edges included', async () => {
  const week = await q.getWeekData(SUNDAY);
  expect(week).toMatchObject({
    workouts: 2,
    trainingDays: 2,
    minutes: 90,
    sets: 4,
    setsByMuscle: { chest: 4 },
    foodDays: 2,
    avgCalories: 200,
    avgProtein: 20,
    avgWeightKg: 79.5,
    avgSleepHours: 7,
    avgSteps: 9000,
  });
  // One line per exercise: its best.
  expect(week.prs).toEqual([{ exerciseId: bench, name: 'W Bench', weightKg: 82.5, reps: 8 }]);
});

it('copes with an empty week', async () => {
  expect(await q.getWeekData(new Date(2020, 0, 5))).toMatchObject({
    workouts: 0, sets: 0, prs: [], foodDays: 0, avgWeightKg: null, avgSteps: null,
  });
});

it('gives the last finished workouts without warm-ups and drop sets', async () => {
  const running = await q.startSession({});
  await q.logSet(running, bench, { setNumber: 1, weightKg: 200, reps: 1 });
  const h = (await q.getExerciseHistory(bench))!;
  expect(h.sessions.map((s) => s.sets.map((x) => x.weightKg))).toEqual([[85], [80], [80, 82.5]]);
  expect(await q.getExerciseHistory((await exercise('Never', 'legs')).id)).toBeNull();
});

it('keeps the planned days when a routine is edited', async () => {
  const id = await q.createRoutine({ name: 'R', daysPerWeek: 4, exercises: [] });
  await q.setActiveRoutine(id);
  await q.updateRoutine(id, { name: 'R2', exercises: [] });
  expect(await q.getPlannedDays()).toBe(4);
});

describe('takeaways', () => {
  const goals: WeekGoals = { plannedDays: 3, calories: 2000, proteinG: 150, dietPhase: 'cut' };
  const texts = async (over = {}, g = {}) => {
    const week = { ...(await q.getWeekData(SUNDAY)), ...over };
    const before = {
      ...(await q.getWeekData(new Date(2026, 5, 7))),
      avgWeightKg: 80,
    };
    return weeklyTakeaways(week, before, { ...goals, ...g });
  };

  it('covers missed days, skipped muscles and weight for the phase', async () => {
    expect((await texts()).map((x) => x.text)).toEqual([
      'You trained 2 of 3 planned days.',
      'No sets for legs, unlike the week before.',
      'Weight is coming down at a steady pace.',
    ]);
  });

  it('judges food only with enough logged days', async () => {
    const low = await texts({ foodDays: 5, avgProtein: 100 });
    expect(low).toContainEqual({ good: false, text: 'Protein averaged 50 g a day under your goal.' });
  });

  it('reads the same weight change differently on a bulk', async () => {
    expect((await texts({}, { dietPhase: 'bulk' })).at(-1)).toMatchObject({ good: false });
    expect((await texts({}, { dietPhase: 'maintenance' })).some((x) => /eight/.test(x.text))).toBe(false);
  });
});
