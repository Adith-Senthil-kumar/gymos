import {
  useNavigation,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import { desc, eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useEffect, useLayoutEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Searchbar, Text } from 'react-native-paper';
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

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Button
          mode="text"
          icon="plus"
          compact
          textColor={t.colors.primary}
          onPress={() => navigation.navigate('CustomFood', { mealType, date })}
        >
          Custom
        </Button>
      ),
    });
  }, [navigation, t.colors.primary, mealType, date]);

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
                No results from Open Food Facts. Try the barcode scanner or the
                "Custom" button to add your own.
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
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  searchWrap: { padding: 16, paddingBottom: 4 },
  content: { padding: 16, paddingTop: 8, paddingBottom: 40 },
  section: { fontSize: 16, fontWeight: '800', marginTop: 12, marginBottom: 8 },
  muted: { textAlign: 'center', marginTop: 24, fontSize: 13, lineHeight: 20 },
});
