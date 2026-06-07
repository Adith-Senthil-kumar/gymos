import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedProps,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  LinearGradient as SvgLinearGradient,
  Stop,
} from 'react-native-svg';
import { useAppTheme } from '@/hooks/useAppTheme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface MacroRingProps {
  consumed: number;
  goal: number;
  color: string;
  /** Optional two-stop gradient for the progress arc. */
  gradientColors?: readonly [string, string];
  size?: number;
  strokeWidth?: number;
  trackColor?: string;
  children?: ReactNode;
}

/** Animated SVG progress ring; overfills slightly (to ~108%) when over goal. */
export function MacroRing({
  consumed,
  goal,
  color,
  gradientColors,
  size = 200,
  strokeWidth = 16,
  trackColor,
  children,
}: MacroRingProps) {
  const t = useAppTheme();
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = useSharedValue(0);
  const pct = goal > 0 ? consumed / goal : 0;

  useEffect(() => {
    progress.value = withSpring(Math.min(pct, 1.08), {
      damping: 15,
      stiffness: 90,
    });
  }, [pct, progress]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - progress.value),
  }));

  const gradId = gradientColors
    ? `rg_${gradientColors.join('').replace(/[^a-zA-Z0-9]/g, '')}`
    : null;
  const stroke = gradId ? `url(#${gradId})` : color;

  return (
    <View
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
    >
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        {gradId && gradientColors ? (
          <Defs>
            <SvgLinearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={gradientColors[0]} />
              <Stop offset="1" stopColor={gradientColors[1]} />
            </SvgLinearGradient>
          </Defs>
        ) : null}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={trackColor ?? t.colors.surfaceVariant}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={stroke}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={circumference}
          animatedProps={animatedProps}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={styles.center}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
});
