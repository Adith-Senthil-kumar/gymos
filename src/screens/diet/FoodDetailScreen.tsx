import {
  useNavigation,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { ActivityIndicator, Switch, Text } from 'react-native-paper';
import { EmptyState, GradientButton } from '@/components/ui';
import { MEAL_LABELS, MEAL_ORDER } from '@/constants/meals';
import {
  addMealEntry,
  getFoodItemById,
  getOrCreateMeal,
  setFoodCustom,
} from '@/db/queries';
import type { FoodItem, MealType } from '@/db/schema';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { DietStackParamList } from '@/types/navigation';
import { todayKey } from '@/utils/date';
import { MACRO_COLORS } from '@/utils/nutrition';

type Nav = StackNavigationProp<DietStackParamList, 'FoodDetail'>;
type Rt = RouteProp<DietStackParamList, 'FoodDetail'>;
type Unit = 'g' | 'ml' | 'serving';

const round1 = (n: number): number => Math.round(n * 10) / 10;

export default function FoodDetailScreen() {
  const t = useAppTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<Rt>();
  const { foodItemId, mealType, date } = route.params;

  const [food, setFood] = useState<FoodItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [amount, setAmount] = useState('1');
  const [unit, setUnit] = useState<Unit>('serving');
  const [selectedMeal, setSelectedMeal] = useState<MealType>(
    mealType ?? 'snack',
  );
  const [saveCustom, setSaveCustom] = useState(false);

  useEffect(() => {
    let active = true;
    if (foodItemId == null) {
      setLoading(false);
      return;
    }
    getFoodItemById(foodItemId)
      .then((f) => {
        if (!active) return;
        setFood(f ?? null);
        setLoading(false);
      })
      .catch(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [foodItemId]);

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: t.colors.background }]}>
        <ActivityIndicator color={t.colors.primary} />
      </View>
    );
  }
  if (!food) {
    return (
      <View style={[styles.center, { backgroundColor: t.colors.background }]}>
        <EmptyState
          icon="food-off"
          title="Food not found"
          message="This item is no longer available."
        />
      </View>
    );
  }

  const amountNum = parseFloat(amount.replace(',', '.')) || 0;
  const quantityG = unit === 'serving' ? amountNum * food.servingSizeG : amountNum;
  const factor = quantityG / 100;

  const handleAdd = async () => {
    const targetDate = date ?? todayKey();
    const mealId = await getOrCreateMeal(targetDate, selectedMeal);
    await addMealEntry(mealId, food.id, quantityG);
    if (saveCustom && !food.isCustom) await setFoodCustom(food.id, true);
    navigation.popToTop();
  };

  const tiles: {
    label: string;
    value: number;
    color: string;
    suffix?: string;
  }[] = [
    { label: 'Calories', value: Math.round(food.calories * factor), color: t.colors.primary },
    { label: 'Protein', value: round1(food.proteinG * factor), color: MACRO_COLORS.protein, suffix: 'g' },
    { label: 'Carbs', value: round1(food.carbsG * factor), color: MACRO_COLORS.carbs, suffix: 'g' },
    { label: 'Fat', value: round1(food.fatG * factor), color: MACRO_COLORS.fat, suffix: 'g' },
  ];

  return (
    <View style={[styles.flex, { backgroundColor: t.colors.background }]}>
      <View style={styles.content}>
        <Text style={[styles.name, { color: t.colors.text }]} numberOfLines={1}>
          {food.name}
        </Text>
        {food.brand ? (
          <Text style={[styles.brand, { color: t.colors.textMuted }]} numberOfLines={1}>
            {food.brand}
          </Text>
        ) : null}

        {/* Serving controls */}
        <View style={styles.servingRow}>
          <TextInput
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            selectTextOnFocus
            style={[
              styles.amount,
              {
                color: t.colors.text,
                backgroundColor: t.colors.surfaceVariant,
                borderColor: t.colors.border,
              },
            ]}
          />
          <View style={styles.unitChips}>
            {(['g', 'ml', 'serving'] as Unit[]).map((u) => (
              <Pressable
                key={u}
                onPress={() => setUnit(u)}
                style={[
                  styles.unitChip,
                  {
                    backgroundColor:
                      unit === u ? t.colors.primary : t.colors.surfaceVariant,
                    borderColor: unit === u ? t.colors.primary : t.colors.border,
                  },
                ]}
              >
                <Text
                  style={{
                    color: unit === u ? t.colors.onPrimary : t.colors.textSecondary,
                    fontWeight: '600',
                    fontSize: 13,
                  }}
                >
                  {u}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
        <Text style={[styles.servingHint, { color: t.colors.textMuted }]}>
          1 serving = {food.servingSizeG}g · logging {Math.round(quantityG)}g
        </Text>

        {/* Macro tiles for this serving */}
        <View style={styles.tiles}>
          {tiles.map((tile) => (
            <View
              key={tile.label}
              style={[styles.tile, { backgroundColor: t.colors.surfaceVariant }]}
            >
              <Text style={[styles.tileValue, { color: tile.color }]}>
                {tile.value}
                {tile.suffix ?? ''}
              </Text>
              <Text style={[styles.tileLabel, { color: t.colors.textMuted }]}>
                {tile.label}
              </Text>
            </View>
          ))}
        </View>

        {/* Meal selector */}
        <Text style={[styles.section, { color: t.colors.text }]}>Add to meal</Text>
        <View style={styles.mealChips}>
          {MEAL_ORDER.map((m) => (
            <Pressable
              key={m}
              onPress={() => setSelectedMeal(m)}
              style={[
                styles.mealChip,
                {
                  backgroundColor:
                    selectedMeal === m ? t.colors.primary : t.colors.surfaceVariant,
                  borderColor:
                    selectedMeal === m ? t.colors.primary : t.colors.border,
                },
              ]}
            >
              <Text
                style={{
                  color:
                    selectedMeal === m
                      ? t.colors.onPrimary
                      : t.colors.textSecondary,
                  fontWeight: '600',
                  fontSize: 13,
                }}
              >
                {MEAL_LABELS[m]}
              </Text>
            </Pressable>
          ))}
        </View>

        {!food.isCustom ? (
          <View style={styles.saveRow}>
            <Text style={{ color: t.colors.textSecondary }}>Save to My Foods</Text>
            <Switch value={saveCustom} onValueChange={setSaveCustom} />
          </View>
        ) : null}

        <View style={{ flex: 1 }} />

        <GradientButton
          label={`Add to Log · ${Math.round(food.calories * factor)} kcal`}
          icon="plus"
          disabled={quantityG <= 0}
          onPress={handleAdd}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { flex: 1, padding: 16, paddingBottom: 24 },
  name: { fontSize: 20, fontWeight: '800' },
  brand: { fontSize: 13, marginTop: 2 },
  servingRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18 },
  amount: {
    width: 84,
    height: 48,
    borderWidth: 1,
    borderRadius: 12,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '700',
  },
  unitChips: { flexDirection: 'row', gap: 8, flex: 1 },
  unitChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
  },
  servingHint: { fontSize: 12, marginTop: 8 },
  tiles: { flexDirection: 'row', gap: 8, marginTop: 18 },
  tile: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  tileValue: { fontSize: 19, fontWeight: '800' },
  tileLabel: { fontSize: 11, marginTop: 3 },
  section: { fontSize: 15, fontWeight: '800', marginTop: 22, marginBottom: 10 },
  mealChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  mealChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  saveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
  },
});
