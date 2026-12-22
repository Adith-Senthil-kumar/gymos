import {
  useFocusEffect,
  useNavigation,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import { useCallback, useLayoutEffect, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { ActivityIndicator, IconButton, Switch, Text } from 'react-native-paper';
import { Chip, ConfirmDialog, EmptyState, GradientButton } from '@/components/ui';
import { MEAL_LABELS, MEAL_ORDER } from '@/constants/meals';
import {
  addMealEntry,
  getFoodItemById,
  getOrCreateMeal,
  removeCustomFood,
  setFoodCustom,
} from '@/db/queries';
import type { FoodItem, MealType } from '@/db/schema';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { DietStackParamList } from '@/types/navigation';
import { notifyDbError } from '@/utils/dbSafe';
import { todayKey } from '@/utils/date';
import { trimNumber } from '@/utils/format';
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
  const [confirmDelete, setConfirmDelete] = useState(false);

  const isCustom = food?.isCustom ?? false;
  useLayoutEffect(() => {
    if (foodItemId == null || !isCustom) return;
    navigation.setOptions({
      headerRight: () => (
        <View style={styles.headerActions}>
          <IconButton
            icon="pencil"
            size={22}
            iconColor={t.colors.primary}
            accessibilityLabel="Edit food"
            onPress={() => navigation.navigate('CustomFood', { foodItemId })}
          />
          <IconButton
            icon="trash-can-outline"
            size={22}
            iconColor={t.colors.danger}
            accessibilityLabel="Remove from My Foods"
            onPress={() => setConfirmDelete(true)}
          />
        </View>
      ),
    });
  }, [navigation, foodItemId, isCustom, t.colors.primary, t.colors.danger]);

  // On focus, so an edit shows when coming back.
  const load = useCallback(() => {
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
  useFocusEffect(load);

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
    try {
      const mealId = await getOrCreateMeal(targetDate, selectedMeal);
      await addMealEntry(mealId, food.id, quantityG);
      if (saveCustom && !food.isCustom) await setFoodCustom(food.id, true);
      navigation.popToTop();
    } catch (e) {
      notifyDbError(e);
    }
  };

  const handleRemove = async () => {
    setConfirmDelete(false);
    try {
      await removeCustomFood(food.id);
      navigation.goBack();
    } catch (e) {
      notifyDbError(e);
    }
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
    <ScrollView
      style={[styles.flex, { backgroundColor: t.colors.background }]}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={[styles.name, { color: t.colors.text }]} numberOfLines={2}>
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
            <Chip
              key={u}
              label={u}
              active={unit === u}
              onPress={() => setUnit(u)}
            />
          ))}
        </View>
      </View>
      <Text style={[styles.servingHint, { color: t.colors.textMuted }]}>
        1 serving = {trimNumber(food.servingSizeG)}g · logging {Math.round(quantityG)}g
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
          <Chip
            key={m}
            label={MEAL_LABELS[m]}
            active={selectedMeal === m}
            onPress={() => setSelectedMeal(m)}
          />
        ))}
      </View>

      {!food.isCustom ? (
        <View style={styles.saveRow}>
          <Text style={{ color: t.colors.textSecondary }}>Save to My Foods</Text>
          <Switch value={saveCustom} onValueChange={setSaveCustom} />
        </View>
      ) : null}

      <View style={styles.spacer} />

      <GradientButton
        label={`Add to Log · ${Math.round(food.calories * factor)} kcal`}
        icon="plus"
        disabled={quantityG <= 0}
        onPress={handleAdd}
      />
      <ConfirmDialog
        visible={confirmDelete}
        destructive
        icon="trash-can-outline"
        title="Remove from My Foods?"
        message="It also leaves your recent foods. Meals you already logged with it stay as they are."
        confirmLabel="Remove"
        onConfirm={handleRemove}
        onDismiss={() => setConfirmDelete(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  headerActions: { flexDirection: 'row' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { flexGrow: 1, padding: 16, paddingBottom: 24 },
  spacer: { flexGrow: 1, minHeight: 24 },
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
  saveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
  },
});
