import {
  defaultSetTargets,
  deriveSetTargets,
  makeSetTarget,
  schemeSummaryCounts,
  summarizeScheme,
} from '../routine';

describe('makeSetTarget / defaults', () => {
  it('defaults the optional fields', () => {
    expect(makeSetTarget(8)).toEqual({
      reps: 8,
      repsMax: null,
      weightKg: null,
      rpe: null,
      isWarmup: false,
    });
  });

  it('defaultSetTargets is three working sets of 10', () => {
    const d = defaultSetTargets();
    expect(d).toHaveLength(3);
    expect(d.every((s) => s.reps === 10 && !s.isWarmup)).toBe(true);
  });
});

describe('deriveSetTargets (backward compat)', () => {
  it('uses the stored scheme when present', () => {
    const scheme = [makeSetTarget(5), makeSetTarget(3)];
    expect(deriveSetTargets({ setScheme: scheme, sets: 99, reps: 99 })).toBe(
      scheme,
    );
  });

  it('synthesizes a uniform scheme from legacy sets/reps when absent', () => {
    const out = deriveSetTargets({ setScheme: null, sets: 4, reps: 12 });
    expect(out).toHaveLength(4);
    expect(out.every((s) => s.reps === 12 && s.repsMax === null && !s.isWarmup)).toBe(
      true,
    );
  });

  it('treats an empty scheme as absent', () => {
    expect(deriveSetTargets({ setScheme: [], sets: 2, reps: 8 })).toHaveLength(2);
  });
});

describe('schemeSummaryCounts', () => {
  it('counts working sets and the first working set reps', () => {
    const s = [
      makeSetTarget(8, { isWarmup: true }),
      makeSetTarget(5),
      makeSetTarget(5),
    ];
    expect(schemeSummaryCounts(s)).toEqual({ sets: 2, reps: 5 });
  });
});

describe('summarizeScheme', () => {
  it('compacts uniform sets', () => {
    expect(
      summarizeScheme([makeSetTarget(10), makeSetTarget(10), makeSetTarget(10)]),
    ).toBe('3 × 10');
  });

  it('shows a rep range', () => {
    expect(
      summarizeScheme([
        makeSetTarget(8, { repsMax: 12 }),
        makeSetTarget(8, { repsMax: 12 }),
      ]),
    ).toBe('2 × 8–12');
  });

  it('lists per-set reps when they differ (e.g. 5/5/3/1)', () => {
    expect(
      summarizeScheme([
        makeSetTarget(5),
        makeSetTarget(5),
        makeSetTarget(3),
        makeSetTarget(1),
      ]),
    ).toBe('5/5/3/1');
  });

  it('prefixes warm-ups', () => {
    expect(
      summarizeScheme([
        makeSetTarget(10, { isWarmup: true }),
        makeSetTarget(5),
        makeSetTarget(5),
      ]),
    ).toBe('1 warm-up + 2 × 5');
  });
});
