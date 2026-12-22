import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, usePreventRemove, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppButton } from '../../components/AppButton';
import { Backdrop } from '../../components/Backdrop';
import { Card } from '../../components/Card';
import { Chip } from '../../components/Chip';
import { DatePickerSheet } from '../../components/DatePickerSheet';
import { EmptyState } from '../../components/EmptyState';
import { Field } from '../../components/Field';
import { Floating } from '../../components/Floating';
import { PickerField } from '../../components/PickerField';
import { TimePickerSheet } from '../../components/TimePickerSheet';
import { useToast } from '../../components/Toast';
import { MedicationForm } from '../../db/types';
import { queryKeys, useMedication } from '../../hooks/useQueries';
import {
  addDays,
  daysBetween,
  formatClock,
  formatDateSlash,
  formatDateWithWeekday,
  parseDateKey,
  toDateKey,
} from '../../services/dates';
import { describeFrequencyFr } from '../../services/doseSlots';
import { createMedication, deleteMedication, updateMedication } from '../../services/medicationService';
import { requestNotificationPermission } from '../../services/notifications';
import {
  DraftErrors,
  emptyDraft,
  limits,
  MedicationDraft,
  presetTimes,
  sameDraft,
  toMedicationInput,
  validateMedicationFr,
} from '../../services/validation';
import { colors, glass, glow, luminous, luminousPressed, radius, spacing, typography } from '../../theme';
import { medicationFormMeta, medicationForms, uiAssets } from '../../theme/assets';

const durations = [
  { label: '1 sem.', days: 7 },
  { label: '2 sem.', days: 14 },
  { label: '1 mois', days: 30 },
  { label: '3 mois', days: 90 },
  { label: '6 mois', days: 180 },
];

const instructionChips = [
  'À prendre au repas',
  'À jeun',
  'Avant le petit-déjeuner',
  'Au coucher',
  'Avec un grand verre d’eau',
];

type Picker = { kind: 'time'; index: number } | { kind: 'start' } | { kind: 'end' } | null;

function lengthInDays(draft: MedicationDraft): number {
  return daysBetween(parseDateKey(draft.startDate), parseDateKey(draft.endDate)) + 1;
}

