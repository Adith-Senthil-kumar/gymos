import { and, desc, eq, gte, isNotNull, isNull, lte, sql } from 'drizzle-orm';
import { db } from '@/db/client';
import {
  bodyMeasurements,
  exercises,
  mealEntries,
  meals,
  workoutSessions,
  workoutSets,
  type BodyMeasurement,
  type MuscleGroup,
} from '@/db/schema';
import { estimate1RM } from '@/utils/oneRm';
import { parseDateKey, toDateKey } from '@/utils/date';
import { computeStreaks } from '@/utils/streak';

/* ----- Headline metrics --------------------------------------------------- */

export async function getTotalWorkouts(): Promise<number> {
  const rows = await db
    .select({ id: workoutSessions.id })
    .from(workoutSessions)
    .where(isNotNull(workoutSessions.endedAt));
  return rows.length;
}

export async function getTotalVolumeKg(): Promise<number> {
  const [row] = await db
    .select({
      total: sql<number>`coalesce(sum(${workoutSets.weightKg} * ${workoutSets.reps}), 0)`,
    })
    .from(workoutSets)
    .where(isNull(workoutSets.deletedAt));
  return row?.total ?? 0;
}

export async function getAvgDailyCalories(days = 30): Promise<number> {
  const start = new Date();
  start.setDate(start.getDate() - (days - 1));
  const rows = await db
    .select({
      date: meals.date,
      cals: sql<number>`coalesce(sum(${mealEntries.calories}), 0)`,
    })
    .from(meals)
    .innerJoin(mealEntries, eq(mealEntries.mealId, meals.id))
    .where(
      and(
        gte(meals.date, toDateKey(start)),
        eq(meals.isTemplate, false),
        isNull(mealEntries.deletedAt),
      ),
    )
    .groupBy(meals.date);
  if (rows.length === 0) return 0;
  return Math.round(rows.reduce((s, r) => s + r.cals, 0) / rows.length);
}

/** Unique date keys (YYYY-MM-DD) with a completed session OR a meal entry. */
export async function getLoggedDates(): Promise<string[]> {
  const sessions = await db
    .select({ d: workoutSessions.startedAt })
    .from(workoutSessions)
    .where(isNotNull(workoutSessions.endedAt));
  // Join entries so a day whose food was all deleted no longer counts.
  const mealRows = await db
    .selectDistinct({ d: meals.date })
    .from(meals)
    .innerJoin(mealEntries, eq(mealEntries.mealId, meals.id))
    .where(and(eq(meals.isTemplate, false), isNull(mealEntries.deletedAt)));
  const set = new Set<string>();
  for (const s of sessions) set.add(toDateKey(s.d));
  for (const m of mealRows) if (m.d) set.add(m.d);
  return [...set];
}

/** When the first workout or meal was logged (epoch ms); null if none. */
export async function getFirstLogAt(): Promise<number | null> {
  const [session] = await db
    .select({ at: workoutSessions.startedAt })
    .from(workoutSessions)
    .where(isNotNull(workoutSessions.endedAt))
    .orderBy(workoutSessions.startedAt)
    .limit(1);
  const [meal] = await db
    .select({ date: meals.date })
    .from(meals)
    .where(eq(meals.isTemplate, false))
    .orderBy(meals.date)
    .limit(1);
  const times = [
    session?.at.getTime(),
    meal ? parseDateKey(meal.date).getTime() : undefined,
  ].filter((v): v is number => v != null);
  return times.length > 0 ? Math.min(...times) : null;
}

/* ----- Strength progress -------------------------------------------------- */

export interface StrengthPoint {
  date: Date;
  estimatedOneRM: number;
  volume: number;
  weightKg: number;
  reps: number;
}

export async function getStrengthProgress(
  exerciseId: number,
  since?: Date,
): Promise<StrengthPoint[]> {
  const conds = [
    eq(workoutSets.exerciseId, exerciseId),
    eq(workoutSets.isWarmup, false),
    isNull(workoutSets.deletedAt),
  ];
  if (since) conds.push(gte(workoutSets.completedAt, since));
  const rows = await db
    .select({
      sessionId: workoutSets.sessionId,
      weightKg: workoutSets.weightKg,
      reps: workoutSets.reps,
      completedAt: workoutSets.completedAt,
    })
    .from(workoutSets)
    .where(and(...conds))
    .orderBy(workoutSets.completedAt);

  const bySession = new Map<number, StrengthPoint>();
  for (const r of rows) {
    const e1rm = estimate1RM(r.weightKg, r.reps);
    const vol = r.weightKg * r.reps;
    const cur = bySession.get(r.sessionId);
    if (!cur) {
      bySession.set(r.sessionId, {
        date: r.completedAt,
        estimatedOneRM: e1rm,
        volume: vol,
        weightKg: r.weightKg,
        reps: r.reps,
      });
    } else {
      cur.volume += vol;
      if (e1rm > cur.estimatedOneRM) {
        cur.estimatedOneRM = e1rm;
        cur.weightKg = r.weightKg;
        cur.reps = r.reps;
      }
      if (r.completedAt > cur.date) cur.date = r.completedAt;
    }
  }
  return Array.from(bySession.values()).sort(
    (a, b) => a.date.getTime() - b.date.getTime(),
  );
}

