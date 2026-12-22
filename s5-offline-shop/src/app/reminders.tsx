import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { StateView } from '@/components/StateView';
import {
  useCancelReminder,
  useReminders,
  useScheduleDailyReminder,
} from '@/features/reminders/useReminders';

function parseTime(text: string): { hour: number; minute: number } | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
  if (match === null) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return hour < 24 && minute < 60 ? { hour, minute } : null;
}

export default function RemindersScreen() {
  const [timeText, setTimeText] = useState('18:00');
  const time = parseTime(timeText);
  const reminders = useReminders();
  const schedule = useScheduleDailyReminder();
  const cancel = useCancelReminder();
  const canSchedule = time !== null && !schedule.isPending;

  return (
    <View style={styles.container}>
      <View style={styles.form}>
        <Text style={styles.label}>Heure du rappel (HH:MM)</Text>
        <TextInput
          style={styles.input}
          value={timeText}
          onChangeText={setTimeText}
          placeholder="18:00"
          keyboardType="numbers-and-punctuation"
          accessibilityLabel="Heure du rappel"
        />
        <Pressable
          style={[styles.button, canSchedule ? null : styles.buttonDisabled]}
          disabled={!canSchedule}
          onPress={() => {
            if (time !== null) schedule.mutate(time);
          }}
        >
          <Text style={styles.buttonText}>Rappel quotidien</Text>
        </Pressable>
        {schedule.isSuccess && schedule.data === null ? (
          <Text style={styles.error}>Notifications refusées : autorisez-les dans les réglages.</Text>
        ) : null}
        {schedule.isError || cancel.isError ? (
          <Text style={styles.error}>Opération impossible. Réessayez.</Text>
        ) : null}
      </View>
      {reminders.isPending ? (
        <StateView kind="loading" />
      ) : reminders.isError ? (
        <StateView
          kind="error"
          message="Impossible de lire les rappels."
          onRetry={() => reminders.refetch()}
        />
      ) : (
        <FlatList
          data={reminders.data}
          keyExtractor={(item) => item.id}
          contentContainerStyle={reminders.data.length === 0 ? styles.emptyContent : null}
          ListEmptyComponent={<StateView kind="empty" message="Aucun rappel programmé." />}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <View style={styles.info}>
                <Text style={styles.title}>{item.title}</Text>
                <Text style={styles.meta}>{item.body}</Text>
              </View>
              <Pressable onPress={() => cancel.mutate(item.id)}>
                <Text style={styles.cancel}>Annuler</Text>
              </Pressable>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  form: { padding: 16, gap: 8 },
  label: { fontSize: 14, color: '#475569' },
  input: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#94a3b8',
    borderRadius: 8,
    backgroundColor: '#ffffff',
    fontSize: 16,
  },
  button: { backgroundColor: '#1d4ed8', padding: 14, borderRadius: 8, alignItems: 'center' },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  error: { color: '#b91c1c' },
  emptyContent: { flexGrow: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    backgroundColor: '#ffffff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#cbd5e1',
  },
  info: { flex: 1 },
  title: { fontSize: 16, fontWeight: '600', color: '#0f172a' },
  meta: { fontSize: 14, color: '#64748b', marginTop: 2 },
  cancel: { color: '#b91c1c', fontWeight: '600' },
});
