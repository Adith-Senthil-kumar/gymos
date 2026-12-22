import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import { format } from 'date-fns';
import { and, eq, isNull } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { IconButton, Portal, Snackbar, Text, TextInput } from 'react-native-paper';
import {
  Card,
  GradientButton,
  SheetModal,
  UndoSnackbar,
  useUndoableDelete,
} from '@/components/ui';
import { CopyDaySheet } from '@/components/diet/CopyDaySheet';
import { MacroBar } from '@/components/diet/MacroBar';
import { MacroRing } from '@/components/diet/MacroRing';
import { MealSection } from '@/components/diet/MealSection';
import { WaterTracker } from '@/components/diet/WaterTracker';
import { MEAL_ICONS, MEAL_LABELS, MEAL_ORDER } from '@/constants/meals';
import { DIET_PHASES } from '@/constants/dietPhases';
import { db } from '@/db/client';
import {
  addWaterEntry,
  copyDayEntries,
  deleteMealEntries,
  purgeMealEntry,
  purgeWaterEntry,
  restoreMealEntries,
  restoreMealEntry,
  restoreWaterEntry,
  softDeleteMealEntry,
  softDeleteWaterEntry,
  updateMealEntryQuantity,
  type CopyDayResult,
} from '@/db/queries';
import { notifyDbError, safeWrite } from '@/utils/dbSafe';
import {
  foodItems,
  mealEntries,
  meals as mealsTable,
  waterEntries,
} from '@/db/schema';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useSettingsStore } from '@/store/settingsStore';
import type { DietStackParamList } from '@/types/navigation';
import { trimNumber } from '@/utils/format';
import { isSameDay, parseDateKey, toDateKey } from '@/utils/date';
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
  const dietPhase = useSettingsStore((s) => s.dietPhase);

  const [date, setDate] = useState(new Date());
  const [copyVisible, setCopyVisible] = useState(false);
  const [copyToast, setCopyToast] = useState<{
    message: string;
    undoIds: number[];
    replacedIds: number[];
  } | null>(null);
  const [editId, setEditId] = useState<number | null>(null);
  const [editAmount, setEditAmount] = useState('');
  const undo = useUndoableDelete();
  const dir = useRef(1);
  const dateKey = toDateKey(date);
  const isToday = isSameDay(date, new Date());

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <View style={styles.headerActions}>
          <IconButton
            icon="silverware-fork-knife"
            size={22}
            iconColor={t.colors.primary}
            accessibilityLabel="Meal templates"
            onPress={() => navigation.navigate('MealPlanner')}
          />
          <IconButton
            icon="chart-bar"
            size={22}
            iconColor={t.colors.primary}
            accessibilityLabel="Nutrition history"
            onPress={() => navigation.navigate('NutritionHistory')}
          />
        </View>
      ),
    });
  }, [navigation, t.colors.primary]);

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
        and(
          eq(mealsTable.date, dateKey),
          eq(mealsTable.isTemplate, false),
          isNull(mealEntries.deletedAt),
        ),
      )
      .orderBy(mealEntries.id),
    [dateKey],
  );

  const { data: waterRows } = useLiveQuery(
    db
      .select({ id: waterEntries.id, amount: waterEntries.amountMl })
      .from(waterEntries)
      .where(and(eq(waterEntries.date, dateKey), isNull(waterEntries.deletedAt)))
      .orderBy(waterEntries.id),
    [dateKey],
  );

  const waterMl = useMemo(
    () => waterRows.reduce((sum, r) => sum + r.amount, 0),
    [waterRows],
  );
  const lastWater =
    waterRows.length > 0 ? waterRows[waterRows.length - 1] : null;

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
  const phase = DIET_PHASES[dietPhase];

  const entriesByType = useMemo(() => {
    const map = new Map<string, typeof entryRows>();
    for (const r of entryRows) {
      const arr = map.get(r.mealType);
      if (arr) arr.push(r);
      else map.set(r.mealType, [r]);
    }
    return map;
  }, [entryRows]);

  const handleConfirmCopy = async (
    sourceKey: string,
    mode: 'add' | 'replace',
  ) => {
    setCopyVisible(false);
    let res: CopyDayResult;
    try {
      res = await copyDayEntries(sourceKey, dateKey, mode);
    } catch (e) {
      notifyDbError(e);
      return;
    }
    if (res.copiedCount === 0) {
      setCopyToast({
        message: 'No food logged on that day',
        undoIds: [],
        replacedIds: [],
      });
      return;
    }
    setCopyToast({
      message: `Copied ${res.copiedCount} item${
        res.copiedCount === 1 ? '' : 's'
      } from ${format(parseDateKey(sourceKey), 'd MMM')}`,
      undoIds: res.createdEntryIds,
      // Not undone? The launch clean-up removes them for good.
      replacedIds: res.replacedEntryIds,
    });
  };

  const handleUndoCopy = () => {
    if (copyToast && copyToast.undoIds.length > 0) {
      const { undoIds, replacedIds } = copyToast;
      safeWrite(
        deleteMealEntries(undoIds).then(() => restoreMealEntries(replacedIds)),
      );
    }
    setCopyToast(null);
  };

  const editing = entryRows.find((r) => r.entryId === editId) ?? null;
  const editGrams = parseFloat(editAmount.replace(',', '.')) || 0;

  const openEdit = (id: number) => {
    const entry = entryRows.find((r) => r.entryId === id);
    if (!entry) return;
    setEditAmount(trimNumber(entry.quantityG));
    setEditId(id);
  };

  const confirmEdit = () => {
    if (!editing || editGrams <= 0) return;
    safeWrite(
      updateMealEntryQuantity({ ...editing, id: editing.entryId }, editGrams),
    );
    setEditId(null);
  };

  const handleDeleteFood = (id: number) => {
    const name = entryRows.find((r) => r.entryId === id)?.foodName ?? 'food';
    safeWrite(softDeleteMealEntry(id));
    undo.trigger({
      label: name,
      onUndo: () => safeWrite(restoreMealEntry(id)),
      onExpire: () => safeWrite(purgeMealEntry(id)),
    });
  };

  const handleRemoveWater = (id: number, amountMl: number) => {
    safeWrite(softDeleteWaterEntry(id));
    undo.trigger({
      label: `water (${amountMl} ml)`,
      onUndo: () => safeWrite(restoreWaterEntry(id)),
      onExpire: () => safeWrite(purgeWaterEntry(id)),
    });
  };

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
              <View style={styles.copySpacer} />
              <View style={styles.dateNav}>
                <Pressable
                  onPress={goPrev}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel="Previous day"
                >
                  <MaterialCommunityIcons
                    name="chevron-left"
                    size={24}
                    color={t.colors.textSecondary}
                  />
                </Pressable>
                <Text style={[styles.dateLabel, { color: t.colors.text }]}>
                  {isToday ? 'Today' : format(date, 'EEE')} · {format(date, 'd MMM')}
                </Text>
                <Pressable
                  onPress={goNext}
                  hitSlop={10}
                  disabled={isToday}
                  accessibilityRole="button"
                  accessibilityLabel="Next day"
                >
                  <MaterialCommunityIcons
                    name="chevron-right"
                    size={24}
                    color={isToday ? t.colors.border : t.colors.textSecondary}
                  />
                </Pressable>
              </View>
              <Pressable
                onPress={() => setCopyVisible(true)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Copy food from another day"
                style={styles.copyBtn}
              >
                <MaterialCommunityIcons
                  name="content-copy"
                  size={20}
                  color={t.colors.textSecondary}
                />
              </Pressable>
            </View>

            <Animated.View style={[styles.statsRow, cardAnim]}>
              <View style={styles.ringCol}>
                <View
                  style={[
                    styles.phaseBadge,
                    {
                      backgroundColor: `${phase.color}22`,
                      borderColor: `${phase.color}55`,
                    },
                  ]}
                >
                  <MaterialCommunityIcons
                    name={phase.icon}
                    size={11}
                    color={phase.color}
                  />
                  <Text
                    style={{
                      color: phase.color,
                      fontSize: 10,
                      fontWeight: '800',
                      letterSpacing: 0.3,
                    }}
                  >
                    {phase.label}
                  </Text>
                </View>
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
              </View>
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
            safeWrite(addWaterEntry(dateKey, ml));
          }}
          onRemoveLast={
            lastWater
              ? () => handleRemoveWater(lastWater.id, lastWater.amount)
              : undefined
          }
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
              onEditEntry={openEdit}
              onDeleteEntry={handleDeleteFood}
            />
          );
        })}
      </View>

      <SheetModal
        visible={editing !== null}
        onDismiss={() => setEditId(null)}
        title={editing?.foodName ?? 'Edit amount'}
        subtitle={
          editing && editing.quantityG > 0
            ? `${Math.round((editing.calories * editGrams) / editing.quantityG)} kcal`
            : undefined
        }
      >
        <TextInput
          mode="outlined"
          label="Amount (g)"
          value={editAmount}
          onChangeText={setEditAmount}
          keyboardType="decimal-pad"
          selectTextOnFocus
        />
        <GradientButton
          label="Save"
          icon="check"
          style={{ marginTop: 16 }}
          disabled={editGrams <= 0}
          onPress={confirmEdit}
        />
      </SheetModal>

      <CopyDaySheet
        visible={copyVisible}
        onDismiss={() => setCopyVisible(false)}
        currentDateKey={dateKey}
        targetHasEntries={entryRows.length > 0}
        onConfirm={handleConfirmCopy}
      />

      <Portal>
        <Snackbar
          visible={copyToast !== null}
          onDismiss={() => setCopyToast(null)}
          duration={6000}
          action={
            copyToast && copyToast.undoIds.length > 0
              ? { label: 'Undo', onPress: handleUndoCopy }
              : undefined
          }
        >
          {copyToast?.message ?? ''}
        </Snackbar>
      </Portal>

      <UndoSnackbar
        item={undo.item}
        onUndo={undo.undo}
        durationMs={undo.durationMs}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  headerActions: { flexDirection: 'row' },
  content: { padding: 16, paddingBottom: 40 },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  dateNav: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  copyBtn: { width: 28, alignItems: 'flex-end' },
  copySpacer: { width: 28 },
  dateLabel: { fontSize: 15, fontWeight: '700' },
  statsRow: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  ringCol: { alignItems: 'center', gap: 6 },
  phaseBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  ringValue: { fontSize: 22, fontWeight: '800' },
  macros: { flex: 1 },
});
