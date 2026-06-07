import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useAppTheme } from '@/hooks/useAppTheme';
import { MACRO_COLORS } from '@/utils/nutrition';

interface FoodCardProps {
  name: string;
  brand?: string | null;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  /** e.g. "/100g" */
  per?: string;
  onPress: () => void;
}

function Pill({ label, color }: { label: string; color: string }) {
  return (
    <View style={[styles.pill, { backgroundColor: `${color}22` }]}>
      <Text style={[styles.pillText, { color }]}>{label}</Text>
    </View>
  );
}

export const FoodCard = memo(function FoodCard({
  name,
  brand,
  calories,
  protein,
  carbs,
  fat,
  per = '/100g',
  onPress,
}: FoodCardProps) {
  const t = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      android_ripple={{ color: t.colors.border }}
      style={[
        styles.card,
        {
          backgroundColor: t.colors.card,
          borderColor: t.colors.border,
          borderRadius: t.radius.md,
        },
      ]}
    >
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={{ color: t.colors.text, fontWeight: '600' }}>
            {name}
          </Text>
          {brand ? (
            <Text numberOfLines={1} style={{ color: t.colors.textMuted, fontSize: 12 }}>
              {brand}
            </Text>
          ) : null}
        </View>
        <Text style={{ color: t.colors.text, fontWeight: '700' }}>
          {Math.round(calories)}
          <Text style={{ color: t.colors.textMuted, fontSize: 11 }}> kcal{per}</Text>
        </Text>
      </View>
      <View style={styles.pills}>
        <Pill label={`P ${Math.round(protein)}g`} color={MACRO_COLORS.protein} />
        <Pill label={`C ${Math.round(carbs)}g`} color={MACRO_COLORS.carbs} />
        <Pill label={`F ${Math.round(fat)}g`} color={MACRO_COLORS.fat} />
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: { borderWidth: 1, padding: 12, marginBottom: 8 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pills: { flexDirection: 'row', gap: 6, marginTop: 8 },
  pill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  pillText: { fontSize: 11, fontWeight: '700' },
});
