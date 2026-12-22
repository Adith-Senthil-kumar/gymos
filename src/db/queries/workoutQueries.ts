import { estimate1RM } from '@/utils/oneRm';
import type { ExerciseHistory } from '@/utils/progression';
import { and, asc, desc, eq, gt, inArray, isNotNull, isNull, ne, sql } from 'drizzle-orm';
import { db } from '@/db/client';
import {
  exercises,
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
  // Activate first: if the second write fails the user still has a routine.
  await db
    .update(routines)
    .set({ isActive: true })
    .where(eq(routines.id, routineId));
  await db
    .update(routines)
    .set({ isActive: false })
    .where(ne(routines.id, routineId));
}

/** For someone building their own: the first one they create becomes active. */
export async function clearActiveRoutine(): Promise<void> {
  await db.update(routines).set({ isActive: false });
}

/** A routine's latest finished sessions, newest first (see nextRoutineDay). */
export async function getRecentRoutineSessions(routineId: number) {
  return db
    .select({ dayLabel: workoutSessions.dayLabel, name: workoutSessions.name })
    .from(workoutSessions)
    .where(
      and(
        eq(workoutSessions.routineId, routineId),
        isNotNull(workoutSessions.endedAt),
      ),
    )
    .orderBy(desc(workoutSessions.startedAt))
    .limit(10);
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
  // Home's "Today's workout" follows the active routine, so a routine created
  // while none is active becomes the active one.
  const [active] = await db
    .select({ id: routines.id })
    .from(routines)
    .where(eq(routines.isActive, true))
    .limit(1);
  const [routine] = await db
    .insert(routines)
    .values({
      name: data.name,
      description: data.description ?? null,
      daysPerWeek: data.daysPerWeek ?? null,
      isActive: !active,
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
      // Left out by the builder; undefined keeps what's stored.
      daysPerWeek: data.daysPerWeek,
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
  input: {
    routineId?: number | null;
    name?: string | null;
    dayLabel?: string | null;
  } = {},
): Promise<number> {
  const [row] = await db
    .insert(workoutSessions)
    .values({
      routineId: input.routineId ?? null,
      name: input.name ?? null,
      dayLabel: input.dayLabel ?? null,
    })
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
    completedAt: Date;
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
  const logged = await db
    .selectDistinct({ id: workoutSets.exerciseId })
    .from(workoutSets)
    .where(eq(workoutSets.sessionId, sessionId));
  await db.delete(workoutSessions).where(eq(workoutSessions.id, sessionId));
  await refreshPrs(logged.map((r) => r.id));
}

/** Re-derive which sets were PRs when they were done, after history changed. */
async function refreshPrs(exerciseIds: number[]): Promise<void> {
  for (const exerciseId of exerciseIds) {
    const sets = await db
      .select()
      .from(workoutSets)
      .where(
        and(eq(workoutSets.exerciseId, exerciseId), isNull(workoutSets.deletedAt)),
      )
      .orderBy(asc(workoutSets.completedAt), asc(workoutSets.id));
    let best = 0;
    for (const s of sets) {
      const e1rm = s.isWarmup ? 0 : estimate1RM(s.weightKg, s.reps);
      const isPr = e1rm > best + 0.01;
      if (isPr) best = e1rm;
      if (isPr !== s.isPr) await updateLoggedSet(s.id, { isPr });
    }
  }
}

export interface EditedSet {
  /** Row being edited; absent for a set added while editing. */
  id?: number;
  weightKg: number;
  reps: number;
  rpe: number | null;
  isWarmup: boolean;
  isDropSet: boolean;
}

export interface SessionEdit {
  name: string | null;
  notes: string | null;
  mood: number | null;
  energy: number | null;
  startedAt: Date;
  endedAt: Date;
  exercises: { exerciseId: number; sets: EditedSet[] }[];
}

/**
 * Save changes to a finished workout: sets left out of `edit` are deleted, and
 * the workout's volume and the PRs of every exercise involved are recalculated.
 */
export async function updateSession(
  sessionId: number,
  edit: SessionEdit,
): Promise<void> {
  const [session] = await db
    .select()
    .from(workoutSessions)
    .where(eq(workoutSessions.id, sessionId));
  if (!session) throw new Error('Session not found');
  const before = await db
    .select()
    .from(workoutSets)
    .where(and(eq(workoutSets.sessionId, sessionId), isNull(workoutSets.deletedAt)));
  // Moving a workout to another day takes its sets along.
  const shift = edit.startedAt.getTime() - session.startedAt.getTime();
  const moved = (at: Date) => new Date(at.getTime() + shift);
  const doneAt = new Map(before.map((s) => [s.id, s.completedAt]));
  // Added sets belong to that day, not to now.
  const lastDoneAt = before.reduce(
    (latest, s) => (s.completedAt > latest ? s.completedAt : latest),
    session.startedAt,
  );

  let totalVolumeKg = 0;
  const kept = new Set<number>();
  for (const { exerciseId, sets } of edit.exercises) {
    for (const [i, { id, ...values }] of sets.entries()) {
      if (!values.isWarmup) totalVolumeKg += values.weightKg * values.reps;
      if (id != null) {
        kept.add(id);
        const at = doneAt.get(id);
        await updateLoggedSet(id, {
          ...values,
          setNumber: i + 1,
          ...(shift !== 0 && at ? { completedAt: moved(at) } : {}),
        });
      } else {
        await db.insert(workoutSets).values({
          ...values,
          sessionId,
          exerciseId,
          setNumber: i + 1,
          completedAt: moved(lastDoneAt),
        });
      }
    }
  }
  const dropped = before.filter((s) => !kept.has(s.id)).map((s) => s.id);
  if (dropped.length > 0) {
    await db.delete(workoutSets).where(inArray(workoutSets.id, dropped));
  }
  await db
    .update(workoutSessions)
    .set({
      name: edit.name,
      notes: edit.notes,
      mood: edit.mood,
      energy: edit.energy,
      startedAt: edit.startedAt,
      endedAt: edit.endedAt,
      totalVolumeKg,
    })
    .where(eq(workoutSessions.id, sessionId));
  await refreshPrs([
    ...new Set([
      ...before.map((s) => s.exerciseId),
      ...edit.exercises.map((e) => e.exerciseId),
    ]),
  ]);
}

/** Log a workout that already happened. Returns its session id. */
export async function addPastSession(edit: SessionEdit): Promise<number> {
  const [row] = await db
    .insert(workoutSessions)
    .values({ startedAt: edit.startedAt })
    .returning({ id: workoutSessions.id });
  if (!row) throw new Error('Failed to add workout');
  try {
    await updateSession(row.id, edit);
  } catch (e) {
    await deleteSession(row.id);
    throw e;
  }
  return row.id;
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
  // Same as estimate1RM(): a single is worth exactly its weight.
  const e1rm = sql<number>`case when ${workoutSets.reps} <= 0 then 0 when ${workoutSets.reps} = 1 then ${workoutSets.weightKg} else ${workoutSets.weightKg} * (1 + ${workoutSets.reps} / 30.0) end`;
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
    .innerJoin(workoutSessions, eq(workoutSets.sessionId, workoutSessions.id))
    .where(
      and(
        eq(workoutSets.exerciseId, exerciseId),
        isNull(workoutSets.deletedAt),
        // Finished sessions only — otherwise "last time" is the current workout.
        isNotNull(workoutSessions.endedAt),
      ),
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

/**
 * The last few finished workouts with this exercise, for suggestProgression().
 * Null when it has never been done.
 */
export async function getExerciseHistory(
  exerciseId: number,
  limit = 3,
): Promise<ExerciseHistory | null> {
  const exercise = await db.query.exercises.findFirst({
    where: eq(exercises.id, exerciseId),
  });
  if (!exercise) return null;
  const working = and(
    eq(workoutSets.exerciseId, exerciseId),
    eq(workoutSets.isWarmup, false),
    eq(workoutSets.isDropSet, false),
    gt(workoutSets.reps, 0),
    isNull(workoutSets.deletedAt),
  );
  const recent = await db
    .selectDistinct({ id: workoutSessions.id, date: workoutSessions.startedAt })
    .from(workoutSessions)
    .innerJoin(workoutSets, eq(workoutSets.sessionId, workoutSessions.id))
    .where(and(working, isNotNull(workoutSessions.endedAt)))
    .orderBy(desc(workoutSessions.startedAt), desc(workoutSessions.id))
    .limit(limit);
  if (recent.length === 0) return null;
  const sets = await db
    .select()
    .from(workoutSets)
    .where(and(working, inArray(workoutSets.sessionId, recent.map((r) => r.id))))
    .orderBy(workoutSets.setNumber);
  return {
    equipment: exercise.equipment,
    category: exercise.category,
    muscleGroup: exercise.muscleGroup,
    sessions: recent.map((r) => ({
      date: r.date,
      sets: sets
        .filter((x) => x.sessionId === r.id)
        .map(({ weightKg, reps, rpe }) => ({ weightKg, reps, rpe })),
    })),
  };
}

/** Training days a week the active routine asks for; null without one. */
export async function getPlannedDays(): Promise<number | null> {
  const routine = await getActiveRoutine();
  if (!routine) return null;
  return (
    routine.daysPerWeek ??
    (new Set(routine.exercises.map((e) => e.dayLabel)).size || null)
  );
}
