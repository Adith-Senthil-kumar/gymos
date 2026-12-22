import { MUSCLE_LABELS } from '@/constants/muscles';
import { MUSCLE_GROUPS } from '@/db/schema';
import type { WeekData } from '@/db/queries/analyticsQueries';
import type { DietPhase } from '@/store/settingsStore';

export interface Takeaway {
  good: boolean;
  text: string;
}

export interface WeekGoals {
  /** Training days the active routine asks for; null when there's none. */
  plannedDays: number | null;
  calories: number;
  proteinG: number;
  dietPhase: DietPhase;
}

/** Percent change, or null when there is nothing to compare with. */
export function percentChange(now: number, before: number): number | null {
  return before > 0 ? Math.round(((now - before) / before) * 100) : null;
}

const MAX_TAKEAWAYS = 4;
/** Fewer logged food days than this say little about the week. */
const MIN_FOOD_DAYS = 3;

const list = (items: string[]) =>
  items.length < 2
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

/** The few things worth knowing about a finished week, most useful first. */
export function weeklyTakeaways(
  week: WeekData,
  before: WeekData,
  goals: WeekGoals,
): Takeaway[] {
  const out: Takeaway[] = [];
  const add = (good: boolean, text: string) => out.push({ good, text });

  const { plannedDays } = goals;
  if (plannedDays) {
    if (week.trainingDays >= plannedDays) {
      add(true, `You trained ${week.trainingDays} days, as planned.`);
    } else {
      add(false, `You trained ${week.trainingDays} of ${plannedDays} planned days.`);
    }
  }

  if (week.workouts > 0) {
    // Only what was trained the week before: nobody needs nagging about a
    // muscle they never train.
    const skipped = MUSCLE_GROUPS.filter(
      (m) =>
        m !== 'cardio' &&
        (before.setsByMuscle[m] ?? 0) > 0 &&
        !week.setsByMuscle[m],
    );
    if (skipped.length > 0) {
      const names = skipped.map((m) => MUSCLE_LABELS[m].toLowerCase());
      const text = `No sets for ${list(names)}, unlike the week before.`;
      add(false, text);
    }
  }

  if (week.foodDays >= MIN_FOOD_DAYS && goals.proteinG > 0) {
    const gap = Math.round(goals.proteinG - week.avgProtein);
    if (gap > goals.proteinG * 0.1) {
      add(false, `Protein averaged ${gap} g a day under your goal.`);
    } else {
      add(true, 'You hit your protein goal on average.');
    }
  }

  if (week.avgWeightKg != null && before.avgWeightKg != null) {
    const pct = ((week.avgWeightKg - before.avgWeightKg) / before.avgWeightKg) * 100;
    if (goals.dietPhase === 'cut') {
      if (pct < -1) add(false, 'Weight is dropping fast. Eating a little more helps keep muscle.');
      else if (pct < -0.1) add(true, 'Weight is coming down at a steady pace.');
      else add(false, "Weight didn't drop. If next week is the same, trim your calories a little.");
    } else if (goals.dietPhase === 'bulk') {
      if (pct > 0.5) add(false, 'Weight is climbing fast. Slightly fewer calories means less fat gain.');
      else if (pct > 0.05) add(true, 'Weight is going up at a steady pace.');
      else add(false, "Weight didn't go up. If next week is the same, eat a little more.");
    }
  }

  if (week.avgSleepHours != null && week.avgSleepHours < 7) {
    add(false, `You averaged ${week.avgSleepHours.toFixed(1)} h of sleep. More would help recovery.`);
  }

  return out.slice(0, MAX_TAKEAWAYS);
}
