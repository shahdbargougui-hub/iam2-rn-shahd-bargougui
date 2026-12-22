import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useBooks } from '@/features/books/BooksContext';
import { useBookSearch, type SearchResult } from '@/features/search/openLibrary';

export default function SearchScreen() {
  const [text, setText] = useState('');
  const [submitted, setSubmitted] = useState('');
  const { books, add } = useBooks();
  const { data, isFetching, isError, isPaused, refetch } = useBookSearch(submitted);

  const isAdded = (r: SearchResult) =>
    books.some((b) => b.title === r.title && b.author === r.author);

  return (
    <View style={styles.container}>
      <TextInput
        value={text}
        onChangeText={setText}
        onSubmitEditing={() => setSubmitted(text.trim())}
        placeholder="Titre du livre"
        placeholderTextColor="#6b7280"
        accessibilityLabel="Titre du livre"
        returnKeyType="search"
        autoFocus
        style={styles.input}
      />
      {isFetching && <ActivityIndicator style={styles.message} />}
      {isPaused && <Text style={styles.message}>Pas de réseau : la recherche reprendra ensuite.</Text>}
      {isError && !isFetching && (
        <Pressable accessibilityRole="button" onPress={() => refetch()}>
          <Text style={[styles.message, styles.error]}>
            Open Library est injoignable. Toucher pour réessayer.
          </Text>
        </Pressable>
      )}
      <FlatList
        data={data ?? []}
        keyExtractor={(r) => r.key}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => {
          const added = isAdded(item);
          return (
            <View style={styles.row}>
              <View style={styles.info}>
                <Text style={styles.title}>{item.title}</Text>
                <Text style={styles.author}>
                  {item.author}
                  {item.year !== null ? ` · ${item.year}` : ''}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={added ? `${item.title} déjà ajouté` : `Ajouter ${item.title}`}
                disabled={added}
                onPress={() => add({ title: item.title, author: item.author, status: 'todo' })}
                style={[styles.button, added && styles.buttonDisabled]}
              >
                <Text style={styles.buttonText}>{added ? 'Ajouté' : 'Ajouter'}</Text>
              </Pressable>
            </View>
          );
        }}
        ListEmptyComponent={
          data && !isFetching ? <Text style={styles.message}>Aucun résultat.</Text> : null
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#ffffff' },
  input: { margin: 16, padding: 12, borderWidth: 1, borderColor: '#9ca3af', borderRadius: 8, fontSize: 16, color: '#111827' },
  message: { padding: 16, textAlign: 'center', color: '#4b5563' },
  error: { color: '#991b1b' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderBottomWidth: 1, borderBottomColor: '#e5e7eb' },
  info: { flex: 1, gap: 4 },
  title: { fontSize: 16, fontWeight: '600', color: '#111827' },
  author: { color: '#4b5563' },
  button: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8, backgroundColor: '#1d4ed8' },
  buttonDisabled: { backgroundColor: '#6b7280' },
  buttonText: { color: '#ffffff', fontWeight: '600' },
});
