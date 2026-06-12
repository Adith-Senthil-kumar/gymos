import { estimate1RM, estimate1RMRounded } from '../oneRm';

describe('estimate1RM (Epley)', () => {
  it('returns the weight itself for a single rep', () => {
    expect(estimate1RM(100, 1)).toBe(100);
  });

  it('applies weight × (1 + reps/30) for multi-rep sets', () => {
    expect(estimate1RM(100, 10)).toBeCloseTo(133.3333, 3);
    expect(estimate1RM(80, 8)).toBeCloseTo(80 * (1 + 8 / 30), 6);
  });

  it('returns 0 for non-positive inputs', () => {
    expect(estimate1RM(0, 5)).toBe(0);
    expect(estimate1RM(100, 0)).toBe(0);
    expect(estimate1RM(-10, 5)).toBe(0);
  });

  it('rounds to one decimal for display', () => {
    expect(estimate1RMRounded(100, 10)).toBe(133.3);
    expect(estimate1RMRounded(102.5, 8)).toBe(129.8);
  });
});
