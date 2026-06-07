import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useAppTheme } from '@/hooks/useAppTheme';

interface MacroBarProps {
  label: string;
  value: number;
  goal: number;
  color: string;
  unit?: string;
}

/** Labelled, animated macro progress bar. */
export function MacroBar({ label, value, goal, color, unit = 'g' }: MacroBarProps) {
  const t = useAppTheme();
  const pct = goal > 0 ? Math.min(value / goal, 1) : 0;
  const width = useSharedValue(0);

  useEffect(() => {
    width.value = withTiming(pct, { duration: 450 });
  }, [pct, width]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${width.value * 100}%`,
  }));

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Text style={{ color: t.colors.text, fontWeight: '600' }}>{label}</Text>
        <Text style={{ color: t.colors.textSecondary, fontSize: 13 }}>
          {Math.round(value)}
          {unit} / {Math.round(goal)}
          {unit}
        </Text>
      </View>
      <View style={[styles.track, { backgroundColor: t.colors.surfaceVariant }]}>
        <Animated.View
          style={[styles.fill, { backgroundColor: color }, fillStyle]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: 12 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
});
