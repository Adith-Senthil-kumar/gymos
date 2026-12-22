import {
  and,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  like,
  lte,
  sql,
} from 'drizzle-orm';
import { db } from '@/db/client';
import {
  foodItems,
  mealEntries,
  meals,
  waterEntries,
  type FoodItem,
  type MealEntry,
  type MealType,
  type NewFoodItem,
} from '@/db/schema';

/* ----- Food items --------------------------------------------------------- */

export async function searchFoodItems(query: string): Promise<FoodItem[]> {
  return db
    .select()
    .from(foodItems)
    .where(and(like(foodItems.name, `%${query}%`), isNull(foodItems.archivedAt)))
    .orderBy(desc(foodItems.createdAt))
    .limit(50);
}

/** Foods ordered by when they were last logged (never-logged ones follow). */
export async function getRecentFoods(limit = 10): Promise<FoodItem[]> {
  const rows = await db
    .select({ food: foodItems })
    .from(foodItems)
    .leftJoin(
      mealEntries,
      and(eq(mealEntries.foodItemId, foodItems.id), isNull(mealEntries.deletedAt)),
    )
    .where(isNull(foodItems.archivedAt))
    .groupBy(foodItems.id)
    .orderBy(desc(sql`max(${mealEntries.id})`), desc(foodItems.createdAt))
    .limit(limit);
  return rows.map((r) => r.food);
}

export async function getCustomFoods(): Promise<FoodItem[]> {
  return db
    .select()
    .from(foodItems)
    .where(and(eq(foodItems.isCustom, true), isNull(foodItems.archivedAt)))
    .orderBy(desc(foodItems.createdAt));
}

export async function getFoodByBarcode(
  barcode: string,
): Promise<FoodItem | undefined> {
  const [row] = await db
    .select()
    .from(foodItems)
    .where(and(eq(foodItems.barcode, barcode), isNull(foodItems.archivedAt)))
    .limit(1);
  return row;
}

export async function getFoodItemById(
  id: number,
): Promise<FoodItem | undefined> {
  const [row] = await db
    .select()
    .from(foodItems)
    .where(eq(foodItems.id, id))
    .limit(1);
  return row;
}

/** Insert a food, reusing the existing row when the barcode already exists. */
export async function saveFoodItem(input: NewFoodItem): Promise<FoodItem> {
  if (input.barcode) {
    const existing = await getFoodByBarcode(input.barcode);
    if (existing) return existing;
  }
  const [row] = await db.insert(foodItems).values(input).returning();
  if (!row) throw new Error('Failed to save food item');
  return row;
}

/**
 * Edit one of the user's foods. Meals already logged keep the numbers they were
 * logged with; meal templates follow the food.
 */
export async function updateFoodItem(
  id: number,
  patch: Partial<Omit<NewFoodItem, 'id' | 'createdAt'>>,
): Promise<void> {
  await db.update(foodItems).set(patch).where(eq(foodItems.id, id));
  const food = await getFoodItemById(id);
  if (!food) return;
  const templates = db
    .select({ id: meals.id })
    .from(meals)
    .where(eq(meals.isTemplate, true));
  const scaled = (per100g: number) =>
    sql`${per100g} * ${mealEntries.quantityG} / 100.0`;
  await db
    .update(mealEntries)
    .set({
      calories: scaled(food.calories),
      proteinG: scaled(food.proteinG),
      carbsG: scaled(food.carbsG),
      fatG: scaled(food.fatG),
    })
    .where(
      and(eq(mealEntries.foodItemId, id), inArray(mealEntries.mealId, templates)),
    );
}

/**
 * Take a food out of My Foods and recents. It is archived, not deleted, because
 * deleting would cascade to the meals it was logged in. Its barcode is free
 * again: the next scan looks the product up afresh.
 */
export async function removeCustomFood(id: number): Promise<void> {
  await db
    .update(foodItems)
    .set({ archivedAt: new Date() })
    .where(eq(foodItems.id, id));
}

/* ----- Meals & entries ---------------------------------------------------- */

