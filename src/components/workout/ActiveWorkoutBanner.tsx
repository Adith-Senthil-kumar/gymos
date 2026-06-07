import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useNavigation, type NavigationState } from '@react-navigation/native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '@/hooks/useAppTheme';
import {
  selectIsSessionActive,
  useWorkoutStore,
} from '@/store/workoutStore';
import type { RootTabParamList } from '@/types/navigation';

/** Screens where the floating banner would overlap bottom controls. */
const HIDE_ON = ['ActiveWorkout', 'ExerciseLibrary', 'RoutineBuilder'];

/** Deepest active route name from a navigation state tree. */
export function getActiveRouteName(
  state: NavigationState | undefined,
): string | undefined {
  if (!state) return undefined;
  const route = state.routes[state.index];
  if (!route) return undefined;
  const nested = route.state as unknown as NavigationState | undefined;
  if (nested) return getActiveRouteName(nested);
  return route.name;
}

function formatDuration(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/**
 * Floating banner shown above the tab bar whenever a workout session is in
 * progress. Tapping it resumes the Active Workout screen.
 */
interface ActiveWorkoutBannerProps {
  /** Deepest active route name (supplied by the container's onStateChange). */
  currentRoute?: string;
}

export function ActiveWorkoutBanner({ currentRoute }: ActiveWorkoutBannerProps) {
  const t = useAppTheme();
  const insets = useSafeAreaInsets();
  const navigation =
    useNavigation<BottomTabNavigationProp<RootTabParamList>>();

  const isActive = useWorkoutStore(selectIsSessionActive);
  const startedAt = useWorkoutStore((s) => s.startedAt);
  const exerciseCount = useWorkoutStore((s) => s.exercises.length);
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!isActive) return;
    const id = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [isActive]);

  if (!isActive) return null;
  // Don't float over the workout flow itself (it blocks the add/CTA buttons).
  if (currentRoute && HIDE_ON.includes(currentRoute)) return null;

  const elapsed = startedAt ? Math.floor((Date.now() - startedAt) / 1000) : 0;

  return (
    <View
      style={[styles.wrapper, { bottom: insets.bottom + 60 }]}
      pointerEvents="box-none"
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Resume active workout"
        onPress={() =>
          navigation.navigate('WorkoutTab', { screen: 'ActiveWorkout' })
        }
        style={[
          styles.banner,
          { backgroundColor: t.colors.primary, borderRadius: t.radius.lg },
        ]}
      >
        <View style={styles.left}>
          <MaterialCommunityIcons
            name="timer-sand"
            size={22}
            color={t.colors.onPrimary}
          />
          <View style={styles.texts}>
            <Text style={[styles.title, { color: t.colors.onPrimary }]}>
              Workout in progress
            </Text>
            <Text style={[styles.sub, { color: t.colors.onPrimary }]}>
              {formatDuration(elapsed)} · {exerciseCount} exercise
              {exerciseCount === 1 ? '' : 's'}
            </Text>
          </View>
        </View>
        <Text style={[styles.resume, { color: t.colors.onPrimary }]}>
          Resume ›
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { position: 'absolute', left: 12, right: 12 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  left: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  texts: { marginLeft: 10, flex: 1 },
  title: { fontWeight: '700', fontSize: 14 },
  sub: { fontSize: 12, opacity: 0.9, marginTop: 1 },
  resume: { fontWeight: '700', fontSize: 14, marginLeft: 8 },
});
