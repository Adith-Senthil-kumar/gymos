import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { Stopwatch } from '@/components/ui';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useWorkoutStore } from '@/store/workoutStore';

/**
 * Screens that don't need the banner: the workout flow itself, and the two tab
 * roots that already show a "continue workout" card. A tab whose stack hasn't
 * reported a route yet is on its root, hence the tab names.
 */
const HIDE_ON = [
  'HomeTab',
  'HomeDashboard',
  'WorkoutTab',
  'WorkoutHome',
  'ActiveWorkout',
  'ExerciseLibrary',
  'RoutineBuilder',
];

interface ActiveWorkoutBannerProps {
  /** Name of the focused screen. */
  currentRoute: string;
  onPress: () => void;
}

/**
 * Bar above the tab bar while a workout is running. It takes up layout space
 * (rather than floating) so it never covers a screen's bottom buttons.
 */
export function ActiveWorkoutBanner({
  currentRoute,
  onPress,
}: ActiveWorkoutBannerProps) {
  const t = useAppTheme();
  const startedAt = useWorkoutStore((s) => s.startedAt);
  const exerciseCount = useWorkoutStore((s) => s.exercises.length);

  if (startedAt === null || HIDE_ON.includes(currentRoute)) return null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Resume active workout"
      onPress={onPress}
      style={[styles.banner, { backgroundColor: t.colors.primary }]}
    >
      <MaterialCommunityIcons
        name="timer-sand"
        size={22}
        color={t.colors.onPrimary}
      />
      <View style={styles.texts}>
        <Text style={[styles.title, { color: t.colors.onPrimary }]}>
          Workout in progress
        </Text>
        <View style={styles.subRow}>
          <Stopwatch
            startedAt={startedAt}
            style={[styles.sub, { color: t.colors.onPrimary }]}
          />
          <Text style={[styles.sub, { color: t.colors.onPrimary }]}>
            · {exerciseCount} exercise{exerciseCount === 1 ? '' : 's'}
          </Text>
        </View>
      </View>
      <Text style={[styles.title, { color: t.colors.onPrimary }]}>Resume ›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  texts: { flex: 1 },
  title: { fontWeight: '700', fontSize: 14 },
  subRow: { flexDirection: 'row', gap: 4, marginTop: 1 },
  sub: { fontSize: 12, opacity: 0.9 },
});
