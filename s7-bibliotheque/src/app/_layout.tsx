import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { Suspense } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { migrateDbIfNeeded } from '@/db/migrations';
import { AuthProvider } from '@/features/auth/AuthContext';
import { BooksProvider } from '@/features/books/BooksContext';

const queryClient = new QueryClient();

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
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <BooksProvider>
              <Stack>
                <Stack.Screen name="index" options={{ title: 'Livres' }} />
                <Stack.Screen name="search" options={{ title: 'Rechercher' }} />
                <Stack.Screen name="account" options={{ title: 'Compte' }} />
              </Stack>
            </BooksProvider>
          </AuthProvider>
        </QueryClientProvider>
      </SQLiteProvider>
    </Suspense>
  );
}
