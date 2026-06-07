import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Dimensions, StyleSheet } from 'react-native';
import { Text } from 'react-native-paper';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useAppTheme } from '@/hooks/useAppTheme';

const { width, height } = Dimensions.get('window');
const CONFETTI_COLORS = [
  '#6C63FF',
  '#22C55E',
  '#F59E0B',
  '#EF4444',
  '#3B82F6',
  '#EC4899',
];
const PIECES = 28;

function ConfettiPiece({ index }: { index: number }) {
  const progress = useSharedValue(0);
  const startX = (index / PIECES) * width;
  const drift = ((index % 5) - 2) * 32;
  const color = CONFETTI_COLORS[index % CONFETTI_COLORS.length];
  const size = 6 + (index % 4) * 2;
  const duration = 1600 + (index % 6) * 180;
  const rotateDir = index % 2 === 0 ? 1 : -1;

  useEffect(() => {
    progress.value = withTiming(1, {
      duration,
      easing: Easing.out(Easing.quad),
    });
  }, [duration, progress]);

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateY: progress.value * (height * 0.7) },
      { translateX: progress.value * drift },
      { rotate: `${progress.value * 360 * rotateDir}deg` },
    ],
    opacity: 1 - progress.value,
  }));

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          top: -20,
          left: startX,
          width: size,
          height: size * 1.6,
          backgroundColor: color,
          borderRadius: 2,
        },
        style,
      ]}
    />
  );
}

interface PRBadgeProps {
  visible: boolean;
  label?: string;
  onDone: () => void;
}

/** Full-screen PR celebration: confetti + scaling "New PR! 🏆" badge. */
export function PRBadge({ visible, label, onDone }: PRBadgeProps) {
  const t = useAppTheme();
  const scale = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (!visible) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => undefined,
    );
    scale.value = withSequence(
      withTiming(1.12, { duration: 280, easing: Easing.out(Easing.back(1.6)) }),
      withTiming(1, { duration: 150 }),
    );
    opacity.value = withSequence(
      withTiming(1, { duration: 200 }),
      withDelay(
        2000,
        withTiming(0, { duration: 350 }, (finished) => {
          if (finished) runOnJS(onDone)();
        }),
      ),
    );
  }, [visible, onDone, scale, opacity]);

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));
  const overlayStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  if (!visible) return null;

  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, styles.overlay, overlayStyle]}
    >
      {Array.from({ length: PIECES }).map((_, i) => (
        <ConfettiPiece key={i} index={i} />
      ))}
      <Animated.View
        style={[styles.card, { backgroundColor: t.colors.primary }, cardStyle]}
      >
        <Text style={styles.emoji}>🏆</Text>
        <Text style={[styles.title, { color: t.colors.onPrimary }]}>
          New PR!
        </Text>
        {label ? (
          <Text style={[styles.sub, { color: t.colors.onPrimary }]}>
            {label}
          </Text>
        ) : null}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: { alignItems: 'center', justifyContent: 'center', zIndex: 100 },
  card: {
    alignItems: 'center',
    paddingHorizontal: 40,
    paddingVertical: 28,
    borderRadius: 24,
  },
  emoji: { fontSize: 56 },
  title: { fontSize: 28, fontWeight: '900', marginTop: 4 },
  sub: { fontSize: 15, fontWeight: '600', marginTop: 4, opacity: 0.95 },
});
