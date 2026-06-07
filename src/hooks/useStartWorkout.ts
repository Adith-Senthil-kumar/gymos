import { useNavigation } from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import { useCallback } from 'react';
import { startSession } from '@/db/queries/workoutQueries';
import {
  useWorkoutStore,
  type SessionExerciseInput,
} from '@/store/workoutStore';
import type { WorkoutStackParamList } from '@/types/navigation';

interface StartWorkoutOptions {
  routineId?: number | null;
  name?: string | null;
  exercises: SessionExerciseInput[];
}

/**
 * Creates the DB session row, seeds the active-workout store, and navigates to
 * the Active Workout screen. Used by freestyle start, routine start, and
 * "Add to Workout" from the exercise library.
 */
export function useStartWorkout() {
  const navigation =
    useNavigation<StackNavigationProp<WorkoutStackParamList>>();
  const startStore = useWorkoutStore((s) => s.startSession);
  const setSessionId = useWorkoutStore((s) => s.setSessionId);

  return useCallback(
    async (opts: StartWorkoutOptions) => {
      const sessionId = await startSession({
        routineId: opts.routineId ?? null,
        name: opts.name ?? null,
      });
      startStore({
        routineId: opts.routineId ?? null,
        name: opts.name ?? null,
        exercises: opts.exercises,
      });
      setSessionId(sessionId);
      navigation.navigate('ActiveWorkout');
    },
    [navigation, startStore, setSessionId],
  );
}
