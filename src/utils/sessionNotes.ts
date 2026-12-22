/**
 * Session notes as stored: the workout note, then one "Exercise: note" line per
 * exercise that has one. Null when there is nothing to store.
 */
export function combineSessionNotes(
  workoutNote: string,
  exercises: readonly { name: string; notes: string }[],
): string | null {
  const lines = [workoutNote.trim()];
  for (const ex of exercises) {
    const note = ex.notes.trim();
    if (note) lines.push(`${ex.name}: ${note}`);
  }
  return lines.filter(Boolean).join('\n') || null;
}
