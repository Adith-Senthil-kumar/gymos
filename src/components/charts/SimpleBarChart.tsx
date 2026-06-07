import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { Bar, CartesianChart, Line } from 'victory-native';
import { useAppTheme } from '@/hooks/useAppTheme';

export interface BarDatum {
  label: string;
  value: number;
}

interface SimpleBarChartProps {
  data: BarDatum[];
  color?: string;
  /** Optional goal line overlaid on the bars. */
  goal?: number;
  height?: number;
}

/** Victory Native XL bar chart with an optional goal line + manual x labels. */
export function SimpleBarChart({
  data,
  color,
  goal,
  height = 220,
}: SimpleBarChartProps) {
  const t = useAppTheme();
  const barColor = color ?? t.colors.primary;

  if (data.length === 0) {
    return (
      <View style={[styles.empty, { height }]}>
        <Text style={{ color: t.colors.textMuted }}>No data yet</Text>
      </View>
    );
  }

  const maxVal = Math.max(goal ?? 0, ...data.map((d) => d.value), 1);
  const yMax = Math.ceil((maxVal * 1.15) / 50) * 50 || 50;
  const chartData = data.map((d, i) => ({ x: i, y: d.value, goal: goal ?? 0 }));

  return (
    <View>
      <View style={{ height }}>
        <CartesianChart
          data={chartData}
          xKey="x"
          yKeys={['y', 'goal']}
          domain={{ y: [0, yMax] }}
          domainPadding={{ left: 24, right: 24, top: 12 }}
        >
          {({ points, chartBounds }) => (
            <>
              <Bar
                points={points.y}
                chartBounds={chartBounds}
                color={barColor}
                roundedCorners={{ topLeft: 4, topRight: 4 }}
              />
              {goal != null ? (
                <Line
                  points={points.goal}
                  color={t.colors.danger}
                  strokeWidth={2}
                />
              ) : null}
            </>
          )}
        </CartesianChart>
      </View>
      <View style={styles.labels}>
        {data.map((d, i) => (
          <Text
            key={i}
            numberOfLines={1}
            style={[styles.label, { color: t.colors.textMuted }]}
          >
            {d.label}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', justifyContent: 'center' },
  labels: { flexDirection: 'row', marginTop: 4 },
  label: { flex: 1, textAlign: 'center', fontSize: 10 },
});
