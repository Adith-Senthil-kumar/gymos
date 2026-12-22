import type { NewFoodItem } from '@/db/schema';
import { mapOpenFoodFactsToSchema, type OffProduct } from './foodMapper';

const USER_AGENT = 'GymOS/1.0 (offline gym & diet tracker)';
const SEARCH_URL = 'https://world.openfoodfacts.org/cgi/search.pl';
const PRODUCT_URL = 'https://world.openfoodfacts.org/api/v2/product';
const FIELDS = 'product_name,brands,nutriments,serving_size,code';
const TIMEOUT_MS = 10000;

/** fetch with a 10s timeout and one automatic retry; null on failure. */
async function timedFetch(url: string, attempt = 0): Promise<Response | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
      signal: controller.signal,
    });
    clearTimeout(timer);
    return res;
  } catch {
    clearTimeout(timer);
    if (attempt < 1) return timedFetch(url, attempt + 1);
    return null;
  }
}

/** Full-text search against Open Food Facts. Null when the lookup failed. */
export async function searchOpenFoodFacts(
  query: string,
): Promise<NewFoodItem[] | null> {
  const q = query.trim();
  if (!q) return [];
  try {
    const url = `${SEARCH_URL}?search_terms=${encodeURIComponent(
      q,
    )}&json=1&page_size=25&fields=${FIELDS}`;
    const res = await timedFetch(url);
    if (!res || !res.ok) return null;
    const json = (await res.json()) as { products?: OffProduct[] };
    const mapped: NewFoodItem[] = [];
    for (const product of json.products ?? []) {
      const item = mapOpenFoodFactsToSchema(product);
      if (item && (item.calories ?? 0) > 0) mapped.push(item);
    }
    return mapped;
  } catch {
    return null;
  }
}

/**
 * Look up a single product by barcode. Null when the product isn't known;
 * throws when the lookup itself failed (offline, server error).
 */
export async function fetchOpenFoodFactsByBarcode(
  barcode: string,
): Promise<NewFoodItem | null> {
  const url = `${PRODUCT_URL}/${encodeURIComponent(barcode)}.json?fields=${FIELDS}`;
  const res = await timedFetch(url);
  // An unknown barcode comes back as 404.
  if (res?.status === 404) return null;
  if (!res || !res.ok) throw new Error('Open Food Facts lookup failed');
  const json = (await res.json()) as {
    status?: number;
    product?: OffProduct;
  };
  if (json.status !== 1 || !json.product) return null;
  return mapOpenFoodFactsToSchema({
    ...json.product,
    code: json.product.code ?? barcode,
  });
}
