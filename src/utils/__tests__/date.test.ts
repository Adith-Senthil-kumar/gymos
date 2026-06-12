import {
  addMonths,
  getMonthMatrix,
  isSameDay,
  parseDateKey,
  toDateKey,
} from '../date';

describe('date keys', () => {
  it('formats local YYYY-MM-DD with zero padding', () => {
    expect(toDateKey(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(toDateKey(new Date(2026, 11, 31))).toBe('2026-12-31');
  });

  it('round-trips through parseDateKey', () => {
    const d = new Date(2026, 5, 13);
    expect(isSameDay(parseDateKey(toDateKey(d)), d)).toBe(true);
  });

  it('keys differ across midnight, not across hours', () => {
    const lateNight = new Date(2026, 2, 9, 23, 59);
    const earlyNext = new Date(2026, 2, 10, 0, 1);
    expect(toDateKey(lateNight)).not.toBe(toDateKey(earlyNext));
    const morning = new Date(2026, 2, 9, 6, 0);
    expect(toDateKey(lateNight)).toBe(toDateKey(morning));
  });
});

describe('calendar helpers', () => {
  it('builds a Sunday-first 6×7 month matrix containing the month', () => {
    const weeks = getMonthMatrix(2026, 5); // June 2026
    expect(weeks).toHaveLength(6);
    weeks.forEach((w) => expect(w).toHaveLength(7));
    expect(weeks[0]![0]!.getDay()).toBe(0);
    const flat = weeks.flat();
    expect(flat.some((d) => d.getMonth() === 5 && d.getDate() === 1)).toBe(true);
    expect(flat.some((d) => d.getMonth() === 5 && d.getDate() === 30)).toBe(
      true,
    );
  });

  it('addMonths wraps across year boundaries', () => {
    expect(addMonths(2026, 11, 1)).toEqual({ year: 2027, month: 0 });
    expect(addMonths(2026, 0, -1)).toEqual({ year: 2025, month: 11 });
  });
});
