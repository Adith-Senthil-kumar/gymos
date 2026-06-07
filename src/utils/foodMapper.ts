import type { NewFoodItem } from '@/db/schema';

/** Subset of an Open Food Facts product we consume. */
export interface OffProduct {
  product_name?: string;
  brands?: string;
  code?: string;
  serving_size?: string;
  nutriments?: Record<string, number | string | undefined>;
}

function num(value: unknown): number {
  const n =
    typeof value === 'string'
      ? parseFloat(value)
      : typeof value === 'number'
        ? value
        : NaN;
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

/**
 * Parse a serving size string into grams. Handles "30 g", "250 ml",
 * "0.333 PACKAGE (52 g)" etc. Falls back to 100g when not parseable.
 */
export function parseServingGrams(raw?: string): number {
  if (!raw) return 100;
  const matches = [...raw.matchAll(/([\d.]+)\s*(g|ml)\b/gi)];
  const last = matches[matches.length - 1];
  if (last) {
    const n = parseFloat(last[1] ?? '');
    if (Number.isFinite(n) && n > 0) return n;
  }
  return 100;
}

/**
 * Map an Open Food Facts product to our food_items shape (values per 100g).
 * Returns null when there isn't enough data to be useful (no name).
 */
export function mapOpenFoodFactsToSchema(
  product: OffProduct,
): NewFoodItem | null {
  const name = (product.product_name ?? '').trim();
  if (!name) return null;
  const n = product.nutriments ?? {};
  const brand = (product.brands ?? '').split(',')[0]?.trim() || null;
  return {
    barcode: product.code ?? null,
    name,
    brand,
    servingSizeG: parseServingGrams(product.serving_size),
    calories: num(n['energy-kcal_100g']),
    proteinG: num(n['proteins_100g']),
    carbsG: num(n['carbohydrates_100g']),
    fatG: num(n['fat_100g']),
    fiberG: num(n['fiber_100g']),
    sugarG: num(n['sugars_100g']),
    isCustom: false,
  };
}
