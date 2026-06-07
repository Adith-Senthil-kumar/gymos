import {
  useNavigation,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import { desc, eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { Button, FAB, Searchbar, Text, TextInput } from 'react-native-paper';
import { SheetModal } from '@/components/ui';
import { FoodCard } from '@/components/diet/FoodCard';
import { db } from '@/db/client';
import { saveFoodItem } from '@/db/queries';
import { foodItems, type FoodItem, type NewFoodItem } from '@/db/schema';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { DietStackParamList } from '@/types/navigation';
import { searchOpenFoodFacts } from '@/utils/openFoodFacts';

type Nav = StackNavigationProp<DietStackParamList, 'FoodSearch'>;
type Rt = RouteProp<DietStackParamList, 'FoodSearch'>;

export default function FoodSearchScreen() {
  const t = useAppTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<Rt>();
  const mealType = route.params?.mealType;
  const date = route.params?.date;

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<NewFoodItem[]>([]);
  const [searching, setSearching] = useState(false);

  // Custom (homemade) food form
  const [formVisible, setFormVisible] = useState(false);
  const [cName, setCName] = useState('');
  const [cBrand, setCBrand] = useState('');
  const [cServing, setCServing] = useState('100');
  const [cKcal, setCKcal] = useState('');
  const [cProtein, setCProtein] = useState('');
  const [cCarbs, setCCarbs] = useState('');
  const [cFat, setCFat] = useState('');

  const { data: recent } = useLiveQuery(
    db.select().from(foodItems).orderBy(desc(foodItems.createdAt)).limit(10),
  );
  const { data: custom } = useLiveQuery(
    db
      .select()
      .from(foodItems)
      .where(eq(foodItems.isCustom, true))
      .orderBy(desc(foodItems.createdAt)),
  );

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    const id = setTimeout(async () => {
      const found = await searchOpenFoodFacts(q);
      setResults(found);
      setSearching(false);
    }, 450);
    return () => clearTimeout(id);
  }, [query]);

  const openApiFood = async (item: NewFoodItem) => {
    const saved = await saveFoodItem(item);
    navigation.navigate('FoodDetail', {
      foodItemId: saved.id,
      mealType,
      date,
    });
  };

  const openLocalFood = (food: FoodItem) => {
    navigation.navigate('FoodDetail', {
      foodItemId: food.id,
      mealType,
      date,
    });
  };

  const num = (s: string): number => {
    const v = parseFloat(s.replace(',', '.'));
    return Number.isFinite(v) ? Math.max(0, v) : 0;
  };

  const createCustomFood = async () => {
    const name = cName.trim();
    if (!name) return;
    const serving = num(cServing) || 100;
    const factor = serving > 0 ? 100 / serving : 1; // entered per-serving -> per 100g
    const saved = await saveFoodItem({
      name,
      brand: cBrand.trim() || null,
      barcode: null,
      servingSizeG: serving,
      calories: num(cKcal) * factor,
      proteinG: num(cProtein) * factor,
      carbsG: num(cCarbs) * factor,
      fatG: num(cFat) * factor,
      fiberG: 0,
      sugarG: 0,
      isCustom: true,
    });
    setFormVisible(false);
    setCName('');
    setCBrand('');
    setCServing('100');
    setCKcal('');
    setCProtein('');
    setCCarbs('');
    setCFat('');
    navigation.navigate('FoodDetail', { foodItemId: saved.id, mealType, date });
  };

  const showingSearch = query.trim().length >= 2;

  return (
    <View style={[styles.flex, { backgroundColor: t.colors.background }]}>
      <View style={styles.searchWrap}>
        <Searchbar
          placeholder="Search foods…"
          value={query}
          onChangeText={setQuery}
          autoFocus
          traileringIcon="barcode-scan"
          onTraileringIconPress={() =>
            navigation.navigate('BarcodeScanner', { mealType, date })
          }
          style={{ backgroundColor: t.colors.surfaceVariant }}
          inputStyle={{ color: t.colors.text }}
          iconColor={t.colors.textSecondary}
          placeholderTextColor={t.colors.textMuted}
        />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {showingSearch ? (
          <>
            {searching ? (
              <ActivityIndicator
                color={t.colors.primary}
                style={{ marginTop: 24 }}
              />
            ) : results.length === 0 ? (
              <Text style={[styles.muted, { color: t.colors.textMuted }]}>
                No results from Open Food Facts. Try the barcode scanner or
                create a custom food.
              </Text>
            ) : (
              results.map((item, i) => (
                <FoodCard
                  key={`${item.barcode ?? item.name}-${i}`}
                  name={item.name}
                  brand={item.brand}
                  calories={item.calories ?? 0}
                  protein={item.proteinG ?? 0}
                  carbs={item.carbsG ?? 0}
                  fat={item.fatG ?? 0}
                  onPress={() => openApiFood(item)}
                />
              ))
            )}
          </>
        ) : (
          <>
            {custom.length > 0 ? (
              <>
                <Text style={[styles.section, { color: t.colors.text }]}>
                  My Foods
                </Text>
                {custom.map((food) => (
                  <FoodCard
                    key={`c-${food.id}`}
                    name={food.name}
                    brand={food.brand}
                    calories={food.calories}
                    protein={food.proteinG}
                    carbs={food.carbsG}
                    fat={food.fatG}
                    onPress={() => openLocalFood(food)}
                  />
                ))}
              </>
            ) : null}
            <Text style={[styles.section, { color: t.colors.text }]}>
              Recent Foods
            </Text>
            {recent.length === 0 ? (
              <Text style={[styles.muted, { color: t.colors.textMuted }]}>
                Search for a food or scan a barcode to get started.
              </Text>
            ) : (
              recent.map((food) => (
                <FoodCard
                  key={`r-${food.id}`}
                  name={food.name}
                  brand={food.brand}
                  calories={food.calories}
                  protein={food.proteinG}
                  carbs={food.carbsG}
                  fat={food.fatG}
                  onPress={() => openLocalFood(food)}
                />
              ))
            )}
          </>
        )}
      </ScrollView>

      <FAB
        icon="plus"
        label="Custom food"
        style={[styles.fab, { backgroundColor: t.colors.primary }]}
        color={t.colors.onPrimary}
        onPress={() => setFormVisible(true)}
      />

      <SheetModal
        visible={formVisible}
        onDismiss={() => setFormVisible(false)}
        title="Custom Food"
        subtitle="Great for homemade meals — enter the values for one serving."
      >
            <TextInput mode="outlined" label="Name" value={cName} onChangeText={setCName} />
            <TextInput
              mode="outlined"
              label="Brand (optional)"
              value={cBrand}
              onChangeText={setCBrand}
              style={{ marginTop: 10 }}
            />
            <TextInput
              mode="outlined"
              label="Serving size (g)"
              value={cServing}
              onChangeText={setCServing}
              keyboardType="decimal-pad"
              style={{ marginTop: 10 }}
            />
            <View style={styles.macroGrid}>
              <TextInput mode="outlined" label="Calories" value={cKcal} onChangeText={setCKcal} keyboardType="decimal-pad" style={styles.macroField} />
              <TextInput mode="outlined" label="Protein (g)" value={cProtein} onChangeText={setCProtein} keyboardType="decimal-pad" style={styles.macroField} />
              <TextInput mode="outlined" label="Carbs (g)" value={cCarbs} onChangeText={setCCarbs} keyboardType="decimal-pad" style={styles.macroField} />
              <TextInput mode="outlined" label="Fat (g)" value={cFat} onChangeText={setCFat} keyboardType="decimal-pad" style={styles.macroField} />
            </View>
            <View style={styles.formActions}>
              <Button onPress={() => setFormVisible(false)}>Cancel</Button>
              <Button mode="contained" disabled={!cName.trim()} onPress={createCustomFood}>
                Create &amp; Log
              </Button>
            </View>
      </SheetModal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  searchWrap: { padding: 16, paddingBottom: 4 },
  content: { padding: 16, paddingTop: 8, paddingBottom: 100 },
  section: { fontSize: 16, fontWeight: '800', marginTop: 12, marginBottom: 8 },
  muted: { textAlign: 'center', marginTop: 24, fontSize: 13, lineHeight: 20 },
  fab: { position: 'absolute', right: 16, bottom: 16 },
  formModal: { margin: 20, padding: 20, maxHeight: '88%' },
  macroGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 10,
  },
  macroField: { flexBasis: '47%', flexGrow: 1 },
  formActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 16,
  },
});
