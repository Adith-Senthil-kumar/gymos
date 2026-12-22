const DAY = 86400000;
/** Remind once the newest backup (or, without one, the first log) is this old. */
export const BACKUP_EVERY_DAYS = 14;

export function isBackupDue(input: {
  lastBackupAt: number | null;
  snoozedUntil: number;
  /** First thing ever logged, epoch ms; null when there is nothing to lose. */
  firstLogAt: number | null;
  now: number;
}): boolean {
  const { lastBackupAt, snoozedUntil, firstLogAt, now } = input;
  if (firstLogAt == null || now < snoozedUntil) return false;
  return now - (lastBackupAt ?? firstLogAt) >= BACKUP_EVERY_DAYS * DAY;
}
