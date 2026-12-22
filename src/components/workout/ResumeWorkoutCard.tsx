import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { Card, Stopwatch } from '@/components/ui';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useWorkoutStore } from '@/store/workoutStore';

/** In-page "workout in progress" card shown on the Home and Workout tabs. */
export function ResumeWorkoutCard({ onPress }: { onPress: () => void }) {
  const t = useAppTheme();
  const startedAt = useWorkoutStore((s) => s.startedAt);
  const name = useWorkoutStore((s) => s.sessionName);
  if (startedAt === null) return null;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Resume active workout"
    >
      <Card style={{ backgroundColor: t.colors.primary }}>
        <View style={styles.row}>
          <MaterialCommunityIcons
            name="play-circle"
            size={28}
            color={t.colors.onPrimary}
          />
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: t.colors.onPrimary }]}>
              Continue workout
            </Text>
            <Text
              numberOfLines={1}
              style={{ color: t.colors.onPrimary, opacity: 0.9, fontSize: 13 }}
            >
              {name ?? 'Freestyle workout'}
            </Text>
          </View>
          <Stopwatch
            startedAt={startedAt}
            style={{ color: t.colors.onPrimary, fontWeight: '700' }}
          />
        </View>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontWeight: '800', fontSize: 16 },
});
