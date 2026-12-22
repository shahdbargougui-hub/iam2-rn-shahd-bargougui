import { Link } from 'expo-router';
import { ActivityIndicator, Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { BookRow, STATUS_LABELS } from '@/components/BookRow';
import { AddBookForm } from '@/components/AddBookForm';
import { useBooks, type BookStatus, type SyncState } from '@/features/books/BooksContext';

const ORDER: BookStatus[] = ['reading', 'todo', 'done'];
const SYNC_LABELS: Record<SyncState, string> = {
  local: 'Sur ce téléphone uniquement',
  syncing: 'Synchronisation en attente…',
  synced: 'Synchronisé',
  error: 'Erreur de synchronisation',
};

export default function HomeScreen() {
  const { books, loading, syncState, syncError, add, setStatus, remove, retrySync } = useBooks();
  const sections = ORDER.map((status) => ({
    title: STATUS_LABELS[status],
    data: books.filter((b) => b.status === status),
  })).filter((s) => s.data.length > 0);

  return (
    <View style={styles.container}>
      <View style={styles.bar}>
        <Link href="/search" style={styles.link}>
          Rechercher un livre
        </Link>
        <Link href="/account" style={styles.link}>
          Compte
        </Link>
      </View>
      <Text style={styles.sync}>{SYNC_LABELS[syncState]}</Text>
      {syncError !== null && (
        <Pressable accessibilityRole="button" onPress={retrySync} style={styles.error}>
          <Text style={styles.errorText}>{syncError} Toucher pour réessayer.</Text>
        </Pressable>
      )}
      <AddBookForm onAdd={add} />
      {loading ? (
        <ActivityIndicator size="large" style={styles.loading} />
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(book) => String(book.id)}
          renderSectionHeader={({ section }) => (
            <Text style={styles.header}>
              {section.title} ({section.data.length})
            </Text>
          )}
          renderItem={({ item }) => (
            <BookRow
              book={item}
              onStatus={(status) => setStatus(item.id, status)}
              onRemove={() => remove(item.id)}
            />
          )}
          ListEmptyComponent={
            <Text style={styles.empty}>Aucun livre pour l’instant. Ajoutez-en un.</Text>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#ffffff' },
  bar: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8 },
  link: { color: '#1d4ed8', fontSize: 16, fontWeight: '600', paddingVertical: 8 },
  sync: { paddingHorizontal: 16, paddingBottom: 8, color: '#4b5563' },
  error: { marginHorizontal: 16, marginBottom: 8, padding: 12, borderRadius: 8, backgroundColor: '#fee2e2' },
  errorText: { color: '#991b1b' },
  loading: { marginTop: 48 },
  header: { paddingHorizontal: 16, paddingVertical: 8, fontWeight: '700', color: '#111827', backgroundColor: '#f3f4f6' },
  empty: { padding: 32, textAlign: 'center', color: '#4b5563' },
});
