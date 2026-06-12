type DbErrorListener = (message: string) => void;

let listener: DbErrorListener | null = null;

/** Registered once by the global DbErrorSnackbar host in App.tsx. */
export function setDbErrorListener(l: DbErrorListener | null): void {
  listener = l;
}

export function notifyDbError(error: unknown): void {
  // eslint-disable-next-line no-console
  console.error('GymOS db write failed:', error);
  listener?.("Couldn't save that — please try again.");
}

/**
 * Fire-and-forget a DB write, surfacing failures as a toast instead of
 * swallowing them (`void promise` hides errors entirely).
 */
export function safeWrite(p: Promise<unknown>): void {
  p.catch(notifyDbError);
}
