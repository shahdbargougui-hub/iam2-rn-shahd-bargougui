import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

type Props = {
  onAdd: (book: { title: string; author: string; status: 'todo' }) => Promise<void>;
};

export function AddBookForm({ onAdd }: Props) {
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const canSubmit = title.trim().length > 0 && author.trim().length > 0;

  async function submit() {
    if (!canSubmit) return;
    await onAdd({ title: title.trim(), author: author.trim(), status: 'todo' });
    setTitle('');
    setAuthor('');
  }

  return (
    <View style={styles.form}>
      <TextInput
        style={styles.input}
        placeholder="Titre"
        placeholderTextColor="#6b7280"
        value={title}
        onChangeText={setTitle}
      />
      <TextInput
        style={styles.input}
        placeholder="Auteur"
        placeholderTextColor="#6b7280"
        value={author}
        onChangeText={setAuthor}
      />
      <Pressable
        accessibilityRole="button"
        disabled={!canSubmit}
        onPress={submit}
        style={[styles.button, !canSubmit && styles.buttonDisabled]}
      >
        <Text style={styles.buttonText}>Ajouter</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { paddingHorizontal: 16, paddingBottom: 12, gap: 8 },
  input: { padding: 10, borderWidth: 1, borderColor: '#9ca3af', borderRadius: 8, fontSize: 16, color: '#111827' },
  button: { padding: 12, borderRadius: 8, alignItems: 'center', backgroundColor: '#1d4ed8' },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: '#ffffff', fontWeight: '600' },
});
