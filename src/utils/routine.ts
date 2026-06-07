/** A group of routine exercises that share the same training day. */
export interface RoutineDayGroup<T> {
  label: string;
  exercises: T[];
}

/**
 * Groups routine exercises by their `dayLabel`, preserving first-seen day
 * order (sorted by orderIndex). Rows with no day label fall into "Day 1".
 */
export function groupRoutineDays<
  T extends { dayLabel: string | null; orderIndex: number },
>(rows: readonly T[]): RoutineDayGroup<T>[] {
  const order: string[] = [];
  const map = new Map<string, T[]>();
  const sorted = [...rows].sort((a, b) => a.orderIndex - b.orderIndex);
  for (const row of sorted) {
    const label = row.dayLabel?.trim() || 'Day 1';
    let bucket = map.get(label);
    if (!bucket) {
      bucket = [];
      map.set(label, bucket);
      order.push(label);
    }
    bucket.push(row);
  }
  return order.map((label) => ({ label, exercises: map.get(label) ?? [] }));
}
