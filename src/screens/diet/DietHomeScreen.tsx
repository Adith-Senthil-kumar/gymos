import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import { format } from 'date-fns';
import { and, eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Text } from 'react-native-paper';
import { Card, ConfirmDialog } from '@/components/ui';
import { MacroBar } from '@/components/diet/MacroBar';
import { MacroRing } from '@/components/diet/MacroRing';
import { MealSection } from '@/components/diet/MealSection';
import { WaterTracker } from '@/components/diet/WaterTracker';
import { MEAL_ICONS, MEAL_LABELS, MEAL_ORDER } from '@/constants/meals';
import { db } from '@/db/client';
import { addWaterEntry, deleteMealEntry } from '@/db/queries';
import {
  foodItems,
  mealEntries,
  meals as mealsTable,
  waterEntries,
} from '@/db/schema';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useSettingsStore } from '@/store/settingsStore';
import type { DietStackParamList } from '@/types/navigation';
import { isSameDay, toDateKey } from '@/utils/date';
import { GRADIENTS } from '@/constants/colors';
import {
  calorieStatusColor,
  calorieStatusGradient,
  computeMacroGoals,
  MACRO_COLORS,
} from '@/utils/nutrition';

type Nav = StackNavigationProp<DietStackParamList, 'DietHome'>;

