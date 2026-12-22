import { useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Image, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppButton } from '../../components/AppButton';
import { Backdrop } from '../../components/Backdrop';
import { Card } from '../../components/Card';
import { Field } from '../../components/Field';
import { ListRow } from '../../components/ListRow';
import { Sheet } from '../../components/Sheet';
import { describeSync } from '../../components/SyncIndicator';
import { LivePillSpacer, useToast } from '../../components/Toast';
import { useAuthUser } from '../../hooks/useAuthUser';
import { queryKeys } from '../../hooks/useQueries';
import { useSyncStatus } from '../../hooks/useSyncStatus';
import { authErrorMessage, deleteAccount, logOut, resetPassword } from '../../services/auth';
import { formatRelativeDayFr, formatTime } from '../../services/dates';
import { loadSampleData } from '../../services/devData';
import { refreshReminders } from '../../services/medicationService';
import {
  canAskForNotifications,
  hasNotificationPermission,
  requestNotificationPermission,
  sendTestReminder,
} from '../../services/notifications';
import { describeSyncError, getSyncSnapshot, syncNow } from '../../services/sync';
import { colors, glass, luminous, radius, spacing, typography } from '../../theme';
import { uiAssets } from '../../theme/assets';

type ReminderState = 'unknown' | 'on' | 'off' | 'blocked';

function SectionTitle({ children }: { children: string }) {
  return (
    <Text style={styles.sectionTitle} accessibilityRole="header">
      {children}
    </Text>
  );
}

