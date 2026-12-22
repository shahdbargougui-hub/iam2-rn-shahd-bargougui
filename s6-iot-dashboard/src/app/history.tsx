import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { MiniChart } from '@/components/MiniChart';
import { useReadings } from '@/features/history/useReadings';

export default function HistoryScreen() {
  const history = useReadings();

  if (history.isLoading) {
    return <ActivityIndicator style={styles.center} size="large" />;
  }

  // The query returns the newest first; the chart reads from left (old) to right (new).
  const temperatures = history.readings.map((r) => r.temperature).reverse();

  return (
    <FlatList
      data={history.readings}
      keyExtractor={(item) => String(item.id)}
      refreshControl={<RefreshControl refreshing={false} onRefresh={history.reload} />}
      contentContainerStyle={styles.container}
      ListHeaderComponent={
        <View style={styles.header}>
          {history.error ? <Text style={styles.error}>{history.error}</Text> : null}
          <Text style={styles.text}>
            {history.stats.n} mesures enregistrées
            {history.stats.min !== null && history.stats.max !== null && history.stats.avg !== null
              ? ` ; min ${history.stats.min.toFixed(1)} °C, max ${history.stats.max.toFixed(1)} °C, moyenne ${history.stats.avg.toFixed(1)} °C`
              : ''}
          </Text>
          <MiniChart values={temperatures} />
          <Text style={styles.muted}>Tirez la liste vers le bas pour la mettre à jour.</Text>
          <Pressable style={styles.button} onPress={history.clear} accessibilityRole="button">
            <Text style={styles.buttonText}>Vider l'historique</Text>
          </Pressable>
        </View>
      }
      ListEmptyComponent={<Text style={styles.muted}>Aucune mesure enregistrée pour le moment.</Text>}
      renderItem={({ item }) => (
        <View style={styles.row}>
          <Text style={styles.text}>{new Date(item.received_at).toLocaleTimeString('fr-FR')}</Text>
          <Text style={styles.text}>{item.temperature.toFixed(1)} °C</Text>
          <Text style={styles.text}>{item.humidity.toFixed(0)} %</Text>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  center: { flex: 1 },
  container: { padding: 16, gap: 8 },
  header: { gap: 12, marginBottom: 8 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  text: { fontSize: 16 },
  muted: { fontSize: 14, color: '#555555' },
  error: { color: '#b42318', fontSize: 14 },
  button: { borderWidth: 2, borderColor: '#b42318', padding: 12, borderRadius: 8, alignItems: 'center' },
  buttonText: { color: '#b42318', fontSize: 16, fontWeight: '700' },
});
