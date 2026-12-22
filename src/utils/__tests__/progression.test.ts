import { DEFAULT_WEIGHT_STEPS } from '@/store/settingsStore';
import { parseWeightStep, suggestProgression, type ExerciseHistory } from '../progression';
import { lbsToKg, kgToLbs } from '../format';
import { makeSetTarget } from '../routine';

const now = new Date(2026, 5, 20);
type S = [number, number, number?];
/** Newest first, three days apart. */
const history = (
  sessions: S[][],
  over: Partial<ExerciseHistory> = {},
): ExerciseHistory => ({
  equipment: 'barbell',
  category: 'compound',
  muscleGroup: 'chest',
  sessions: sessions.map((sets, i) => ({
    date: new Date(2026, 5, 17 - i * 3),
    sets: sets.map(([weightKg, reps, rpe]) => ({ weightKg, reps, rpe: rpe ?? null })),
  })),
  ...over,
});
const plan = (n: number, reps: number, repsMax?: number, rpe?: number) =>
  Array.from({ length: n }, () => makeSetTarget(reps, { repsMax, rpe }));
const run = (h: ExerciseHistory, targets = plan(3, 8, 12), unit: 'kg' | 'lbs' = 'kg', steps = {}) =>
  suggestProgression(h, targets, unit, { ...DEFAULT_WEIGHT_STEPS[unit], ...steps }, now);