export default function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuthUser();
  const client = useQueryClient();
  const toast = useToast();
  const sync = useSyncStatus();
  const [reminders, setReminders] = useState<ReminderState>('unknown');
  const [busy, setBusy] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [deleteError, setDeleteError] = useState('');

  const checkReminders = useCallback(async () => {
    const granted = await hasNotificationPermission();
    const canAsk = granted || (await canAskForNotifications());
    setReminders(granted ? 'on' : canAsk ? 'off' : 'blocked');
  }, []);

  useFocusEffect(
    useCallback(() => {
      void checkReminders();
    }, [checkReminders])
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void checkReminders();
    });
    return () => subscription.remove();
  }, [checkReminders]);

  const syncInfo = describeSync(sync);
  let syncDetail = 'Aucune sauvegarde effectuée pour le moment.';
  if (sync.lastSyncedAt) {
    const day = formatRelativeDayFr(new Date(sync.lastSyncedAt));
    const when = day === "Aujourd'hui" || day === 'Hier' ? day.toLowerCase() : `le ${day}`;
    syncDetail = `Dernière sauvegarde ${when} à ${formatTime(sync.lastSyncedAt)}.`;
  }
  if (sync.phase === 'error') syncDetail = describeSyncError(sync.lastError);
  else if (sync.phase === 'offline') syncDetail = `${syncDetail} Connectez-vous pour synchroniser.`;

  async function backUpNow() {
    setBusy('sync');
    await syncNow();
    setBusy(null);
    const result = getSyncSnapshot();
    if (result.phase === 'idle' && result.pending === 0) toast.show({ message: 'Tout est sauvegardé' });
    else if (result.phase === 'offline')
      toast.show({ message: 'Pas de connexion internet. Vos données restent enregistrées sur ce téléphone.', tone: 'neutral' });
    else toast.show({ message: describeSyncError(result.lastError), tone: 'error' });
  }

  async function turnOnReminders() {
    if (reminders === 'blocked') {
      await Linking.openSettings();
      return;
    }
    const granted = await requestNotificationPermission();
    if (granted) {
      await refreshReminders();
      toast.show({ message: 'Rappels activés' });
    } else {
      toast.show({ message: 'Notifications désactivées. Vous pouvez les activer dans les réglages.', tone: 'neutral' });
    }
    await checkReminders();
  }

  async function tryReminder() {
    setBusy('test');
    try {
      await sendTestReminder(10);
      toast.show({ message: 'Rappel de test dans 10 secondes. Quittez Medika pour le voir arriver.', tone: 'neutral' });
    } catch {
      toast.show({ message: 'Le rappel de test n’a pas pu être programmé.', tone: 'error' });
    } finally {
      setBusy(null);
    }
  }

  async function sendPasswordReset() {
    if (!user?.email) return;
    setBusy('reset');
    try {
      await resetPassword(user.email);
      toast.show({ message: `Un lien de réinitialisation a été envoyé à ${user.email}.` });
    } catch (error) {
      toast.show({ message: authErrorMessage(error), tone: 'error' });
    } finally {
      setBusy(null);
    }
  }

  async function performLogout(force: boolean) {
    setBusy('logout');
    try {
      const result = await logOut({ force });
      if (!result.done) {
        const one = result.unsaved === 1;
        Alert.alert(
          'Modifications non sauvegardées',
          `${result.unsaved} ${one ? 'modification n’a pas encore été envoyée' : 'modifications n’ont pas encore été envoyées'} vers votre compte. Si vous vous déconnectez maintenant, ${one ? 'elle sera perdue' : 'elles seront perdues'}.`,
          [
            { text: 'Rester connecté', style: 'cancel' },
            { text: 'Se déconnecter quand même', style: 'destructive', onPress: () => void performLogout(true) },
          ]
        );
      }
    } catch (error) {
      toast.show({ message: authErrorMessage(error), tone: 'error' });
    } finally {
      setBusy(null);
    }
  }

  function confirmLogout() {
    Alert.alert(
      'Se déconnecter ?',
      'Vos médicaments et votre historique restent sauvegardés dans votre compte et reviendront à la prochaine connexion.',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Se déconnecter', style: 'destructive', onPress: () => void performLogout(false) },
      ]
    );
  }

  async function confirmDeleteAccount() {
    setDeleteError('');
    if (!password) {
      setDeleteError('Entrez votre mot de passe pour confirmer.');
      return;
    }
    setBusy('delete');
    try {
      await deleteAccount(password);
      setDeleteOpen(false);
    } catch (error) {
      setDeleteError(authErrorMessage(error));
    } finally {
      setBusy(null);
    }
  }

  async function seedSamples() {
    setBusy('samples');
    try {
      await loadSampleData();
      await Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.medications }),
        client.invalidateQueries({ queryKey: queryKeys.doses }),
      ]);
      toast.show({ message: 'Données d’exemple ajoutées' });
    } catch {
      toast.show({ message: 'Impossible d’ajouter les données d’exemple.', tone: 'error' });
    } finally {
      setBusy(null);
    }
  }

  const initial = (user?.email ?? '?').slice(0, 1).toUpperCase();
  const version = Constants.expoConfig?.version ?? '1.0.0';

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <Backdrop />
      <LivePillSpacer />
      <View style={styles.header}>
        <Text style={styles.headerTitle} accessibilityRole="header">
          Profil
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Card tone="hero" style={styles.profile}>
          <View style={styles.avatar} importantForAccessibility="no">
            <Text style={styles.avatarText}>{initial}</Text>
          </View>
          <View style={styles.profileText}>
            <Text style={styles.email} numberOfLines={1}>
              {user?.email ?? 'Non connecté'}
            </Text>
            <Text style={styles.caption}>Compte Medika connecté</Text>
          </View>
          <Image source={uiAssets.heroCross} style={styles.profileBadge} resizeMode="contain" />
        </Card>

        <SectionTitle>Informations médicament</SectionTitle>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/search')}
          style={({ pressed }) => [styles.lookupCard, pressed ? { backgroundColor: colors.glassPressed } : null]}
        >
          <Image source={uiAssets.notepad} style={styles.assetIcon} resizeMode="contain" />
          <View style={styles.lookupBody}>
            <Text style={styles.lookupTitle}>Rechercher une notice openFDA</Text>
            <Text style={styles.lookupSub}>Indications, avertissements et posologie officielle</Text>
          </View>
        </Pressable>

        <SectionTitle>Sauvegarde cloud</SectionTitle>
        <Card style={styles.group}>
          <ListRow
            icon={syncInfo.icon}
            iconColor={syncInfo.color}
            iconBackground={sync.phase === 'idle' && sync.pending === 0 ? colors.takenSoft : colors.amberSoft}
            title={syncInfo.title}
            subtitle={syncDetail}
          />
          <Text style={styles.explainer}>
            Chaque médicament, prise et note est d’abord enregistré sur ce téléphone, puis sauvegardé dans votre compte.
          </Text>
          <AppButton
            title="Sauvegarder maintenant"
            icon="cloud-upload-outline"
            variant="outline"
            onPress={backUpNow}
            loading={busy === 'sync' || sync.phase === 'syncing'}
            style={styles.groupButton}
          />
        </Card>

        <SectionTitle>Rappels</SectionTitle>
        <Card style={styles.group}>
          <View style={styles.reminderRow}>
            <Image source={uiAssets.alarmCapsule} style={styles.assetIcon} resizeMode="contain" />
            <View style={styles.reminderText}>
              <Text style={styles.reminderTitle}>
                {reminders === 'on' ? 'Rappels activés' : 'Rappels désactivés'}
              </Text>
              <Text style={styles.reminderSub}>
                {reminders === 'on'
                  ? 'Une alerte apparaît en haut de l’écran à chaque prise, même dans une autre application, et revient 15 min plus tard si la prise n’est pas marquée.'
                  : reminders === 'blocked'
                    ? 'Les notifications sont bloquées pour Medika. Autorisez-les dans les réglages du téléphone.'
                    : 'Activez les rappels pour recevoir une alerte à chaque prise.'}
              </Text>
            </View>
          </View>
          {reminders === 'off' || reminders === 'blocked' ? (
            <AppButton
              title={reminders === 'blocked' ? 'Ouvrir les réglages' : 'Activer les rappels'}
              icon={reminders === 'blocked' ? 'open-outline' : 'notifications-outline'}
              onPress={turnOnReminders}
              style={styles.groupButton}
            />
          ) : (
            <AppButton
              title="Tester un rappel"
              variant="outline"
              icon="notifications-outline"
              onPress={tryReminder}
              loading={busy === 'test'}
              style={styles.groupButton}
            />
          )}
        </Card>

        <SectionTitle>Compte</SectionTitle>
        <Card style={styles.group}>
          <ListRow
            icon="key-outline"
            title="Changer le mot de passe"
            subtitle="Recevoir un lien par email pour en définir un nouveau."
            onPress={sendPasswordReset}
          />
          <View style={styles.divider} />
          <ListRow
            icon="trash-outline"
            tone="danger"
            title="Supprimer le compte"
            subtitle="Supprime définitivement votre compte et toutes vos données."
            onPress={() => {
              setPassword('');
              setDeleteError('');
              setDeleteOpen(true);
            }}
          />
        </Card>

        <SectionTitle>À propos</SectionTitle>
        <Card style={styles.group}>
          <ListRow icon="information-circle-outline" title="Medika" subtitle={`Version ${version}`} />
          <Text style={styles.explainer}>
            Medika vous aide à suivre vos traitements. L’application ne remplace pas l’avis d’un médecin ou d’un
            pharmacien. Données notices issues d’openFDA.
          </Text>
        </Card>

        {__DEV__ ? (
          <>
            <SectionTitle>Développement</SectionTitle>
            <Card style={styles.group}>
              <Text style={styles.explainer}>
                Ajoute cinq médicaments d’exemple avec deux semaines d’historique sur ce compte.
              </Text>
              <AppButton
                title="Ajouter des données d’exemple"
                variant="outline"
                onPress={seedSamples}
                loading={busy === 'samples'}
                style={styles.groupButton}
              />
            </Card>
          </>
        ) : null}

        <AppButton
          title="Se déconnecter"
          icon="log-out-outline"
          variant="dangerOutline"
          onPress={confirmLogout}
          loading={busy === 'logout'}
          style={styles.logout}
        />

        <Sheet visible={deleteOpen} onClose={() => setDeleteOpen(false)} title="Supprimer votre compte ?">
          <Text style={styles.sheetText}>
            Cette action supprime définitivement votre compte, vos médicaments et tout votre historique sur ce téléphone et
            dans le cloud.
          </Text>
          <Field
            label="Mot de passe"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="current-password"
            placeholder="Votre mot de passe actuel"
            error={deleteError}
          />
          <AppButton
            title="Supprimer définitivement mon compte"
            variant="danger"
            onPress={confirmDeleteAccount}
            loading={busy === 'delete'}
          />
          <AppButton title="Conserver mon compte" variant="ghost" onPress={() => setDeleteOpen(false)} />
        </Sheet>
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
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  headerTitle: {
    ...typography.title,
  },
  content: {
    padding: spacing.md,
    gap: spacing.sm,
    paddingBottom: spacing.xxl,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    ...luminous,
  },
  avatarText: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.white,
    textShadowColor: 'rgba(4, 52, 60, 0.35)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  profileText: {
    flex: 1,
    gap: 2,
  },
  profileBadge: {
    width: 56,
    height: 56,
  },
  email: {
    ...typography.bodyStrong,
  },
  caption: {
    ...typography.caption,
  },
  sectionTitle: {
    ...typography.heading,
    fontSize: 17,
    color: colors.primaryDeep,
    marginTop: spacing.md,
    paddingHorizontal: spacing.xs,
  },
  lookupCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    ...glass.card,
  },
  assetIcon: {
    width: 50,
    height: 50,
  },
  lookupBody: {
    flex: 1,
    gap: 2,
  },
  lookupTitle: {
    ...typography.label,
  },
  lookupSub: {
    ...typography.caption,
  },
  group: {
    padding: spacing.sm,
    gap: spacing.xs,
  },
  groupButton: {
    margin: spacing.sm,
    marginTop: spacing.xs,
    borderRadius: radius.pill,
  },
  reminderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
  reminderText: {
    flex: 1,
    gap: 2,
  },
  reminderTitle: {
    ...typography.label,
  },
  reminderSub: {
    ...typography.caption,
  },
  explainer: {
    ...typography.caption,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(12, 140, 151, 0.10)',
    marginLeft: 74,
  },
  logout: {
    marginTop: spacing.lg,
    borderRadius: radius.pill,
  },
  sheetText: {
    ...typography.body,
  },
});
