import {
  useNavigation,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { ActivityIndicator, Button, Switch, Text } from 'react-native-paper';
import { EmptyState } from '@/components/ui';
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

type Nav = StackNavigationProp<DietStackParamList, 'FoodDetail'>;
type Rt = RouteProp<DietStackParamList, 'FoodDetail'>;
type Unit = 'g' | 'ml' | 'serving';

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

  const macroRows: { label: string; per100: number; indent?: boolean }[] = [
    { label: 'Calories', per100: food.calories },
    { label: 'Protein', per100: food.proteinG },
    { label: 'Carbohydrates', per100: food.carbsG },
    { label: 'of which sugars', per100: food.sugarG, indent: true },
    { label: 'Fat', per100: food.fatG },
    { label: 'Fibre', per100: food.fiberG },
  ];

  return (
    <ScrollView
      style={{ backgroundColor: t.colors.background }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={[styles.name, { color: t.colors.text }]}>{food.name}</Text>
      {food.brand ? (
        <Text style={[styles.brand, { color: t.colors.textMuted }]}>
          {food.brand}
        </Text>
      ) : null}

      {/* Serving controls */}
      <View style={styles.servingRow}>
        <TextInput
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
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

      {/* Macro table */}
      <View style={[styles.table, { borderColor: t.colors.border }]}>
        <View style={[styles.tHead, { borderColor: t.colors.border }]}>
          <Text style={[styles.tCellLabel, { color: t.colors.textMuted }]}>
            {' '}
          </Text>
          <Text style={[styles.tCellNum, { color: t.colors.textMuted }]}>
            100g
          </Text>
          <Text style={[styles.tCellNum, { color: t.colors.textMuted }]}>
            serving
          </Text>
        </View>
        {macroRows.map((row) => (
          <View key={row.label} style={styles.tRow}>
            <Text
              style={[
                styles.tCellLabel,
                {
                  color: row.indent ? t.colors.textMuted : t.colors.text,
                  paddingLeft: row.indent ? 14 : 0,
                  fontWeight: row.indent ? '400' : '600',
                },
              ]}
            >
              {row.label}
            </Text>
            <Text style={[styles.tCellNum, { color: t.colors.textSecondary }]}>
              {Math.round(row.per100 * 10) / 10}
            </Text>
            <Text style={[styles.tCellNum, { color: t.colors.text, fontWeight: '600' }]}>
              {Math.round(row.per100 * factor * 10) / 10}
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

      <Button
        mode="contained"
        icon="plus"
        style={styles.addBtn}
        disabled={quantityG <= 0}
        onPress={handleAdd}
      >
        Add to Log ({Math.round(food.calories * factor)} kcal)
      </Button>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16, paddingBottom: 40 },
  name: { fontSize: 22, fontWeight: '800' },
  brand: { fontSize: 14, marginTop: 2 },
  servingRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 20 },
  amount: {
    width: 90,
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
  table: { borderWidth: 1, borderRadius: 12, marginTop: 20, overflow: 'hidden' },
  tHead: { flexDirection: 'row', padding: 12, borderBottomWidth: 1 },
  tRow: { flexDirection: 'row', paddingHorizontal: 12, paddingVertical: 9 },
  tCellLabel: { flex: 1, fontSize: 14 },
  tCellNum: { width: 70, textAlign: 'right', fontSize: 14 },
  section: { fontSize: 16, fontWeight: '800', marginTop: 24, marginBottom: 10 },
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
    marginTop: 20,
  },
  addBtn: { marginTop: 24 },
});
