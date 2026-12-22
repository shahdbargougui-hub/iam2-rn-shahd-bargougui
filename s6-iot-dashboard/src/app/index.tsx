import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { MetricCard } from '@/components/MetricCard';
import { StatusBadge } from '@/components/StatusBadge';
import { useThresholdAlert } from '@/features/alerts/useThresholdAlert';
import { connectionBadge, deviceBadge, ledLabel } from '@/features/device/labels';
import { useDevice } from '@/features/device/useDevice';
import { STUDENT_ID } from '@/lib/config';

const DEFAULT_THRESHOLD = 30;

export default function DashboardScreen() {
  const device = useDevice();
  const broker = connectionBadge(device.connection);
  const status = deviceBadge(device.deviceStatus);

  const [thresholdInput, setThresholdInput] = useState(String(DEFAULT_THRESHOLD));
  const [threshold, setThreshold] = useState(DEFAULT_THRESHOLD);

  useThresholdAlert(device.reading, threshold);

  const trimmedInput = thresholdInput.trim();
  const parsedInput = Number(trimmedInput.replace(',', '.'));
  const isThresholdValid = trimmedInput !== '' && Number.isFinite(parsedInput);

  const handleThresholdChange = (text: string) => {
    setThresholdInput(text);
    const trimmed = text.trim();
    if (trimmed === '') {
      return;
    }
    const parsed = Number(trimmed.replace(',', '.'));
    if (Number.isFinite(parsed)) {
      setThreshold(parsed);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Appareil {STUDENT_ID}</Text>
      <StatusBadge label="Broker" value={broker.value} tone={broker.tone} />
      <StatusBadge label="Appareil" value={status.value} tone={status.tone} />

      <View style={styles.row}>
        <MetricCard label="Température" value={device.reading ? `${device.reading.t.toFixed(1)} °C` : '--'} />
        <MetricCard label="Humidité" value={device.reading ? `${device.reading.h.toFixed(0)} %` : '--'} />
      </View>

      <View style={styles.field}>
        <Text style={styles.text}>Seuil d'alerte (°C)</Text>
        <TextInput
          style={[styles.input, !isThresholdValid && styles.inputInvalid]}
          value={thresholdInput}
          onChangeText={handleThresholdChange}
          keyboardType="numeric"
          placeholder={String(DEFAULT_THRESHOLD)}
          accessibilityLabel="Seuil d'alerte (°C)"
        />
        {!isThresholdValid ? (
          <Text style={styles.error}>Valeur invalide — seuil actif : {threshold} °C</Text>
        ) : null}
      </View>

      <Text style={styles.muted}>
        {device.reading
          ? `Dernière mesure reçue à ${new Date(device.reading.receivedAt).toLocaleTimeString('fr-FR')}`
          : 'En attente de la première mesure (une toutes les 5 secondes).'}
      </Text>
      <Text style={styles.muted}>Mesures enregistrées sur le téléphone : {device.savedCount}</Text>
      <Link href="/history" style={styles.link}>
        Voir l'historique
      </Link>

      <Text style={styles.text}>LED : {ledLabel(device.led)}</Text>
      <Pressable
        style={[styles.button, !device.canToggleLed && styles.buttonDisabled]}
        onPress={device.toggleLed}
        disabled={!device.canToggleLed}
        accessibilityRole="button"
      >
        <Text style={styles.buttonText}>
          {device.pendingLed
            ? "En attente de l'appareil"
            : device.led === 'on'
              ? 'Éteindre la LED'
              : 'Allumer la LED'}
        </Text>
      </Pressable>
      {device.ledError ? <Text style={styles.error}>{device.ledError}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  title: { fontSize: 20, fontWeight: '700' },
  row: { flexDirection: 'row', gap: 12 },
  field: { gap: 4 },
  input: {
    borderWidth: 1,
    borderColor: '#d0d5dd',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    backgroundColor: '#ffffff',
  },
  inputInvalid: { borderColor: '#b42318' },
  muted: { fontSize: 14, color: '#555555' },
  text: { fontSize: 16 },
  button: { backgroundColor: '#1d4ed8', padding: 14, borderRadius: 8, alignItems: 'center' },
  buttonDisabled: { backgroundColor: '#9ca3af' },
  buttonText: { color: '#ffffff', fontSize: 16, fontWeight: '700' },
  error: { color: '#b42318', fontSize: 14 },
  link: { fontSize: 16, color: '#1d4ed8', textDecorationLine: 'underline' },
});
