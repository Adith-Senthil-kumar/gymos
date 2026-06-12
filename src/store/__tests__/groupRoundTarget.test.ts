import {
  groupRoundTarget,
  type ActiveExercise,
  type ExerciseGroup,
} from '../workoutStore';

function exercise(exerciseId: number, setCount: number): ActiveExercise {
  return {
    exerciseId,
    sets: Array.from({ length: setCount }, (_, i) => ({
      id: `s${exerciseId}-${i}`,
      setNumber: i + 1,
      weightKg: 0,
      reps: 0,
      completed: false,
    })),
  } as unknown as ActiveExercise;
}

function group(ids: number[]): ExerciseGroup {
  return {
    groupId: 'g1',
    exerciseIds: ids.map(String),
    currentExerciseIndex: 0,
    roundsCompleted: 0,
  } as unknown as ExerciseGroup;
}

describe('groupRoundTarget', () => {
  it('uses the fewest sets among members as the shared round count', () => {
    const exs = [exercise(1, 3), exercise(2, 5)];
    expect(groupRoundTarget(group([1, 2]), exs)).toBe(3);
  });

  it('ignores members that have left the session', () => {
    const exs = [exercise(1, 4)];
    expect(groupRoundTarget(group([1, 99]), exs)).toBe(4);
  });

  it('returns 0 when no member has sets', () => {
    expect(groupRoundTarget(group([1, 2]), [])).toBe(0);
  });
});
