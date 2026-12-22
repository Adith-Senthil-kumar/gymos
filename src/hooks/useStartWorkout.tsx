import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useCallback, useRef, useState } from 'react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { startSession } from '@/db/queries/workoutQueries';
import {
  selectIsSessionActive,
  useWorkoutStore,
  type SessionExerciseInput,
} from '@/store/workoutStore';
import type { RootTabParamList } from '@/types/navigation';
import { notifyDbError } from '@/utils/dbSafe';

interface StartWorkoutOptions {
  routineId?: number | null;
  name?: string | null;
  dayLabel?: string | null;
  exercises: SessionExerciseInput[];
}

/**
 * The single way to begin a workout: creates the DB session row, seeds the
 * active-workout store and opens the Active Workout screen. If a workout is
 * already running it offers to resume it, so logged sets are never replaced.
 * Callers must render `resumeDialog`.
 */
export function useStartWorkout() {
  const navigation = useNavigation<BottomTabNavigationProp<RootTabParamList>>();
  const [blocked, setBlocked] = useState(false);
  const starting = useRef(false);

  const openActiveWorkout = useCallback(() => {
    // `initial: false` keeps Workout home beneath it when the tab is unopened.
    navigation.navigate('WorkoutTab', {
      screen: 'ActiveWorkout',
      initial: false,
    });
  }, [navigation]);

  const startWorkout = useCallback(
    async (opts: StartWorkoutOptions) => {
      if (selectIsSessionActive(useWorkoutStore.getState())) {
        setBlocked(true);
        return;
      }
      if (starting.current) return;
      starting.current = true;
      try {
        const routineId = opts.routineId ?? null;
        const name = opts.name ?? null;
        const sessionId = await startSession({
          routineId,
          name,
          dayLabel: opts.dayLabel,
        });
        const store = useWorkoutStore.getState();
        store.startSession({ routineId, name, exercises: opts.exercises });
        store.setSessionId(sessionId);
        openActiveWorkout();
      } catch (e) {
        notifyDbError(e);
      } finally {
        starting.current = false;
      }
    },
    [openActiveWorkout],
  );

  const resumeDialog = (
    <ConfirmDialog
      visible={blocked}
      icon="timer-sand"
      title="Workout in progress"
      message="Finish or discard your current workout before starting another."
      confirmLabel="Resume"
      cancelLabel="Not now"
      onConfirm={() => {
        setBlocked(false);
        openActiveWorkout();
      }}
      onDismiss={() => setBlocked(false)}
    />
  );

  return { startWorkout, openActiveWorkout, resumeDialog };
}
