import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { Suspense } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { migrateDbIfNeeded } from '@/db/migrations';

export default function RootLayout() {
  return (
    <Suspense
      fallback={
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" />
        </View>
      }
    >
      <SQLiteProvider databaseName="books.db" onInit={migrateDbIfNeeded} useSuspense>
        <Stack>
          <Stack.Screen name="index" options={{ title: 'Livres' }} />
        </Stack>
      </SQLiteProvider>
    </Suspense>
  );
}
