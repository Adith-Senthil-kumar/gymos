import { and, desc, eq, gte, isNotNull, isNull } from 'drizzle-orm';
import { db } from '@/db/client';
import {
  dailyLogs,
  goals,
  workoutSessions,
  type DailyLog,
  type Goal,
  type NewDailyLog,
  type NewGoal,
} from '@/db/schema';
import { toDateKey } from '@/utils/date';
import { measuredGoalValue } from '@/utils/goals';
import { getLatestBodyStats } from './bodyQueries';
import { getAvgDailyCalories, getBodyWeightHistory } from './analyticsQueries';

/* ----- Daily logs --------------------------------------------------------- */

export async function getDailyLog(date: string): Promise<DailyLog | undefined> {
  const [row] = await db
    .select()
    .from(dailyLogs)
    .where(eq(dailyLogs.date, date))
    .limit(1);
  return row;
}

export async function upsertDailyLog(
  date: string,
  patch: Partial<Omit<NewDailyLog, 'id' | 'date'>>,
): Promise<void> {
  const existing = await getDailyLog(date);
  if (existing) {
    await db.update(dailyLogs).set(patch).where(eq(dailyLogs.date, date));
  } else {
    await db.insert(dailyLogs).values({ date, ...patch });
  }
}

export async function saveDailyLog(
  data: { date: string } & Partial<Omit<NewDailyLog, 'id' | 'date'>>,
): Promise<void> {
  const { date, ...rest } = data;
  await upsertDailyLog(date, rest);
}

export async function getDailyLogHistory(days = 14): Promise<DailyLog[]> {
  const start = new Date();
  start.setDate(start.getDate() - (days - 1));
  return db
    .select()
    .from(dailyLogs)
    .where(gte(dailyLogs.date, toDateKey(start)))
    .orderBy(desc(dailyLogs.date));
}

/** False for a day that only has steps logged. */
export function hasCheckIn(log: DailyLog): boolean {
  return (
    log.energyLevel != null ||
    log.mood != null ||
    log.sorenessLevel != null ||
    log.sleepHours != null ||
    log.sleepQuality != null
  );
}

/**
 * Readiness 0-100: (energy + sleepQuality + (6 − soreness)) / 3 × 20.
 * Returns null when any input is missing.
 */
export function computeReadiness(
  log: Pick<DailyLog, 'energyLevel' | 'sleepQuality' | 'sorenessLevel'>,
): number | null {
  const { energyLevel, sleepQuality, sorenessLevel } = log;
  if (energyLevel == null || sleepQuality == null || sorenessLevel == null) {
    return null;
  }
  return Math.round(((energyLevel + sleepQuality + (6 - sorenessLevel)) / 3) * 20);
}

export interface ReadinessPoint {
  date: string;
  score: number | null;
}

export async function getReadinessHistory(
  days = 7,
): Promise<ReadinessPoint[]> {
  const logs = await getDailyLogHistory(days);
  return logs
    .map((l) => ({ date: l.date, score: computeReadiness(l) }))
    .reverse();
}

export async function getRecoverySuggestions(): Promise<string[]> {
  const logs = (await getDailyLogHistory(7)).filter(hasCheckIn);
  const suggestions: string[] = [];

  let soreStreak = 0;
  for (const l of logs) {
    if ((l.sorenessLevel ?? 0) >= 4) soreStreak += 1;
    else break;
  }
  if (soreStreak >= 3) {
    suggestions.push(
      'High soreness 3+ days running — consider a rest day or light stretching.',
    );
  }

  const last3Sleep = logs
    .slice(0, 3)
    .map((l) => l.sleepHours)
    .filter((h): h is number => h != null);
  if (last3Sleep.length >= 3 && last3Sleep.every((h) => h < 6)) {
    suggestions.push(
      "You've averaged under 6h sleep recently — recovery may be impaired.",
    );
  }

  const today = logs[0];
  if (today) {
    const r = computeReadiness(today);
    if (r != null && r < 40) {
      suggestions.push(
        'Low readiness today — a deload or lighter session is recommended.',
      );
    }
  }

  const [lastSession] = await db
    .select({ startedAt: workoutSessions.startedAt })
    .from(workoutSessions)
    .where(isNotNull(workoutSessions.endedAt))
    .orderBy(desc(workoutSessions.startedAt))
    .limit(1);
  if (lastSession) {
    const daysSince = Math.floor(
      (Date.now() - lastSession.startedAt.getTime()) / 86400000,
    );
    if (daysSince >= 5) {
      suggestions.push(
        `It's been ${daysSince} days since your last workout — time to get back in!`,
      );
    }
  }

  return suggestions;
}

/* ----- Goals -------------------------------------------------------------- */

export async function saveGoal(
  data: Omit<NewGoal, 'id' | 'createdAt'>,
): Promise<void> {
  await db.insert(goals).values(data);
}

export async function getActiveGoals(): Promise<Goal[]> {
  return db
    .select()
    .from(goals)
    .where(and(eq(goals.isActive, true), isNull(goals.completedAt)))
    .orderBy(desc(goals.createdAt));
}

export async function getCompletedGoals(): Promise<Goal[]> {
  return db
    .select()
    .from(goals)
    .where(isNotNull(goals.completedAt))
    .orderBy(desc(goals.completedAt));
}

export async function updateGoalProgress(
  id: number,
  value: number,
): Promise<void> {
  await db.update(goals).set({ currentValue: value }).where(eq(goals.id, id));
}

/** Pull weight / body-fat goals up to date with the latest measurement. */
export async function syncMeasuredGoals(): Promise<void> {
  const active = await getActiveGoals();
  if (!active.some((g) => g.type === 'weight' || g.type === 'body_fat')) return;
  const stats = await getLatestBodyStats();
  for (const g of active) {
    const value = measuredGoalValue(g, stats);
    if (value == null) continue;
    // The first reading after creating a goal is its starting point.
    const startValue = g.startValue != null && g.startValue > 0 ? g.startValue : value;
    if (g.currentValue <= 0) {
      await db
        .update(goals)
        .set({ currentValue: value, startValue })
        .where(eq(goals.id, g.id));
    } else if (value !== g.currentValue) {
      await updateGoalProgress(g.id, value);
    }
  }
}

export async function completeGoal(id: number): Promise<void> {
  await db
    .update(goals)
    .set({ isActive: false, completedAt: new Date() })
    .where(eq(goals.id, id));
}

export async function deleteGoal(id: number): Promise<void> {
  await db.delete(goals).where(eq(goals.id, id));
}

export interface WeeklySummary {
  workoutDays: number;
  avgCalories: number;
  weightChangeKg: number | null;
}

export async function getWeeklySummary(): Promise<WeeklySummary> {
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);
  const sessions = await db
    .select({ startedAt: workoutSessions.startedAt })
    .from(workoutSessions)
    .where(
      and(isNotNull(workoutSessions.endedAt), gte(workoutSessions.startedAt, weekAgo)),
    );
  const workoutDays = new Set(sessions.map((s) => toDateKey(s.startedAt))).size;
  const avgCalories = await getAvgDailyCalories(7);
  const weights = await getBodyWeightHistory(toDateKey(weekAgo));
  const weightChangeKg =
    weights.length >= 2
      ? (weights[weights.length - 1]?.weightKg ?? 0) - (weights[0]?.weightKg ?? 0)
      : null;
  return { workoutDays, avgCalories, weightChangeKg };
}
