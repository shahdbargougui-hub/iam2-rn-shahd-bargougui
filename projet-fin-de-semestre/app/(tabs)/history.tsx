import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Image, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AdherenceRing } from '../../components/AdherenceRing';
import { AppButton } from '../../components/AppButton';
import { Backdrop } from '../../components/Backdrop';
import { Card } from '../../components/Card';
import { Chip } from '../../components/Chip';
import { EmptyState } from '../../components/EmptyState';
import { StatusChip } from '../../components/StatusChip';
import { LivePillSpacer, useToast } from '../../components/Toast';
import { describeWeek, WeeklyChart } from '../../components/WeeklyChart';
import { DoseWithMedication } from '../../db/types';
import { queryKeys, useHistoryDoses, useMedications } from '../../hooks/useQueries';
import {
  currentStreak,
  medicationAdherence,
  overallAdherence,
  timingBreakdown,
  weeklyAdherence,
} from '../../services/adherence';
import {
  addDays,
  formatDay,
  formatRelativeDayFr,
  formatShortDate,
  formatTime,
  toDateKey,
  weekStart,
} from '../../services/dates';
import { buildAdherenceReport } from '../../services/report';
import { syncNow } from '../../services/sync';
import { colors, glass, gradients, radius, spacing, typography } from '../../theme';
import { medicationFormMeta, uiAssets } from '../../theme/assets';

type HistoryView = 'adherence' | 'timeline';
type LogFilter = 'all' | 'taken' | 'missed';

const recentLimit = 50;

function groupByDay(doses: DoseWithMedication[]) {
  const groups: { key: string; day: Date; doses: DoseWithMedication[] }[] = [];
  for (const dose of doses) {
    const at = new Date(dose.scheduledAt);
    const key = toDateKey(at);
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.doses.push(dose);
    else groups.push({ key, day: at, doses: [dose] });
  }
  return groups;
}

