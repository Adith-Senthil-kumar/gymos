import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import Svg, { Circle } from 'react-native-svg';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useWorkoutStore } from '@/store/workoutStore';
import { formatDuration } from '@/utils/format';
import {
  cancelRestNotification,
  scheduleRestCompleteNotification,
} from '@/utils/notifications';

const SIZE = 190;
const STROKE = 12;
const R = (SIZE - STROKE) / 2;
const CIRC = 2 * Math.PI * R;

/**
 * Rest countdown with a circular SVG progress ring. Self-contained: reads the
 * timer from the workout store, ticks for display, vibrates on completion, and
 * keeps the backgrounded local notification in sync with ±30s adjustments.
 */
export function RestTimer() {
  const t = useAppTheme();
  const isRunning = useWorkoutStore((s) => s.isRestTimerRunning);
  const restEndsAt = useWorkoutStore((s) => s.restEndsAt);
  const total = useWorkoutStore((s) => s.restTotalSeconds);
  const stopRest = useWorkoutStore((s) => s.stopRest);
  const adjustRest = useWorkoutStore((s) => s.adjustRest);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const firedRef = useRef(false);

  useEffect(() => {
    if (!isRunning || !restEndsAt) return;
    firedRef.current = false;
    const tick = () => {
      const left = Math.max(0, Math.ceil((restEndsAt - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left <= 0 && !firedRef.current) {
        firedRef.current = true;
        Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success,
        ).catch(() => undefined);
        stopRest();
        void cancelRestNotification();
      }
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [isRunning, restEndsAt, stopRest]);

  if (!isRunning) return null;

  const progress =
    total > 0 ? Math.min(1, Math.max(0, secondsLeft / total)) : 0;
  const dashoffset = CIRC * (1 - progress);

  const handleAdjust = (delta: number) => {
    Haptics.selectionAsync().catch(() => undefined);
    adjustRest(delta);
    void scheduleRestCompleteNotification(Math.max(1, secondsLeft + delta));
  };
  const handleSkip = () => {
    Haptics.selectionAsync().catch(() => undefined);
    stopRest();
    void cancelRestNotification();
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: t.colors.surface,
          borderColor: t.colors.border,
          borderRadius: t.radius.lg,
        },
      ]}
    >
      <Text style={[styles.label, { color: t.colors.textSecondary }]}>
        REST TIMER
      </Text>
      <View style={styles.ringWrap}>
        <Svg width={SIZE} height={SIZE}>
          <Circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R}
            stroke={t.colors.surfaceVariant}
            strokeWidth={STROKE}
            fill="none"
          />
          <Circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R}
            stroke={t.colors.primary}
            strokeWidth={STROKE}
            fill="none"
            strokeDasharray={CIRC}
            strokeDashoffset={dashoffset}
            strokeLinecap="round"
            transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          />
        </Svg>
        <View style={styles.center} pointerEvents="none">
          <Text style={[styles.time, { color: t.colors.text }]}>
            {formatDuration(secondsLeft)}
          </Text>
        </View>
      </View>
      <View style={styles.controls}>
        <Pressable
          onPress={() => handleAdjust(-30)}
          style={[styles.ctrl, { borderColor: t.colors.border }]}
        >
          <Text style={[styles.ctrlText, { color: t.colors.text }]}>−30s</Text>
        </Pressable>
        <Pressable
          onPress={handleSkip}
          style={[styles.skip, { backgroundColor: t.colors.primary }]}
        >
          <MaterialCommunityIcons
            name="skip-next"
            size={20}
            color={t.colors.onPrimary}
          />
          <Text style={[styles.skipText, { color: t.colors.onPrimary }]}>
            Skip
          </Text>
        </Pressable>
        <Pressable
          onPress={() => handleAdjust(30)}
          style={[styles.ctrl, { borderColor: t.colors.border }]}
        >
          <Text style={[styles.ctrlText, { color: t.colors.text }]}>+30s</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 16,
    borderWidth: 1,
  },
  label: { fontSize: 12, fontWeight: '700', letterSpacing: 1, marginBottom: 12 },
  ringWrap: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  time: { fontSize: 44, fontWeight: '800', fontVariant: ['tabular-nums'] },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16 },
  ctrl: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: 999,
  },
  ctrlText: { fontSize: 14, fontWeight: '700' },
  skip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 999,
  },
  skipText: { fontSize: 14, fontWeight: '700' },
});