export interface RepPR {
  repRange: number;
  weightKg: number;
  date: Date | null;
}

/** Best weight lifted for at least N reps, for N in {1,3,5,8,10}. */
export async function getAllTimePRs(exerciseId: number): Promise<RepPR[]> {
  const rows = await db
    .select({
      weightKg: workoutSets.weightKg,
      reps: workoutSets.reps,
      completedAt: workoutSets.completedAt,
    })
    .from(workoutSets)
    .where(
      and(
        eq(workoutSets.exerciseId, exerciseId),
        eq(workoutSets.isWarmup, false),
        isNull(workoutSets.deletedAt),
      ),
    );
  return [1, 3, 5, 8, 10].map((range) => {
    let best: { weightKg: number; date: Date } | null = null;
    for (const r of rows) {
      if (r.reps >= range && (!best || r.weightKg > best.weightKg)) {
        best = { weightKg: r.weightKg, date: r.completedAt };
      }
    }
    return {
      repRange: range,
      weightKg: best ? best.weightKg : 0,
      date: best ? best.date : null,
    };
  });
}

/* ----- Body ---------------------------------------------------------------- */

export interface BodyWeightPoint {
  date: string;
  weightKg: number;
  bodyFatPct: number | null;
}

export async function getBodyWeightHistory(
  since?: string,
): Promise<BodyWeightPoint[]> {
  const conds = [isNotNull(bodyMeasurements.weightKg)];
  if (since) conds.push(gte(bodyMeasurements.date, since));
  const rows = await db
    .select({
      date: bodyMeasurements.date,
      weightKg: bodyMeasurements.weightKg,
      bodyFatPct: bodyMeasurements.bodyFatPct,
    })
    .from(bodyMeasurements)
    .where(and(...conds))
    .orderBy(bodyMeasurements.date);
  return rows.map((r) => ({
    date: r.date,
    weightKg: r.weightKg ?? 0,
    bodyFatPct: r.bodyFatPct,
  }));
}

export async function getMeasurementHistory(
  limit = 10,
): Promise<BodyMeasurement[]> {
  return db
    .select()
    .from(bodyMeasurements)
    .orderBy(desc(bodyMeasurements.date))
    .limit(limit);
}

/* ----- Muscle volume ------------------------------------------------------- */

export interface MuscleVolume {
  muscleGroup: MuscleGroup;
  totalSets: number;
  totalVolume: number;
}

export async function getWeeklyVolumeByMuscle(
  start: Date,
  end: Date,
): Promise<MuscleVolume[]> {
  const rows = await db
    .select({
      muscleGroup: exercises.muscleGroup,
      totalSets: sql<number>`count(*)`,
      totalVolume: sql<number>`coalesce(sum(${workoutSets.weightKg} * ${workoutSets.reps}), 0)`,
    })
    .from(workoutSets)
    .innerJoin(exercises, eq(workoutSets.exerciseId, exercises.id))
    .where(
      and(
        eq(workoutSets.isWarmup, false),
        gte(workoutSets.completedAt, start),
        lte(workoutSets.completedAt, end),
        isNull(workoutSets.deletedAt),
      ),
    )
    .groupBy(exercises.muscleGroup);
  return rows.map((r) => ({
    muscleGroup: r.muscleGroup,
    totalSets: r.totalSets ?? 0,
    totalVolume: r.totalVolume ?? 0,
  }));
}

export async function getLastTrainedByMuscle(): Promise<
  Partial<Record<MuscleGroup, string>>
> {
  const rows = await db
    .select({
      muscle: exercises.muscleGroup,
      last: sql<number>`max(${workoutSets.completedAt})`,
    })
    .from(workoutSets)
    .innerJoin(exercises, eq(workoutSets.exerciseId, exercises.id))
    .where(isNull(workoutSets.deletedAt))
    .groupBy(exercises.muscleGroup);
  const result: Partial<Record<MuscleGroup, string>> = {};
  for (const r of rows) {
    if (r.last) result[r.muscle] = toDateKey(new Date(r.last * 1000));
  }
  return result;
}

