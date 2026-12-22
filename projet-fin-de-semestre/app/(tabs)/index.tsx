import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppButton } from '../../components/AppButton';
import { Backdrop } from '../../components/Backdrop';
import { Card } from '../../components/Card';
import { DoseItem } from '../../components/DoseItem';
import { DoseSheet } from '../../components/DoseSheet';
import { EmptyState } from '../../components/EmptyState';
import { Floating } from '../../components/Floating';
import { GlowPulse } from '../../components/GlowPulse';
import { ProgressSegments, Segment } from '../../components/ProgressSegments';
import { SuccessOverlay } from '../../components/SuccessOverlay';
import { SyncIndicator } from '../../components/SyncIndicator';
import { useToast } from '../../components/Toast';
import { DoseWithMedication } from '../../db/types';
import { queryKeys, useDayDoses, useHistoryDoses, useMedications } from '../../hooks/useQueries';
import { weeklyAdherence } from '../../services/adherence';
import {
  addDays,
  formatCountdownFr,
  formatDay,
  formatRelativeDayFr,
  formatShortWeekday,
  formatTime,
  parseDateKey,
  toDateKey,
} from '../../services/dates';
import { saveDoseNote, takeDose, undoDose } from '../../services/medicationService';
import { hasNotificationPermission } from '../../services/notifications';
import { syncNow } from '../../services/sync';
import { colors, glass, glow, gradients, radius, spacing, typography } from '../../theme';
import { medicationFormMeta, uiAssets } from '../../theme/assets';

type DoseTab = 'pending' | 'taken' | 'missed';

const healthTips = [
  "Pensez à boire suffisamment d'eau tout au long de la journée pour faciliter l'absorption de vos traitements.",
  'Prenez vos médicaments à heure régulière pour garder un rythme stable et éviter les oublis.',
  'Associez chaque prise à une habitude quotidienne, comme le petit-déjeuner ou le brossage des dents.',
  'En cas de doute sur un effet ou une interaction, demandez toujours conseil à votre médecin ou pharmacien.',
  'Conservez vos boîtes hors de portée des enfants, dans un endroit sec et à température ambiante.',
];

function segmentFor(dose: DoseWithMedication, now: Date): Segment {
  if (dose.status === 'taken') return 'taken';
  if (dose.status === 'missed') return 'missed';
  return new Date(dose.scheduledAt) <= now ? 'due' : 'upcoming';
}

