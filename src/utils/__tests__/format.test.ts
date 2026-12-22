import {
  formatDuration,
  formatRest,
  formatVolume,
  formatWeight,
  kgToLbs,
  lbsToKg,
  toDisplayWeight,
  toKg,
  trimNumber,
} from '../format';

describe('unit conversion', () => {
  it('converts kg to lbs with the standard factor', () => {
    expect(kgToLbs(100)).toBeCloseTo(220.462, 3);
  });

  it('round-trips display → storage without drift', () => {
    const display = toDisplayWeight(102.5, 'lbs');
    expect(toKg(display, 'lbs')).toBeCloseTo(102.5, 9);
  });

  it('passes kg through untouched in kg mode', () => {
    expect(toDisplayWeight(82.5, 'kg')).toBe(82.5);
    expect(toKg(82.5, 'kg')).toBe(82.5);
  });
});

describe('trimNumber', () => {
  it('drops the decimal for whole numbers', () => {
    expect(trimNumber(80)).toBe('80');
    expect(trimNumber(80.04)).toBe('80');
  });

  it('keeps one decimal otherwise', () => {
    expect(trimNumber(82.5)).toBe('82.5');
    expect(trimNumber(82.46)).toBe('82.5');
    expect(trimNumber(61.25)).toBe('61.25');
    expect(trimNumber(lbsToKg(kgToLbs(61.25)))).toBe('61.25');
  });
});

describe('formatters', () => {
  it('formats weights with unit suffix', () => {
    expect(formatWeight(102.5, 'kg')).toBe('102.5 kg');
    expect(formatWeight(102.5, 'kg', false)).toBe('102.5');
  });

  it('compacts large volumes to k', () => {
    expect(formatVolume(12340, 'kg')).toBe('12.3k kg');
    expect(formatVolume(999, 'kg')).toBe('999 kg');
  });

  it('formats stopwatch durations', () => {
    expect(formatDuration(65)).toBe('01:05');
    expect(formatDuration(3700)).toBe('1:01:40');
    expect(formatDuration(-5)).toBe('00:00');
  });

  it('formats rest labels', () => {
    expect(formatRest(45)).toBe('45s');
    expect(formatRest(90)).toBe('1:30');
    expect(formatRest(120)).toBe('2min');
  });
});