export default function MedicationScreen() {
  const params = useLocalSearchParams<{ id: string; name?: string }>();
  const isNew = params.id === 'new';
  const router = useRouter();
  const client = useQueryClient();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const existing = useMedication(isNew ? undefined : params.id);

  const [editing, setEditing] = useState(isNew);
  const [initial, setInitial] = useState<MedicationDraft | null>(() =>
    isNew ? emptyDraft(new Date(), typeof params.name === 'string' ? params.name : '') : null
  );
  const [draft, setDraft] = useState<MedicationDraft | null>(initial);
  const [errors, setErrors] = useState<DraftErrors>({});
  const [saving, setSaving] = useState(false);
  const [picker, setPicker] = useState<Picker>(null);
  const [allowLeave, setAllowLeave] = useState(false);

  useEffect(() => {
    if (isNew || !existing.data) return;
    const loaded: MedicationDraft = {
      name: existing.data.name,
      dosage: existing.data.dosage,
      form: existing.data.form,
      times: existing.data.times,
      startDate: existing.data.startDate,
      endDate: existing.data.endDate,
      notes: existing.data.notes,
    };
    setInitial(loaded);
    setDraft(loaded);
  }, [isNew, existing.data]);

  const dirty = Boolean(editing && draft && initial && !sameDraft(draft, initial));

  const disablePrevention = usePreventRemove(dirty && !allowLeave, ({ repeat }) => {
    Alert.alert('Annuler les modifications ?', 'Vos modifications sur ce médicament ne sont pas encore enregistrées.', [
      { text: 'Continuer', style: 'cancel' },
      {
        text: 'Abandonner',
        style: 'destructive',
        onPress: () => {
          setAllowLeave(true);
          repeat();
        },
      },
    ]);
  });

  function leave() {
    setAllowLeave(true);
    disablePrevention();
    if (router.canGoBack()) router.back();
    else router.replace('/medications');
  }

  if (!isNew && existing.isSuccess && !existing.data) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <Backdrop />
        <EmptyState
          image={uiAssets.pillbox}
          title="Ce médicament a été supprimé"
          message="Il a peut-être été retiré depuis un autre appareil."
          actionTitle="Retour aux médicaments"
          onAction={leave}
        />
      </View>
    );
  }

  if (!draft) {
    return (
      <View style={[styles.screen, styles.center]}>
        <Backdrop />
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const update = (patch: Partial<MedicationDraft>) => {
    setDraft((current) => (current ? { ...current, ...patch } : current));
    setErrors((current) => {
      const next = { ...current };
      for (const key of Object.keys(patch) as (keyof MedicationDraft)[]) delete next[key];
      return next;
    });
  };

  const setTimesPerDay = (count: number) => {
    const times = draft.times.slice(0, count);
    for (const preset of presetTimes) {
      if (times.length >= count) break;
      if (!times.includes(preset)) times.push(preset);
    }
    update({ times });
  };

  const setStart = (startDate: string) => {
    const length = Math.max(1, lengthInDays(draft));
    update({ startDate, endDate: toDateKey(addDays(parseDateKey(startDate), length - 1)) });
  };

  const addInstruction = (text: string) => {
    const current = draft.notes.trim();
    if (current.toLowerCase().includes(text.toLowerCase())) return;
    update({ notes: current ? `${current.replace(/[.\s]+$/, '')}. ${text}.` : `${text}.` });
  };

  const cycleForm = () => {
    const idx = medicationForms.indexOf(draft.form);
    const nextForm = medicationForms[(idx + 1) % medicationForms.length] as MedicationForm;
    update({ form: nextForm });
  };

  async function save() {
    if (!draft) return;
    const found = validateMedicationFr(draft);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      toast.show({ message: 'Vérifiez les champs indiqués en rouge.', tone: 'error' });
      return;
    }

    setSaving(true);
    try {
      const input = toMedicationInput(draft);
      const remindersOn = await requestNotificationPermission().catch(() => false);
      if (isNew) {
        await createMedication(input);
      } else {
        await updateMedication(params.id, input);
      }
      await Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.medications }),
        client.invalidateQueries({ queryKey: queryKeys.doses }),
      ]);
      toast.show({
        message: remindersOn
          ? isNew
            ? `${input.name} ajouté`
            : 'Modifications enregistrées'
          : 'Enregistré. Activez les notifications dans Profil pour recevoir vos rappels.',
        tone: remindersOn ? 'success' : 'neutral',
      });
      if (isNew) {
        leave();
      } else {
        setInitial({ ...draft, ...input, form: input.form ?? 'capsule' });
        setEditing(false);
      }
    } catch {
      toast.show({ message: 'Le médicament n’a pas pu être enregistré. Réessayez.', tone: 'error' });
    } finally {
      setSaving(false);
    }
  }

  function confirmDelete() {
    if (!draft) return;
    Alert.alert(
      `Supprimer ${draft.name || 'ce médicament'} ?`,
      'Il sera retiré de votre planning, ses rappels seront annulés et son historique sera supprimé.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteMedication(params.id);
              await Promise.all([
                client.invalidateQueries({ queryKey: queryKeys.medications }),
                client.invalidateQueries({ queryKey: queryKeys.doses }),
              ]);
              toast.show({ message: `${draft.name} supprimé`, tone: 'neutral' });
              leave();
            } catch {
              toast.show({ message: 'La suppression a échoué. Réessayez.', tone: 'error' });
            }
          },
        },
      ]
    );
  }

  const formMeta = medicationFormMeta[draft.form];
  const length = lengthInDays(draft);

  // ---------------------------------------------------------------------------
  // Detail View (Mockup Screen 7)
  // ---------------------------------------------------------------------------
  if (!editing && !isNew && existing.data) {
    const med = existing.data;
    const medForm = medicationFormMeta[med.form];

    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <Backdrop />
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Retour"
            onPress={leave}
            style={({ pressed }) => [styles.headerButton, pressed ? styles.headerPressed : null]}
          >
            <Ionicons name="arrow-back" size={23} color={colors.text} />
          </Pressable>

          <View style={styles.headerActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Voir sur openFDA"
              onPress={() => router.push({ pathname: '/search', params: { q: med.name } })}
              style={({ pressed }) => [styles.headerButton, pressed ? styles.headerPressed : null]}
            >
              <Ionicons name="book-outline" size={21} color={colors.primaryDeep} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Supprimer ce médicament"
              onPress={confirmDelete}
              style={({ pressed }) => [styles.headerButton, pressed ? styles.headerPressed : null]}
            >
              <Ionicons name="trash-outline" size={21} color={colors.missed} />
            </Pressable>
          </View>
        </View>

        <ScrollView contentContainerStyle={[styles.detailContent, { paddingBottom: insets.bottom + 96 }]}>
          <View style={styles.detailHero}>
            <View style={styles.detailDisc} />
            <Floating halo distance={8}>
              <Image source={medForm.image} style={styles.detailImage} resizeMode="contain" />
            </Floating>
          </View>

          <View style={styles.detailTitleBlock}>
            <Text style={styles.detailName} accessibilityRole="header">
              {med.name} {med.dosage}
            </Text>
            <Text style={styles.detailForm}>{medForm.label}</Text>
          </View>

          <Card style={styles.detailCard}>
            <Text style={styles.detailSectionTitle}>{describeFrequencyFr(med.times)}</Text>
            <View style={styles.detailTimesGrid}>
              {med.times.map((time) => (
                <View key={time} style={styles.detailTimeChip}>
                  <Image source={uiAssets.alarmCapsule} style={styles.detailTimeIcon} resizeMode="contain" />
                  <View>
                    <Text style={styles.detailTimeValue}>{formatClock(time)}</Text>
                    <Text style={styles.detailTimeUnit}>{medForm.unitHint}</Text>
                  </View>
                </View>
              ))}
            </View>
          </Card>

          <Card style={styles.detailCard}>
            <View style={styles.detailRowHeader}>
              <Text style={styles.detailSectionTitle}>Période de traitement</Text>
              <Image source={uiAssets.calendar} style={styles.detailMiniIcon} resizeMode="contain" />
            </View>
            <View style={styles.periodPillRow}>
              <Text style={styles.periodWord}>Du</Text>
              <View style={styles.periodBox}>
                <Text style={styles.periodDate}>{formatDateSlash(parseDateKey(med.startDate))}</Text>
              </View>
              <Text style={styles.periodWord}>au</Text>
              <View style={styles.periodBox}>
                <Text style={styles.periodDate}>{formatDateSlash(parseDateKey(med.endDate))}</Text>
              </View>
            </View>
          </Card>

          <Card style={styles.detailCard}>
            <Text style={styles.detailSectionTitle}>Notes</Text>
            <Text style={med.notes ? styles.detailNotes : styles.detailNotesEmpty}>
              {med.notes || 'Aucune note ajoutée pour ce traitement.'}
            </Text>
          </Card>

          <AppButton
            title="Consulter la notice openFDA"
            variant="outline"
            icon="book-outline"
            onPress={() => router.push({ pathname: '/search', params: { q: med.name } })}
            style={styles.pillBtn}
          />
        </ScrollView>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Modifier ce médicament"
          onPress={() => setEditing(true)}
          style={({ pressed }) => [
            styles.editFab,
            { bottom: Math.max(insets.bottom, spacing.md) + spacing.sm },
            pressed ? styles.editFabPressed : null,
          ]}
        >
          <Ionicons name="pencil" size={24} color={colors.white} style={styles.fabIcon} />
        </Pressable>
      </View>
    );
  }

  // ---------------------------------------------------------------------------
  // Add / Edit Form (Mockup Screen 5)
  // ---------------------------------------------------------------------------
  return (
    <KeyboardAvoidingView
      style={[styles.screen, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 40 : 0}
    >
      <Backdrop />
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Retour"
          onPress={() => {
            if (!isNew && editing) {
              if (dirty) {
                Alert.alert('Annuler les modifications ?', 'Les changements non enregistrés seront perdus.', [
                  { text: 'Continuer', style: 'cancel' },
                  {
                    text: 'Annuler',
                    style: 'destructive',
                    onPress: () => {
                      if (initial) setDraft(initial);
                      setErrors({});
                      setEditing(false);
                    },
                  },
                ]);
              } else {
                setEditing(false);
              }
            } else {
              leave();
            }
          }}
          style={({ pressed }) => [styles.headerButton, pressed ? styles.headerPressed : null]}
        >
          <Ionicons name="arrow-back" size={23} color={colors.text} />
        </Pressable>

        <Text style={styles.formHeaderTitle} accessibilityRole="header">
          {isNew ? 'Ajouter un médicament' : 'Modifier le médicament'}
        </Text>

        <View style={styles.headerButton} />
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* Visual picker header matching Mockup Screen 5 */}
        <View style={styles.visualPickerHeader}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Changer l’illustration, actuelle : ${formMeta.label}`}
            onPress={cycleForm}
            style={({ pressed }) => [styles.cameraBadge, pressed ? { opacity: 0.85 } : null]}
          >
            <Image source={formMeta.image} style={styles.cameraFormImg} resizeMode="contain" />
            <View style={styles.cameraMini}>
              <Image source={uiAssets.camera} style={styles.cameraMiniImg} resizeMode="contain" />
            </View>
          </Pressable>
          <Text style={styles.visualHint}>Appuyez pour changer la forme ({formMeta.label})</Text>
        </View>

        <Card style={styles.section}>
          <Field
            label="Nom du médicament"
            value={draft.name}
            onChangeText={(name) => update({ name })}
            placeholder="Ex. : Amoxicilline"
            autoCapitalize="words"
            maxLength={limits.name}
            error={errors.name}
          />
          <Field
            label="Dosage"
            value={draft.dosage}
            onChangeText={(dosage) => update({ dosage })}
            placeholder="Ex. : 500 mg ou 1 comprimé"
            maxLength={limits.dosage}
            error={errors.dosage}
          />

          <Text style={styles.label}>Forme</Text>
          <View style={styles.formsRow}>
            {medicationForms.map((item) => {
              const meta = medicationFormMeta[item];
              const selected = draft.form === item;
              return (
                <Pressable
                  key={item}
                  accessibilityRole="button"
                  accessibilityLabel={meta.label}
                  accessibilityState={{ selected }}
                  onPress={() => update({ form: item })}
                  style={[styles.formChip, selected ? styles.formChipSelected : null]}
                >
                  <Image source={meta.image} style={styles.formChipImg} resizeMode="contain" />
                  <Text style={[styles.formChipText, selected ? styles.formChipTextSelected : null]} numberOfLines={1}>
                    {meta.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Card>

        <Card style={styles.section}>
          <Text style={styles.sectionTitle} accessibilityRole="header">
            Heures de prise
          </Text>
          <Text style={styles.label}>Fréquence par jour</Text>
          <View style={styles.chips}>
            {Array.from({ length: limits.timesPerDay }, (_, index) => index + 1).map((count) => (
              <Chip
                key={count}
                label={String(count)}
                accessibilityLabel={`${count} fois par jour`}
                selected={draft.times.length === count}
                onPress={() => setTimesPerDay(count)}
              />
            ))}
          </View>
          <View style={styles.times}>
            {draft.times.map((time, index) => (
              <View key={index} style={styles.timeCell}>
                <PickerField
                  label={draft.times.length === 1 ? 'Heure' : `Prise ${index + 1}`}
                  value={formatClock(time)}
                  icon="time-outline"
                  onPress={() => setPicker({ kind: 'time', index })}
                  accessibilityHint="Ouvre le sélecteur d’heure"
                />
              </View>
            ))}
          </View>
          {errors.times ? <Text style={styles.error}>{errors.times}</Text> : null}
        </Card>

        <Card style={styles.section}>
          <Text style={styles.sectionTitle} accessibilityRole="header">
            Durée du traitement
          </Text>
          <PickerField
            label="Date de début"
            value={formatDateWithWeekday(parseDateKey(draft.startDate))}
            icon="calendar-outline"
            onPress={() => setPicker({ kind: 'start' })}
            error={errors.startDate}
            accessibilityHint="Ouvre le calendrier"
          />
          <View style={styles.chips}>
            {durations.map((option) => (
              <Chip
                key={option.days}
                label={option.label}
                selected={length === option.days}
                onPress={() =>
                  update({ endDate: toDateKey(addDays(parseDateKey(draft.startDate), option.days - 1)) })
                }
              />
            ))}
          </View>
          <PickerField
            label="Date de fin"
            value={formatDateWithWeekday(parseDateKey(draft.endDate))}
            icon="calendar-outline"
            onPress={() => setPicker({ kind: 'end' })}
            error={errors.endDate}
            accessibilityHint="Ouvre le calendrier"
          />
          {length > 0 ? (
            <Text style={styles.caption}>
              {length === 1 ? '1 jour' : `${length} jours`}, {length * draft.times.length} prises au total.
            </Text>
          ) : null}
        </Card>

        <Card style={styles.section}>
          <Text style={styles.sectionTitle} accessibilityRole="header">
            Instructions
          </Text>
          <View style={styles.chips}>
            {instructionChips.map((text) => (
              <Chip key={text} label={text} onPress={() => addInstruction(text)} accessibilityLabel={`Ajouter : ${text}`} />
            ))}
          </View>
          <Field
            label="Notes (optionnel)"
            value={draft.notes}
            onChangeText={(notes) => update({ notes })}
            placeholder="Précisions importantes à retenir"
            multiline
            maxLength={limits.notes}
            style={styles.notes}
            error={errors.notes}
            hint="Affiché sur chaque prise et dans vos rappels."
          />
        </Card>

        {!isNew ? (
          <View style={styles.editNote}>
            <Ionicons name="information-circle-outline" size={20} color={colors.textMuted} />
            <Text style={styles.editNoteText}>
              Les changements d’heures et de dates s’appliquent à partir de maintenant. L’historique déjà enregistré reste
              intact.
            </Text>
          </View>
        ) : null}

        {!isNew ? (
          <AppButton
            title="Supprimer le médicament"
            variant="dangerOutline"
            icon="trash-outline"
            onPress={confirmDelete}
          />
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
        <AppButton
          title={isNew ? 'Enregistrer' : 'Enregistrer les modifications'}
          onPress={save}
          loading={saving}
          disabled={!isNew && !dirty}
          style={styles.pillBtn}
        />
      </View>

      <TimePickerSheet
        visible={picker?.kind === 'time'}
        title={draft.times.length === 1 ? 'Heure de prise' : `Heure de la prise ${picker?.kind === 'time' ? picker.index + 1 : ''}`}
        value={picker?.kind === 'time' ? draft.times[picker.index] ?? '08:00' : '08:00'}
        onCancel={() => setPicker(null)}
        onConfirm={(value) => {
          if (picker?.kind === 'time') {
            update({ times: draft.times.map((time, index) => (index === picker.index ? value : time)) });
          }
          setPicker(null);
        }}
      />
      <DatePickerSheet
        visible={picker?.kind === 'start' || picker?.kind === 'end'}
        title={picker?.kind === 'start' ? 'Date de début' : 'Date de fin'}
        value={picker?.kind === 'end' ? draft.endDate : draft.startDate}
        minDate={picker?.kind === 'end' ? draft.startDate : undefined}
        onCancel={() => setPicker(null)}
        onConfirm={(value) => {
          if (picker?.kind === 'start') setStart(value);
          if (picker?.kind === 'end') update({ endDate: value });
          setPicker(null);
        }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  headerButton: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    ...glass.card,
  },
  headerPressed: {
    backgroundColor: colors.glassPressed,
  },
  headerActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  formHeaderTitle: {
    ...typography.heading,
  },
  detailContent: {
    padding: spacing.md,
    gap: spacing.md,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  detailHero: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.md,
  },
  detailDisc: {
    position: 'absolute',
    width: 168,
    height: 168,
    borderRadius: 84,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    backgroundColor: 'rgba(255, 255, 255, 0.40)',
    backgroundImage:
      'radial-gradient(circle at 30% 22%, rgba(255, 255, 255, 0.95) 0%, rgba(255, 255, 255, 0.25) 45%, rgba(127, 214, 242, 0.20) 100%)',
    boxShadow:
      '0px 22px 44px -18px rgba(8, 92, 104, 0.35), inset 0px 2px 0px rgba(255, 255, 255, 1), inset 0px -8px 18px rgba(25, 194, 201, 0.16)',
  },
  detailImage: {
    width: 136,
    height: 136,
  },
  detailTitleBlock: {
    alignItems: 'center',
    gap: 2,
    marginBottom: spacing.xs,
  },
  detailName: {
    ...typography.title,
    fontSize: 25,
    textAlign: 'center',
  },
  detailForm: {
    ...typography.body,
    color: colors.textMuted,
  },
  detailCard: {
    gap: spacing.sm + 2,
    padding: spacing.lg,
  },
  detailRowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  detailMiniIcon: {
    width: 28,
    height: 28,
  },
  detailSectionTitle: {
    ...typography.heading,
    fontSize: 17,
  },
  detailTimesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm + 2,
  },
  detailTimeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: 'rgba(255, 255, 255, 0.70)',
    borderWidth: 1,
    borderColor: colors.rim,
    boxShadow: '0px 6px 14px -10px rgba(8, 92, 104, 0.40), inset 0px 1px 0px rgba(255, 255, 255, 1)',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    minWidth: '45%',
    flexGrow: 1,
  },
  detailTimeIcon: {
    width: 30,
    height: 30,
  },
  detailTimeValue: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  detailTimeUnit: {
    ...typography.caption,
    fontSize: 13,
  },
  periodPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  periodWord: {
    ...typography.body,
    color: colors.textMuted,
  },
  periodBox: {
    backgroundColor: 'rgba(255, 255, 255, 0.70)',
    borderWidth: 1,
    borderColor: colors.rim,
    boxShadow: 'inset 0px 1px 0px rgba(255, 255, 255, 1)',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  periodDate: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  detailNotes: {
    ...typography.body,
    color: colors.text,
  },
  detailNotesEmpty: {
    ...typography.body,
    color: colors.textMuted,
    fontStyle: 'italic',
  },
  editFab: {
    position: 'absolute',
    right: spacing.lg,
    width: 62,
    height: 62,
    borderRadius: 31,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    ...luminous,
  },
  editFabPressed: {
    ...luminousPressed,
    transform: [{ scale: 0.96 }],
  },
  fabIcon: {
    textShadowColor: 'rgba(4, 52, 60, 0.35)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  content: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xl,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  visualPickerHeader: {
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  cameraBadge: {
    width: 104,
    height: 104,
    borderRadius: 52,
    alignItems: 'center',
    justifyContent: 'center',
    ...glass.orb,
    borderWidth: 2,
    borderColor: 'rgba(25, 194, 201, 0.55)',
    boxShadow: '0px 0px 22px rgba(94, 226, 234, 0.45), 0px 12px 22px -12px rgba(8, 92, 104, 0.40)',
  },
  cameraFormImg: {
    width: 72,
    height: 72,
  },
  cameraMini: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    ...glass.hero,
  },
  cameraMiniImg: {
    width: 24,
    height: 24,
  },
  visualHint: {
    ...typography.caption,
    color: colors.primaryDeep,
    fontWeight: '600',
  },
  section: {
    gap: spacing.md,
    padding: spacing.lg,
  },
  sectionTitle: {
    ...typography.heading,
    color: colors.primaryDeep,
  },
  label: {
    ...typography.label,
  },
  formsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  formChip: {
    flexGrow: 1,
    flexBasis: '45%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md - 2,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.rim,
    backgroundColor: 'rgba(255, 255, 255, 0.62)',
    boxShadow: '0px 6px 14px -10px rgba(8, 92, 104, 0.40), inset 0px 1px 0px rgba(255, 255, 255, 1)',
  },
  formChipSelected: {
    borderColor: colors.turquoise,
    backgroundColor: 'rgba(221, 244, 246, 0.92)',
    ...glow.soft,
  },
  formChipImg: {
    width: 34,
    height: 34,
  },
  formChipText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
    flexShrink: 1,
  },
  formChipTextSelected: {
    color: colors.primaryDeep,
    fontWeight: '700',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  times: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  timeCell: {
    flexGrow: 1,
    flexBasis: '45%',
  },
  error: {
    fontSize: 14,
    lineHeight: 19,
    color: colors.missed,
    fontWeight: '600',
  },
  caption: {
    ...typography.caption,
    fontSize: 15,
  },
  notes: {
    minHeight: 100,
    paddingTop: spacing.md - 2,
    paddingBottom: spacing.md - 2,
    textAlignVertical: 'top',
  },
  editNote: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  editNoteText: {
    ...typography.caption,
    flex: 1,
  },
  footer: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm + 2,
    backgroundColor: 'rgba(255, 255, 255, 0.86)',
    borderTopWidth: 1,
    borderTopColor: colors.rim,
    boxShadow: '0px -10px 30px -12px rgba(8, 92, 104, 0.22)',
  },
  pillBtn: {
    borderRadius: radius.pill,
  },
});
