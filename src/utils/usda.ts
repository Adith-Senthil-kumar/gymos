import type { NewFoodItem } from '@/db/schema';

const SEARCH_URL = 'https://api.nal.usda.gov/fdc/v1/foods/search';
const TIMEOUT_MS = 10000;
// Generic / whole foods (not barcoded branded products — OFF covers those).
const DATA_TYPES = 'Foundation,SR Legacy,Survey (FNDDS)';

interface UsdaNutrient {
  nutrientNumber?: string;
  value?: number;
}
interface UsdaFood {
  fdcId: number;
  description?: string;
  dataType?: string;
  foodNutrients?: UsdaNutrient[];
}

async function timedFetch(url: string, attempt = 0): Promise<Response | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    return res;
  } catch {
    clearTimeout(timer);
    if (attempt < 1) return timedFetch(url, attempt + 1);
    return null;
  }
}

/** First matching nutrient value (per 100 g for generic FDC foods). */
function nutrient(food: UsdaFood, codes: string[]): number {
  for (const n of food.foodNutrients ?? []) {
    if (n.nutrientNumber && codes.includes(n.nutrientNumber)) {
      return typeof n.value === 'number' ? Math.round(n.value * 10) / 10 : 0;
    }
  }
  return 0;
}

function mapUsdaFood(food: UsdaFood): NewFoodItem | null {
  const name = (food.description ?? '').trim();
  if (!name) return null;
  return {
    name,
    brand: 'USDA',
    barcode: `usda:${food.fdcId}`,
    servingSizeG: 100,
    calories: nutrient(food, ['208']),
    proteinG: nutrient(food, ['203']),
    carbsG: nutrient(food, ['205']),
    fatG: nutrient(food, ['204']),
    fiberG: nutrient(food, ['291']),
    sugarG: nutrient(food, ['269', '2000']),
    isCustom: false,
  };
}

/**
 * Search USDA FoodData Central for generic / whole foods. Values are per 100 g.
 * Returns [] on any failure (offline, bad key, rate-limited).
 */
export async function searchUsda(
  query: string,
  apiKey: string,
): Promise<NewFoodItem[]> {
  const q = query.trim();
  if (!q || !apiKey) return [];
  try {
    const url =
      `${SEARCH_URL}?api_key=${encodeURIComponent(apiKey)}` +
      `&query=${encodeURIComponent(q)}` +
      `&dataType=${encodeURIComponent(DATA_TYPES)}` +
      `&pageSize=20`;
    const res = await timedFetch(url);
    if (!res || !res.ok) return [];
    const json = (await res.json()) as { foods?: UsdaFood[] };
    const out: NewFoodItem[] = [];
    for (const food of json.foods ?? []) {
      const item = mapUsdaFood(food);
      if (item && (item.calories ?? 0) > 0) out.push(item);
    }
    return out;
  } catch {
    return [];
  }
}
