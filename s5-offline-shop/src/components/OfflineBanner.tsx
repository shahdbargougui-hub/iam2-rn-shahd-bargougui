import { StyleSheet, Text, View } from 'react-native';
import { useIsOnline } from '@/lib/network';

export function OfflineBanner() {
  const isOnline = useIsOnline();
  if (isOnline) return null;
  return (
    <View style={styles.banner} accessibilityRole="alert">
      <Text style={styles.text}>Hors ligne : affichage des données enregistrées.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { backgroundColor: '#92400e', paddingHorizontal: 12, paddingVertical: 8 },
  text: { color: '#ffffff', fontSize: 14, fontWeight: '600', textAlign: 'center' },
});
