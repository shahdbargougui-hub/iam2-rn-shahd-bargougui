import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppButton } from '../components/AppButton';
import { Backdrop } from '../components/Backdrop';
import { Card } from '../components/Card';
import { Chip } from '../components/Chip';
import { Field } from '../components/Field';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { useDrugSearch } from '../hooks/useDrugSearch';
import { DrugLabel } from '../services/api';
import { colors, glass, radius, spacing, typography } from '../theme';
import { uiAssets } from '../theme/assets';

const suggestions = ['Ibuprofen', 'Metformin', 'Lisinopril', 'Atorvastatin', 'Amoxicillin'];

type LabelTab = 'purpose' | 'warnings' | 'directions';

function displayName(value: string): string {
  if (value !== value.toUpperCase()) return value;
  return value.toLowerCase().replace(/\b([a-z])/g, (letter) => letter.toUpperCase());
}

function splitBullets(text: string): string[] {
  const parts = text
    .split(/(?:\s*•\s*|\.\s+(?=[A-Z]))/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length > 1 ? parts.slice(0, 6) : [text];
}

function ResultCard({ label, onAdd }: { label: DrugLabel; onAdd: () => void }) {
  const availableTabs: { key: LabelTab; title: string; content: string }[] = [
    { key: 'purpose', title: 'Indications', content: label.purpose },
    { key: 'warnings', title: 'Avertissements', content: label.warnings },
    { key: 'directions', title: 'Posologie', content: label.directions },
  ].filter((tab): tab is { key: LabelTab; title: string; content: string } => Boolean(tab.content));

  const [activeTab, setActiveTab] = useState<LabelTab>(availableTabs[0]?.key ?? 'purpose');
  const [expanded, setExpanded] = useState(false);

  const selected = availableTabs.find((tab) => tab.key === activeTab) ?? availableTabs[0];
  const rawText = selected?.content ?? '';
  const long = rawText.length > 360;
  const shownText = expanded || !long ? rawText : `${rawText.slice(0, 360).trim()}…`;
  const bullets = splitBullets(shownText);

  const details = [label.genericName && displayName(label.genericName), label.route && label.route.toLowerCase()]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={styles.resultBlock}>
      <View style={styles.resultHeader}>
        <Text style={styles.brand} accessibilityRole="header">
          {label.brandName.toUpperCase()}
        </Text>
        {details ? <Text style={styles.generic}>{details}</Text> : null}
        {label.manufacturer ? <Text style={styles.maker}>Laboratoire : {displayName(label.manufacturer)}</Text> : null}
      </View>

      {availableTabs.length > 0 ? (
        <View style={styles.tabsRow} accessibilityRole="tablist">
          {availableTabs.map((tab) => {
            const isSelected = selected?.key === tab.key;
            return (
              <Pressable
                key={tab.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: isSelected }}
                onPress={() => {
                  setActiveTab(tab.key);
                  setExpanded(false);
                }}
                style={[styles.tabPill, isSelected ? styles.tabPillActive : null]}
              >
                <Text style={[styles.tabText, isSelected ? styles.tabTextActive : null]}>{tab.title}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {selected ? (
        <Card style={styles.infoCard}>
          <Text style={styles.cardSectionTitle}>{selected.title}</Text>
          {bullets.length > 1 ? (
            <View style={styles.bullets}>
              {bullets.map((item, idx) => (
                <View key={idx} style={styles.bulletRow}>
                  <View style={styles.bulletDot} />
                  <Text style={styles.body}>{item}</Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.body}>{shownText}</Text>
          )}

          {long ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => setExpanded((value) => !value)}
              hitSlop={8}
              style={styles.more}
            >
              <Text style={styles.moreText}>{expanded ? 'Voir moins' : 'Lire la suite'}</Text>
              <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.primary} />
            </Pressable>
          ) : null}
        </Card>
      ) : null}

      <View style={styles.cardActions}>
        <AppButton
          title="Ajouter à mes médicaments"
          icon="add"
          onPress={onAdd}
          style={styles.actionPill}
        />
        <AppButton
          title="Voir plus sur openFDA"
          variant="outline"
          icon="open-outline"
          onPress={() => void Linking.openURL('https://open.fda.gov/')}
          style={styles.actionPill}
        />
      </View>
    </View>
  );
}

export default function DrugSearchScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ q?: string }>();
  const initialQuery = typeof params.q === 'string' ? params.q : '';
  const [term, setTerm] = useState(initialQuery);
  const debounced = useDebouncedValue(term, 450);
  const search = useDrugSearch(debounced);
  const ready = debounced.trim().length >= 2;

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <Backdrop />
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Retour"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/medications'))}
          style={({ pressed }) => [styles.headerIcon, pressed ? styles.headerPressed : null]}
        >
          <Ionicons name="arrow-back" size={23} color={colors.text} />
        </Pressable>

        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle} accessibilityRole="header">
            Informations médicament
          </Text>
          <Text style={styles.headerSubtitle}>Source : openFDA</Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="À propos d’openFDA"
          onPress={() =>
            Alert.alert(
              'À propos de la source openFDA',
              'Les notices proviennent de la base publique américaine openFDA (en anglais). Elles ne remplacent jamais l’avis de votre médecin ou pharmacien.'
            )
          }
          style={({ pressed }) => [styles.headerIcon, pressed ? styles.headerPressed : null]}
        >
          <Ionicons name="information-circle-outline" size={23} color={colors.primaryDeep} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, spacing.lg) + spacing.lg }]}
        keyboardShouldPersistTaps="handled"
      >
        <Field
          label="Nom du médicament"
          value={term}
          onChangeText={setTerm}
          placeholder="Nom commercial ou DCI (ex. Ibuprofen)"
          autoCapitalize="words"
          autoCorrect={false}
          returnKeyType="search"
          right={
            term ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Effacer la recherche"
                onPress={() => setTerm('')}
                hitSlop={8}
                style={styles.clear}
              >
                <Ionicons name="close-circle" size={22} color={colors.textMuted} />
              </Pressable>
            ) : (
              <View style={styles.clear}>
                <Ionicons name="search" size={20} color={colors.textMuted} />
              </View>
            )
          }
        />

        {!ready ? (
          <Card tone="hero" style={styles.introCard}>
            <Image source={uiAssets.notepad} style={styles.introImage} resizeMode="contain" />
            <Text style={styles.introTitle}>Consulter une notice officielle</Text>
            <Text style={styles.introText}>
              Recherchez un médicament par son nom de marque ou sa molécule dans la base américaine openFDA (notices
              officielles en anglais).
            </Text>
            <View style={styles.chips}>
              {suggestions.map((name) => (
                <Chip key={name} label={name} onPress={() => setTerm(name)} accessibilityLabel={`Rechercher ${name}`} />
              ))}
            </View>
          </Card>
        ) : null}

        {ready && search.isPending ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.hint}>Recherche dans openFDA…</Text>
          </View>
        ) : null}

        {ready && search.isError ? (
          <Card style={styles.errorCard}>
            <View style={styles.errorRow}>
              <Ionicons name="cloud-offline-outline" size={24} color={colors.missed} />
              <Text style={styles.errorTitle}>Connexion internet requise</Text>
            </View>
            <Text style={styles.hint}>Vérifiez votre connexion internet puis réessayez.</Text>
            <AppButton title="Réessayer" variant="outline" icon="refresh" onPress={() => search.refetch()} />
          </Card>
        ) : null}

        {ready && search.isSuccess && search.data.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Aucune notice trouvée pour « {debounced.trim()} »</Text>
            <Text style={styles.hint}>
              Vérifiez l’orthographe ou essayez le nom international en anglais (par exemple Ibuprofen ou Amoxicillin).
            </Text>
          </Card>
        ) : null}

        {ready && search.isSuccess
          ? search.data.map((label) => (
              <ResultCard
                key={label.id}
                label={label}
                onAdd={() =>
                  router.push({ pathname: '/medication/[id]', params: { id: 'new', name: displayName(label.brandName) } })
                }
              />
            ))
          : null}

        <View style={styles.source}>
          <Ionicons name="information-circle-outline" size={18} color={colors.textMuted} />
          <Text style={styles.sourceText}>
            Source : openFDA (US Food and Drug Administration). Ces informations ne remplacent pas l’avis de votre
            médecin ou pharmacien.
          </Text>
        </View>
      </ScrollView>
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
  headerIcon: {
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
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    ...typography.heading,
  },
  headerSubtitle: {
    ...typography.caption,
    fontSize: 13,
  },
  content: {
    padding: spacing.md,
    gap: spacing.md,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  clear: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  introCard: {
    alignItems: 'center',
    gap: spacing.sm + 2,
    padding: spacing.lg,
  },
  introImage: {
    width: 104,
    height: 104,
  },
  introTitle: {
    ...typography.heading,
    textAlign: 'center',
  },
  introText: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  hint: {
    ...typography.caption,
    fontSize: 15,
  },
  center: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
  },
  errorCard: {
    gap: spacing.sm,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  errorTitle: {
    ...typography.label,
    color: colors.missed,
    flex: 1,
  },
  emptyCard: {
    gap: spacing.xs,
  },
  emptyTitle: {
    ...typography.label,
  },
  resultBlock: {
    gap: spacing.md,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  resultHeader: {
    gap: 2,
  },
  brand: {
    ...typography.title,
    color: colors.text,
  },
  generic: {
    ...typography.label,
    color: colors.primaryDeep,
  },
  maker: {
    ...typography.caption,
  },
  tabsRow: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: radius.pill,
    gap: 4,
    ...glass.inset,
  },
  tabPill: {
    flex: 1,
    minHeight: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  tabPillActive: {
    backgroundColor: colors.white,
    boxShadow: '0px 6px 14px -6px rgba(8, 92, 104, 0.40), inset 0px 1px 0px rgba(255, 255, 255, 1)',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textMuted,
  },
  tabTextActive: {
    color: colors.primaryDeep,
    fontWeight: '800',
  },
  infoCard: {
    gap: spacing.sm,
    padding: spacing.lg,
  },
  cardSectionTitle: {
    ...typography.heading,
    fontSize: 17,
    color: colors.primaryDeep,
  },
  bullets: {
    gap: spacing.xs + 2,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  bulletDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.primary,
    marginTop: 8,
  },
  body: {
    ...typography.body,
    flex: 1,
  },
  more: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    alignSelf: 'flex-start',
    marginTop: spacing.xs,
  },
  moreText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.primary,
  },
  cardActions: {
    gap: spacing.sm,
  },
  actionPill: {
    borderRadius: radius.pill,
  },
  source: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  sourceText: {
    ...typography.caption,
    flex: 1,
  },
});
