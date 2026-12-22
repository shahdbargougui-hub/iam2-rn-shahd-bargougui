import { StyleSheet, Text } from 'react-native';
import { useNow } from '@/lib/useNow';

type Props = { timestamp: number };

function formatAge(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  return `il y a ${Math.floor(minutes / 60)} h`;
}

export function UpdatedAt({ timestamp }: Props) {
  const now = useNow(30_000);
  if (timestamp === 0) return null;
  return <Text style={styles.text}>Mis à jour {formatAge(Math.max(0, now - timestamp))}</Text>;
}

const styles = StyleSheet.create({
  text: { fontSize: 12, color: '#64748b', paddingHorizontal: 12, paddingTop: 4 },
});
