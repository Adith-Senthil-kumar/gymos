import { useNavigation } from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import { format } from 'date-fns';
import { and, eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { IconButton, Text } from 'react-native-paper';
import { Card } from '@/components/ui';
import { MacroBar } from '@/components/diet/MacroBar';
import { MacroRing } from '@/components/diet/MacroRing';
import { MealSection } from '@/components/diet/MealSection';
import { WaterTracker } from '@/components/diet/WaterTracker';
import { MEAL_ICONS, MEAL_LABELS, MEAL_ORDER } from '@/constants/meals';
import { db } from '@/db/client';
import { addWaterEntry, deleteMealEntry } from '@/db/queries';
import { meals as mealsTable, waterEntries } from '@/db/schema';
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
  const dateKey = toDateKey(date);
  const isToday = isSameDay(date, new Date());

  const { data: mealsData } = useLiveQuery(
    db.query.meals.findMany({
      where: and(
        eq(mealsTable.date, dateKey),
        eq(mealsTable.isTemplate, false),
      ),
      with: { entries: { with: { foodItem: true } } },
    }),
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
    for (const meal of mealsData) {
      for (const e of meal.entries) {
        cal += e.calories;
        p += e.proteinG;
        c += e.carbsG;
        f += e.fatG;
      }
    }
    return { cal, p, c, f };
  }, [mealsData]);

  const goals = computeMacroGoals({
    calorieGoal,
    proteinPct,
    carbsPct,
    fatPct,
    bodyWeightKg,
  });
  const ringColor = calorieStatusColor(totals.cal, calorieGoal);

  const mealByType = useMemo(() => {
    const map = new Map<string, (typeof mealsData)[number]>();
    for (const meal of mealsData) map.set(meal.mealType, meal);
    return map;
  }, [mealsData]);

  const shiftDay = (delta: number) =>
    setDate((d) => {
      const next = new Date(d);
      next.setDate(next.getDate() + delta);
      return next;
    });

  return (
    <ScrollView
      style={{ backgroundColor: t.colors.background }}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Date navigator */}
      <View style={styles.dateNav}>
        <IconButton icon="chevron-left" onPress={() => shiftDay(-1)} />
        <Text style={[styles.dateLabel, { color: t.colors.text }]}>
          {isToday ? 'Today' : format(date, 'EEE')} · {format(date, 'd MMM')}
        </Text>
        <IconButton
          icon="chevron-right"
          disabled={isToday}
          onPress={() => shiftDay(1)}
        />
      </View>

      {/* Calorie ring */}
      <Card
        gradient={t.scheme === 'light' ? GRADIENTS.heroLight : GRADIENTS.heroDark}
        style={styles.ringCard}
      >
        <MacroRing
          consumed={totals.cal}
          goal={calorieGoal}
          color={ringColor}
          gradientColors={calorieStatusGradient(totals.cal, calorieGoal)}
          size={210}
        >
          <Text style={[styles.ringValue, { color: t.colors.text }]}>
            {Math.round(totals.cal).toLocaleString()}
          </Text>
          <Text style={{ color: t.colors.textMuted, fontSize: 13 }}>
            / {calorieGoal.toLocaleString()} kcal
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
      </Card>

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
          const meal = mealByType.get(type);
          const entries = meal?.entries ?? [];
          let cal = 0;
          let p = 0;
          let c = 0;
          let f = 0;
          for (const e of entries) {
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
              entries={entries.map((e) => ({
                id: e.id,
                name: e.foodItem.name,
                quantityG: e.quantityG,
                calories: e.calories,
              }))}
              onAdd={() =>
                navigation.navigate('FoodSearch', {
                  mealType: type,
                  date: dateKey,
                })
              }
              onDeleteEntry={(id) => {
                void deleteMealEntry(id);
              }}
            />
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40 },
  dateNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  dateLabel: { fontSize: 16, fontWeight: '700' },
  ringCard: { alignItems: 'center' },
  ringValue: { fontSize: 32, fontWeight: '800' },
  macros: { alignSelf: 'stretch', marginTop: 20 },
});
