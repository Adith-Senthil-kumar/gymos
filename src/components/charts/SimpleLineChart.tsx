import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { CartesianChart, Line } from 'victory-native';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { BarDatum } from './SimpleBarChart';

interface SimpleLineChartProps {
  data: BarDatum[];
  color?: string;
  height?: number;
}

/** Victory Native XL line chart with manual x labels. */
export function SimpleLineChart({
  data,
  color,
  height = 220,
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

  const maxVal = Math.max(...data.map((d) => d.value), 1);
  const yMax = Math.ceil(maxVal * 1.15) || 1;
  const chartData = data.map((d, i) => ({ x: i, y: d.value }));

  return (
    <View>
      <View style={{ height }}>
        <CartesianChart
          data={chartData}
          xKey="x"
          yKeys={['y']}
          domain={{ y: [0, yMax] }}
          domainPadding={{ left: 16, right: 16, top: 12, bottom: 8 }}
        >
          {({ points }) => (
            <Line
              points={points.y}
              color={lineColor}
              strokeWidth={3}
              curveType="natural"
            />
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
