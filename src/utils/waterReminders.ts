export interface ReminderTime {
  hour: number;
  minute: number;
}

const MAX_GAP_MIN = 120; // gaps longer than this get a reminder
const MAX_REMINDERS = 6;
const BUCKET = 30; // group log times into 30-min slots
const WAKE_START_DEFAULT = 8 * 60; // 08:00
const WAKE_END_DEFAULT = 22 * 60; // 22:00

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}
function uniqueSorted(arr: number[]): number[] {
  return [...new Set(arr)].sort((a, b) => a - b);
}

/**
 * Adaptive water reminders from past logging times (local minutes-since-midnight).
 *
 * Buckets logs into 30-min slots, keeps the frequently-used ones as "typical"
 * times, derives a waking window from them (default 08:00–22:00 when data is
 * sparse), then fills any gap longer than 2h with evenly-spaced reminders —
 * capped at 6 per day.
 */
export function computeAdaptiveWaterReminders(
  logMinutes: number[],
): ReminderTime[] {
  // Daytime logs only (drop overnight outliers).
  const day = logMinutes.filter((m) => m >= 300 && m <= 1439);

  const counts = new Map<number, number>();
  for (const m of day) {
    const slot = Math.floor(m / BUCKET) * BUCKET + BUCKET / 2;
    counts.set(slot, (counts.get(slot) ?? 0) + 1);
  }
  // A slot is "typical" if used often enough across the window.
  const threshold = Math.max(2, Math.ceil(day.length / 25));
  const typical = [...counts.entries()]
    .filter(([, c]) => c >= threshold)
    .map(([slot]) => slot)
    .sort((a, b) => a - b);

  let wakeStart = WAKE_START_DEFAULT;
  let wakeEnd = WAKE_END_DEFAULT;
  const first = typical[0];
  const last = typical[typical.length - 1];
  if (first != null && last != null && last - first >= MAX_GAP_MIN) {
    wakeStart = clamp(first, 6 * 60, 11 * 60);
    wakeEnd = clamp(last, 18 * 60, 23 * 60);
  }

  const anchors = uniqueSorted([
    wakeStart,
    ...typical.filter((tt) => tt > wakeStart && tt < wakeEnd),
    wakeEnd,
  ]);

  // Fill every gap > 2h with enough evenly-spaced reminders to close it.
  const reminders: number[] = [];
  for (let i = 0; i < anchors.length - 1; i += 1) {
    const a = anchors[i];
    const b = anchors[i + 1];
    if (a == null || b == null) continue;
    const gap = b - a;
    if (gap > MAX_GAP_MIN) {
      const n = Math.ceil(gap / MAX_GAP_MIN) - 1;
      for (let k = 1; k <= n; k += 1) {
        reminders.push(Math.round(a + (gap * k) / (n + 1)));
      }
    }
  }

  let mins = uniqueSorted(reminders.map((m) => Math.round(m / 5) * 5));
  if (mins.length > MAX_REMINDERS) {
    // Thin out evenly, keeping the spread across the day.
    const picked: number[] = [];
    const step = (mins.length - 1) / (MAX_REMINDERS - 1);
    for (let i = 0; i < MAX_REMINDERS; i += 1) {
      const v = mins[Math.round(i * step)];
      if (v != null) picked.push(v);
    }
    mins = uniqueSorted(picked);
  }

  return mins.map((m) => ({ hour: Math.floor(m / 60), minute: m % 60 }));
}
