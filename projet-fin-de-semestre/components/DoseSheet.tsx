import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { DoseWithMedication } from '../db/types';
import { formatDay, formatTime } from '../services/dates';
import { limits } from '../services/validation';
import { colors, spacing, typography } from '../theme';
import { AppButton } from './AppButton';
import { doseState } from './DoseItem';
import { Field } from './Field';
import { Sheet } from './Sheet';
import { StatusChip } from './StatusChip';

type Props = {
  dose: DoseWithMedication | null;
  visible: boolean;
  canTake: boolean;
  busy: boolean;
  onClose: () => void;
  onTake: (note: string) => void;
  onUndo: (note: string) => void;
  onSaveNote: (note: string) => void;
};

export function DoseSheet({ dose, visible, canTake, busy, onClose, onTake, onUndo, onSaveNote }: Props) {
  const [note, setNote] = useState('');

  useEffect(() => {
    if (visible) setNote(dose?.note ?? '');
  }, [visible, dose?.id, dose?.note]);

  if (!dose) return null;

  const state = doseState(dose, new Date());
  const noteChanged = note.trim() !== (dose.note ?? '');

  return (
    <Sheet visible={visible} onClose={onClose} title={`${dose.name} ${dose.dosage}`}>
      <View style={styles.summary}>
        <Text style={styles.when}>
          {formatTime(dose.scheduledAt)} · {formatDay(new Date(dose.scheduledAt))}
        </Text>
        <StatusChip label={state.label} tone={state.tone} icon={state.icon} />
      </View>

      {dose.instructions ? (
        <View style={styles.instructions}>
          <Text style={styles.instructionsLabel}>Instructions</Text>
          <Text style={styles.instructionsText}>{dose.instructions}</Text>
        </View>
      ) : null}

      <Field
        label="Note"
        value={note}
        onChangeText={setNote}
        placeholder="Ex. : pris avec le petit-déjeuner"
        multiline
        maxLength={limits.doseNote}
        style={styles.noteInput}
        hint="Les notes sont conservées avec cette prise et sauvegardées dans votre compte."
      />

      {dose.status !== 'taken' && canTake ? (
        <AppButton title="Marquer comme pris" icon="checkmark" onPress={() => onTake(note)} loading={busy} />
      ) : null}
      {dose.status === 'taken' ? (
        <AppButton title="Marquer comme non pris" variant="outline" onPress={() => onUndo(note)} loading={busy} />
      ) : null}
      {noteChanged ? (
        <AppButton title="Enregistrer la note" variant="secondary" onPress={() => onSaveNote(note)} disabled={busy} />
      ) : null}
      <AppButton title="Fermer" variant="ghost" onPress={onClose} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  summary: {
    gap: spacing.sm,
  },
  when: {
    ...typography.body,
    color: colors.textMuted,
  },
  instructions: {
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: 12,
    backgroundColor: colors.amberSoft,
  },
  instructionsLabel: {
    ...typography.label,
    color: colors.amber,
  },
  instructionsText: {
    ...typography.body,
  },
  noteInput: {
    minHeight: 96,
    paddingTop: spacing.md - 2,
    paddingBottom: spacing.md - 2,
    textAlignVertical: 'top',
  },
});
