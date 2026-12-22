/**
 * Web version of the root layout – omits SQLiteProvider (expo-sqlite/wa-sqlite
 * is not available on web). The web shims for readingRepo / useReadings use
 * in-memory storage instead.
 */
import { Stack } from 'expo-router';
import { useEffect } from 'react';

import { configureNotifications } from '@/lib/notifications';

export default function RootLayout() {
  useEffect(() => {
    configureNotifications();
  }, []);

  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: 'Tableau de bord IoT' }} />
      <Stack.Screen name="history" options={{ title: 'Historique' }} />
    </Stack>
  );
}
