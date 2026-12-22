import { selectTotalVolume, useWorkoutStore } from '../workoutStore';

const input = (exerciseId: number, targetSets = 3) => ({
  exerciseId,
  name: `Exercise ${exerciseId}`,
  muscleGroup: 'chest' as const,
  targetSets,
  targetReps: 10,
  restSeconds: 90,
});
const store = () => useWorkoutStore.getState();
const start = (...ids: number[]) =>
  store().startSession({
    routineId: null,
    name: null,
    exercises: ids.map((id) => input(id)),
  });

describe('editing a running workout', () => {
  it('merges an exercise listed twice instead of creating twins', () => {
    start(1, 2, 1);
    expect(store().exercises.map((e) => e.exerciseId)).toEqual([1, 2]);
  });

  it('jumps to an exercise that is already in the session', () => {
    start(1, 2, 3);
    store().addExercise(input(2));
    expect(store().exercises).toHaveLength(3);
    expect(store().currentExerciseIndex).toBe(1);
  });

  it('keeps completed sets with the original exercise on substitute', () => {
    start(1, 2);
    store().toggleSetCompleted(1, store().exercises[0]!.sets[0]!.id);
    store().substituteExercise(0, {
      exerciseId: 9,
      name: 'Sub',
      muscleGroup: 'chest',
    });
    const [original, sub, other] = store().exercises;
    expect(original).toMatchObject({ exerciseId: 1 });
    expect(original!.sets.map((s) => s.completed)).toEqual([true]);
    expect(sub).toMatchObject({ exerciseId: 9 });
    expect(sub!.sets.map((s) => s.completed)).toEqual([false, false]);
    expect(other).toMatchObject({ exerciseId: 2 });
  });

  it('will not substitute in an exercise that is already present', () => {
    start(1, 2);
    store().substituteExercise(0, {
      exerciseId: 2,
      name: 'Dup',
      muscleGroup: 'chest',
    });
    expect(store().exercises.map((e) => e.exerciseId)).toEqual([1, 2]);
  });

  it('suggested sets skip warm-ups and done sets, and fill up missing ones', () => {
    start(1);
    const [warm, done] = store().exercises[0]!.sets;
    store().updateSet(1, warm!.id, { isWarmup: true });
    store().updateSet(1, done!.id, { weightKg: 50 });
    store().toggleSetCompleted(1, done!.id);
    const next = { weightKg: 60, reps: 8 };
    store().applySuggestion(1, [next, next, next]);
    expect(
      store().exercises[0]!.sets.map((x) => [x.setNumber, x.weightKg, x.reps]),
    ).toEqual([[1, 0, 10], [2, 50, 10], [3, 60, 8], [4, 60, 8]]);
  });

  it('prefill leaves completed sets alone', () => {
    start(1);
    const first = store().exercises[0]!.sets[0]!;
    store().updateSet(1, first.id, { weightKg: 50, reps: 5 });
    store().toggleSetCompleted(1, first.id);
    store().prefillSets(1, [
      { weightKg: 80, reps: 8 },
      { weightKg: 85, reps: 6 },
    ]);
    expect(store().exercises[0]!.sets.map((s) => s.weightKg)).toEqual([50, 85]);
  });

  it('leaves warm-ups out of the volume', () => {
    start(1);
    const [a, b] = store().exercises[0]!.sets;
    store().updateSet(1, a!.id, { weightKg: 20, reps: 10, isWarmup: true });
    store().updateSet(1, b!.id, { weightKg: 100, reps: 5 });
    store().toggleSetCompleted(1, a!.id);
    store().toggleSetCompleted(1, b!.id);
    expect(selectTotalVolume(store())).toBe(500);
  });
});
