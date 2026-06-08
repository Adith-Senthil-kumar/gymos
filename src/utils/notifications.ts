import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';
import type * as NotificationsModule from 'expo-notifications';

/**
 * expo-notifications was removed from Expo Go in SDK 53+. To avoid the runtime
 * error there, we only ever load/use it outside Expo Go (i.e. in a dev or
 * production build). In Expo Go every function is a no-op — the in-app rest
 * timer still works (it vibrates via haptics), there's just no OS notification.
 */
const isExpoGo =
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

function getNotifications(): typeof NotificationsModule | null {
  if (isExpoGo) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    return require('expo-notifications') as typeof NotificationsModule;
  } catch {
    return null;
  }
}

const REST_CHANNEL = 'rest-timer';
const REMINDER_CHANNEL = 'reminders';
let restNotificationId: string | null = null;

// Configure the foreground handler once (skipped in Expo Go).
const initialModule = getNotifications();
if (initialModule) {
  initialModule.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function ensureNotificationPermissions(): Promise<boolean> {
  const N = getNotifications();
  if (!N) return false;
  try {
    const current = await N.getPermissionsAsync();
    if (current.granted) return true;
    const requested = await N.requestPermissionsAsync();
    return requested.granted;
  } catch {
    return false;
  }
}

async function ensureChannel(
  N: typeof NotificationsModule,
  id: string,
  name: string,
  importance: number,
): Promise<void> {
  if (Platform.OS !== 'android') return;
  await N.setNotificationChannelAsync(id, {
    name,
    importance,
    vibrationPattern: [0, 250, 250, 250],
    sound: 'default',
  });
}

export async function scheduleRestCompleteNotification(
  seconds: number,
): Promise<void> {
  const N = getNotifications();
  if (!N) return;
  try {
    await cancelRestNotification();
    await ensureChannel(N, REST_CHANNEL, 'Rest Timer', N.AndroidImportance.HIGH);
    restNotificationId = await N.scheduleNotificationAsync({
      content: {
        title: 'Rest complete 💪',
        body: 'Time for your next set.',
        sound: 'default',
      },
      trigger: {
        type: N.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: Math.max(1, Math.round(seconds)),
        channelId: REST_CHANNEL,
      },
    });
  } catch {
    // best-effort
  }
}

export async function cancelRestNotification(): Promise<void> {
  const N = getNotifications();
  if (!N) return;
  try {
    if (restNotificationId) {
      await N.cancelScheduledNotificationAsync(restNotificationId);
      restNotificationId = null;
    }
  } catch {
    // ignore
  }
}

/** Alias matching the spec's naming. */
export const scheduleRestTimerNotification = scheduleRestCompleteNotification;

export async function scheduleWorkoutReminder(
  hour: number,
  minute: number,
): Promise<void> {
  const N = getNotifications();
  if (!N) return;
  try {
    await ensureChannel(N, REMINDER_CHANNEL, 'Reminders', N.AndroidImportance.DEFAULT);
    await N.scheduleNotificationAsync({
      content: { title: 'Time to train 💪', body: 'Your workout is waiting.' },
      trigger: {
        type: N.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
        channelId: REMINDER_CHANNEL,
      },
    });
  } catch {
    // ignore
  }
}

export async function scheduleWaterReminder(
  intervalMinutes: number,
): Promise<void> {
  const N = getNotifications();
  if (!N) return;
  try {
    await ensureChannel(N, REMINDER_CHANNEL, 'Reminders', N.AndroidImportance.DEFAULT);
    await N.scheduleNotificationAsync({
      content: { title: 'Hydrate 💧', body: 'Time for some water.' },
      trigger: {
        type: N.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: Math.max(60, Math.round(intervalMinutes * 60)),
        repeats: true,
        channelId: REMINDER_CHANNEL,
      },
    });
  } catch {
    // ignore
  }
}

/**
 * Adaptive water reminders: one daily notification per computed time (max 6),
 * filling the user's logging gaps. Callers cancel existing reminders first.
 */
export async function scheduleSmartWaterReminders(
  times: { hour: number; minute: number }[],
): Promise<void> {
  const N = getNotifications();
  if (!N) return;
  try {
    await ensureChannel(N, REMINDER_CHANNEL, 'Reminders', N.AndroidImportance.DEFAULT);
    for (const { hour, minute } of times.slice(0, 6)) {
      await N.scheduleNotificationAsync({
        content: { title: 'Hydrate 💧', body: 'Time for some water.' },
        trigger: {
          type: N.SchedulableTriggerInputTypes.DAILY,
          hour,
          minute,
          channelId: REMINDER_CHANNEL,
        },
      });
    }
  } catch {
    // ignore
  }
}

export async function scheduleWeighInReminder(
  hour: number,
  minute: number,
): Promise<void> {
  const N = getNotifications();
  if (!N) return;
  try {
    await ensureChannel(N, REMINDER_CHANNEL, 'Reminders', N.AndroidImportance.DEFAULT);
    await N.scheduleNotificationAsync({
      content: {
        title: 'Morning weigh-in ⚖️',
        body: 'Log your weight to track progress.',
      },
      trigger: {
        type: N.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
        channelId: REMINDER_CHANNEL,
      },
    });
  } catch {
    // ignore
  }
}

export async function cancelAllNotifications(): Promise<void> {
  const N = getNotifications();
  if (!N) return;
  try {
    await N.cancelAllScheduledNotificationsAsync();
  } catch {
    // ignore
  }
}
