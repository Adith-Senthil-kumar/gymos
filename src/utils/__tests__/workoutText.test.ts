import { describePlan, makeSetTarget } from '../routine';
import { combineSessionNotes } from '../sessionNotes';

describe('describePlan', () => {
  it('shows rep range, RPE and note, ignoring warm-ups', () => {
    const plan = describePlan(
      [
        makeSetTarget(15, { isWarmup: true }),
        makeSetTarget(8, { repsMax: 12, rpe: 7 }),
        makeSetTarget(8, { repsMax: 12, rpe: 8 }),
      ],
      ' Pause at the bottom ',
    );
    expect(plan).toBe('8–12 reps · RPE 7–8 · Pause at the bottom');
  });
  it('is null when the sets already say everything', () => {
    expect(describePlan([makeSetTarget(10)], '')).toBeNull();
  });
});

describe('combineSessionNotes', () => {
  it('joins the workout note and per-exercise notes', () => {
    expect(
      combineSessionNotes(' Good day ', [
        { name: 'Bench', notes: 'felt heavy' },
        { name: 'Row', notes: ' ' },
      ]),
    ).toBe('Good day\nBench: felt heavy');
  });
  it('is null with nothing to store', () => {
    expect(combineSessionNotes('', [])).toBeNull();
  });
});
