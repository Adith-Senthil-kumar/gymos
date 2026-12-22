import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { CartesianChart, Line, Scatter } from 'victory-native';
import { useAppTheme } from '@/hooks/useAppTheme';
import { trimNumber } from '@/utils/format';
import { ChartLabels } from './ChartLabels';
import type { BarDatum } from './SimpleBarChart';

interface SimpleLineChartProps {
  data: BarDatum[];
  color?: string;
  height?: number;
  /** Fit the axis to the data instead of starting at 0 (e.g. body weight). */
  fitRange?: boolean;
}

function zeroDomain(values: number[]): [number, number] {
  return [0, Math.ceil(Math.max(...values, 1) * 1.15) || 1];
}

/** Data range plus 15% headroom each side (at least 1 unit). */
function fittedDomain(values: number[]): [number, number] {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const pad = Math.max(1, (hi - lo) * 0.15);
  return [Math.max(0, lo - pad), hi + pad];
}

/** Victory Native XL line chart with manual x labels. */
export function SimpleLineChart({
  data,
  color,
  height = 220,
  fitRange = false,
}: SimpleLineChartProps) {
  const t = useAppTheme();
  const lineColor = color ?? t.colors.primary;

  if (data.length === 0) {
    return (
      <View style={[styles.empty, { height }]}>
        <Text style={{ color: t.colors.textMuted }}>No data yet</Text>
      </View>
    );
  }

  const values = data.map((d) => d.value);
  const domain = fitRange ? fittedDomain(values) : zeroDomain(values);
  const chartData = data.map((d, i) => ({ x: i, y: d.value }));

  return (
    <View>
      {fitRange ? (
        <Text style={[styles.range, { color: t.colors.textSecondary }]}>
          Latest {trimNumber(values[values.length - 1] ?? 0)} · Low{' '}
          {trimNumber(Math.min(...values))} · High{' '}
          {trimNumber(Math.max(...values))}
        </Text>
      ) : null}
      <View style={{ height }}>
        <CartesianChart
          data={chartData}
          xKey="x"
          yKeys={['y']}
          domain={{ y: domain }}
          domainPadding={{ left: 16, right: 16, top: 12, bottom: 8 }}
        >
          {({ points }) => (
            <>
              <Line
                points={points.y}
                color={lineColor}
                strokeWidth={3}
                curveType="monotoneX"
              />
              {/* A line needs two points; a lone reading shows as a dot. */}
              {data.length <= 14 ? (
                <Scatter points={points.y} color={lineColor} radius={4} />
              ) : null}
            </>
          )}
        </CartesianChart>
      </View>
      <ChartLabels labels={data.map((d) => d.label)} />
    </View>
  );
}

const styles = StyleSheet.create({
  range: { fontSize: 12, marginBottom: 6 },
  empty: { alignItems: 'center', justifyContent: 'center' },
});
