import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Backdrop } from '../../components/Backdrop';
import { Chip } from '../../components/Chip';
import { EmptyState } from '../../components/EmptyState';
import { StatusChip } from '../../components/StatusChip';
import { LivePillSpacer } from '../../components/Toast';
import { Medication } from '../../db/types';
import { queryKeys, useMedications } from '../../hooks/useQueries';
import { daysBetween, formatClock, formatDate, parseDateKey, startOfDay, toDateKey } from '../../services/dates';
import { describeFrequencyFr } from '../../services/doseSlots';
import { syncNow } from '../../services/sync';
import { colors, glass, luminous, luminousPressed, radius, spacing, typography } from '../../theme';
import { medicationFormMeta, uiAssets } from '../../theme/assets';

type StatusFilter = 'all' | 'current' | 'upcoming' | 'finished';

function periodTextFr(medication: Medication, today: Date): string {
  const start = parseDateKey(medication.startDate);
  const end = parseDateKey(medication.endDate);
  const todayKey = toDateKey(today);

  if (medication.startDate > todayKey) return `Débute le ${formatDate(start)}`;
  if (medication.endDate < todayKey) return `Terminé le ${formatDate(end)}`;
  const left = daysBetween(today, end);
  if (left === 0) return 'Dernier jour aujourd’hui';
  if (left === 1) return 'Se termine demain';
  return `Jusqu’au ${formatDate(end)} · ${left} j restants`;
}

function MedicationCard({ medication, today, onPress }: { medication: Medication; today: Date; onPress: () => void }) {
  const finished = medication.endDate < toDateKey(today);
  const form = medicationFormMeta[medication.form];
  const timesSummary = medication.times.map(formatClock).join(' · ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${medication.name} ${medication.dosage}. ${describeFrequencyFr(medication.times)}. ${periodTextFr(medication, today)}`}
      accessibilityHint="Ouvre la fiche du médicament"
      onPress={onPress}
      style={({ pressed }) => [styles.card, finished ? styles.cardFinished : null, pressed ? styles.cardPressed : null]}
    >
      <View style={[styles.cardIcon, finished ? styles.cardIconFinished : null]}>
        <Image source={form.image} style={styles.cardAsset} resizeMode="contain" />
      </View>

      <View style={styles.cardBody}>
        <Text style={styles.cardName} numberOfLines={1}>
          {medication.name} <Text style={styles.cardDosage}>{medication.dosage}</Text>
        </Text>
        <Text style={styles.cardSchedule} numberOfLines={1}>
          {form.unitHint} · {describeFrequencyFr(medication.times)}
        </Text>
        <Text style={styles.cardTimes} numberOfLines={1}>
          {timesSummary}
        </Text>
        {medication.notes ? (
          <Text style={styles.cardNotes} numberOfLines={1}>
            {medication.notes}
          </Text>
        ) : (
          <Text style={styles.cardPeriod} numberOfLines={1}>
            {periodTextFr(medication, today)}
          </Text>
        )}
      </View>

      <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
    </Pressable>
  );
}

