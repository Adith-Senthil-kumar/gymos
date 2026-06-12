import {
  calorieStatusColor,
  computeMacroGoals,
  computeTDEE,
  macroGramsFromCalories,
  mifflinBMR,
} from '../nutrition';

describe('energy math', () => {
  it('computes Mifflin-St Jeor BMR', () => {
    expect(
      mifflinBMR({ sex: 'male', weightKg: 80, heightCm: 180, age: 25 }),
    ).toBe(1805);
    expect(
      mifflinBMR({ sex: 'female', weightKg: 80, heightCm: 180, age: 25 }),
    ).toBe(1639);
  });

  it('applies the activity multiplier for TDEE', () => {
    expect(
      computeTDEE({
        sex: 'male',
        weightKg: 80,
        heightCm: 180,
        age: 25,
        activity: 'moderate',
      }),
    ).toBe(Math.round(1805 * 1.55));
  });
});

describe('macro split', () => {
  it('derives grams at 4/4/9 kcal per gram', () => {
    expect(macroGramsFromCalories(2400, 30, 40, 30)).toEqual({
      protein: 180,
      carbs: 240,
      fat: 80,
    });
  });

  it('is percentage-driven — bodyweight does not override protein', () => {
    const withBw = computeMacroGoals({
      calorieGoal: 2400,
      proteinPct: 30,
      carbsPct: 40,
      fatPct: 30,
      bodyWeightKg: 120,
    });
    const withoutBw = computeMacroGoals({
      calorieGoal: 2400,
      proteinPct: 30,
      carbsPct: 40,
      fatPct: 30,
    });
    expect(withBw).toEqual(withoutBw);
  });
});

describe('calorieStatusColor', () => {
  it('is green well under goal, amber near it, red over', () => {
    expect(calorieStatusColor(2200, 2400)).toBe('#22C55E');
    expect(calorieStatusColor(2350, 2400)).toBe('#F59E0B');
    expect(calorieStatusColor(2400, 2400)).toBe('#F59E0B');
    expect(calorieStatusColor(2401, 2400)).toBe('#EF4444');
  });
});
