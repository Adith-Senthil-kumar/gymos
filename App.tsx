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
import {
  ActiveWorkoutBanner,
  getActiveRouteName,
} from '@/components/workout/ActiveWorkoutBanner';
import { getNavigationTheme, type AppTheme } from '@/constants/theme';
import { seedDatabase, useMigrations } from '@/db';
import { useResolvedTheme } from '@/hooks/useResolvedTheme';
import { OnboardingScreen } from '@/screens/onboarding/OnboardingScreen';
import { useSettingsStore } from '@/store/settingsStore';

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
  const [routeName, setRouteName] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!success || seeded) return;
    seedDatabase()
      .then(() => setSeeded(true))
      .catch((e: unknown) =>
        setSeedError(e instanceof Error ? e : new Error(String(e))),
      );
  }, [success, seeded]);

  const firstLaunch = useSettingsStore((s) => s.firstLaunch);
  const hasHydrated = useSettingsStore((s) => s._hasHydrated);
  const dbError = error ?? seedError;
  const ready = success && seeded && hasHydrated;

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
        <NavigationContainer
          theme={navTheme}
          onStateChange={(state) => setRouteName(getActiveRouteName(state))}
        >
          <RootNavigator />
          <ActiveWorkoutBanner currentRoute={routeName} />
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
