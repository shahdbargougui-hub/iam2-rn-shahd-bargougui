import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { migrateDbIfNeeded } from '@/db/migrations';
import { AuthProvider } from '@/features/auth/AuthContext';
import { useAppFocus } from '@/lib/appFocus';
import { connectOnlineManager } from '@/lib/network';
import { configureNotifications } from '@/lib/notifications';
import {
  CACHE_BUSTER,
  ONE_DAY,
  persister,
  queryClient,
  shouldPersistQuery,
} from '@/lib/queryClient';

connectOnlineManager();
configureNotifications();

export default function RootLayout() {
  useAppFocus();
  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister,
        maxAge: ONE_DAY,
        buster: CACHE_BUSTER,
        dehydrateOptions: { shouldDehydrateQuery: shouldPersistQuery },
      }}
    >
      <SQLiteProvider databaseName="shop.db" onInit={migrateDbIfNeeded}>
        <AuthProvider>
          <Stack>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="product/[id]" options={{ title: 'Produit' }} />
            <Stack.Screen name="reminders" options={{ title: 'Mes rappels' }} />
          </Stack>
        </AuthProvider>
      </SQLiteProvider>
    </PersistQueryClientProvider>
  );
}