export async function getOrCreateMeal(
  date: string,
  mealType: MealType,
): Promise<number> {
  const [existing] = await db
    .select({ id: meals.id })
    .from(meals)
    .where(
      and(
        eq(meals.date, date),
        eq(meals.mealType, mealType),
        eq(meals.isTemplate, false),
      ),
    )
    .limit(1);
  if (existing) return existing.id;
  const [row] = await db
    .insert(meals)
    .values({ date, mealType })
    .returning({ id: meals.id });
  if (!row) throw new Error('Failed to create meal');
  return row.id;
}

/** Adds a food to a meal, computing macros from the food's per-100g values. */
export async function addMealEntry(
  mealId: number,
  foodItemId: number,
  quantityG: number,
): Promise<void> {
  const food = await getFoodItemById(foodItemId);
  if (!food) throw new Error('Food not found');
  const factor = quantityG / 100;
  await db.insert(mealEntries).values({
    mealId,
    foodItemId,
    quantityG,
    calories: food.calories * factor,
    proteinG: food.proteinG * factor,
    carbsG: food.carbsG * factor,
    fatG: food.fatG * factor,
  });
}

export async function deleteMealEntry(entryId: number): Promise<void> {
  await db.delete(mealEntries).where(eq(mealEntries.id, entryId));
}

export async function getMealsForDate(date: string) {
  return db.query.meals.findMany({
    where: and(eq(meals.date, date), eq(meals.isTemplate, false)),
    with: {
      entries: {
        where: (e, ops) => ops.isNull(e.deletedAt),
        with: { foodItem: true },
      },
    },
  });
}

/* ----- Copy a day --------------------------------------------------------- */

export interface CopyDayResult {
  /** Ids of the newly inserted meal_entries (so the copy can be undone). */
  createdEntryIds: number[];
  /** Ids of entries soft-deleted by a 'replace' copy (restored on undo). */
  replacedEntryIds: number[];
  copiedCount: number;
}

/**
 * Duplicate every meal_entry from `sourceDate` into `targetDate`, grouped under
 * the same meal type and preserving food + serving size. `mode: 'replace'`
 * soft-deletes the target day's entries first; `'add'` appends to whatever is
 * there. Returns the created and replaced ids so the action can be undone.
 * Does nothing when the source day is empty (never clears a day for no copy).
 */
export async function copyDayEntries(
  sourceDate: string,
  targetDate: string,
  mode: 'add' | 'replace',
): Promise<CopyDayResult> {
  const rows = await db
    .select({
      mealType: meals.mealType,
      foodItemId: mealEntries.foodItemId,
      quantityG: mealEntries.quantityG,
      calories: mealEntries.calories,
      proteinG: mealEntries.proteinG,
      carbsG: mealEntries.carbsG,
      fatG: mealEntries.fatG,
    })
    .from(mealEntries)
    .innerJoin(meals, eq(mealEntries.mealId, meals.id))
    .where(
      and(
        eq(meals.date, sourceDate),
        eq(meals.isTemplate, false),
        isNull(mealEntries.deletedAt),
      ),
    )
    .orderBy(mealEntries.id);

  if (rows.length === 0) {
    return { createdEntryIds: [], replacedEntryIds: [], copiedCount: 0 };
  }

  let replacedEntryIds: number[] = [];
  if (mode === 'replace') {
    const dayMeals = await db
      .select({ id: meals.id })
      .from(meals)
      .where(and(eq(meals.date, targetDate), eq(meals.isTemplate, false)));
    const ids = dayMeals.map((m) => m.id);
    if (ids.length > 0) {
      const replaced = await db
        .update(mealEntries)
        .set({ deletedAt: new Date() })
        .where(
          and(inArray(mealEntries.mealId, ids), isNull(mealEntries.deletedAt)),
        )
        .returning({ id: mealEntries.id });
      replacedEntryIds = replaced.map((e) => e.id);
    }
  }

  const createdEntryIds: number[] = [];
  const mealIdByType = new Map<MealType, number>();
  for (const r of rows) {
    let mealId = mealIdByType.get(r.mealType);
    if (mealId === undefined) {
      mealId = await getOrCreateMeal(targetDate, r.mealType);
      mealIdByType.set(r.mealType, mealId);
    }
    const [created] = await db
      .insert(mealEntries)
      .values({
        mealId,
        foodItemId: r.foodItemId,
        quantityG: r.quantityG,
        calories: r.calories,
        proteinG: r.proteinG,
        carbsG: r.carbsG,
        fatG: r.fatG,
      })
      .returning({ id: mealEntries.id });
    if (created) createdEntryIds.push(created.id);
  }
  return { createdEntryIds, replacedEntryIds, copiedCount: rows.length };
}

