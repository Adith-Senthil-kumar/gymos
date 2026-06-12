import { computePlateLoad } from '../plates';

describe('computePlateLoad', () => {
  it('breaks 102.5 kg on a standard bar into 25+15+1.25 per side', () => {
    const load = computePlateLoad(102.5, 'standard', 'kg');
    expect(load).not.toBeNull();
    expect(load!.perSide).toEqual([25, 15, 1.25]);
    expect(load!.perSideWeight).toBeCloseTo(41.25, 6);
    expect(load!.leftover).toBe(0);
  });

  it('handles the EZ bar (10 kg)', () => {
    const load = computePlateLoad(60, 'ez', 'kg');
    expect(load!.perSide).toEqual([25]);
    expect(load!.leftover).toBe(0);
  });

  it('works in pounds with lb denominations', () => {
    const load = computePlateLoad(225, 'standard', 'lbs');
    expect(load!.perSide).toEqual([45, 45]);
    expect(load!.leftover).toBe(0);
  });

  it('returns null when the target is below the bar', () => {
    expect(computePlateLoad(15, 'standard', 'kg')).toBeNull();
  });

  it('reports unloadable remainders as leftover', () => {
    const load = computePlateLoad(101, 'standard', 'kg');
    expect(load!.perSide).toEqual([25, 15]);
    expect(load!.leftover).toBeCloseTo(0.5, 6);
  });

  it('exact bar weight loads zero plates', () => {
    const load = computePlateLoad(20, 'standard', 'kg');
    expect(load!.perSide).toEqual([]);
    expect(load!.leftover).toBe(0);
  });
});
