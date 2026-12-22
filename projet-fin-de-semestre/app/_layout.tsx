import { Ionicons } from '@expo/vector-icons';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { ErrorBoundaryProps, Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppButton } from '../components/AppButton';
import { Backdrop } from '../components/Backdrop';
import { LiveDoseFeed } from '../components/LiveDoseFeed';
import { ToastProvider, useToast } from '../components/Toast';
import { getDatabase } from '../db';
import { AuthProvider, useAuthUser } from '../hooks/useAuthUser';
import { queryKeys } from '../hooks/useQueries';
import { refreshReminders, takeDose } from '../services/medicationService';
import { prepareNotifications, takeActionId } from '../services/notifications';
import { prepareLocalDataFor, startSync, stopSync } from '../services/sync';
import { colors, spacing, typography } from '../theme';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 1000 * 60 * 5, retry: 1 },
  },
});

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <ScrollView contentContainerStyle={styles.errorScreen}>
      <Ionicons name="alert-circle-outline" size={56} color={colors.missed} />
      <Text style={styles.errorTitle}>Cet écran ne répond plus</Text>
      <Text style={styles.errorText}>
        Vos médicaments et votre historique sont en sécurité. Ils sont enregistrés sur ce téléphone et sauvegardés dans
        votre compte.
      </Text>
      <AppButton title="Recharger l’écran" onPress={() => void retry()} style={styles.errorButton} />
    </ScrollView>
  );
}

function useNotificationActions(sessionReady: boolean) {
  const response = Notifications.useLastNotificationResponse();
  const handled = useRef(new Set<string>());
  const client = useQueryClient();
  const router = useRouter();
  const toast = useToast();

  useEffect(() => {
    if (!response || !sessionReady) return;
    const request = response.notification.request;
    const key = `${request.identifier}|${response.notification.date}|${response.actionIdentifier}`;
    if (handled.current.has(key)) return;
    handled.current.add(key);
    Notifications.clearLastNotificationResponseAsync().catch(() => undefined);

    const doseId = request.content.data?.doseId;
    if (response.actionIdentifier === takeActionId && typeof doseId === 'string') {
      Notifications.dismissNotificationAsync(request.identifier).catch(() => undefined);
      takeDose(doseId)
        .then(() => {
          client.invalidateQueries({ queryKey: queryKeys.doses });
          toast.show({ message: 'Prise enregistrée' });
        })
        .catch(() => toast.show({ message: 'Cette prise n’est plus dans votre planning.', tone: 'error' }));
    }
    router.navigate('/');
  }, [response, sessionReady, client, router, toast]);
}

function AuthGate() {
  const { user, ready } = useAuthUser();
  const segments = useSegments();
  const router = useRouter();
  const client = useQueryClient();
  const [databaseReady, setDatabaseReady] = useState(false);
  const [startupError, setStartupError] = useState(false);
  const [preparedFor, setPreparedFor] = useState<string | null>(null);
  const onLogin = segments[0] === 'login';
  const uid = user?.uid ?? null;
  const sessionReady = uid !== null && preparedFor === uid;

  useNotificationActions(sessionReady);

  useEffect(() => {
    getDatabase()
      .then(() => prepareNotifications().catch(() => undefined))
      .then(() => setDatabaseReady(true))
      .catch(() => setStartupError(true));
  }, []);

  useEffect(() => {
    if (!databaseReady) return;

    if (!uid) {
      stopSync();
      setPreparedFor(null);
      client.clear();
      return;
    }

    let cancelled = false;
    prepareLocalDataFor(uid)
      .then(() => {
        if (cancelled) return;
        setPreparedFor(uid);
        client.invalidateQueries();
        startSync(uid, () => {
          client.invalidateQueries();
          void refreshReminders();
        });
        void refreshReminders();
      })
      .catch(() => setStartupError(true));

    return () => {
      cancelled = true;
    };
  }, [uid, databaseReady, client]);

  useEffect(() => {
    if (!ready || !databaseReady) return;
    if (!uid && !onLogin) router.replace('/login');
    if (uid && onLogin && sessionReady) router.replace('/');
  }, [ready, databaseReady, uid, onLogin, sessionReady, router]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || !sessionReady) return;
      client.invalidateQueries({ queryKey: queryKeys.doses });
      void refreshReminders();
    });
    return () => subscription.remove();
  }, [client, sessionReady]);

  if (startupError) {
    return (
      <View style={styles.loading}>
        <Ionicons name="alert-circle-outline" size={56} color={colors.missed} />
        <Text style={styles.errorTitle}>Medika n’a pas pu ouvrir son stockage</Text>
        <Text style={styles.errorText}>Fermez complètement l’application puis ouvrez-la à nouveau.</Text>
      </View>
    );
  }

  if (!ready || !databaseReady) {
    return (
      <View style={styles.loading}>
        <Backdrop intensity="vivid" />
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="login" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="medication/[id]" options={{ presentation: 'card' }} />
        <Stack.Screen name="search" options={{ presentation: 'card' }} />
      </Stack>
      {sessionReady ? <LiveDoseFeed /> : null}
      {uid && !sessionReady ? (
        <View style={[StyleSheet.absoluteFill, styles.loading]}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : null}
    </View>
  );
}

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <SafeAreaProvider>
        <ToastProvider>
          <AuthProvider>
            <StatusBar style="dark" />
            <AuthGate />
          </AuthProvider>
        </ToastProvider>
      </SafeAreaProvider>
    </QueryClientProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    backgroundColor: colors.background,
  },
  errorScreen: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    backgroundColor: colors.background,
  },
  errorTitle: {
    ...typography.title,
    textAlign: 'center',
  },
  errorText: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
    maxWidth: 400,
  },
  errorButton: {
    alignSelf: 'stretch',
  },
});