/** Delete a set of meal_entries by id (used to undo a day copy). */
export async function deleteMealEntries(ids: number[]): Promise<void> {
  if (ids.length === 0) return;
  await db.delete(mealEntries).where(inArray(mealEntries.id, ids));
}

/* ----- Soft-delete (undo window) ------------------------------------------ */

export async function softDeleteMealEntry(id: number): Promise<void> {
  await db
    .update(mealEntries)
    .set({ deletedAt: new Date() })
    .where(eq(mealEntries.id, id));
}
export async function restoreMealEntry(id: number): Promise<void> {
  await db
    .update(mealEntries)
    .set({ deletedAt: null })
    .where(eq(mealEntries.id, id));
}
export async function purgeMealEntry(id: number): Promise<void> {
  await db
    .delete(mealEntries)
    .where(and(eq(mealEntries.id, id), isNotNull(mealEntries.deletedAt)));
}

export async function restoreMealEntries(ids: number[]): Promise<void> {
  if (ids.length === 0) return;
  await db
    .update(mealEntries)
    .set({ deletedAt: null })
    .where(inArray(mealEntries.id, ids));
}
/** Change a logged entry's serving, rescaling its stored macros to match. */
export async function updateMealEntryQuantity(
  entry: Pick<
    MealEntry,
    'id' | 'quantityG' | 'calories' | 'proteinG' | 'carbsG' | 'fatG'
  >,
  quantityG: number,
): Promise<void> {
  if (entry.quantityG <= 0 || quantityG <= 0) return;
  const factor = quantityG / entry.quantityG;
  await db
    .update(mealEntries)
    .set({
      quantityG,
      calories: entry.calories * factor,
      proteinG: entry.proteinG * factor,
      carbsG: entry.carbsG * factor,
      fatG: entry.fatG * factor,
    })
    .where(eq(mealEntries.id, entry.id));
}

export async function softDeleteWaterEntry(id: number): Promise<void> {
  await db
    .update(waterEntries)
    .set({ deletedAt: new Date() })
    .where(eq(waterEntries.id, id));
}
export async function restoreWaterEntry(id: number): Promise<void> {
  await db
    .update(waterEntries)
    .set({ deletedAt: null })
    .where(eq(waterEntries.id, id));
}
export async function purgeWaterEntry(id: number): Promise<void> {
  await db
    .delete(waterEntries)
    .where(and(eq(waterEntries.id, id), isNotNull(waterEntries.deletedAt)));
}

/* ----- Water -------------------------------------------------------------- */

export async function getWaterForDate(date: string): Promise<number> {
  const rows = await db
    .select({ amount: waterEntries.amountMl })
    .from(waterEntries)
    .where(and(eq(waterEntries.date, date), isNull(waterEntries.deletedAt)));
  return rows.reduce((sum, r) => sum + r.amount, 0);
}

export async function addWater(date: string, amountMl: number): Promise<void> {
  await db.insert(waterEntries).values({ date, amountMl });
}
export const addWaterEntry = addWater;

/**
 * Local minutes-since-midnight for every (non-deleted) water log in the past
 * `days` days — feeds the adaptive reminder schedule.
 */
export async function getWaterLogTimes(days = 14): Promise<number[]> {
  const since = new Date();
  since.setDate(since.getDate() - days);
  const rows = await db
    .select({ loggedAt: waterEntries.loggedAt })
    .from(waterEntries)
    .where(and(gte(waterEntries.loggedAt, since), isNull(waterEntries.deletedAt)));
  return rows.map((r) => r.loggedAt.getHours() * 60 + r.loggedAt.getMinutes());
}