export default function TodayScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const toast = useToast();

  const [now, setNow] = useState(() => new Date());
  const todayKey = toDateKey(now);
  const [dayKey, setDayKey] = useState(todayKey);
  const [stripStart, setStripStart] = useState(() => toDateKey(addDays(parseDateKey(todayKey), -2)));
  const [activeTab, setActiveTab] = useState<DoseTab>('pending');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [celebrating, setCelebrating] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [remindersOn, setRemindersOn] = useState(true);
  const finishCelebration = useCallback(() => setCelebrating(false), []);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  useFocusEffect(
    useCallback(() => {
      setNow(new Date());
      hasNotificationPermission()
        .then(setRemindersOn)
        .catch(() => undefined);
    }, [])
  );

  const previousToday = useRef(todayKey);
  useEffect(() => {
    if (previousToday.current === todayKey) return;
    const yesterday = previousToday.current;
    previousToday.current = todayKey;
    setDayKey((current) => (current === yesterday ? todayKey : current));
    setStripStart(toDateKey(addDays(parseDateKey(todayKey), -2)));
    client.invalidateQueries({ queryKey: queryKeys.doses });
  }, [todayKey, client]);

  const medications = useMedications();
  const doses = useDayDoses(dayKey);
  const history = useHistoryDoses(8);
  const list = useMemo(() => doses.data ?? [], [doses.data]);
  const selectedDose = list.find((dose) => dose.id === selectedId) ?? null;

  const day = parseDateKey(dayKey);
  const isToday = dayKey === todayKey;
  const canTake = dayKey <= todayKey;

  const stripDays = useMemo(() => {
    const start = parseDateKey(stripStart);
    return Array.from({ length: 5 }, (_, index) => addDays(start, index));
  }, [stripStart]);

  const pendingList = list.filter((dose) => dose.status === 'pending');
  const takenList = list.filter((dose) => dose.status === 'taken');
  const missedList = list.filter((dose) => dose.status === 'missed');
  const nextDose =
    list.find((dose) => dose.status === 'pending' && new Date(dose.scheduledAt) <= now) ??
    list.find((dose) => dose.status === 'pending' && new Date(dose.scheduledAt) > now) ??
    null;

  const weekAdherence = useMemo(() => {
    const settled = (history.data ?? []).filter((dose) => dose.status !== 'pending');
    const weeks = weeklyAdherence(settled, 1, now);
    return weeks[0]?.rate ?? null;
  }, [history.data, now]);

  const nextDue = nextDose !== null && new Date(nextDose.scheduledAt) <= now;
  const filteredDoses = activeTab === 'pending' ? pendingList : activeTab === 'taken' ? takenList : missedList;
  const segments = list.map((dose) => segmentFor(dose, now));
  const tip = healthTips[day.getDate() % healthTips.length];
  const noMedications = medications.isSuccess && medications.data.length === 0;

  const selectDay = (target: Date) => {
    const key = toDateKey(target);
    setDayKey(key);
    const start = parseDateKey(stripStart);
    const end = addDays(start, 4);
    if (target < start || target > end) {
      setStripStart(toDateKey(addDays(target, -2)));
    }
  };

  const refreshDoses = () => client.invalidateQueries({ queryKey: queryKeys.doses });

  async function perform(id: string, task: () => Promise<void>, onDone?: () => void) {
    setBusyId(id);
    try {
      await task();
      await refreshDoses();
      onDone?.();
    } catch {
      toast.show({ message: 'Impossible d’enregistrer cette modification. Réessayez.', tone: 'error' });
    } finally {
      setBusyId(null);
    }
  }

  function take(dose: DoseWithMedication, note?: string) {
    void perform(
      dose.id,
      async () => {
        if (note !== undefined && note.trim() !== (dose.note ?? '')) await saveDoseNote(dose.id, note);
        await takeDose(dose.id);
      },
      () => {
        setSheetOpen(false);
        setCelebrating(true);
        toast.show({
          message: `${dose.name} marqué comme pris`,
          actionLabel: 'Annuler',
          onAction: () => void perform(dose.id, () => undoDose(dose.id)),
        });
      }
    );
  }

  function undo(dose: DoseWithMedication, note: string) {
    void perform(
      dose.id,
      async () => {
        if (note.trim() !== (dose.note ?? '')) await saveDoseNote(dose.id, note);
        await undoDose(dose.id);
      },
      () => toast.show({ message: `${dose.name} marqué comme non pris`, tone: 'neutral' })
    );
  }

  function saveNote(dose: DoseWithMedication, note: string) {
    void perform(dose.id, () => saveDoseNote(dose.id, note), () => toast.show({ message: 'Note enregistrée' }));
  }

  async function onRefresh() {
    setRefreshing(true);
    setNow(new Date());
    await syncNow().catch(() => undefined);
    await Promise.all([
      client.invalidateQueries({ queryKey: queryKeys.medications }),
      refreshDoses(),
    ]);
    setRefreshing(false);
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <Backdrop />
      <View style={styles.header}>
        <View style={styles.headerSide}>
          <SyncIndicator />
        </View>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle} accessibilityRole="header">
            {formatRelativeDayFr(day, now)}
          </Text>
          <Text style={styles.headerDate}>{formatDay(day)}</Text>
        </View>
        <View style={[styles.headerSide, styles.headerRight]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={remindersOn ? 'Rappels activés' : 'Rappels désactivés, ouvrir les paramètres'}
            onPress={() => router.navigate('/settings')}
            style={({ pressed }) => [styles.bellButton, pressed ? styles.bellPressed : null]}
          >
            <Ionicons
              name={remindersOn ? 'notifications-outline' : 'notifications-off-outline'}
              size={22}
              color={remindersOn ? colors.text : colors.amber}
            />
            {!remindersOn ? <View style={styles.bellDot} /> : null}
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        {/* Horizontal 5-day calendar strip */}
        <View style={styles.stripRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Jour précédent"
            onPress={() => selectDay(addDays(day, -1))}
            style={({ pressed }) => [styles.stripArrow, pressed ? styles.bellPressed : null]}
          >
            <Ionicons name="chevron-back" size={18} color={colors.textMuted} />
          </Pressable>

          <View style={styles.stripDays}>
            {stripDays.map((item) => {
              const key = toDateKey(item);
              const selected = key === dayKey;
              const today = key === todayKey;
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityLabel={formatDay(item)}
                  accessibilityState={{ selected }}
                  onPress={() => selectDay(item)}
                  style={[
                    styles.dayPill,
                    selected ? styles.dayPillSelected : null,
                    today && !selected ? styles.dayPillToday : null,
                  ]}
                >
                  <Text style={[styles.dayWeekday, selected ? styles.dayTextSelected : null]}>
                    {formatShortWeekday(item)}
                  </Text>
                  <Text style={[styles.dayNumber, selected ? styles.dayTextSelected : null]}>
                    {item.getDate()}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Jour suivant"
            onPress={() => selectDay(addDays(day, 1))}
            style={({ pressed }) => [styles.stripArrow, pressed ? styles.bellPressed : null]}
          >
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        </View>

        {!isToday ? (
          <AppButton
            title="Revenir à aujourd’hui"
            variant="secondary"
            size="compact"
            icon="today-outline"
            onPress={() => selectDay(parseDateKey(todayKey))}
            style={styles.backToday}
          />
        ) : null}

        {noMedications ? (
          <EmptyState
            image={uiAssets.heroBottle}
            title="Ajoutez votre premier médicament"
            message="Medika prépare automatiquement votre planning quotidien et vous envoie un rappel à chaque prise."
            actionTitle="Ajouter un médicament"
            actionIcon="add"
            onAction={() => router.push('/medication/new')}
          />
        ) : (
          <>
            {/* Next dose: the one raised pane on the screen, with its medicine floating out of the corner */}
            {isToday && nextDose ? (
              <View style={styles.heroWrap}>
                <Card tone="hero" style={styles.nextCard}>
                  <View style={styles.nextInfo}>
                    <Text style={styles.nextLabel}>Prochaine prise</Text>
                    <Text style={styles.nextTime}>{formatTime(nextDose.scheduledAt)}</Text>
                    <View style={[styles.countdownChip, nextDue ? styles.countdownDue : null]}>
                      <Ionicons
                        name={nextDue ? 'alarm' : 'hourglass-outline'}
                        size={14}
                        color={nextDue ? colors.amber : colors.primaryDeep}
                      />
                      <Text style={[styles.countdownText, nextDue ? styles.countdownDueText : null]}>
                        {formatCountdownFr(new Date(nextDose.scheduledAt), now)}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.nextDetails}>
                    <Text style={styles.nextName} numberOfLines={2}>
                      {nextDose.name} <Text style={styles.nextDosage}>{nextDose.dosage}</Text>
                    </Text>
                    <Text style={styles.nextMeta} numberOfLines={2}>
                      {nextDose.instructions
                        ? `${medicationFormMeta[nextDose.form].unitHint} · ${nextDose.instructions}`
                        : medicationFormMeta[nextDose.form].unitHint}
                    </Text>
                  </View>

                  {nextDue ? (
                    <GlowPulse active>
                      <AppButton
                        title="Prendre maintenant"
                        icon="checkmark"
                        onPress={() => take(nextDose)}
                        loading={busyId === nextDose.id}
                      />
                    </GlowPulse>
                  ) : (
                    <AppButton
                      title="Voir tous mes médicaments"
                      variant="outline"
                      onPress={() => router.navigate('/medications')}
                    />
                  )}
                </Card>

                <Floating halo distance={9} style={styles.nextObject}>
                  <Image
                    source={medicationFormMeta[nextDose.form].image}
                    style={styles.nextImage}
                    resizeMode="contain"
                  />
                </Floating>
              </View>
            ) : null}

            {/* Segmented tabs: À prendre / Pris / Manqués */}
            <View style={styles.segmentWrap} accessibilityRole="tablist">
              {(
                [
                  { key: 'pending', label: `À prendre (${pendingList.length})` },
                  { key: 'taken', label: `Pris (${takenList.length})` },
                  { key: 'missed', label: `Manqués (${missedList.length})` },
                ] as const
              ).map((tab) => {
                const selected = activeTab === tab.key;
                return (
                  <Pressable
                    key={tab.key}
                    accessibilityRole="tab"
                    accessibilityState={{ selected }}
                    onPress={() => setActiveTab(tab.key)}
                    style={[styles.segmentTab, selected ? styles.segmentTabSelected : null]}
                  >
                    <Text style={[styles.segmentText, selected ? styles.segmentTextSelected : null]} numberOfLines={1}>
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Filtered doses list */}
            {doses.isSuccess && list.length === 0 ? (
              <Card tone="subtle" style={styles.emptyCard}>
                <Image source={uiAssets.calendar} style={styles.emptyIcon} resizeMode="contain" />
                <Text style={styles.emptyText}>Aucune prise prévue pour ce jour.</Text>
              </Card>
            ) : doses.isSuccess && filteredDoses.length === 0 ? (
              <Card tone="subtle" style={styles.emptyCard}>
                <Image
                  source={activeTab === 'pending' && takenList.length > 0 ? uiAssets.checkCapsule : uiAssets.pillbox}
                  style={styles.emptyIcon}
                  resizeMode="contain"
                />
                <Text style={styles.emptyText}>
                  {activeTab === 'pending' && takenList.length > 0
                    ? 'Toutes vos prises prévues ont été effectuées !'
                    : activeTab === 'pending'
                      ? 'Aucune prise en attente.'
                      : activeTab === 'taken'
                        ? 'Aucune prise enregistrée pour le moment.'
                        : 'Aucune prise manquée ce jour.'}
                </Text>
              </Card>
            ) : (
              <View style={styles.doseList}>
                {filteredDoses.map((dose) => (
                  <DoseItem
                    key={dose.id}
                    dose={dose}
                    now={now}
                    canTake={canTake}
                    busy={busyId === dose.id}
                    onTake={() => take(dose)}
                    onOpen={() => {
                      setSelectedId(dose.id);
                      setSheetOpen(true);
                    }}
                  />
                ))}
              </View>
            )}

            {/* Résumé du jour */}
            {list.length > 0 ? (
              <Card style={styles.summaryCard}>
                <View style={styles.summaryHeader}>
                  <Text style={styles.summaryTitle}>Résumé du jour</Text>
                  <Text style={styles.summaryFraction}>
                    {takenList.length}/{list.length}
                  </Text>
                </View>
                <ProgressSegments segments={segments} />
                <View style={styles.summaryColumns}>
                  <View style={styles.summaryCol}>
                    <Text style={styles.summaryLabel}>À prendre</Text>
                    <Text style={styles.summaryValue}>{pendingList.length}</Text>
                  </View>
                  <View style={styles.colDivider} />
                  <View style={styles.summaryCol}>
                    <Text style={styles.summaryLabel}>Pris</Text>
                    <Text style={[styles.summaryValue, { color: colors.taken }]}>{takenList.length}</Text>
                  </View>
                  <View style={styles.colDivider} />
                  <View style={styles.summaryCol}>
                    <Text style={styles.summaryLabel}>Manqués</Text>
                    <Text style={[styles.summaryValue, missedList.length > 0 ? { color: colors.missed } : null]}>
                      {missedList.length}
                    </Text>
                  </View>
                </View>
              </Card>
            ) : null}

            {/* Observance cette semaine */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Voir le détail de l’observance"
              onPress={() => router.navigate('/history')}
              style={({ pressed }) => [styles.adherenceCard, pressed ? styles.pressed : null]}
            >
              <View style={styles.adherenceHeader}>
                <View style={styles.adherenceTitleRow}>
                  <Text style={styles.adherenceTitle}>Observance </Text>
                  <Text style={styles.adherenceSub}>(cette semaine)</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
              </View>
              <Text style={styles.adherencePercent}>{weekAdherence === null ? '–' : `${weekAdherence}%`}</Text>
              <View style={styles.adherenceTrack}>
                {weekAdherence ? <View style={[styles.adherenceFill, { width: `${weekAdherence}%` }]} /> : null}
              </View>
            </Pressable>

            {/* Astuce santé du jour */}
            <Card tone="subtle" style={styles.tipCard}>
              <View style={styles.tipContent}>
                <Text style={styles.tipTitle}>Astuce santé du jour</Text>
                <Text style={styles.tipBody}>{tip}</Text>
              </View>
              <Image source={uiAssets.water} style={styles.tipImage} resizeMode="contain" />
            </Card>
          </>
        )}
      </ScrollView>

      <DoseSheet
        dose={selectedDose}
        visible={sheetOpen && selectedDose !== null}
        canTake={canTake}
        busy={busyId !== null}
        onClose={() => setSheetOpen(false)}
        onTake={(note) => selectedDose && take(selectedDose, note)}
        onUndo={(note) => selectedDose && undo(selectedDose, note)}
        onSaveNote={(note) => selectedDose && saveNote(selectedDose, note)}
      />

      <SuccessOverlay visible={celebrating} onFinish={finishCelebration} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  headerSide: {
    width: 48,
    alignItems: 'flex-start',
  },
  headerRight: {
    alignItems: 'flex-end',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    ...typography.heading,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  headerDate: {
    ...typography.caption,
  },
  bellButton: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    ...glass.card,
  },
  bellPressed: {
    backgroundColor: colors.glassPressed,
  },
  bellDot: {
    position: 'absolute',
    top: 9,
    right: 10,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: colors.amber,
    borderWidth: 1.5,
    borderColor: colors.white,
  },
  content: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  stripRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  stripArrow: {
    width: 30,
    height: 44,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stripDays: {
    flex: 1,
    flexDirection: 'row',
    gap: spacing.xs + 2,
  },
  dayPill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    ...glass.card,
  },
  dayPillToday: {
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  dayPillSelected: {
    backgroundColor: colors.primary,
    backgroundImage: gradients.primary,
    borderColor: 'rgba(255, 255, 255, 0.40)',
    ...glow.primary,
  },
  dayWeekday: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
  },
  dayNumber: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  dayTextSelected: {
    color: colors.white,
  },
  backToday: {
    alignSelf: 'center',
  },
  heroWrap: {
    marginTop: spacing.lg,
  },
  nextCard: {
    gap: spacing.md,
  },
  nextInfo: {
    paddingRight: 118,
    gap: spacing.xs,
    alignItems: 'flex-start',
  },
  nextLabel: {
    ...typography.label,
    color: colors.primaryDeep,
  },
  nextTime: {
    fontSize: 46,
    lineHeight: 50,
    fontWeight: '800',
    letterSpacing: -1.2,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  countdownChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(221, 244, 246, 0.90)',
    borderWidth: 1,
    borderColor: 'rgba(12, 140, 151, 0.16)',
  },
  countdownDue: {
    backgroundColor: colors.amberSoft,
    borderColor: 'rgba(179, 95, 7, 0.22)',
  },
  countdownText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primaryDeep,
  },
  countdownDueText: {
    color: colors.amber,
  },
  nextDetails: {
    gap: 3,
  },
  nextName: {
    ...typography.heading,
    fontSize: 21,
    lineHeight: 27,
  },
  nextDosage: {
    fontWeight: '500',
    color: colors.primaryDeep,
  },
  nextMeta: {
    ...typography.caption,
  },
  nextObject: {
    position: 'absolute',
    top: -30,
    right: 4,
    width: 132,
    height: 132,
  },
  nextImage: {
    width: 124,
    height: 124,
  },
  segmentWrap: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: radius.pill,
    gap: 4,
    ...glass.inset,
  },
  segmentTab: {
    flex: 1,
    minHeight: 42,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  segmentTabSelected: {
    backgroundColor: colors.white,
    boxShadow: '0px 6px 14px -6px rgba(8, 92, 104, 0.40), inset 0px 1px 0px rgba(255, 255, 255, 1)',
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textMuted,
  },
  segmentTextSelected: {
    color: colors.primaryDeep,
    fontWeight: '800',
  },
  doseList: {
    gap: spacing.sm + 2,
  },
  emptyCard: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
  },
  emptyIcon: {
    width: 76,
    height: 76,
  },
  emptyText: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
  },
  summaryCard: {
    gap: spacing.md,
    padding: spacing.lg,
  },
  summaryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryTitle: {
    ...typography.heading,
    fontSize: 17,
  },
  summaryFraction: {
    ...typography.label,
    fontWeight: '800',
    color: colors.primaryDeep,
    fontVariant: ['tabular-nums'],
  },
  summaryColumns: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  summaryCol: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  colDivider: {
    width: 1,
    height: 34,
    backgroundColor: 'rgba(12, 140, 151, 0.14)',
  },
  summaryLabel: {
    ...typography.caption,
    fontSize: 13,
  },
  summaryValue: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  adherenceCard: {
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
    ...glass.card,
  },
  pressed: {
    backgroundColor: colors.glassPressed,
  },
  adherenceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  adherenceTitleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  adherenceTitle: {
    ...typography.heading,
    fontSize: 17,
  },
  adherenceSub: {
    ...typography.caption,
  },
  adherencePercent: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '800',
    letterSpacing: -0.6,
    color: colors.primaryDeep,
    fontVariant: ['tabular-nums'],
  },
  adherenceTrack: {
    height: 14,
    borderRadius: radius.pill,
    padding: 1,
    ...glass.inset,
  },
  adherenceFill: {
    height: '100%',
    borderRadius: radius.pill,
    backgroundImage: `linear-gradient(180deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 55%), ${gradients.track}`,
  },
  tipCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
  tipContent: {
    flex: 1,
    gap: spacing.xs,
  },
  tipTitle: {
    ...typography.label,
    color: colors.primaryDeep,
  },
  tipBody: {
    ...typography.caption,
    color: colors.text,
  },
  tipImage: {
    width: 64,
    height: 64,
  },
});
