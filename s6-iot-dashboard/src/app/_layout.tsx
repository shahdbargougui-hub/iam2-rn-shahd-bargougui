import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { useEffect } from 'react';

import { migrateDbIfNeeded } from '@/db/migrations';
import { configureNotifications } from '@/lib/notifications';

export default function RootLayout() {
  useEffect(() => {
    configureNotifications();
  }, []);

  return (
    <SQLiteProvider databaseName="iot.db" onInit={migrateDbIfNeeded}>
      <Stack>
        <Stack.Screen name="index" options={{ title: 'Tableau de bord IoT' }} />
        <Stack.Screen name="history" options={{ title: 'Historique' }} />
      </Stack>
    </SQLiteProvider>
  );
}
