import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Book, BookStatus } from '@/features/books/BooksContext';

export const STATUS_LABELS: Record<BookStatus, string> = {
  reading: 'En cours',
  todo: 'À lire',
  done: 'Terminé',
};
const STATUSES: BookStatus[] = ['todo', 'reading', 'done'];

type Props = {
  book: Book;
  onStatus: (status: BookStatus) => void;
  onRemove: () => void;
};

export function BookRow({ book, onStatus, onRemove }: Props) {
  return (
    <View style={styles.row}>
      <Text style={styles.title}>{book.title}</Text>
      <Text style={styles.author}>{book.author}</Text>
      <View style={styles.actions}>
        {STATUSES.map((status) => {
          const selected = status === book.status;
          return (
            <Pressable
              key={status}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              disabled={selected}
              onPress={() => onStatus(status)}
              style={[styles.chip, selected && styles.chipSelected]}
            >
              <Text style={selected ? styles.chipTextSelected : styles.chipText}>
                {STATUS_LABELS[status]}
              </Text>
            </Pressable>
          );
        })}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Supprimer ${book.title}`}
          onPress={onRemove}
          style={styles.remove}
        >
          <Text style={styles.removeText}>Supprimer</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { padding: 16, gap: 4, borderBottomWidth: 1, borderBottomColor: '#e5e7eb', backgroundColor: '#ffffff' },
  title: { fontSize: 16, fontWeight: '600', color: '#111827' },
  author: { fontSize: 14, color: '#4b5563' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8, alignItems: 'center' },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, backgroundColor: '#f3f4f6' },
  chipSelected: { backgroundColor: '#1d4ed8' },
  chipText: { color: '#374151' },
  chipTextSelected: { color: '#ffffff', fontWeight: '600' },
  remove: { paddingVertical: 8, marginLeft: 'auto' },
  removeText: { color: '#b91c1c' },
});
