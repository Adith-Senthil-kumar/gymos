import { MaterialCommunityIcons } from '@expo/vector-icons';
import { desc, eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import {
  Button,
  IconButton,
  Modal,
  Portal,
  Searchbar,
  Text,
} from 'react-native-paper';
import { Card, EmptyState } from '@/components/ui';
import { MEAL_LABELS, MEAL_ORDER } from '@/constants/meals';
import { db } from '@/db/client';
import {
  addTemplateToDay,
  createMealTemplate,
  deleteMealTemplate,
} from '@/db/queries';
import { safeWrite } from '@/utils/dbSafe';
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
    db.select().from(foodItems).orderBy(desc(foodItems.createdAt)),
  );

  const [createVisible, setCreateVisible] = useState(false);
  const [name, setName] = useState('');
  const [items, setItems] = useState<DraftItem[]>([]);
  const [foodQuery, setFoodQuery] = useState('');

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

  const handleCreate = async () => {
    if (!name.trim() || items.length === 0) return;
    await createMealTemplate(
      name.trim(),
      items.map((i) => ({ foodItemId: i.foodItemId, quantityG: i.quantityG })),
    );
    resetCreate();
  };

  const handleQuickAdd = async (mealType: MealType) => {
    if (quickAddFor == null) return;
    await addTemplateToDay(quickAddFor, todayKey(), mealType);
    setQuickAddFor(null);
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
                      {Math.round(f)} · {tpl.entries.length} items
                    </Text>
                  </View>
                  <IconButton
                    icon="trash-can-outline"
                    size={20}
                    iconColor={t.colors.textMuted}
                    onPress={() => {
                      safeWrite(deleteMealTemplate(tpl.id));
                    }}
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
          <Button mode="contained" icon="plus" onPress={() => setCreateVisible(true)}>
            New Template
          </Button>
        </View>
      ) : null}

      {/* Create template modal */}
      <Portal>
        <Modal
          visible={createVisible}
          onDismiss={resetCreate}
          contentContainerStyle={[
            styles.modal,
            { backgroundColor: t.colors.surface, borderRadius: t.radius.lg },
          ]}
        >
          <Text variant="titleLarge" style={{ color: t.colors.text, fontWeight: '800' }}>
            New Template
          </Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Template name (e.g. Protein Shake)"
            placeholderTextColor={t.colors.textMuted}
            style={[
              styles.nameInput,
              { color: t.colors.text, backgroundColor: t.colors.surfaceVariant, borderColor: t.colors.border },
            ]}
          />

          {items.map((it, idx) => (
            <View key={`${it.foodItemId}-${idx}`} style={styles.draftRow}>
              <Text style={{ color: t.colors.text, flex: 1 }} numberOfLines={1}>
                {it.name}
              </Text>
              <TextInput
                value={String(it.quantityG)}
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
                onPress={() => setItems((arr) => arr.filter((_, i) => i !== idx))}
              />
            </View>
          ))}

          <Searchbar
            placeholder="Add a food…"
            value={foodQuery}
            onChangeText={setFoodQuery}
            style={{ backgroundColor: t.colors.surfaceVariant, marginTop: 8 }}
            inputStyle={{ color: t.colors.text }}
          />
          <ScrollView style={{ maxHeight: 160 }} keyboardShouldPersistTaps="handled">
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
                <Text style={{ color: t.colors.text }} numberOfLines={1}>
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
          </ScrollView>

          <View style={styles.modalActions}>
            <Button onPress={resetCreate}>Cancel</Button>
            <Button
              mode="contained"
              disabled={!name.trim() || items.length === 0}
              onPress={handleCreate}
            >
              Save
            </Button>
          </View>
        </Modal>
      </Portal>

      {/* Quick-add meal picker */}
      <Portal>
        <Modal
          visible={quickAddFor !== null}
          onDismiss={() => setQuickAddFor(null)}
          contentContainerStyle={[
            styles.modal,
            { backgroundColor: t.colors.surface, borderRadius: t.radius.lg },
          ]}
        >
          <Text variant="titleMedium" style={{ color: t.colors.text, fontWeight: '700', marginBottom: 12 }}>
            Add to which meal (today)?
          </Text>
          <View style={styles.mealChips}>
            {MEAL_ORDER.map((m) => (
              <Pressable
                key={m}
                onPress={() => handleQuickAdd(m)}
                style={[
                  styles.mealChip,
                  { backgroundColor: t.colors.surfaceVariant, borderColor: t.colors.border },
                ]}
              >
                <Text style={{ color: t.colors.text, fontWeight: '600' }}>
                  {MEAL_LABELS[m]}
                </Text>
              </Pressable>
            ))}
          </View>
        </Modal>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 24 },
  tpl: { marginBottom: 12 },
  tplHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  bottomBar: { padding: 16, borderTopWidth: 1 },
  modal: { margin: 20, padding: 20, maxHeight: '85%' },
  nameInput: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginTop: 16,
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
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 16,
  },
  mealChips: { gap: 8 },
  mealChip: { padding: 14, borderRadius: 12, borderWidth: 1 },
});
