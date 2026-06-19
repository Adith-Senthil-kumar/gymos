import { makeSetTarget } from '@/utils/routine';
import { useWorkoutStore } from '../workoutStore';

describe('startSession seeds per-set schemes', () => {
  it('expands a scheme into per-set reps / weight / warm-up flags', () => {
    useWorkoutStore.getState().startSession({
      routineId: null,
      name: null,
      exercises: [
        {
          exerciseId: 1,
          name: 'Bench',
          muscleGroup: 'chest',
          targetSets: 3,
          targetReps: 10,
          restSeconds: 90,
          setTargets: [
            makeSetTarget(8, { isWarmup: true }),
            makeSetTarget(5),
            makeSetTarget(5, { weightKg: 100 }),
          ],
        },
      ],
    });
    const ex = useWorkoutStore.getState().exercises[0]!;
    expect(ex.sets.map((s) => s.reps)).toEqual([8, 5, 5]);
    expect(ex.sets.map((s) => s.isWarmup)).toEqual([true, false, false]);
    expect(ex.sets[2]!.weightKg).toBe(100);
  });

  it('falls back to flat targetSets/targetReps when no scheme is provided', () => {
    useWorkoutStore.getState().startSession({
      routineId: null,
      name: null,
      exercises: [
        {
          exerciseId: 2,
          name: 'Row',
          muscleGroup: 'back',
          targetSets: 4,
          targetReps: 12,
          restSeconds: 90,
        },
      ],
    });
    const ex = useWorkoutStore.getState().exercises[0]!;
    expect(ex.sets).toHaveLength(4);
    expect(ex.sets.every((s) => s.reps === 12 && !s.isWarmup)).toBe(true);
  });
});
