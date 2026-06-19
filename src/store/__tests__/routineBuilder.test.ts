import { useRoutineBuilderStore } from '../routineBuilderStore';

const store = useRoutineBuilderStore;

beforeEach(() => {
  store.getState().initNew();
});

describe('addExercises (batch)', () => {
  it('appends every input to the current day in order', () => {
    store.getState().addExercises([
      { exerciseId: 1, name: 'Bench', muscleGroup: 'chest' },
      { exerciseId: 2, name: 'Row', muscleGroup: 'back' },
      { exerciseId: 3, name: 'Curl', muscleGroup: 'biceps' },
    ]);
    const { exercises, currentDay } = store.getState();
    expect(exercises).toHaveLength(3);
    expect(exercises.map((e) => e.exerciseId)).toEqual([1, 2, 3]);
    expect(exercises.every((e) => e.dayLabel === currentDay)).toBe(true);
    // keys are unique
    expect(new Set(exercises.map((e) => e.key)).size).toBe(3);
  });
});

describe('duplicateDay', () => {
  it('clones the current day into a new day with fresh keys and an independent group id', () => {
    store.getState().addExercises([
      { exerciseId: 1, name: 'Bench', muscleGroup: 'chest' },
      { exerciseId: 2, name: 'Fly', muscleGroup: 'chest' },
    ]);
    // Superset the two so we can verify group remapping.
    const firstKey = store.getState().exercises[0]!.key;
    store.getState().groupWithNext(firstKey);

    const srcDay = store.getState().currentDay;
    const srcGroupId = store.getState().exercises[0]!.groupId;
    expect(srcGroupId).not.toBeNull();

    store.getState().duplicateDay();
    const after = store.getState();

    // A new day was added and is now current; the source day is left intact.
    expect(after.days).toHaveLength(2);
    expect(after.currentDay).not.toBe(srcDay);

    const src = after.exercises.filter((e) => e.dayLabel === srcDay);
    const copy = after.exercises.filter((e) => e.dayLabel === after.currentDay);
    expect(src).toHaveLength(2);
    expect(copy).toHaveLength(2);

    // Fresh keys — no overlap with the source rows.
    const srcKeys = new Set(src.map((e) => e.key));
    expect(copy.every((e) => !srcKeys.has(e.key))).toBe(true);

    // Still grouped together, but under a *new* group id (edits to the copy
    // must not mutate the original day's superset).
    expect(copy[0]!.groupId).not.toBeNull();
    expect(copy[0]!.groupId).toBe(copy[1]!.groupId);
    expect(copy[0]!.groupId).not.toBe(srcGroupId);
  });

  it('is disabled-equivalent on an empty day (adds an empty day only)', () => {
    store.getState().duplicateDay();
    const { days, exercises } = store.getState();
    expect(days).toHaveLength(2);
    expect(exercises).toHaveLength(0);
  });
});