describe('suggestProgression', () => {
  it('adds weight only when every set reached the top of the range', () => {
    expect(run(history([[[80, 12], [80, 12], [80, 12]]]))).toMatchObject({
      kind: 'raise',
      sets: [{ weightKg: 82.5, reps: 8 }, { weightKg: 82.5, reps: 8 }, { weightKg: 82.5, reps: 8 }],
    });
    const reps = run(history([[[80, 12], [80, 11], [80, 9]]]));
    expect(reps).toMatchObject({ kind: 'reps', text: 'Stay at 80 kg. Aim for 12, 12, 10 reps.' });
    expect(reps!.sets.every((s) => s.weightKg === 80)).toBe(true);
  });

  it('asks for skipped sets before more weight', () => {
    expect(run(history([[[80, 12], [80, 12]]]))).toMatchObject({
      kind: 'reps',
      text: 'Stay at 80 kg. Aim for 3 × 12.',
    });
  });

  it('jumps by what the equipment and unit allow', () => {
    const full = (w: number): S[][] => [[[w, 12], [w, 12], [w, 12]]];
    const raised = (h: ExerciseHistory) => run(h)!.sets[0]!.weightKg;
    expect(raised(history(full(100), { muscleGroup: 'legs' }))).toBe(105);
    expect(raised(history(full(20), { equipment: 'dumbbell' }))).toBe(22);
    expect(raised(history(full(6), { equipment: 'dumbbell' }))).toBe(7);
    const lb = run(history(full(lbsToKg(135))), undefined, 'lbs')!;
    expect(kgToLbs(lb.sets[0]!.weightKg)).toBeCloseTo(140);
    expect(lb.text).toContain('140 lbs');
  });

  it('uses the step sizes from settings', () => {
    const full: S[][] = [[[60, 12], [60, 12], [60, 12]]];
    expect(run(history(full), undefined, 'kg', { barbell: 1.25 })).toMatchObject({
      text: 'You hit every rep at 60 kg. Go up to 61.25 kg.',
      sets: [{ weightKg: 61.25 }, {}, {}],
    });
    // A 7 kg stack goes down in whole plates from where it was.
    const stuck: S[] = [[52, 9], [52, 8], [52, 8]];
    const machine = history([stuck, stuck, stuck], { equipment: 'machine' });
    expect(run(machine, undefined, 'kg', { machine: 7 })!.sets[0]!.weightKg).toBe(45);
  });

  it('accepts only usable step sizes', () => {
    expect(['1,25', '2.5', '0', '', 'x', '-5', '500'].map(parseWeightStep)).toEqual([
      1.25, 2.5, null, null, null, null, null,
    ]);
  });

  it('follows each set of an uneven scheme', () => {
    const wave = [makeSetTarget(5), makeSetTarget(3), makeSetTarget(1)];
    expect(run(history([[[80, 5], [90, 3], [100, 1]]]), wave)).toMatchObject({
      kind: 'raise',
      sets: [{ weightKg: 82.5, reps: 5 }, { weightKg: 92.5, reps: 3 }, { weightKg: 102.5, reps: 1 }],
    });
  });

  it('repeats the weight when it was harder than the target RPE', () => {
    const sets: S[] = [[80, 8, 8], [80, 8, 9], [80, 8, 10]];
    expect(run(history([sets]), plan(3, 8, undefined, 8))?.kind).toBe('repeat');
    expect(run(history([sets]), plan(3, 8))?.kind).toBe('raise');
  });

  it('backs off after a stall, but not while reps still go up', () => {
    const at = (...reps: number[]): S[] => reps.map((r) => [80, r]);
    expect(run(history([at(9, 8, 8), at(9, 8, 8), at(9, 9, 8)]))).toMatchObject({
      kind: 'lighter',
      sets: [{ weightKg: 70 }, {}, {}],
    });
    expect(run(history([at(10, 9, 8), at(9, 8, 8), at(9, 8, 8)]))?.kind).toBe('reps');
    expect(run(history([at(9, 8, 8), at(9, 8, 8)]))?.kind).toBe('reps');
  });

  it('eases back in after a long break', () => {
    const h = history([[[80, 12], [80, 12], [80, 12]]]);
    h.sessions[0]!.date = new Date(2026, 4, 20);
    expect(run(h)).toMatchObject({ kind: 'lighter', sets: [{ weightKg: 70 }, {}, {}] });
  });

  it('re-estimates the weight when the rep range is a different one', () => {
    const heavy = run(history([[[100, 5], [100, 5], [100, 5]]]), plan(3, 10, 12));
    expect(heavy).toMatchObject({ kind: 'lighter', sets: [{ weightKg: 80, reps: 10 }, {}, {}] });
    const light = run(history([[[60, 12], [60, 12], [60, 12]]]), plan(3, 5));
    expect(light).toMatchObject({ kind: 'raise', sets: [{ weightKg: 70, reps: 5 }, {}, {}] });
  });

  it('progresses bodyweight work by reps', () => {
    const h = history([[[0, 12], [0, 12], [0, 12]]], { equipment: 'bodyweight' });
    expect(run(h)).toMatchObject({ kind: 'reps', sets: [{ weightKg: 0, reps: 13 }, {}, {}] });
  });

  it('reads the range from past reps when there is no routine', () => {
    const free = (sets: S[]) => suggestProgression(history([sets]), null, 'kg', DEFAULT_WEIGHT_STEPS.kg, now);
    expect(free([[100, 5], [100, 5]])?.kind).toBe('raise');
    expect(free([[60, 10], [60, 10]])?.text).toBe('Stay at 60 kg. Aim for 2 × 11.');
    expect(free([[140, 1]])).toBeNull();
  });

  it('never suggests less than the empty bar', () => {
    const at = (r: number): S[] => [[22.5, r], [22.5, r], [22.5, r]];
    expect(run(history([at(8), at(8), at(8)]))!.sets[0]!.weightKg).toBe(20);
    expect(run(history([[[20, 8]], [[20, 8]], [[20, 8]]]))?.kind).toBe('reps');
  });

  it('stays quiet when it has nothing to go on', () => {
    expect(run(history([]))).toBeNull();
    expect(run(history([[[0, 12]]]))).toBeNull();
    expect(run(history([[[5, 20]]], { category: 'cardio' }))).toBeNull();
    // The routine already prescribes more.
    expect(run(history([[[80, 5]]]), [makeSetTarget(5, { weightKg: 85 })])).toBeNull();
  });
});
