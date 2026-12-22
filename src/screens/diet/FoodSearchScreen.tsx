import {
  useFocusEffect,
  useNavigation,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Searchbar, Text } from 'react-native-paper';
import { FoodCard } from '@/components/diet/FoodCard';
import { searchCommonFoods } from '@/constants/commonFoods';
import { db } from '@/db/client';
import { getRecentFoods, saveFoodItem } from '@/db/queries';
import { foodItems, type FoodItem, type NewFoodItem } from '@/db/schema';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useSettingsStore } from '@/store/settingsStore';
import type { DietStackParamList } from '@/types/navigation';
import { notifyDbError } from '@/utils/dbSafe';
import { searchOpenFoodFacts } from '@/utils/openFoodFacts';
import { searchUsda } from '@/utils/usda';

type Nav = StackNavigationProp<DietStackParamList, 'FoodSearch'>;
type Rt = RouteProp<DietStackParamList, 'FoodSearch'>;

export default function FoodSearchScreen() {
  const t = useAppTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<Rt>();
  const mealType = route.params?.mealType;
  const date = route.params?.date;

  const usdaApiKey = useSettingsStore((s) => s.usdaApiKey);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<NewFoodItem[]>([]);
  const [usda, setUsda] = useState<NewFoodItem[]>([]);
  const [searching, setSearching] = useState(false);

  const [failed, setFailed] = useState(false);
  const [recent, setRecent] = useState<FoodItem[]>([]);

  useFocusEffect(
    useCallback(() => {
      getRecentFoods()
        .then(setRecent)
        .catch(() => undefined);
    }, []),
  );
  const { data: custom } = useLiveQuery(
    db
      .select()
      .from(foodItems)
      .where(and(eq(foodItems.isCustom, true), isNull(foodItems.archivedAt)))
      .orderBy(desc(foodItems.createdAt)),
  );

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setUsda([]);
      setFailed(false);
      setSearching(false);
      return;
    }
    let stale = false;
    setSearching(true);
    const id = setTimeout(async () => {
      const [off, usdaRes] = await Promise.all([
        searchOpenFoodFacts(q),
        searchUsda(q, usdaApiKey),
      ]);
      if (stale) return; // the query changed while this was loading
      setResults(off ?? []);
      setFailed(off === null);
      setUsda(usdaRes);
      setSearching(false);
    }, 450);
    return () => {
      stale = true;
      clearTimeout(id);
    };
  }, [query, usdaApiKey]);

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
    try {
      openLocalFood(await saveFoodItem(item));
    } catch (e) {
      notifyDbError(e);
    }
  };

  const openLocalFood = (food: FoodItem) => {
    navigation.navigate('FoodDetail', {
      foodItemId: food.id,
      mealType,
      date,
    });
  };

  const renderFood = (item: NewFoodItem, key: string) => (
    <FoodCard
      key={key}
      name={item.name}
      brand={item.brand}
      calories={item.calories ?? 0}
      protein={item.proteinG ?? 0}
      carbs={item.carbsG ?? 0}
      fat={item.fatG ?? 0}
      onPress={() => openApiFood(item)}
    />
  );

  const commonMatches = useMemo(() => searchCommonFoods(query), [query]);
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
          traileringIconAccessibilityLabel="Scan a barcode"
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
            {commonMatches.length > 0 ? (
              <>
                <Text style={[styles.section, { color: t.colors.text }]}>
                  Common foods
                </Text>
                {commonMatches.map((item) => renderFood(item, `cf-${item.barcode}`))}
              </>
            ) : null}

            {searching ? (
              <ActivityIndicator
                color={t.colors.primary}
                style={{ marginTop: 24 }}
              />
            ) : (
              <>
                {usda.length > 0 ? (
                  <>
                    <Text style={[styles.section, { color: t.colors.text }]}>
                      Generic foods
                    </Text>
                    {usda.map((item, i) => renderFood(item, `u-${item.barcode}-${i}`))}
                  </>
                ) : null}
                {results.length > 0 ? (
                  <>
                    <Text style={[styles.section, { color: t.colors.text }]}>
                      Branded products
                    </Text>
                    {results.map((item, i) =>
                      renderFood(item, `${item.barcode ?? item.name}-${i}`),
                    )}
                  </>
                ) : null}
                {failed ? (
                  <Text style={[styles.muted, { color: t.colors.textMuted }]}>
                    Couldn't reach the online food database. Check your
                    connection, or use "Custom" to add your own food.
                  </Text>
                ) : null}
                {!failed &&
                usda.length === 0 &&
                results.length === 0 &&
                commonMatches.length === 0 ? (
                  <Text style={[styles.muted, { color: t.colors.textMuted }]}>
                    No results. Try the barcode scanner, or use "Custom" to add
                    your own food.
                  </Text>
                ) : null}
              </>
            )}
          </>
        ) : (
          <>
            {custom.length > 0 ? (
              <>
                <Text style={[styles.section, { color: t.colors.text }]}>
                  My foods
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
              Recent foods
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
