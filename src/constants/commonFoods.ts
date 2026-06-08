import type { NewFoodItem } from '@/db/schema';

/**
 * A built-in library of generic whole / homemade foods that barcode databases
 * (Open Food Facts) cover poorly — boiled egg, chicken, rice, dal, etc.
 * All macro values are per 100 g; `serving` is a sensible default portion (g).
 * Works fully offline.
 */
interface CommonFoodDef {
  name: string;
  kcal: number;
  p: number;
  c: number;
  f: number;
  serving: number;
  fiber?: number;
  sugar?: number;
}

const DEFS: CommonFoodDef[] = [
  // Eggs & dairy
  { name: 'Boiled Egg', kcal: 155, p: 13, c: 1.1, f: 11, serving: 50 },
  { name: 'Egg White', kcal: 52, p: 11, c: 0.7, f: 0.2, serving: 33 },
  { name: 'Whole Milk', kcal: 61, p: 3.2, c: 4.8, f: 3.3, serving: 245, sugar: 5 },
  { name: 'Skim Milk', kcal: 34, p: 3.4, c: 5, f: 0.1, serving: 245, sugar: 5 },
  { name: 'Curd / Plain Yogurt', kcal: 61, p: 3.5, c: 4.7, f: 3.3, serving: 150 },
  { name: 'Greek Yogurt', kcal: 59, p: 10, c: 3.6, f: 0.4, serving: 150 },
  { name: 'Paneer', kcal: 265, p: 18, c: 1.2, f: 21, serving: 50 },
  { name: 'Cottage Cheese', kcal: 98, p: 11, c: 3.4, f: 4.3, serving: 100 },
  { name: 'Cheddar Cheese', kcal: 402, p: 25, c: 1.3, f: 33, serving: 30 },

  // Meat, fish & protein
  { name: 'Chicken Breast (cooked)', kcal: 165, p: 31, c: 0, f: 3.6, serving: 120 },
  { name: 'Chicken Thigh (cooked)', kcal: 209, p: 26, c: 0, f: 11, serving: 100 },
  { name: 'Goat / Mutton (cooked)', kcal: 143, p: 27, c: 0, f: 3, serving: 100 },
  { name: 'White Fish (cooked)', kcal: 136, p: 26, c: 0, f: 3, serving: 100 },
  { name: 'Salmon (cooked)', kcal: 206, p: 22, c: 0, f: 13, serving: 100 },
  { name: 'Prawns (cooked)', kcal: 99, p: 24, c: 0.2, f: 0.3, serving: 100 },
  { name: 'Tofu', kcal: 76, p: 8, c: 1.9, f: 4.8, serving: 100 },
  { name: 'Soya Chunks (dry)', kcal: 345, p: 52, c: 33, f: 0.5, serving: 30 },
  { name: 'Whey Protein (powder)', kcal: 370, p: 80, c: 8, f: 6, serving: 30 },

  // Grains & staples
  { name: 'White Rice (cooked)', kcal: 130, p: 2.7, c: 28, f: 0.3, serving: 150 },
  { name: 'Brown Rice (cooked)', kcal: 123, p: 2.7, c: 26, f: 1, serving: 150 },
  { name: 'Roti / Chapati', kcal: 297, p: 9, c: 46, f: 7, serving: 35, fiber: 5 },
  { name: 'Whole Wheat Bread', kcal: 247, p: 13, c: 41, f: 3.4, serving: 30, fiber: 6 },
  { name: 'White Bread', kcal: 265, p: 9, c: 49, f: 3.2, serving: 30 },
  { name: 'Oats (dry)', kcal: 389, p: 17, c: 66, f: 7, serving: 40, fiber: 10 },
  { name: 'Idli', kcal: 130, p: 3, c: 25, f: 0.4, serving: 40 },
  { name: 'Dosa (plain)', kcal: 168, p: 4, c: 30, f: 3, serving: 80 },
  { name: 'Poha (cooked)', kcal: 130, p: 2.5, c: 27, f: 1.5, serving: 150 },
  { name: 'Pasta (cooked)', kcal: 131, p: 5, c: 25, f: 1.1, serving: 150 },
  { name: 'Quinoa (cooked)', kcal: 120, p: 4.4, c: 21, f: 1.9, serving: 150 },
  { name: 'Potato (boiled)', kcal: 87, p: 1.9, c: 20, f: 0.1, serving: 150 },
  { name: 'Sweet Potato (boiled)', kcal: 76, p: 1.4, c: 17.7, f: 0.1, serving: 150 },

  // Legumes
  { name: 'Dal (cooked)', kcal: 120, p: 7, c: 18, f: 2, serving: 150 },
  { name: 'Chickpeas (cooked)', kcal: 164, p: 9, c: 27, f: 2.6, serving: 100, fiber: 8 },
  { name: 'Rajma / Kidney Beans (cooked)', kcal: 127, p: 9, c: 23, f: 0.5, serving: 100 },
  { name: 'Black Beans (cooked)', kcal: 132, p: 9, c: 24, f: 0.5, serving: 100 },

  // Fruit & veg
  { name: 'Banana', kcal: 89, p: 1.1, c: 23, f: 0.3, serving: 120, fiber: 2.6, sugar: 12 },
  { name: 'Apple', kcal: 52, p: 0.3, c: 14, f: 0.2, serving: 180, fiber: 2.4, sugar: 10 },
  { name: 'Orange', kcal: 47, p: 0.9, c: 12, f: 0.1, serving: 130, sugar: 9 },
  { name: 'Mango', kcal: 60, p: 0.8, c: 15, f: 0.4, serving: 200, sugar: 14 },
  { name: 'Avocado', kcal: 160, p: 2, c: 9, f: 15, serving: 100, fiber: 7 },
  { name: 'Spinach', kcal: 23, p: 2.9, c: 3.6, f: 0.4, serving: 100, fiber: 2.2 },
  { name: 'Broccoli (cooked)', kcal: 35, p: 2.4, c: 7, f: 0.4, serving: 100, fiber: 3.3 },
  { name: 'Tomato', kcal: 18, p: 0.9, c: 3.9, f: 0.2, serving: 100 },
  { name: 'Carrot', kcal: 41, p: 0.9, c: 10, f: 0.2, serving: 100, fiber: 2.8 },

  // Nuts & fats
  { name: 'Almonds', kcal: 579, p: 21, c: 22, f: 49, serving: 28, fiber: 12 },
  { name: 'Peanuts', kcal: 567, p: 26, c: 16, f: 49, serving: 28 },
  { name: 'Peanut Butter', kcal: 588, p: 25, c: 20, f: 50, serving: 32 },
  { name: 'Cashews', kcal: 553, p: 18, c: 30, f: 44, serving: 28 },
  { name: 'Walnuts', kcal: 654, p: 15, c: 14, f: 65, serving: 28 },
  { name: 'Olive Oil', kcal: 884, p: 0, c: 0, f: 100, serving: 14 },
  { name: 'Ghee', kcal: 900, p: 0, c: 0, f: 100, serving: 14 },
  { name: 'Butter', kcal: 717, p: 0.9, c: 0.1, f: 81, serving: 14 },
  { name: 'Honey', kcal: 304, p: 0.3, c: 82, f: 0, serving: 21, sugar: 82 },
];

export const COMMON_FOODS: NewFoodItem[] = DEFS.map((d) => ({
  name: d.name,
  brand: 'Common food',
  barcode: `gymos:${d.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
  servingSizeG: d.serving,
  calories: d.kcal,
  proteinG: d.p,
  carbsG: d.c,
  fatG: d.f,
  fiberG: d.fiber ?? 0,
  sugarG: d.sugar ?? 0,
  isCustom: false,
}));

/** Offline substring search over the built-in common foods. */
export function searchCommonFoods(query: string): NewFoodItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return COMMON_FOODS.filter((f) => f.name.toLowerCase().includes(q)).slice(0, 12);
}
