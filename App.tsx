import './global.css';

import { NavigationContainer } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { PaperProvider, Text } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { RootNavigator } from '@/app';
import { DbErrorSnackbar } from '@/components/ui/DbErrorSnackbar';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { getNavigationTheme, type AppTheme } from '@/constants/theme';
import { purgeSoftDeleted, seedDatabase, useMigrations } from '@/db';
import { useResolvedTheme } from '@/hooks/useResolvedTheme';
import { OnboardingScreen } from '@/screens/onboarding/OnboardingScreen';
import { useSettingsStore } from '@/store/settingsStore';
import { syncReminders } from '@/utils/reminders';

function StatusView({
  theme,
  message,
  spinner = false,
}: {
  theme: AppTheme;
  message: string;
  spinner?: boolean;
}) {
  return (
    <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
      {spinner ? (
        <ActivityIndicator size="large" color={theme.colors.primary} />
      ) : null}
      <Text style={[styles.statusText, { color: theme.colors.text }]}>
        {message}
      </Text>
    </View>
  );
}

function AppContent() {
  const theme = useResolvedTheme();
  const navTheme = useMemo(() => getNavigationTheme(theme), [theme]);

  const { success, error } = useMigrations();
  const [seeded, setSeeded] = useState(false);
  const [seedError, setSeedError] = useState<Error | null>(null);

  useEffect(() => {
    if (!success || seeded) return;
    // Leftover undo rows are only clutter, so never block launch on them.
    purgeSoftDeleted()
      .catch(() => undefined)
      .then(seedDatabase)
      .then(() => setSeeded(true))
      .catch((e: unknown) =>
        setSeedError(e instanceof Error ? e : new Error(String(e))),
      );
  }, [success, seeded]);

  const firstLaunch = useSettingsStore((s) => s.firstLaunch);
  const hasHydrated = useSettingsStore((s) => s._hasHydrated);
  const dbError = error ?? seedError;
  const ready = success && seeded && hasHydrated;

  // Reminders follow the saved settings on every launch (and after onboarding).
  useEffect(() => {
    if (ready && !firstLaunch) void syncReminders();
  }, [ready, firstLaunch]);

  return (
    <PaperProvider theme={theme}>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      <DbErrorSnackbar />
      {dbError ? (
        <StatusView theme={theme} message={`Database error: ${dbError.message}`} />
      ) : !ready ? (
        <StatusView theme={theme} message="Setting up GymOS…" spinner />
      ) : firstLaunch ? (
        <OnboardingScreen />
      ) : (
        <NavigationContainer theme={navTheme}>
          <RootNavigator />
        </NavigationContainer>
      )}
    </PaperProvider>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={styles.flex}>
      <SafeAreaProvider>
        <ErrorBoundary label="root">
          <AppContent />
        </ErrorBoundary>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  statusText: { marginTop: 16, fontSize: 16, textAlign: 'center' },
});
