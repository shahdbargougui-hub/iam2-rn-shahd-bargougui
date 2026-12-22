import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, glow, gradients, radius, spacing } from '../theme';

type Props = {
  label: string;
  selected?: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
};

export function Chip({ label, selected = false, onPress, accessibilityLabel }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        selected ? styles.selected : null,
        pressed && !selected ? styles.pressed : null,
      ]}
    >
      <Text style={[styles.label, selected ? styles.labelSelected : null]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 48,
    minWidth: 48,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.rim,
    backgroundColor: colors.glass,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 6px 14px -10px rgba(8, 92, 104, 0.40), inset 0px 1px 0px rgba(255, 255, 255, 0.95)',
  },
  selected: {
    backgroundColor: colors.primary,
    backgroundImage: gradients.primary,
    borderColor: 'rgba(255, 255, 255, 0.38)',
    ...glow.primary,
  },
  pressed: {
    backgroundColor: colors.glassPressed,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
  },
  labelSelected: {
    color: colors.white,
    fontWeight: '700',
  },
});
