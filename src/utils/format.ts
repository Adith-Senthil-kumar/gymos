import type { WeightUnit } from '@/store/settingsStore';

const KG_TO_LBS = 2.2046226218;

export function kgToLbs(kg: number): number {
  return kg * KG_TO_LBS;
}
export function lbsToKg(lbs: number): number {
  return lbs / KG_TO_LBS;
}

/** Convert a stored kg value into the user's display unit. */
export function toDisplayWeight(kg: number, unit: WeightUnit): number {
  return unit === 'lbs' ? kgToLbs(kg) : kg;
}

/** Convert a user-entered value (in display unit) back to kg for storage. */
export function toKg(value: number, unit: WeightUnit): number {
  return unit === 'lbs' ? lbsToKg(value) : value;
}

/** At most one decimal (80, 82.5), but exact for quarters like 61.25. */
export function trimNumber(value: number): string {
  const quarters = Math.round(value * 100) / 25;
  if (Number.isInteger(quarters)) return String(quarters / 4);
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function formatWeight(
  kg: number,
  unit: WeightUnit,
  withUnit = true,
): string {
  const str = trimNumber(toDisplayWeight(kg, unit));
  return withUnit ? `${str} ${unit}` : str;
}

/** Compact volume display (e.g. 12.3k kg). */
export function formatVolume(kg: number, unit: WeightUnit): string {
  const v = toDisplayWeight(kg, unit);
  if (v >= 1000) return `${(v / 1000).toFixed(1)}k ${unit}`;
  return `${Math.round(v)} ${unit}`;
}

/** Stopwatch-style duration: m:ss, or h:mm:ss past an hour. */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(sec).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** Short rest-timer label, e.g. "1:30" or "45s". */
export function formatRest(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s === 0 ? `${m}min` : `${m}:${String(s).padStart(2, '0')}`;
}
