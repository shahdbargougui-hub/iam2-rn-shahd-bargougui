import { Ionicons } from '@expo/vector-icons';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { DoseWithMedication } from '../db/types';
import { formatTime } from '../services/dates';
import { colors, glass, radius, spacing, typography } from '../theme';
import { medicationFormMeta, uiAssets } from '../theme/assets';
import { AppButton, IconName } from './AppButton';
import { ChipTone, StatusChip } from './StatusChip';

export function doseState(dose: DoseWithMedication, now: Date): { label: string; tone: ChipTone; icon: IconName } {
  if (dose.status === 'taken') {
    return {
      label: dose.takenAt ? `Pris à ${formatTime(dose.takenAt)}` : 'Pris',
      tone: 'taken',
      icon: 'checkmark-circle',
    };
  }
  if (dose.status === 'missed') return { label: 'Manqué', tone: 'missed', icon: 'close-circle' };
  if (new Date(dose.scheduledAt) <= now) return { label: 'À prendre', tone: 'due', icon: 'alarm-outline' };
  return { label: 'Prévu', tone: 'neutral', icon: 'time-outline' };
}

type Props = {
  dose: DoseWithMedication;
  now: Date;
  canTake: boolean;
  busy?: boolean;
  onTake: () => void;
  onOpen: () => void;
};

export function DoseItem({ dose, now, canTake, busy, onTake, onOpen }: Props) {
  const state = doseState(dose, now);
  const time = formatTime(dose.scheduledAt);
  const showTake = canTake && dose.status !== 'taken';
  const form = medicationFormMeta[dose.form];
  const done = dose.status === 'taken';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${time}, ${dose.name} ${dose.dosage}. ${state.label}${dose.note ? '. Contient une note' : ''}`}
      accessibilityHint="Ouvre les détails et notes de cette prise"
      onPress={onOpen}
      style={({ pressed }) => [styles.card, done ? glass.subtle : glass.card, pressed ? styles.pressed : null]}
    >
      <View style={styles.topRow}>
        <View style={styles.infoCol}>
          <View style={styles.timeRow}>
            <Text style={[styles.time, done ? styles.timeDone : null]}>{time}</Text>
            <StatusChip label={state.label} tone={state.tone} icon={state.icon} />
            {dose.note ? <Ionicons name="document-text-outline" size={17} color={colors.textMuted} /> : null}
          </View>

          <Text style={styles.name} numberOfLines={2}>
            {dose.name} <Text style={styles.dosage}>{dose.dosage}</Text>
          </Text>

          <Text style={styles.subtitle} numberOfLines={2}>
            {dose.instructions ? `${form.unitHint} · ${dose.instructions}` : form.unitHint}
          </Text>
        </View>

        <View style={styles.bubble}>
          <Image source={done ? uiAssets.checkCapsule : form.image} style={styles.visual} resizeMode="contain" />
        </View>
      </View>

      {showTake ? (
        <AppButton
          title="Prendre"
          icon="checkmark"
          size="compact"
          onPress={onTake}
          disabled={busy}
          loading={busy}
          style={styles.takeButton}
          accessibilityLabel={`Marquer ${dose.name} ${dose.dosage} comme pris`}
        />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm + 4,
  },
  pressed: {
    backgroundColor: colors.glassPressed,
    transform: [{ scale: 0.99 }],
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  infoCol: {
    flex: 1,
    gap: spacing.xs,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  time: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.primaryDeep,
    fontVariant: ['tabular-nums'],
  },
  timeDone: {
    color: colors.taken,
  },
  name: {
    ...typography.heading,
    fontSize: 18,
  },
  dosage: {
    fontWeight: '500',
    color: colors.primaryDeep,
  },
  subtitle: {
    ...typography.caption,
  },
  bubble: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    ...glass.orb,
  },
  visual: {
    width: 50,
    height: 50,
  },
  takeButton: {
    minHeight: 46,
  },
});