export default function DietHomeScreen() {
  const t = useAppTheme();
  const navigation = useNavigation<Nav>();
  const calorieGoal = useSettingsStore((s) => s.calorieGoal);
  const proteinPct = useSettingsStore((s) => s.proteinPct);
  const carbsPct = useSettingsStore((s) => s.carbsPct);
  const fatPct = useSettingsStore((s) => s.fatPct);
  const waterGoalMl = useSettingsStore((s) => s.waterGoalMl);
  const bodyWeightKg = useSettingsStore((s) => s.profile.bodyWeightKg);

  const [date, setDate] = useState(new Date());
  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);
  const dir = useRef(1);
  const dateKey = toDateKey(date);
  const isToday = isSameDay(date, new Date());

  const goPrev = useCallback(() => {
    dir.current = -1;
    setDate((d) => {
      const n = new Date(d);
      n.setDate(n.getDate() - 1);
      return n;
    });
  }, []);

  const goNext = useCallback(() => {
    dir.current = 1;
    setDate((d) => {
      const today = new Date();
      today.setHours(23, 59, 59, 999);
      const n = new Date(d);
      n.setDate(n.getDate() + 1);
      return n > today ? d : n;
    });
  }, []);

  // Swipe the stats card left/right to move between days.
  const swipe = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-20, 20])
        .onEnd((e) => {
          if (e.translationX <= -50) runOnJS(goNext)();
          else if (e.translationX >= 50) runOnJS(goPrev)();
        }),
    [goNext, goPrev],
  );

  // Animate the stats content ONLY when the day actually changes — not on every
  // re-render / screen focus (which is what made it slide after adding food).
  const tx = useSharedValue(0);
  const op = useSharedValue(1);
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    tx.value = dir.current * 22;
    op.value = 0.5;
    tx.value = withTiming(0, { duration: 200 });
    op.value = withTiming(1, { duration: 200 });
  }, [dateKey, tx, op]);
  const cardAnim = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }],
    opacity: op.value,
  }));

  // Query FROM meal_entries so useLiveQuery watches that table — adding or
  // deleting an entry reliably refreshes the screen (a relational query on
  // `meals` would only react to `meals` changes, not `meal_entries`).
  const { data: entryRows } = useLiveQuery(
    db
      .select({
        entryId: mealEntries.id,
        mealType: mealsTable.mealType,
        quantityG: mealEntries.quantityG,
        calories: mealEntries.calories,
        proteinG: mealEntries.proteinG,
        carbsG: mealEntries.carbsG,
        fatG: mealEntries.fatG,
        foodName: foodItems.name,
      })
      .from(mealEntries)
      .innerJoin(mealsTable, eq(mealEntries.mealId, mealsTable.id))
      .innerJoin(foodItems, eq(mealEntries.foodItemId, foodItems.id))
      .where(
        and(eq(mealsTable.date, dateKey), eq(mealsTable.isTemplate, false)),
      )
      .orderBy(mealEntries.id),
    [dateKey],
  );

  const { data: waterRows } = useLiveQuery(
    db
      .select({ amount: waterEntries.amountMl })
      .from(waterEntries)
      .where(eq(waterEntries.date, dateKey)),
    [dateKey],
  );

  const waterMl = useMemo(
    () => waterRows.reduce((sum, r) => sum + r.amount, 0),
    [waterRows],
  );

  const totals = useMemo(() => {
    let cal = 0;
    let p = 0;
    let c = 0;
    let f = 0;
    for (const r of entryRows) {
      cal += r.calories;
      p += r.proteinG;
      c += r.carbsG;
      f += r.fatG;
    }
    return { cal, p, c, f };
  }, [entryRows]);

  const goals = computeMacroGoals({
    calorieGoal,
    proteinPct,
    carbsPct,
    fatPct,
    bodyWeightKg,
  });
  const ringColor = calorieStatusColor(totals.cal, calorieGoal);

  const entriesByType = useMemo(() => {
    const map = new Map<string, typeof entryRows>();
    for (const r of entryRows) {
      const arr = map.get(r.mealType);
      if (arr) arr.push(r);
      else map.set(r.mealType, [r]);
    }
    return map;
  }, [entryRows]);

  return (
    <ScrollView
      style={{ backgroundColor: t.colors.background }}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Compact, swipeable stats card */}
      <GestureDetector gesture={swipe}>
        <View>
          <Card
            gradient={
              t.scheme === 'light' ? GRADIENTS.heroLight : GRADIENTS.heroDark
            }
          >
            <View style={styles.dateRow}>
              <Pressable onPress={goPrev} hitSlop={10}>
                <MaterialCommunityIcons
                  name="chevron-left"
                  size={24}
                  color={t.colors.textSecondary}
                />
              </Pressable>
              <Text style={[styles.dateLabel, { color: t.colors.text }]}>
                {isToday ? 'Today' : format(date, 'EEE')} · {format(date, 'd MMM')}
              </Text>
              <Pressable onPress={goNext} hitSlop={10} disabled={isToday}>
                <MaterialCommunityIcons
                  name="chevron-right"
                  size={24}
                  color={isToday ? t.colors.border : t.colors.textSecondary}
                />
              </Pressable>
            </View>

            <Animated.View style={[styles.statsRow, cardAnim]}>
              <MacroRing
                consumed={totals.cal}
                goal={calorieGoal}
                color={ringColor}
                gradientColors={calorieStatusGradient(totals.cal, calorieGoal)}
                size={96}
                strokeWidth={9}
              >
                <Text style={[styles.ringValue, { color: t.colors.text }]}>
                  {Math.round(totals.cal)}
                </Text>
                <Text style={{ color: t.colors.textMuted, fontSize: 11 }}>
                  / {calorieGoal}
                </Text>
              </MacroRing>
              <View style={styles.macros}>
                <MacroBar
                  label="Protein"
                  value={totals.p}
                  goal={goals.protein}
                  color={MACRO_COLORS.protein}
                />
                <MacroBar
                  label="Carbs"
                  value={totals.c}
                  goal={goals.carbs}
                  color={MACRO_COLORS.carbs}
                />
                <MacroBar
                  label="Fat"
                  value={totals.f}
                  goal={goals.fat}
                  color={MACRO_COLORS.fat}
                />
              </View>
            </Animated.View>
          </Card>
        </View>
      </GestureDetector>

      {/* Water */}
      <Card style={{ marginTop: 12 }}>
        <WaterTracker
          consumedMl={waterMl}
          goalMl={waterGoalMl}
          onAdd={(ml) => {
            void addWaterEntry(dateKey, ml);
          }}
        />
      </Card>

      {/* Meals */}
      <View style={{ marginTop: 16 }}>
        {MEAL_ORDER.map((type) => {
          const items = entriesByType.get(type) ?? [];
          let cal = 0;
          let p = 0;
          let c = 0;
          let f = 0;
          for (const e of items) {
            cal += e.calories;
            p += e.proteinG;
            c += e.carbsG;
            f += e.fatG;
          }
          return (
            <MealSection
              key={type}
              title={MEAL_LABELS[type]}
              icon={MEAL_ICONS[type]}
              calories={cal}
              protein={p}
              carbs={c}
              fat={f}
              entries={items.map((e) => ({
                id: e.entryId,
                name: e.foodName,
                quantityG: e.quantityG,
                calories: e.calories,
              }))}
              onAdd={() =>
                navigation.navigate('FoodSearch', {
                  mealType: type,
                  date: dateKey,
                })
              }
              onDeleteEntry={(id) => setPendingDeleteId(id)}
            />
          );
        })}
      </View>

      <ConfirmDialog
        visible={pendingDeleteId !== null}
        icon="trash-can-outline"
        destructive
        title="Remove food?"
        message="Remove this item from the meal?"
        confirmLabel="Remove"
        onConfirm={() => {
          if (pendingDeleteId !== null) void deleteMealEntry(pendingDeleteId);
          setPendingDeleteId(null);
        }}
        onDismiss={() => setPendingDeleteId(null)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40 },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  dateLabel: { fontSize: 15, fontWeight: '700' },
  statsRow: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  ringValue: { fontSize: 22, fontWeight: '800' },
  macros: { flex: 1 },
});
