import { getWaterLogTimes } from '@/db/queries/dietQueries';
import { useSettingsStore } from '@/store/settingsStore';
import {
  cancelReminders,
  hasNotificationPermission,
  scheduleSmartWaterReminders,
  scheduleWaterReminder,
  scheduleWeighInReminder,
  scheduleWorkoutReminder,
} from './notifications';
import { computeAdaptiveWaterReminders } from './waterReminders';

let queue: Promise<void> = Promise.resolve();

/**
 * Make the scheduled reminders match the current settings. Runs at launch and
 * whenever a reminder setting changes; calls are serialised so two quick
 * toggles can't leave duplicates behind.
 */
export function syncReminders(): Promise<void> {
  queue = queue.then(applyReminders).catch(() => undefined);
  return queue;
}

async function applyReminders(): Promise<void> {
  await cancelReminders();
  const s = useSettingsStore.getState();
  if (!s.notificationsEnabled || !(await hasNotificationPermission())) return;
  if (s.workoutReminders) await scheduleWorkoutReminder(18, 0);
  if (s.waterReminders) {
    if (s.smartWaterReminders) {
      await scheduleSmartWaterReminders(
        computeAdaptiveWaterReminders(await getWaterLogTimes(14)),
      );
    } else {
      await scheduleWaterReminder(120);
    }
  }
  if (s.weighInReminders) await scheduleWeighInReminder(8, 0);
}
