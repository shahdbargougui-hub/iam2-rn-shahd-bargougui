import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';
import { useSyncStatus } from '../hooks/useSyncStatus';
import { SyncSnapshot } from '../services/sync';
import { colors, glass, radius } from '../theme';
import { IconName } from './AppButton';

export function describeSync(status: SyncSnapshot): { title: string; icon: IconName; color: string } {
  if (status.phase === 'syncing') {
    return { title: 'Sauvegarde en cours', icon: 'cloud-upload-outline', color: colors.primary };
  }
  if (status.phase === 'error') {
    return { title: 'Certaines modifications ne sont pas sauvegardées', icon: 'alert-circle-outline', color: colors.amber };
  }
  if (status.pending > 0 || status.phase === 'offline') {
    return {
      title:
        status.pending === 1
          ? '1 modification en attente de sauvegarde'
          : status.pending > 1
            ? `${status.pending} modifications en attente de sauvegarde`
            : 'Hors ligne. Données conservées sur ce téléphone',
      icon: 'cloud-offline-outline',
      color: colors.amber,
    };
  }
  return { title: 'Tout est sauvegardé', icon: 'cloud-done-outline', color: colors.taken };
}

/** Bouton d'en-tête indiquant l'état de la sauvegarde cloud. Ouvre Profil. */
export function SyncIndicator() {
  const router = useRouter();
  const status = useSyncStatus();
  const { title, icon, color } = describeSync(status);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint="Ouvre les paramètres de sauvegarde"
      onPress={() => router.navigate('/settings')}
      hitSlop={6}
      style={({ pressed }) => [styles.button, pressed ? styles.pressed : null]}
    >
      {status.phase === 'syncing' ? (
        <ActivityIndicator size="small" color={colors.primary} />
      ) : (
        <Ionicons name={icon} size={22} color={color} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    ...glass.card,
  },
  pressed: {
    backgroundColor: colors.glassPressed,
  },
});
