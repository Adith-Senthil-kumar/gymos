import { and, desc, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm';
import { db } from '@/db/client';
import {
  routineExercises,
  routines,
  workoutSessions,
  workoutSets,
  type Routine,
  type RoutineSetTarget,
  type WorkoutSession,
} from '@/db/schema';

/* ----- Routines ----------------------------------------------------------- */

export async function getRoutines(): Promise<Routine[]> {
  return db.select().from(routines).orderBy(desc(routines.createdAt));
}

export async function getActiveRoutine() {
  return db.query.routines.findFirst({
    where: eq(routines.isActive, true),
    with: {
      exercises: {
        with: { exercise: true },
        orderBy: (re, { asc }) => [asc(re.orderIndex)],
      },
    },
  });
}

export async function getRoutineWithExercises(routineId: number) {
  return db.query.routines.findFirst({
    where: eq(routines.id, routineId),
    with: {
      exercises: {
        with: { exercise: true },
        orderBy: (re, { asc }) => [asc(re.orderIndex)],
      },
    },
  });
}

export async function setActiveRoutine(routineId: number): Promise<void> {
  await db.update(routines).set({ isActive: false });
  await db
    .update(routines)
    .set({ isActive: true })
    .where(eq(routines.id, routineId));
}

export interface RoutineExerciseInput {
  exerciseId: number;
  sets: number;
  reps: number;
  restSeconds: number;
  notes?: string | null;
  /** Day this exercise belongs to within the routine (e.g. "Push"). */
  dayLabel?: string | null;
  /** Superset/circuit group id (shared across grouped exercises). */
  groupId?: string | null;
  /** Position within the superset/circuit group. */
  groupOrder?: number | null;
  /** Optional rest (seconds) between grouped exercises; 0/undefined = none. */
  intraGroupRestSeconds?: number | null;
  /** Ordered per-set prescription; null = use flat sets/reps. */
  setScheme?: RoutineSetTarget[] | null;
}

export interface RoutineInput {
  name: string;
  description?: string | null;
  daysPerWeek?: number | null;
  exercises: RoutineExerciseInput[];
}

function routineExerciseRows(routineId: number, items: RoutineExerciseInput[]) {
  return items.map((e, index) => ({
    routineId,
    exerciseId: e.exerciseId,
    sets: e.sets,
    reps: e.reps,
    restSeconds: e.restSeconds,
    orderIndex: index,
    dayLabel: e.dayLabel ?? null,
    groupId: e.groupId ?? null,
    groupOrder: e.groupOrder ?? null,
    intraGroupRestSeconds: e.intraGroupRestSeconds ?? null,
    notes: e.notes ?? null,
    setScheme: e.setScheme ?? null,
  }));
}

export async function createRoutine(data: RoutineInput): Promise<number> {
  const [routine] = await db
    .insert(routines)
    .values({
      name: data.name,
      description: data.description ?? null,
      daysPerWeek: data.daysPerWeek ?? null,
    })
    .returning({ id: routines.id });
  if (!routine) throw new Error('Failed to create routine');
  if (data.exercises.length > 0) {
    await db
      .insert(routineExercises)
      .values(routineExerciseRows(routine.id, data.exercises));
  }
  return routine.id;
}

export async function updateRoutine(
  id: number,
  data: RoutineInput,
): Promise<void> {
  await db
    .update(routines)
    .set({
      name: data.name,
      description: data.description ?? null,
      daysPerWeek: data.daysPerWeek ?? null,
    })
    .where(eq(routines.id, id));
  await db.delete(routineExercises).where(eq(routineExercises.routineId, id));
  if (data.exercises.length > 0) {
    await db
      .insert(routineExercises)
      .values(routineExerciseRows(id, data.exercises));
  }
}

export async function deleteRoutine(id: number): Promise<void> {
  await db.delete(routines).where(eq(routines.id, id));
}

/* ----- Sessions & sets ---------------------------------------------------- */

export async function startSession(
  input: { routineId?: number | null; name?: string | null } = {},
): Promise<number> {
  const [row] = await db
    .insert(workoutSessions)
    .values({ routineId: input.routineId ?? null, name: input.name ?? null })
    .returning({ id: workoutSessions.id });
  if (!row) throw new Error('Failed to start session');
  return row.id;
}

export interface LogSetInput {
  setNumber: number;
  weightKg: number;
  reps: number;
  rpe?: number | null;
  isWarmup?: boolean;
  isDropSet?: boolean;
  isPr?: boolean;
}

export async function logSet(
  sessionId: number,
  exerciseId: number,
  data: LogSetInput,
): Promise<number> {
  const [row] = await db
    .insert(workoutSets)
    .values({
      sessionId,
      exerciseId,
      setNumber: data.setNumber,
      weightKg: data.weightKg,
      reps: data.reps,
      rpe: data.rpe ?? null,
      isWarmup: data.isWarmup ?? false,
      isDropSet: data.isDropSet ?? false,
      isPr: data.isPr ?? false,
    })
    .returning({ id: workoutSets.id });
  if (!row) throw new Error('Failed to log set');
  return row.id;
}

export async function updateLoggedSet(
  setId: number,
  patch: Partial<{
    weightKg: number;
    reps: number;
    rpe: number | null;
    isWarmup: boolean;
    isDropSet: boolean;
    isPr: boolean;
    setNumber: number;
  }>,
): Promise<void> {
  await db.update(workoutSets).set(patch).where(eq(workoutSets.id, setId));
}

export async function deleteLoggedSet(setId: number): Promise<void> {
  await db.delete(workoutSets).where(eq(workoutSets.id, setId));
}

export async function markSetPr(setId: number): Promise<void> {
  await db.update(workoutSets).set({ isPr: true }).where(eq(workoutSets.id, setId));
}

/* ----- Soft-delete (undo window) ------------------------------------------ */

/** Mark sets deleted so they drop out of queries during the undo window. */
export async function softDeleteSets(ids: number[]): Promise<void> {
  if (ids.length === 0) return;
  await db
    .update(workoutSets)
    .set({ deletedAt: new Date() })
    .where(inArray(workoutSets.id, ids));
}

/** Clear the soft-delete marker (undo). */
export async function restoreSets(ids: number[]): Promise<void> {
  if (ids.length === 0) return;
  await db
    .update(workoutSets)
    .set({ deletedAt: null })
    .where(inArray(workoutSets.id, ids));
}

/** Hard-delete sets once the undo window closes (no-op if already restored). */
export async function purgeSets(ids: number[]): Promise<void> {
  if (ids.length === 0) return;
  await db
    .delete(workoutSets)
    .where(and(inArray(workoutSets.id, ids), isNotNull(workoutSets.deletedAt)));
}

export async function finishSession(
  sessionId: number,
  summary: {
    endedAt: Date;
    totalVolumeKg: number;
    notes?: string | null;
    mood?: number | null;
    energy?: number | null;
  },
): Promise<void> {
  await db
    .update(workoutSessions)
    .set({
      endedAt: summary.endedAt,
      totalVolumeKg: summary.totalVolumeKg,
      notes: summary.notes ?? null,
      mood: summary.mood ?? null,
      energy: summary.energy ?? null,
    })
    .where(eq(workoutSessions.id, sessionId));
}

/** Deletes a session and its sets (used to discard an abandoned workout). */
export async function deleteSession(sessionId: number): Promise<void> {
  await db.delete(workoutSessions).where(eq(workoutSessions.id, sessionId));
}

export async function getRecentSessions(limit = 5): Promise<WorkoutSession[]> {
  return db
    .select()
    .from(workoutSessions)
    .where(sql`${workoutSessions.endedAt} is not null`)
    .orderBy(desc(workoutSessions.startedAt))
    .limit(limit);
}

export async function getSessionHistory(
  limit = 50,
  offset = 0,
): Promise<WorkoutSession[]> {
  return db
    .select()
    .from(workoutSessions)
    .where(sql`${workoutSessions.endedAt} is not null`)
    .orderBy(desc(workoutSessions.startedAt))
    .limit(limit)
    .offset(offset);
}

export async function getSessionDetail(sessionId: number) {
  return db.query.workoutSessions.findFirst({
    where: eq(workoutSessions.id, sessionId),
    with: {
      sets: {
        where: (s, ops) => ops.isNull(s.deletedAt),
        with: { exercise: true },
        orderBy: (s, { asc }) => [asc(s.id)],
      },
      routine: true,
    },
  });
}

export interface ExercisePR {
  weightKg: number;
  reps: number;
  estimatedOneRM: number;
  completedAt: Date;
}

/** Best all-time set for an exercise by estimated 1RM (Epley), excluding warmups. */
export async function getPRForExercise(
  exerciseId: number,
): Promise<ExercisePR | null> {
  const e1rm = sql<number>`${workoutSets.weightKg} * (1 + ${workoutSets.reps} / 30.0)`;
  const [row] = await db
    .select({
      weightKg: workoutSets.weightKg,
      reps: workoutSets.reps,
      completedAt: workoutSets.completedAt,
      estimatedOneRM: e1rm,
    })
    .from(workoutSets)
    .where(
      and(
        eq(workoutSets.exerciseId, exerciseId),
        eq(workoutSets.isWarmup, false),
        isNull(workoutSets.deletedAt),
      ),
    )
    .orderBy(desc(e1rm))
    .limit(1);
  if (!row || row.estimatedOneRM <= 0) return null;
  return row;
}

/**
 * Sets from the most recent completed session that included this exercise,
 * for the "Last time: 80kg × 8" reference on the active workout screen.
 */
export async function getLastSessionForExercise(exerciseId: number) {
  const [last] = await db
    .select({ sessionId: workoutSets.sessionId })
    .from(workoutSets)
    .where(
      and(eq(workoutSets.exerciseId, exerciseId), isNull(workoutSets.deletedAt)),
    )
    .orderBy(desc(workoutSets.completedAt))
    .limit(1);
  if (!last) return [];
  return db
    .select()
    .from(workoutSets)
    .where(
      and(
        eq(workoutSets.exerciseId, exerciseId),
        eq(workoutSets.sessionId, last.sessionId),
        isNull(workoutSets.deletedAt),
      ),
    )
    .orderBy(workoutSets.setNumber);
}

export interface OverloadHint {
  currentWeightKg: number;
  suggestedWeightKg: number;
}

/**
 * Progressive-overload suggestion: if the top working weight matched across the
 * last two sessions and every top set hit solid reps (≥8), suggest +2.5kg.
 */
export async function getProgressiveOverloadHint(
  exerciseId: number,
): Promise<OverloadHint | null> {
  const rows = await db
    .select({
      sessionId: workoutSets.sessionId,
      weightKg: workoutSets.weightKg,
      reps: workoutSets.reps,
    })
    .from(workoutSets)
    .where(
      and(
        eq(workoutSets.exerciseId, exerciseId),
        eq(workoutSets.isWarmup, false),
        isNull(workoutSets.deletedAt),
      ),
    )
    .orderBy(desc(workoutSets.completedAt))
    .limit(40);

  const sessions: { id: number; sets: { weight: number; reps: number }[] }[] =
    [];
  for (const r of rows) {
    let session = sessions.find((s) => s.id === r.sessionId);
    if (!session) {
      session = { id: r.sessionId, sets: [] };
      sessions.push(session);
    }
    session.sets.push({ weight: r.weightKg, reps: r.reps });
  }
  if (sessions.length < 2) return null;

  const [recent, prior] = sessions;
  const maxRecent = Math.max(...recent.sets.map((s) => s.weight));
  const maxPrior = Math.max(...prior.sets.map((s) => s.weight));
  if (maxRecent <= 0 || maxRecent !== maxPrior) return null;

  const topSets = recent.sets.filter((s) => s.weight === maxRecent);
  const solid = topSets.length >= 2 && topSets.every((s) => s.reps >= 8);
  if (!solid) return null;

  return { currentWeightKg: maxRecent, suggestedWeightKg: maxRecent + 2.5 };
}
