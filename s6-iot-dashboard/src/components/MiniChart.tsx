import { StyleSheet, View } from 'react-native';

type Props = {
  // Oldest value first, newest value last.
  values: number[];
  height?: number;
};

export function MiniChart({ values, height = 120 }: Props) {
  if (values.length === 0) {
    return null;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;

  return (
    <View
      style={[styles.chart, { height }]}
      accessible
      accessibilityLabel={`Graphique de ${values.length} mesures, de ${min.toFixed(1)} à ${max.toFixed(1)} degrés`}
    >
      {values.map((value, index) => (
        <View
          key={index}
          style={[styles.bar, { height: `${20 + ((value - min) / range) * 80}%` }]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#d0d5dd',
  },
  bar: { flex: 1, backgroundColor: '#1d4ed8', borderRadius: 2 },
});
