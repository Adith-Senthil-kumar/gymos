import { goalProgress, measuredGoalValue } from '../goals';

const goal = (
  type: 'weight' | 'strength' | 'body_fat' | 'habit',
  startValue: number | null,
  currentValue: number,
  targetValue: number,
) => ({ type, startValue, currentValue, targetValue });

describe('goalProgress', () => {
  it('counts down when the target is below the start', () => {
    expect(goalProgress(goal('weight', 90, 90, 80))).toBe(0);
    expect(goalProgress(goal('weight', 90, 85, 80))).toBe(0.5);
    expect(goalProgress(goal('weight', 90, 79, 80))).toBe(1);
  });
  it('counts up when the target is above the start', () => {
    expect(goalProgress(goal('strength', 100, 110, 120))).toBe(0.5);
    expect(goalProgress(goal('strength', 100, 90, 120))).toBe(0);
  });
  it('is 0 while there is no body measurement yet', () => {
    expect(goalProgress(goal('weight', 0, 0, 80))).toBe(0);
  });
  it('handles goals saved before start values existed', () => {
    expect(goalProgress(goal('habit', null, 2, 4))).toBe(0.5);
    expect(goalProgress(goal('weight', null, 90, 80))).toBe(0);
  });
});

describe('measuredGoalValue', () => {
  const stats = { weightKg: 100, bodyFatPct: 18 };
  it("uses the goal's own unit", () => {
    expect(measuredGoalValue({ type: 'weight', unit: 'kg' }, stats)).toBe(100);
    expect(measuredGoalValue({ type: 'weight', unit: 'lbs' }, stats)).toBe(220.5);
    expect(measuredGoalValue({ type: 'body_fat', unit: '%' }, stats)).toBe(18);
  });
  it('has nothing for goals measurements cannot fill', () => {
    expect(measuredGoalValue({ type: 'habit', unit: null }, stats)).toBeNull();
  });
});
