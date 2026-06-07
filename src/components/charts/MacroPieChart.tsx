import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { Pie, PolarChart } from 'victory-native';
import { useAppTheme } from '@/hooks/useAppTheme';
import { MACRO_COLORS } from '@/utils/nutrition';

interface MacroPieChartProps {
  protein: number;
  carbs: number;
  fat: number;
  size?: number;
}

/** Donut chart of average macro distribution (grams). */
export function MacroPieChart({
  protein,
  carbs,
  fat,
  size = 180,
}: MacroPieChartProps) {
  const t = useAppTheme();
  const data = [
    { label: 'Protein', value: Math.max(protein, 0), color: MACRO_COLORS.protein },
    { label: 'Carbs', value: Math.max(carbs, 0), color: MACRO_COLORS.carbs },
    { label: 'Fat', value: Math.max(fat, 0), color: MACRO_COLORS.fat },
  ].filter((d) => d.value > 0);

  if (data.length === 0) {
    return (
      <View style={[styles.empty, { height: size }]}>
        <Text style={{ color: t.colors.textMuted }}>No macro data</Text>
      </View>
    );
  }

  return (
    <View style={{ width: size, height: size }}>
      <PolarChart
        data={data}
        labelKey="label"
        valueKey="value"
        colorKey="color"
      >
        <Pie.Chart innerRadius="58%" />
      </PolarChart>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', justifyContent: 'center' },
});
