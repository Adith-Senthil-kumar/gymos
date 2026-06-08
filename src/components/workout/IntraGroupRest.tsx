import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import Svg, { Circle } from 'react-native-svg';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useHaptics } from '@/hooks/useHaptics';

const SIZE = 86;
const STROKE = 7;
const R = (SIZE - STROKE) / 2;
const CIRC = 2 * Math.PI * R;

interface Props {
  /** Total transition rest in seconds. */
  seconds: number;
  /** Name of the exercise we auto-advance to when this finishes. */
  nextName: string;
  /** Fired when the countdown reaches zero. */
  onDone: () => void;
  /** Fired when the user skips the transition rest. */
  onSkip: () => void;
}

/**
 * Compact countdown shown *between* exercises of a superset/circuit when the
 * exercise defines an intra-group rest. Smaller than the main {@link RestTimer}
 * ring and self-contained — it ticks locally and calls `onDone` to advance.
 */
export function IntraGroupRest({ seconds, nextName, onDone, onSkip }: Props) {
  const t = useAppTheme();
  const [left, setLeft] = useState(seconds);
  const endsAtRef = useRef(0);
  const firedRef = useRef(false);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const haptic = useHaptics();
  const hapticRef = useRef(haptic);
  hapticRef.current = haptic;

  useEffect(() => {
    firedRef.current = false;
    endsAtRef.current = Date.now() + seconds * 1000;
    setLeft(seconds);
    const tick = () => {
      const l = Math.max(0, Math.ceil((endsAtRef.current - Date.now()) / 1000));
      setLeft(l);
      if (l <= 0 && !firedRef.current) {
        firedRef.current = true;
        hapticRef.current();
        onDoneRef.current();
      }
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [seconds]);

  const progress = seconds > 0 ? Math.min(1, Math.max(0, left / seconds)) : 0;
  const dashoffset = CIRC * (1 - progress);

  return (
    <View
      style={[
        styles.wrap,
        {
          backgroundColor: `${t.colors.primary}12`,
          borderColor: `${t.colors.primary}33`,
          borderRadius: t.radius.md,
        },
      ]}
    >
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
          <Text style={[styles.time, { color: t.colors.text }]}>{left}</Text>
        </View>
      </View>

      <View style={styles.info}>
        <Text style={[styles.label, { color: t.colors.primary }]}>
          TRANSITION REST
        </Text>
        <Text
          numberOfLines={1}
          style={{ color: t.colors.text, fontWeight: '700', fontSize: 14 }}
        >
          Next: {nextName}
        </Text>
        <Pressable
          onPress={onSkip}
          style={[styles.skip, { borderColor: t.colors.border }]}
        >
          <MaterialCommunityIcons
            name="skip-next"
            size={16}
            color={t.colors.text}
          />
          <Text style={{ color: t.colors.text, fontWeight: '700', fontSize: 13 }}>
            Skip
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 12,
    borderWidth: 1,
    marginVertical: 14,
  },
  ringWrap: {
    width: SIZE,
    height: SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  time: { fontSize: 28, fontWeight: '800', fontVariant: ['tabular-nums'] },
  info: { flex: 1, gap: 5 },
  label: { fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  skip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    marginTop: 2,
  },
});
