import { MaterialCommunityIcons } from '@expo/vector-icons';
import { desc, eq, isNull } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import {
  Button,
  IconButton,
  Searchbar,
  Snackbar,
  Text,
} from 'react-native-paper';
import {
  Card,
  Chip,
  ConfirmDialog,
  EmptyState,
  GradientButton,
  SheetModal,
} from '@/components/ui';
import { MEAL_ICONS, MEAL_LABELS, MEAL_ORDER } from '@/constants/meals';
import { db } from '@/db/client';
import {
  addTemplateToDay,
  createMealTemplate,
  deleteMealTemplate,
} from '@/db/queries';
import { notifyDbError, safeWrite } from '@/utils/dbSafe';
import { foodItems, meals, type MealType } from '@/db/schema';
import { useAppTheme } from '@/hooks/useAppTheme';
import { todayKey } from '@/utils/date';

interface DraftItem {
  foodItemId: number;
  name: string;
  quantityG: number;
}

export default function MealPlannerScreen() {
  const t = useAppTheme();
  const { data: templates } = useLiveQuery(
    db.query.meals.findMany({
      where: eq(meals.isTemplate, true),
      with: { entries: { with: { foodItem: true } } },
      orderBy: (m, { desc: d }) => [d(m.createdAt)],
    }),
  );
  const { data: allFoods } = useLiveQuery(
    db
      .select()
      .from(foodItems)
      .where(isNull(foodItems.archivedAt))
      .orderBy(desc(foodItems.createdAt)),
  );

  const [createVisible, setCreateVisible] = useState(false);
  const [name, setName] = useState('');
  const [items, setItems] = useState<DraftItem[]>([]);
  const [foodQuery, setFoodQuery] = useState('');

  const [pendingDelete, setPendingDelete] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [quickAddFor, setQuickAddFor] = useState<number | null>(null);

  const foodMatches = useMemo(() => {
    const q = foodQuery.trim().toLowerCase();
    if (!q) return allFoods.slice(0, 8);
    return allFoods.filter((f) => f.name.toLowerCase().includes(q)).slice(0, 12);
  }, [allFoods, foodQuery]);

  const resetCreate = () => {
    setCreateVisible(false);
    setName('');
    setItems([]);
    setFoodQuery('');
  };

  const canCreate =
    name.trim() !== '' &&
    items.length > 0 &&
    items.every((i) => i.quantityG > 0);

  const handleCreate = async () => {
    if (!canCreate) return;
    try {
      await createMealTemplate(
        name.trim(),
        items.map((i) => ({ foodItemId: i.foodItemId, quantityG: i.quantityG })),
      );
      resetCreate();
    } catch (e) {
      notifyDbError(e);
    }
  };

  const handleQuickAdd = async (mealType: MealType) => {
    if (quickAddFor == null) return;
    const id = quickAddFor;
    setQuickAddFor(null);
    try {
      await addTemplateToDay(id, todayKey(), mealType);
      setToast(`Added to today's ${MEAL_LABELS[mealType].toLowerCase()}`);
    } catch (e) {
      notifyDbError(e);
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: t.colors.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        {templates.length === 0 ? (
          <EmptyState
            icon="silverware-fork-knife"
            title="No meal templates"
            message="Save your go-to meals to log them in one tap."
            actionLabel="New Template"
            onAction={() => setCreateVisible(true)}
          />
        ) : (
          templates.map((tpl) => {
            let cal = 0;
            let p = 0;
            let c = 0;
            let f = 0;
            for (const e of tpl.entries) {
              cal += e.calories;
              p += e.proteinG;
              c += e.carbsG;
              f += e.fatG;
            }
            return (
              <Card key={tpl.id} style={styles.tpl}>
                <View style={styles.tplHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: t.colors.text, fontWeight: '700', fontSize: 16 }}>
                      {tpl.name ?? 'Meal'}
                    </Text>
                    <Text style={{ color: t.colors.textMuted, fontSize: 12, marginTop: 2 }}>
                      {Math.round(cal)} kcal · P{Math.round(p)} C{Math.round(c)} F
                      {Math.round(f)} · {tpl.entries.length} item
                      {tpl.entries.length === 1 ? '' : 's'}
                    </Text>
                  </View>
                  <IconButton
                    icon="trash-can-outline"
                    size={20}
                    iconColor={t.colors.textMuted}
                    accessibilityLabel={`Delete ${tpl.name ?? 'template'}`}
                    onPress={() => setPendingDelete(tpl.id)}
                  />
                </View>
                <Button
                  mode="contained-tonal"
                  icon="plus"
                  onPress={() => setQuickAddFor(tpl.id)}
                >
                  Quick Add to Today
                </Button>
              </Card>
            );
          })
        )}
      </ScrollView>

      {templates.length > 0 ? (
        <View style={[styles.bottomBar, { backgroundColor: t.colors.surface, borderTopColor: t.colors.border }]}>
          <GradientButton
            label="New Template"
            icon="plus"
            onPress={() => setCreateVisible(true)}
          />
        </View>
      ) : null}

      <SheetModal
        visible={createVisible}
        onDismiss={resetCreate}
        title="New template"
      >
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Template name (e.g. Protein Shake)"
          placeholderTextColor={t.colors.textMuted}
          style={[
            styles.nameInput,
            {
              color: t.colors.text,
              backgroundColor: t.colors.surfaceVariant,
              borderColor: t.colors.border,
            },
          ]}
        />

        {items.map((it, idx) => (
          <View key={`${it.foodItemId}-${idx}`} style={styles.draftRow}>
            <Text style={{ color: t.colors.text, flex: 1 }} numberOfLines={1}>
              {it.name}
            </Text>
            <TextInput
              value={it.quantityG > 0 ? String(it.quantityG) : ''}
              onChangeText={(text) => {
                const n = parseInt(text.replace(/[^0-9]/g, ''), 10) || 0;
                setItems((arr) =>
                  arr.map((x, i) => (i === idx ? { ...x, quantityG: n } : x)),
                );
              }}
              keyboardType="number-pad"
              style={[
                styles.qtyInput,
                { color: t.colors.text, borderColor: t.colors.border },
              ]}
            />
            <Text style={{ color: t.colors.textMuted }}>g</Text>
            <IconButton
              icon="close"
              size={16}
              accessibilityLabel={`Remove ${it.name}`}
              onPress={() => setItems((arr) => arr.filter((_, i) => i !== idx))}
            />
          </View>
        ))}

        <Searchbar
          placeholder="Add a food…"
          placeholderTextColor={t.colors.textMuted}
          iconColor={t.colors.textSecondary}
          value={foodQuery}
          onChangeText={setFoodQuery}
          style={{ backgroundColor: t.colors.surfaceVariant, marginTop: 12 }}
          inputStyle={{ color: t.colors.text }}
        />
        {foodMatches.map((food) => (
          <Pressable
            key={food.id}
            onPress={() => {
              setItems((arr) => [
                ...arr,
                {
                  foodItemId: food.id,
                  name: food.name,
                  quantityG: food.servingSizeG,
                },
              ]);
              setFoodQuery('');
            }}
            style={styles.foodOption}
          >
            <Text style={{ color: t.colors.text, flex: 1 }} numberOfLines={1}>
              {food.name}
            </Text>
            <MaterialCommunityIcons
              name="plus-circle"
              size={18}
              color={t.colors.primary}
            />
          </Pressable>
        ))}
        {allFoods.length === 0 ? (
          <Text style={{ color: t.colors.textMuted, padding: 8 }}>
            Log or search foods first — they'll appear here.
          </Text>
        ) : null}

        <GradientButton
          label="Save template"
          icon="check"
          style={{ marginTop: 16 }}
          disabled={!canCreate}
          onPress={handleCreate}
        />
      </SheetModal>

      <SheetModal
        visible={quickAddFor !== null}
        onDismiss={() => setQuickAddFor(null)}
        title="Add to today"
        subtitle="Which meal is this?"
      >
        <View style={styles.mealChips}>
          {MEAL_ORDER.map((m) => (
            <Chip
              key={m}
              label={MEAL_LABELS[m]}
              icon={MEAL_ICONS[m]}
              onPress={() => handleQuickAdd(m)}
            />
          ))}
        </View>
      </SheetModal>

      <ConfirmDialog
        visible={pendingDelete !== null}
        destructive
        icon="trash-can-outline"
        title="Delete template?"
        message="Meals you already logged from it stay in your diary."
        confirmLabel="Delete"
        onConfirm={() => {
          if (pendingDelete !== null) safeWrite(deleteMealTemplate(pendingDelete));
          setPendingDelete(null);
        }}
        onDismiss={() => setPendingDelete(null)}
      />
      <Snackbar
        visible={toast !== null}
        onDismiss={() => setToast(null)}
        duration={2500}
      >
        {toast ?? ''}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 24 },
  tpl: { marginBottom: 12 },
  tplHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  bottomBar: { padding: 16, borderTopWidth: 1 },
  nameInput: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    fontSize: 15,
  },
  draftRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  qtyInput: {
    width: 60,
    height: 38,
    borderWidth: 1,
    borderRadius: 8,
    textAlign: 'center',
  },
  foodOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 4,
  },
  mealChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
