import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { formatDistanceToNowStrict } from 'date-fns';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { Card } from '@/components/ui';
import { getFirstLogAt } from '@/db/queries';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useSettingsStore } from '@/store/settingsStore';
import { isBackupDue } from '@/utils/backupReminder';
import { exportFullBackup } from '@/utils/dataExport';

/** Shown on Home once there is data that no recent backup covers. */
export function BackupReminderCard() {
  const t = useAppTheme();
  const lastBackupAt = useSettingsStore((s) => s.lastBackupAt);
  const snoozedUntil = useSettingsStore((s) => s.backupSnoozedUntil);
  const snooze = useSettingsStore((s) => s.snoozeBackupReminder);
  const [firstLogAt, setFirstLogAt] = useState<number | null>(null);
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');

  useFocusEffect(
    useCallback(() => {
      getFirstLogAt().then(setFirstLogAt).catch(() => undefined);
    }, []),
  );

  if (!isBackupDue({ lastBackupAt, snoozedUntil, firstLogAt, now: Date.now() })) {
    return null;
  }

  const backUp = async () => {
    setState('busy');
    try {
      await exportFullBackup();
      setState('idle');
    } catch {
      setState('failed');
    }
  };

  return (
    <Card>
      <View style={styles.row}>
        <MaterialCommunityIcons
          name="shield-alert-outline"
          size={26}
          color={t.colors.warning}
        />
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.colors.text, fontWeight: '700' }}>
            {lastBackupAt == null
              ? 'Your data has no backup'
              : `Last backup: ${formatDistanceToNowStrict(lastBackupAt)} ago`}
          </Text>
          <Text style={{ color: t.colors.textSecondary, fontSize: 13, marginTop: 2 }}>
            {state === 'failed'
              ? "That didn't work. Check your free space and try again."
              : 'It only exists on this phone. Save a copy somewhere else.'}
          </Text>
        </View>
      </View>
      <View style={styles.actions}>
        <Button onPress={() => snooze(7)}>Later</Button>
        <Button
          mode="contained-tonal"
          loading={state === 'busy'}
          disabled={state === 'busy'}
          onPress={backUp}
        >
          Back up now
        </Button>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 12,
  },
});
