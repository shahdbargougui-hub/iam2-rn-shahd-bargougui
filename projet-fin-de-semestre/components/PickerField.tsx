import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '../theme';
import { IconName } from './AppButton';

type Props = {
  label: string;
  value: string;
  icon: IconName;
  onPress: () => void;
  error?: string;
  accessibilityHint?: string;
};

export function PickerField({ label, value, icon, onPress, error, accessibilityHint }: Props) {
  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${value}`}
        accessibilityHint={accessibilityHint ?? 'Ouvre un sélecteur'}
        onPress={onPress}
        style={({ pressed }) => [styles.box, error ? styles.boxError : null, pressed ? styles.pressed : null]}
      >
        <Text style={styles.value} numberOfLines={1}>
          {value}
        </Text>
        <Ionicons name={icon} size={21} color={colors.primary} />
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.xs + 2,
    flex: 1,
  },
  label: {
    ...typography.label,
  },
  box: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
    boxShadow: '0px 6px 14px -10px rgba(8, 92, 104, 0.35), inset 0px 1px 0px rgba(255, 255, 255, 0.95)',
    gap: spacing.sm,
  },
  boxError: {
    borderColor: colors.missed,
  },
  pressed: {
    backgroundColor: colors.glassPressed,
  },
  value: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    fontVariant: ['tabular-nums'],
    flexShrink: 1,
  },
  error: {
    fontSize: 14,
    lineHeight: 19,
    color: colors.missed,
    fontWeight: '600',
  },
});