/* ----- Aggregates --------------------------------------------------------- */

export interface DailyNutrition {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export async function getDailyNutrition(
  date: string,
): Promise<DailyNutrition> {
  const [row] = await db
    .select({
      calories: sql<number>`coalesce(sum(${mealEntries.calories}), 0)`,
      protein: sql<number>`coalesce(sum(${mealEntries.proteinG}), 0)`,
      carbs: sql<number>`coalesce(sum(${mealEntries.carbsG}), 0)`,
      fat: sql<number>`coalesce(sum(${mealEntries.fatG}), 0)`,
    })
    .from(mealEntries)
    .innerJoin(meals, eq(mealEntries.mealId, meals.id))
    .where(
      and(
        eq(meals.date, date),
        eq(meals.isTemplate, false),
        isNull(mealEntries.deletedAt),
      ),
    );
  return row ?? { calories: 0, protein: 0, carbs: 0, fat: 0 };
}

export interface DayNutrition extends DailyNutrition {
  date: string;
}

/** One summed row per day in [startDate, endDate] (only days with entries). */
export async function getNutritionHistory(
  startDate: string,
  endDate: string,
): Promise<DayNutrition[]> {
  return db
    .select({
      date: meals.date,
      calories: sql<number>`coalesce(sum(${mealEntries.calories}), 0)`,
      protein: sql<number>`coalesce(sum(${mealEntries.proteinG}), 0)`,
      carbs: sql<number>`coalesce(sum(${mealEntries.carbsG}), 0)`,
      fat: sql<number>`coalesce(sum(${mealEntries.fatG}), 0)`,
    })
    .from(meals)
    .innerJoin(mealEntries, eq(mealEntries.mealId, meals.id))
    .where(
      and(
        gte(meals.date, startDate),
        lte(meals.date, endDate),
        eq(meals.isTemplate, false),
        isNull(mealEntries.deletedAt),
      ),
    )
    .groupBy(meals.date)
    .orderBy(meals.date);
}

/* ----- Meal templates ----------------------------------------------------- */

export async function getMealTemplates() {
  return db.query.meals.findMany({
    where: eq(meals.isTemplate, true),
    with: { entries: { with: { foodItem: true } } },
    orderBy: (m, { desc: d }) => [d(m.createdAt)],
  });
}

export async function createMealTemplate(
  name: string,
  items: { foodItemId: number; quantityG: number }[],
): Promise<number> {
  const [meal] = await db
    .insert(meals)
    .values({ name, date: '', mealType: 'snack', isTemplate: true })
    .returning({ id: meals.id });
  if (!meal) throw new Error('Failed to create template');
  for (const item of items) {
    const food = await getFoodItemById(item.foodItemId);
    if (!food) continue;
    const factor = item.quantityG / 100;
    await db.insert(mealEntries).values({
      mealId: meal.id,
      foodItemId: item.foodItemId,
      quantityG: item.quantityG,
      calories: food.calories * factor,
      proteinG: food.proteinG * factor,
      carbsG: food.carbsG * factor,
      fatG: food.fatG * factor,
    });
  }
  return meal.id;
}

export async function addTemplateToDay(
  templateId: number,
  date: string,
  mealType: MealType,
): Promise<void> {
  const template = await db.query.meals.findFirst({
    where: eq(meals.id, templateId),
    with: { entries: true },
  });
  if (!template) return;
  const mealId = await getOrCreateMeal(date, mealType);
  for (const e of template.entries) {
    await db.insert(mealEntries).values({
      mealId,
      foodItemId: e.foodItemId,
      quantityG: e.quantityG,
      calories: e.calories,
      proteinG: e.proteinG,
      carbsG: e.carbsG,
      fatG: e.fatG,
    });
  }
}

export async function deleteMealTemplate(id: number): Promise<void> {
  await db.delete(meals).where(eq(meals.id, id));
}

export async function setFoodCustom(
  id: number,
  isCustom: boolean,
): Promise<void> {
  await db.update(foodItems).set({ isCustom }).where(eq(foodItems.id, id));
}
