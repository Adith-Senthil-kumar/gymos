import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useHeaderHeight } from '@react-navigation/elements';
import {
  useNavigation,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Text, TextInput } from 'react-native-paper';
import { Card, GradientButton } from '@/components/ui';
import { GRADIENTS } from '@/constants/colors';
import { getFoodItemById, saveFoodItem, updateFoodItem } from '@/db/queries';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { DietStackParamList } from '@/types/navigation';
import { notifyDbError } from '@/utils/dbSafe';
import { trimNumber } from '@/utils/format';
import { MACRO_COLORS } from '@/utils/nutrition';

type Nav = StackNavigationProp<DietStackParamList, 'CustomFood'>;
type Rt = RouteProp<DietStackParamList, 'CustomFood'>;

const num = (s: string): number => {
  const v = parseFloat(s.replace(',', '.'));
  return Number.isFinite(v) ? Math.max(0, v) : 0;
};

export default function CustomFoodScreen() {
  const t = useAppTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<Rt>();
  const headerHeight = useHeaderHeight();
  const mealType = route.params?.mealType;
  const date = route.params?.date;
  const foodItemId = route.params?.foodItemId;
  const barcode = route.params?.barcode;

  const [cName, setCName] = useState('');
  const [cBrand, setCBrand] = useState('');
  const [cServing, setCServing] = useState('100');
  const [cKcal, setCKcal] = useState('');
  const [cProtein, setCProtein] = useState('');
  const [cCarbs, setCCarbs] = useState('');
  const [cFat, setCFat] = useState('');

  useEffect(() => {
    if (foodItemId == null) return;
    navigation.setOptions({ title: 'Edit Food' });
    let active = true;
    getFoodItemById(foodItemId)
      .then((f) => {
        if (!active || !f) return;
        // Stored per 100 g, entered per serving.
        const perServing = (v: number) => trimNumber((v * f.servingSizeG) / 100);
        setCName(f.name);
        setCBrand(f.brand ?? '');
        setCServing(trimNumber(f.servingSizeG));
        setCKcal(perServing(f.calories));
        setCProtein(perServing(f.proteinG));
        setCCarbs(perServing(f.carbsG));
        setCFat(perServing(f.fatG));
      })
      .catch(notifyDbError);
    return () => {
      active = false;
    };
  }, [foodItemId, navigation]);

  const saveCustomFood = async () => {
    const name = cName.trim();
    if (!name) return;
    const serving = num(cServing) || 100;
    const factor = serving > 0 ? 100 / serving : 1; // entered per-serving -> per 100g
    const values = {
      name,
      brand: cBrand.trim() || null,
      servingSizeG: serving,
      calories: num(cKcal) * factor,
      proteinG: num(cProtein) * factor,
      carbsG: num(cCarbs) * factor,
      fatG: num(cFat) * factor,
    };
    try {
      if (foodItemId != null) {
        await updateFoodItem(foodItemId, values);
        navigation.goBack();
        return;
      }
      const saved = await saveFoodItem({
        ...values,
        barcode: barcode ?? null,
        fiberG: 0,
        sugarG: 0,
        isCustom: true,
      });
      navigation.replace('FoodDetail', { foodItemId: saved.id, mealType, date });
    } catch (e) {
      notifyDbError(e);
    }
  };

  const macroFields: {
    label: string;
    value: string;
    set: (s: string) => void;
    color: string;
  }[] = [
    { label: 'Calories', value: cKcal, set: setCKcal, color: t.colors.primary },
    { label: 'Protein (g)', value: cProtein, set: setCProtein, color: MACRO_COLORS.protein },
    { label: 'Carbs (g)', value: cCarbs, set: setCCarbs, color: MACRO_COLORS.carbs },
    { label: 'Fat (g)', value: cFat, set: setCFat, color: MACRO_COLORS.fat },
  ];

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: t.colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={headerHeight}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Live preview */}
        <Card
          gradient={t.scheme === 'light' ? GRADIENTS.heroLight : GRADIENTS.heroDark}
          style={styles.preview}
        >
          <View style={[styles.previewIcon, { backgroundColor: `${t.colors.primary}22` }]}>
            <MaterialCommunityIcons name="food-apple" size={22} color={t.colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.previewName, { color: t.colors.text }]} numberOfLines={1}>
              {cName.trim() || 'New food'}
            </Text>
            <Text style={{ color: t.colors.textMuted, fontSize: 12 }}>
              {Math.round(num(cKcal))} kcal · {num(cServing) || 100}g serving
            </Text>
          </View>
        </Card>

        <Text style={[styles.section, { color: t.colors.textSecondary }]}>
          Details
        </Text>
        <TextInput
          mode="outlined"
          label="Name"
          value={cName}
          onChangeText={setCName}
          autoFocus={foodItemId == null}
        />
        <TextInput
          mode="outlined"
          label="Brand (optional)"
          value={cBrand}
          onChangeText={setCBrand}
          style={styles.field}
        />
        <TextInput
          mode="outlined"
          label="Serving size (grams)"
          value={cServing}
          onChangeText={setCServing}
          keyboardType="decimal-pad"
          style={styles.field}
        />

        <Text style={[styles.section, { color: t.colors.textSecondary }]}>
          Nutrition per serving
        </Text>
        <View style={styles.grid}>
          {macroFields.map((m) => (
            <TextInput
              key={m.label}
              mode="outlined"
              label={m.label}
              value={m.value}
              onChangeText={m.set}
              keyboardType="decimal-pad"
              outlineColor={`${m.color}55`}
              activeOutlineColor={m.color}
              style={styles.gridField}
            />
          ))}
        </View>

        {barcode ? (
          <Text style={[styles.hint, { color: t.colors.textMuted }]}>
            Saved with barcode {barcode}, so the next scan finds it.
          </Text>
        ) : null}
        {foodItemId != null ? (
          <Text style={[styles.hint, { color: t.colors.textMuted }]}>
            Meals you already logged keep their numbers.
          </Text>
        ) : null}

        <GradientButton
          label={foodItemId != null ? 'Save Changes' : 'Create Food'}
          icon="check"
          style={{ marginTop: 26 }}
          disabled={!cName.trim()}
          onPress={saveCustomFood}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 60 },
  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  previewIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewName: { fontSize: 16, fontWeight: '800' },
  section: { fontSize: 13, fontWeight: '700', marginTop: 22, marginBottom: 10 },
  field: { marginTop: 10 },
  hint: { fontSize: 12, marginTop: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  gridField: { flexBasis: '47%', flexGrow: 1 },
});
