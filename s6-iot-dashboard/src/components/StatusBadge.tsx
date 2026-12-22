import { StyleSheet, Text, View } from 'react-native';

export type Tone = 'ok' | 'wait' | 'error';

type Props = {
  label: string;
  value: string;
  tone: Tone;
};

const COLORS: Record<Tone, string> = {
  ok: '#1b7f3b',
  wait: '#9a6700',
  error: '#b42318',
};

export function StatusBadge({ label, value, tone }: Props) {
  return (
    <View style={[styles.badge, { borderColor: COLORS[tone] }]}>
      <Text style={styles.label}>{label}</Text>
      <Text style={[styles.value, { color: COLORS[tone] }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderWidth: 2,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#ffffff',
  },
  label: { fontSize: 16, color: '#333333' },
  value: { fontSize: 16, fontWeight: '700' },
});
