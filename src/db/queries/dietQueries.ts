import { and, desc, eq, gte, like, lte, sql } from 'drizzle-orm';
import { db } from '@/db/client';
import {
  foodItems,
  mealEntries,
  meals,
  waterEntries,
  type FoodItem,
  type MealType,
  type NewFoodItem,
} from '@/db/schema';

/* ----- Food items --------------------------------------------------------- */

export async function searchFoodItems(query: string): Promise<FoodItem[]> {
  return db
    .select()
    .from(foodItems)
    .where(like(foodItems.name, `%${query}%`))
    .orderBy(desc(foodItems.createdAt))
    .limit(50);
}

export async function getRecentFoods(limit = 10): Promise<FoodItem[]> {
  return db
    .select()
    .from(foodItems)
    .orderBy(desc(foodItems.createdAt))
    .limit(limit);
}
export const getRecentFoodItems = getRecentFoods;

export async function getCustomFoods(): Promise<FoodItem[]> {
  return db
    .select()
    .from(foodItems)
    .where(eq(foodItems.isCustom, true))
    .orderBy(desc(foodItems.createdAt));
}

export async function getFoodByBarcode(
  barcode: string,
): Promise<FoodItem | undefined> {
  const [row] = await db
    .select()
    .from(foodItems)
    .where(eq(foodItems.barcode, barcode))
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
    with: { entries: { with: { foodItem: true } } },
  });
}

/* ----- Water -------------------------------------------------------------- */

export async function getWaterForDate(date: string): Promise<number> {
  const rows = await db
    .select({ amount: waterEntries.amountMl })
    .from(waterEntries)
    .where(eq(waterEntries.date, date));
  return rows.reduce((sum, r) => sum + r.amount, 0);
}

export async function addWater(date: string, amountMl: number): Promise<void> {
  await db.insert(waterEntries).values({ date, amountMl });
}
export const addWaterEntry = addWater;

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
    .where(and(eq(meals.date, date), eq(meals.isTemplate, false)));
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
