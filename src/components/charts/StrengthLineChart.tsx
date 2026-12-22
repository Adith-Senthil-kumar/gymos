import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import {
  runOnJS,
  useAnimatedReaction,
} from 'react-native-reanimated';
import {
  CartesianChart,
  Line,
  Scatter,
  useChartPressState,
} from 'victory-native';
import { useAppTheme } from '@/hooks/useAppTheme';

export type StrengthDatum = {
  x: number;
  y: number;
  /** Header label when this point is active, e.g. "12 Jun". */
  label: string;
  /** Detail line, e.g. "80kg × 8 · 1RM 101kg". */
  detail: string;
};

interface StrengthLineChartProps {
  data: StrengthDatum[];
  color?: string;
  height?: number;
  unitLabel?: string;
}

/** Strength line chart with a press-to-inspect tooltip header. */
export function StrengthLineChart({
  data,
  color,
  height = 240,
  unitLabel = 'kg',
}: StrengthLineChartProps) {
  const t = useAppTheme();
  const lineColor = color ?? t.colors.primary;
  const { state, isActive } = useChartPressState({ x: 0, y: { y: 0 } });
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  useAnimatedReaction(
    () => state.x.value.value,
    (current) => {
      runOnJS(setActiveIdx)(Math.round(current));
    },
  );

  if (data.length === 0) {
    return (
      <View style={[styles.empty, { height }]}>
        <Text style={{ color: t.colors.textMuted }}>
          No data for this period
        </Text>
      </View>
    );
  }

  const maxY = Math.max(...data.map((d) => d.y), 1);
  const yMax = Math.ceil((maxY * 1.15) / 5) * 5 || 5;
  const active =
    isActive && activeIdx != null && activeIdx >= 0 && activeIdx < data.length
      ? data[activeIdx]
      : data[data.length - 1];

  return (
    <View>
      <View
        style={[
          styles.tooltip,
          { backgroundColor: t.colors.surfaceVariant, borderRadius: t.radius.md },
        ]}
      >
        <Text style={{ color: t.colors.textSecondary, fontSize: 12 }}>
          {active?.label ?? ''}
        </Text>
        <Text style={{ color: t.colors.text, fontWeight: '700' }}>
          {active ? `${Math.round(active.y)} ${unitLabel}` : '—'}
        </Text>
        {active?.detail ? (
          <Text style={{ color: t.colors.textMuted, fontSize: 12 }}>
            {active.detail}
          </Text>
        ) : null}
      </View>
      <View style={{ height }}>
        <CartesianChart
          data={data}
          xKey="x"
          yKeys={['y']}
          chartPressState={state}
          domain={{ y: [0, yMax] }}
          domainPadding={{ left: 16, right: 16, top: 16, bottom: 8 }}
        >
          {({ points }) => (
            <>
              <Line
                points={points.y}
                color={lineColor}
                strokeWidth={3}
                curveType="monotoneX"
              />
              <Scatter points={points.y} color={lineColor} radius={4} />
            </>
          )}
        </CartesianChart>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', justifyContent: 'center' },
  tooltip: { padding: 10, marginBottom: 8, gap: 1 },
});