export default function HistoryScreen() {
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const toast = useToast();
  const [view, setView] = useState<HistoryView>('adherence');
  const [weekCount, setWeekCount] = useState<4 | 8 | 12>(8);
  const [logFilter, setLogFilter] = useState<LogFilter>('all');
  const [selectedWeek, setSelectedWeek] = useState(7);
  const [showTable, setShowTable] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const history = useHistoryDoses(weekCount);
  const medications = useMedications();

  const now = new Date();
  const doses = useMemo(() => history.data ?? [], [history.data]);
  const settled = useMemo(() => doses.filter((dose) => dose.status !== 'pending'), [doses]);
  const overall = useMemo(() => overallAdherence(settled), [settled]);
  const breakdown = useMemo(() => timingBreakdown(settled), [settled]);
  const weeks = useMemo(() => weeklyAdherence(settled, weekCount, now), [settled, weekCount, now]);
  const byMedication = useMemo(() => medicationAdherence(settled), [settled]);
  const streak = useMemo(() => currentStreak(doses, now), [doses, now]);
  const medForms = useMemo(
    () => new Map((medications.data ?? []).map((m) => [m.id, m.form])),
    [medications.data]
  );

  const timelineGroups = useMemo(() => {
    const filtered = settled.filter((dose) => {
      if (logFilter === 'taken') return dose.status === 'taken';
      if (logFilter === 'missed') return dose.status === 'missed';
      return true;
    });
    return groupByDay([...filtered].reverse().slice(0, recentLimit));
  }, [settled, logFilter]);

  const week = weeks[Math.min(selectedWeek, weeks.length - 1)];
  const from = addDays(weekStart(now), -7 * (weekCount - 1));

  async function onRefresh() {
    setRefreshing(true);
    await syncNow().catch(() => undefined);
    await client.invalidateQueries({ queryKey: queryKeys.doses });
    setRefreshing(false);
  }

  async function shareReport() {
    const message = buildAdherenceReport({
      from,
      to: now,
      overall,
      byMedication,
      medications: medications.data ?? [],
      today: toDateKey(now),
    });
    try {
      await Share.share({ title: 'Bilan d’observance Medika', message });
    } catch {
      toast.show({ message: 'Le bilan n’a pas pu être partagé.', tone: 'error' });
    }
  }

  if (history.isPending) {
    return (
      <View style={[styles.screen, styles.loading, { paddingTop: insets.top }]}>
        <Backdrop />
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (history.isSuccess && settled.length === 0) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <Backdrop />
        <LivePillSpacer />
        <View style={styles.header}>
          <Text style={styles.headerTitle} accessibilityRole="header">
            Historique
          </Text>
        </View>
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        >
          <EmptyState
            image={uiAssets.ring}
            title="Pas encore d’historique"
            message="Votre suivi d’observance commence dès que l’heure de votre première prise est passée."
          />
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <Backdrop />
      <LivePillSpacer />
      <View style={styles.header}>
        <Text style={styles.headerTitle} accessibilityRole="header">
          {view === 'adherence' ? 'Mon observance' : 'Historique des prises'}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Partager le bilan"
          onPress={shareReport}
          style={({ pressed }) => [styles.shareIconBtn, pressed ? { backgroundColor: colors.glassPressed } : null]}
        >
          <Ionicons name="share-outline" size={21} color={colors.primaryDeep} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        <View style={styles.viewSwitch} accessibilityRole="tablist">
          {(
            [
              { key: 'adherence', label: 'Observance' },
              { key: 'timeline', label: 'Journal des prises' },
            ] as const
          ).map((tab) => {
            const selected = view === tab.key;
            return (
              <Pressable
                key={tab.key}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                onPress={() => setView(tab.key)}
                style={[styles.switchPill, selected ? styles.switchPillActive : null]}
              >
                <Text style={[styles.switchText, selected ? styles.switchTextActive : null]}>{tab.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {view === 'adherence' ? (
          <>
            <View style={styles.periodChips}>
              {([4, 8, 12] as const).map((count) => (
                <Chip
                  key={count}
                  label={`${count} dernières semaines`}
                  selected={weekCount === count}
                  onPress={() => {
                    setWeekCount(count);
                    setSelectedWeek(count - 1);
                  }}
                />
              ))}
            </View>

            {/* Donut + breakdown hero card matching Mockup Screen 9 */}
            <Card tone="hero" style={styles.heroCard}>
              <View style={styles.heroRow}>
                <View style={styles.ringGlow}>
                  <AdherenceRing percent={overall.rate} />
                </View>

                <View style={styles.breakdown}>
                  <View style={styles.breakdownRow}>
                    <Ionicons name="checkmark" size={20} color={colors.taken} />
                    <View style={styles.breakdownText}>
                      <Text style={styles.breakdownCount}>{breakdown.onTime}</Text>
                      <Text style={styles.breakdownLabel}>Pris à temps</Text>
                    </View>
                  </View>

                  <View style={styles.breakdownRow}>
                    <Ionicons name="time-outline" size={20} color={colors.amber} />
                    <View style={styles.breakdownText}>
                      <Text style={styles.breakdownCount}>{breakdown.late}</Text>
                      <Text style={styles.breakdownLabel}>Pris en retard</Text>
                    </View>
                  </View>

                  <View style={styles.breakdownRow}>
                    <Ionicons name="close" size={20} color={colors.missed} />
                    <View style={styles.breakdownText}>
                      <Text style={styles.breakdownCount}>{breakdown.missed}</Text>
                      <Text style={styles.breakdownLabel}>Manqués</Text>
                    </View>
                  </View>
                </View>
              </View>

              {streak > 0 ? (
                <View style={styles.streakBanner}>
                  <Ionicons name="flame-outline" size={18} color={colors.primaryDeep} />
                  <Text style={styles.streakText}>
                    {streak === 1 ? '1 jour d’affilée' : `${streak} jours d’affilée`} sans aucun oubli
                  </Text>
                </View>
              ) : null}

              <AppButton
                title="Partager le bilan"
                icon="share-outline"
                variant="outline"
                onPress={shareReport}
                style={styles.pillBtn}
              />
            </Card>

            {/* Weekly bar chart */}
            <Card style={styles.section}>
              <Text style={styles.sectionTitle} accessibilityRole="header">
                Évolution hebdomadaire
              </Text>
              {week ? (
                <Text style={styles.readout} accessibilityLiveRegion="polite">
                  {describeWeek(week)}
                </Text>
              ) : null}
              <WeeklyChart weeks={weeks} selected={Math.min(selectedWeek, weeks.length - 1)} onSelect={setSelectedWeek} />

              <AppButton
                title={showTable ? 'Masquer le tableau' : 'Afficher le tableau'}
                variant="ghost"
                size="compact"
                icon={showTable ? 'chevron-up' : 'list-outline'}
                onPress={() => setShowTable((value) => !value)}
              />

              {showTable ? (
                <View style={styles.table}>
                  <View style={[styles.tableRow, styles.tableHead]}>
                    <Text style={[styles.cell, styles.cellWide, styles.headText]}>Semaine</Text>
                    <Text style={[styles.cell, styles.headText]}>Pris</Text>
                    <Text style={[styles.cell, styles.headText]}>Manq.</Text>
                    <Text style={[styles.cell, styles.headText]}>Taux</Text>
                  </View>
                  {[...weeks].reverse().map((item) => (
                    <View key={item.start.toISOString()} style={styles.tableRow}>
                      <Text style={[styles.cell, styles.cellWide]}>{formatShortDate(item.start)}</Text>
                      <Text style={styles.cell}>{item.taken}</Text>
                      <Text style={styles.cell}>{item.missed}</Text>
                      <Text style={styles.cell}>{item.rate === null ? '–' : `${item.rate}%`}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </Card>

            {byMedication.length > 0 ? (
              <Card style={styles.section}>
                <Text style={styles.sectionTitle} accessibilityRole="header">
                  Par médicament
                </Text>
                {byMedication.map((entry) => {
                  const form = medForms.get(entry.medicationId) ?? 'capsule';
                  return (
                    <View key={entry.medicationId} style={styles.meterRow}>
                      <View style={styles.meterHeader}>
                        <Image source={medicationFormMeta[form].image} style={styles.meterAsset} resizeMode="contain" />
                        <Text style={styles.meterName} numberOfLines={1}>
                          {entry.name} <Text style={styles.meterDosage}>{entry.dosage}</Text>
                        </Text>
                        <Text style={styles.meterValue}>{entry.rate}%</Text>
                      </View>
                      <View style={styles.meterTrack}>
                        {entry.rate ? <View style={[styles.meterFill, { width: `${entry.rate}%` }]} /> : null}
                      </View>
                      <Text style={styles.meterCaption}>
                        {entry.taken} sur {entry.taken + entry.missed} prises effectuées
                      </Text>
                    </View>
                  );
                })}
              </Card>
            ) : null}
          </>
        ) : (
          /* Vertical timeline view matching Mockup Screen 10 */
          <>
            <View style={styles.periodChips}>
              {(
                [
                  { key: 'all', label: 'Toutes' },
                  { key: 'taken', label: 'Pris' },
                  { key: 'missed', label: 'Manqués' },
                ] as const
              ).map((item) => (
                <Chip
                  key={item.key}
                  label={item.label}
                  selected={logFilter === item.key}
                  onPress={() => setLogFilter(item.key)}
                />
              ))}
            </View>

            {timelineGroups.length === 0 ? (
              <EmptyState
                image={uiAssets.calendar}
                title="Aucune prise correspondante"
                message="Aucune prise ne correspond à ce filtre sur la période sélectionnée."
              />
            ) : (
              timelineGroups.map((group) => (
                <View key={group.key} style={styles.dayGroup}>
                  <Text style={styles.dayTitle}>
                    {formatRelativeDayFr(group.day, now) === formatDay(group.day)
                      ? formatDay(group.day)
                      : `${formatRelativeDayFr(group.day, now)}, ${formatDay(group.day)}`}
                  </Text>
                  <Card style={styles.timelineCard}>
                    {group.doses.map((dose, index) => {
                      const isLast = index === group.doses.length - 1;
                      const dotColor = dose.status === 'taken' ? colors.taken : colors.missed;
                      return (
                        <View key={dose.id} style={styles.timelineRow}>
                          <Text style={styles.timelineTime}>{formatTime(dose.scheduledAt)}</Text>

                          <View style={styles.timelineRail}>
                            <View style={[styles.timelineDot, { borderColor: dotColor }]} />
                            {!isLast ? <View style={styles.timelineLine} /> : null}
                          </View>

                          <View style={[styles.timelineBody, !isLast ? styles.timelineBodySpacer : null]}>
                            <View style={styles.timelineTop}>
                              <View style={styles.timelineText}>
                                <Text style={styles.doseName}>
                                  {dose.name} <Text style={styles.doseDosage}>{dose.dosage}</Text>
                                </Text>
                                <Text style={styles.doseSub}>
                                  {dose.note || medicationFormMeta[dose.form].unitHint}
                                </Text>
                              </View>
                              {dose.status === 'taken' ? (
                                <StatusChip label="Pris" tone="taken" />
                              ) : (
                                <StatusChip label="Manqué" tone="missed" />
                              )}
                            </View>
                          </View>
                        </View>
                      );
                    })}
                  </Card>
                </View>
              ))
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loading: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  headerTitle: {
    ...typography.title,
  },
  shareIconBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    ...glass.card,
  },
  content: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xxl,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  viewSwitch: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: radius.pill,
    gap: 4,
    ...glass.inset,
  },
  switchPill: {
    flex: 1,
    minHeight: 42,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchPillActive: {
    backgroundColor: colors.white,
    boxShadow: '0px 6px 14px -6px rgba(8, 92, 104, 0.40), inset 0px 1px 0px rgba(255, 255, 255, 1)',
  },
  switchText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textMuted,
  },
  switchTextActive: {
    color: colors.primaryDeep,
    fontWeight: '800',
  },
  periodChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  heroCard: {
    gap: spacing.md,
    padding: spacing.lg,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  ringGlow: {
    borderRadius: 999,
    boxShadow: '0px 0px 28px rgba(94, 226, 234, 0.45), 0px 14px 28px -12px rgba(8, 92, 104, 0.35)',
  },
  breakdown: {
    flex: 1,
    gap: spacing.sm + 2,
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  breakdownText: {
    flex: 1,
  },
  breakdownCount: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  breakdownLabel: {
    ...typography.caption,
  },
  streakBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: 'rgba(221, 244, 246, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(12, 140, 151, 0.16)',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.pill,
  },
  streakText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primaryDeep,
    flex: 1,
  },
  pillBtn: {
    borderRadius: radius.pill,
    minHeight: 46,
  },
  section: {
    gap: spacing.md,
  },
  sectionTitle: {
    ...typography.heading,
  },
  readout: {
    ...typography.caption,
    fontSize: 15,
    color: colors.text,
  },
  table: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: 'rgba(255, 255, 255, 0.55)',
    overflow: 'hidden',
  },
  tableHead: {
    backgroundColor: 'rgba(12, 140, 151, 0.07)',
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  cell: {
    flex: 1,
    fontSize: 15,
    color: colors.text,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  cellWide: {
    flex: 1.4,
    textAlign: 'left',
  },
  headText: {
    fontWeight: '700',
    color: colors.textMuted,
  },
  meterRow: {
    gap: spacing.xs + 2,
  },
  meterHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  meterAsset: {
    width: 30,
    height: 30,
  },
  meterName: {
    ...typography.label,
    flex: 1,
  },
  meterDosage: {
    fontWeight: '400',
    color: colors.textMuted,
  },
  meterValue: {
    ...typography.label,
    color: colors.primaryDeep,
    fontVariant: ['tabular-nums'],
  },
  meterTrack: {
    height: 12,
    borderRadius: radius.pill,
    padding: 1,
    ...glass.inset,
  },
  meterFill: {
    height: '100%',
    borderRadius: radius.pill,
    backgroundImage: `linear-gradient(180deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 55%), ${gradients.track}`,
  },
  meterCaption: {
    ...typography.caption,
  },
  dayGroup: {
    gap: spacing.sm,
  },
  dayTitle: {
    ...typography.label,
    color: colors.primaryDeep,
    paddingHorizontal: spacing.xs,
  },
  timelineCard: {
    padding: spacing.md,
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: spacing.sm + 2,
  },
  timelineTime: {
    width: 50,
    fontSize: 15,
    fontWeight: '700',
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
    paddingTop: 2,
  },
  timelineRail: {
    width: 18,
    alignItems: 'center',
  },
  timelineDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 3,
    backgroundColor: colors.surface,
    marginTop: 4,
  },
  timelineLine: {
    width: 2,
    flex: 1,
    borderRadius: 1,
    backgroundImage: 'linear-gradient(180deg, rgba(12, 140, 151, 0.32) 0%, rgba(12, 140, 151, 0.08) 100%)',
    marginVertical: 4,
  },
  timelineBody: {
    flex: 1,
  },
  timelineBodySpacer: {
    paddingBottom: spacing.md + 4,
  },
  timelineTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  timelineText: {
    flex: 1,
    gap: 2,
  },
  doseName: {
    ...typography.label,
  },
  doseDosage: {
    fontWeight: '400',
    color: colors.textMuted,
  },
  doseSub: {
    ...typography.caption,
  },
});
