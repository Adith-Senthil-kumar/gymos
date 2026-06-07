import { parseDateKey, toDateKey } from './date';

function addDayKey(key: string): string {
  const d = parseDateKey(key);
  d.setDate(d.getDate() + 1);
  return toDateKey(d);
}

function subDayKey(key: string): string {
  const d = parseDateKey(key);
  d.setDate(d.getDate() - 1);
  return toDateKey(d);
}

/**
 * Current + longest streak of consecutive logged days. The current streak may
 * end today or yesterday (so it doesn't break before today's first log).
 */
export function computeStreaks(
  dateKeys: string[],
  todayKey: string,
): { current: number; longest: number } {
  if (dateKeys.length === 0) return { current: 0, longest: 0 };
  const set = new Set(dateKeys);
  const sorted = [...set].sort();

  let longest = 0;
  let run = 0;
  let prev: string | null = null;
  for (const k of sorted) {
    run = prev !== null && addDayKey(prev) === k ? run + 1 : 1;
    if (run > longest) longest = run;
    prev = k;
  }

  let cursor = set.has(todayKey) ? todayKey : subDayKey(todayKey);
  let current = 0;
  while (set.has(cursor)) {
    current += 1;
    cursor = subDayKey(cursor);
  }

  return { current, longest };
}