export default function MedicationsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const medications = useMedications();
  const [search, setSearch] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [refreshing, setRefreshing] = useState(false);

  const today = startOfDay(new Date());
  const todayKey = toDateKey(today);
  const all = useMemo(() => medications.data ?? [], [medications.data]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all.filter((item) => {
      if (filter === 'current' && !(item.startDate <= todayKey && item.endDate >= todayKey)) return false;
      if (filter === 'upcoming' && !(item.startDate > todayKey)) return false;
      if (filter === 'finished' && !(item.endDate < todayKey)) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.dosage.toLowerCase().includes(q) ||
        item.notes.toLowerCase().includes(q)
      );
    });
  }, [all, filter, search, todayKey]);

  const sections = [
    { key: 'current', title: 'En cours', items: filtered.filter((item) => item.startDate <= todayKey && item.endDate >= todayKey) },
    { key: 'upcoming', title: 'À venir', items: filtered.filter((item) => item.startDate > todayKey) },
    { key: 'finished', title: 'Terminés', items: filtered.filter((item) => item.endDate < todayKey) },
  ].filter((section) => section.items.length > 0);

  async function onRefresh() {
    setRefreshing(true);
    await syncNow().catch(() => undefined);
    await client.invalidateQueries({ queryKey: queryKeys.medications });
    setRefreshing(false);
  }

  const openNew = () => router.push('/medication/new');

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <Backdrop />
      <LivePillSpacer />
      <View style={styles.header}>
        <Text style={styles.headerTitle} accessibilityRole="header">
          Mes médicaments
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Rechercher une notice sur openFDA"
          onPress={() => router.push('/search')}
          style={({ pressed }) => [styles.fdaPill, pressed ? styles.cardPressed : null]}
        >
          <Ionicons name="book-outline" size={17} color={colors.primaryDeep} />
          <Text style={styles.fdaPillText}>openFDA</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        {all.length > 0 ? (
          <>
            <View style={styles.searchRow}>
              <View style={styles.searchBox}>
                <Ionicons name="search" size={19} color={colors.textMuted} />
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Rechercher un médicament"
                  placeholderTextColor={colors.textMuted}
                  style={styles.searchInput}
                  autoCorrect={false}
                />
                {search ? (
                  <Pressable onPress={() => setSearch('')} hitSlop={8} accessibilityLabel="Effacer">
                    <Ionicons name="close-circle" size={19} color={colors.textMuted} />
                  </Pressable>
                ) : null}
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Filtrer les médicaments"
                accessibilityState={{ expanded: filterOpen }}
                onPress={() => setFilterOpen((v) => !v)}
                style={[styles.filterButton, (filterOpen || filter !== 'all') ? styles.filterButtonActive : null]}
              >
                <Ionicons
                  name="funnel-outline"
                  size={20}
                  color={(filterOpen || filter !== 'all') ? colors.white : colors.primaryDeep}
                />
              </Pressable>
            </View>

            {filterOpen ? (
              <View style={styles.filterChips}>
                {(
                  [
                    { key: 'all', label: 'Tous' },
                    { key: 'current', label: 'En cours' },
                    { key: 'upcoming', label: 'À venir' },
                    { key: 'finished', label: 'Terminés' },
                  ] as const
                ).map((item) => (
                  <Chip
                    key={item.key}
                    label={item.label}
                    selected={filter === item.key}
                    onPress={() => setFilter(item.key)}
                  />
                ))}
              </View>
            ) : null}
          </>
        ) : null}

        {medications.isSuccess && all.length === 0 ? (
          <EmptyState
            image={uiAssets.pillbox}
            title="Aucun médicament enregistré"
            message="Ajoutez vos traitements avec leur dosage et leurs heures de prise. Medika planifie vos journées et vous envoie des rappels."
            actionTitle="Ajouter un médicament"
            actionIcon="add"
            onAction={openNew}
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            image={uiAssets.notepad}
            title="Aucun résultat"
            message="Aucun médicament ne correspond à votre recherche ou au filtre sélectionné."
          />
        ) : (
          <>
            {sections.map((section) => (
              <View key={section.key} style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle} accessibilityRole="header">
                    {section.title}
                  </Text>
                  <StatusChip label={String(section.items.length)} tone={section.key === 'current' ? 'info' : 'neutral'} />
                </View>
                {section.items.map((medication) => (
                  <MedicationCard
                    key={medication.id}
                    medication={medication}
                    today={today}
                    onPress={() => router.push({ pathname: '/medication/[id]', params: { id: medication.id } })}
                  />
                ))}
              </View>
            ))}

            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/search')}
              style={({ pressed }) => [styles.lookupBanner, pressed ? styles.cardPressed : null]}
            >
              <Image source={uiAssets.notepad} style={styles.lookupIcon} resizeMode="contain" />
              <View style={styles.lookupText}>
                <Text style={styles.lookupTitle}>Consulter une notice openFDA</Text>
                <Text style={styles.lookupSubtitle}>Indications, précautions et avertissements officiels</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.primaryDeep} />
            </Pressable>
          </>
        )}
      </ScrollView>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Ajouter un médicament"
        onPress={openNew}
        style={({ pressed }) => [
          styles.fab,
          { bottom: spacing.lg },
          pressed ? styles.fabPressed : null,
        ]}
      >
        <Ionicons name="add" size={34} color={colors.white} style={styles.fabIcon} />
      </Pressable>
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
    paddingVertical: spacing.sm + 2,
  },
  headerTitle: {
    ...typography.title,
  },
  fdaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    ...glass.card,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md - 2,
    paddingVertical: 8,
  },
  fdaPillText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primaryDeep,
  },
  content: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: 104,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  searchRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
  },
  searchBox: {
    flex: 1,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    ...glass.card,
    borderRadius: radius.pill,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: colors.text,
    minHeight: 46,
  },
  filterButton: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    ...glass.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterButtonActive: {
    ...luminous,
  },
  filterChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  section: {
    gap: spacing.sm + 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  sectionTitle: {
    ...typography.heading,
    color: colors.primaryDeep,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    ...glass.card,
  },
  cardFinished: {
    ...glass.subtle,
    opacity: 0.8,
  },
  cardPressed: {
    backgroundColor: colors.glassPressed,
  },
  cardIcon: {
    width: 62,
    height: 62,
    borderRadius: 31,
    alignItems: 'center',
    justifyContent: 'center',
    ...glass.orb,
  },
  cardIconFinished: {
    backgroundImage: [],
    backgroundColor: 'rgba(12, 140, 151, 0.06)',
  },
  cardAsset: {
    width: 48,
    height: 48,
  },
  cardBody: {
    flex: 1,
    gap: 2,
  },
  cardName: {
    ...typography.heading,
    fontSize: 17,
  },
  cardDosage: {
    fontWeight: '500',
    color: colors.primaryDeep,
  },
  cardSchedule: {
    ...typography.caption,
    color: colors.text,
    fontWeight: '500',
  },
  cardTimes: {
    ...typography.caption,
    color: colors.primaryDeep,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  cardPeriod: {
    ...typography.caption,
  },
  cardNotes: {
    ...typography.caption,
    fontStyle: 'italic',
  },
  lookupBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    ...glass.subtle,
    marginTop: spacing.xs,
  },
  lookupIcon: {
    width: 44,
    height: 44,
  },
  lookupText: {
    flex: 1,
    gap: 2,
  },
  lookupTitle: {
    ...typography.label,
    color: colors.primaryDeep,
  },
  lookupSubtitle: {
    ...typography.caption,
  },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    ...luminous,
  },
  fabPressed: {
    ...luminousPressed,
    transform: [{ scale: 0.96 }],
  },
  fabIcon: {
    textShadowColor: 'rgba(4, 52, 60, 0.35)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
});
