import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatClock, parseTimeKey, toTimeKey } from '../services/dates';
import { colors, glass, spacing, typography } from '../theme';
import { AppButton } from './AppButton';
import { Chip } from './Chip';
import { Sheet } from './Sheet';

const presets = [
  { label: 'Matin', value: '08:00' },
  { label: 'Midi', value: '12:00' },
  { label: 'Soir', value: '18:00' },
  { label: 'Coucher', value: '22:00' },
];

const minuteStep = 5;

type Props = {
  visible: boolean;
  title: string;
  value: string;
  onCancel: () => void;
  onConfirm: (value: string) => void;
};

function Stepper({
  label,
  value,
  onDecrease,
  onIncrease,
}: {
  label: string;
  value: string;
  onDecrease: () => void;
  onIncrease: () => void;
}) {
  return (
    <View style={styles.stepperRow}>
      <Text style={styles.stepperLabel}>{label}</Text>
      <View style={styles.stepper}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Diminuer ${label.toLowerCase()}`}
          onPress={onDecrease}
          style={({ pressed }) => [styles.stepButton, pressed ? styles.stepPressed : null]}
        >
          <Ionicons name="remove" size={26} color={colors.primaryDeep} />
        </Pressable>
        <Text
          style={styles.stepValue}
          accessibilityRole="adjustable"
          accessibilityLabel={`${label} ${value}`}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(event) => {
            if (event.nativeEvent.actionName === 'increment') onIncrease();
            if (event.nativeEvent.actionName === 'decrement') onDecrease();
          }}
        >
          {value}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Augmenter ${label.toLowerCase()}`}
          onPress={onIncrease}
          style={({ pressed }) => [styles.stepButton, pressed ? styles.stepPressed : null]}
        >
          <Ionicons name="add" size={26} color={colors.primaryDeep} />
        </Pressable>
      </View>
    </View>
  );
}

export function TimePickerSheet({ visible, title, value, onCancel, onConfirm }: Props) {
  const [time, setTime] = useState(() => parseTimeKey(value));

  useEffect(() => {
    if (visible) setTime(parseTimeKey(value));
  }, [visible, value]);

  const shiftHours = (amount: number) =>
    setTime((current) => ({ ...current, hours: (current.hours + amount + 24) % 24 }));

  const shiftMinutes = (direction: 1 | -1) =>
    setTime((current) => {
      const next =
        direction > 0
          ? Math.floor(current.minutes / minuteStep) * minuteStep + minuteStep
          : Math.ceil(current.minutes / minuteStep) * minuteStep - minuteStep;
      const total = current.hours * 60 + next;
      const wrapped = (total + 24 * 60) % (24 * 60);
      return { hours: Math.floor(wrapped / 60), minutes: wrapped % 60 };
    });

  const key = toTimeKey(time.hours, time.minutes);

  return (
    <Sheet visible={visible} onClose={onCancel} title={title}>
      <Text style={styles.display} accessibilityLiveRegion="polite">
        {formatClock(key)}
      </Text>

      <View style={styles.steppers}>
        <Stepper
          label="Heures"
          value={String(time.hours).padStart(2, '0')}
          onDecrease={() => shiftHours(-1)}
          onIncrease={() => shiftHours(1)}
        />
        <Stepper
          label="Minutes"
          value={String(time.minutes).padStart(2, '0')}
          onDecrease={() => shiftMinutes(-1)}
          onIncrease={() => shiftMinutes(1)}
        />
      </View>

      <View style={styles.presets}>
        {presets.map((preset) => (
          <Chip
            key={preset.value}
            label={`${preset.label} ${formatClock(preset.value)}`}
            selected={key === preset.value}
            onPress={() => setTime(parseTimeKey(preset.value))}
          />
        ))}
      </View>

      <AppButton title="Valider l’heure" onPress={() => onConfirm(key)} />
      <AppButton title="Annuler" variant="ghost" onPress={onCancel} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  display: {
    fontSize: 52,
    lineHeight: 58,
    fontWeight: '800',
    letterSpacing: -1.2,
    color: colors.text,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  steppers: {
    gap: spacing.sm,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepperLabel: {
    ...typography.label,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  stepButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    ...glass.orb,
  },
  stepPressed: {
    backgroundImage: [],
    backgroundColor: colors.glassPressed,
  },
  stepValue: {
    ...typography.time,
    minWidth: 48,
    textAlign: 'center',
  },
  presets: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