/* ----- Consistency & stats ------------------------------------------------ */

export interface ConsistencyDatum {
  date: string;
  value: number;
}

/** One row per day with a finished session since `start` (volume may be 0). */
export async function getConsistencyData(
  start: Date,
): Promise<ConsistencyDatum[]> {
  const rows = await db
    .select({
      startedAt: workoutSessions.startedAt,
      vol: workoutSessions.totalVolumeKg,
    })
    .from(workoutSessions)
    .where(
      and(
        isNotNull(workoutSessions.endedAt),
        gte(workoutSessions.startedAt, start),
      ),
    );
  const map = new Map<string, number>();
  for (const r of rows) {
    const k = toDateKey(r.startedAt);
    map.set(k, (map.get(k) ?? 0) + r.vol);
  }
  return Array.from(map, ([date, value]) => ({ date, value }));
}

export interface WorkoutStats {
  totalSessions: number;
  totalVolume: number;
  avgDurationMin: number;
  avgSessionsPerWeek: number;
  currentStreak: number;
  longestStreak: number;
}

export async function getWorkoutStats(): Promise<WorkoutStats> {
  const sessions = await db
    .select({
      startedAt: workoutSessions.startedAt,
      endedAt: workoutSessions.endedAt,
      totalVolumeKg: workoutSessions.totalVolumeKg,
    })
    .from(workoutSessions)
    .where(isNotNull(workoutSessions.endedAt));

  const totalSessions = sessions.length;
  const totalVolume = sessions.reduce((s, x) => s + x.totalVolumeKg, 0);
  const durations = sessions
    .map((x) =>
      x.endedAt ? (x.endedAt.getTime() - x.startedAt.getTime()) / 60000 : 0,
    )
    .filter((d) => d > 0);
  const avgDurationMin = durations.length
    ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
    : 0;

  const eightWeeksAgo = new Date();
  eightWeeksAgo.setDate(eightWeeksAgo.getDate() - 56);
  const recent = sessions.filter((x) => x.startedAt >= eightWeeksAgo).length;
  const avgSessionsPerWeek = Math.round((recent / 8) * 10) / 10;

  const dates = await getLoggedDates();
  const { current, longest } = computeStreaks(dates, toDateKey(new Date()));

  return {
    totalSessions,
    totalVolume,
    avgDurationMin,
    avgSessionsPerWeek,
    currentStreak: current,
    longestStreak: longest,
  };
}

export interface TimeDistribution {
  morning: number;
  afternoon: number;
  evening: number;
}

export async function getWorkoutTimeDistribution(): Promise<TimeDistribution> {
  const rows = await db
    .select({ startedAt: workoutSessions.startedAt })
    .from(workoutSessions)
    .where(isNotNull(workoutSessions.endedAt));
  const dist: TimeDistribution = { morning: 0, afternoon: 0, evening: 0 };
  for (const r of rows) {
    const h = r.startedAt.getHours();
    if (h < 12) dist.morning += 1;
    else if (h < 17) dist.afternoon += 1;
    else dist.evening += 1;
  }
  return dist;
}

export async function getFavoriteExercise(): Promise<{
  name: string;
  count: number;
} | null> {
  const [row] = await db
    .select({ name: exercises.name, count: sql<number>`count(*)` })
    .from(workoutSets)
    .innerJoin(exercises, eq(workoutSets.exerciseId, exercises.id))
    .where(isNull(workoutSets.deletedAt))
    .groupBy(exercises.id)
    .orderBy(desc(sql`count(*)`))
    .limit(1);
  return row ?? null;
}

export interface RecentPR {
  exerciseName: string;
  weightKg: number;
  reps: number;
  estimatedOneRM: number;
  date: Date;
}

export async function getRecentPRs(limit = 3): Promise<RecentPR[]> {
  const rows = await db
    .select({
      name: exercises.name,
      weightKg: workoutSets.weightKg,
      reps: workoutSets.reps,
      completedAt: workoutSets.completedAt,
    })
    .from(workoutSets)
    .innerJoin(exercises, eq(workoutSets.exerciseId, exercises.id))
    .where(and(eq(workoutSets.isPr, true), isNull(workoutSets.deletedAt)))
    .orderBy(desc(workoutSets.completedAt))
    .limit(limit);
  return rows.map((r) => ({
    exerciseName: r.name,
    weightKg: r.weightKg,
    reps: r.reps,
    estimatedOneRM: estimate1RM(r.weightKg, r.reps),
    date: r.completedAt,
  }));
}
