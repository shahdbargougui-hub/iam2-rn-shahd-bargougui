import type { Tone } from '@/components/StatusBadge';
import type { DeviceStatus, LedState } from '@/features/device/reading';
import type { ConnectionStatus } from '@/lib/useMqtt';

export type Badge = { value: string; tone: Tone };

export function connectionBadge(status: ConnectionStatus): Badge {
  switch (status) {
    case 'connected':
      return { value: 'Connecté', tone: 'ok' };
    case 'connecting':
      return { value: 'Connexion en cours', tone: 'wait' };
    case 'reconnecting':
      return { value: 'Reconnexion', tone: 'wait' };
    case 'offline':
      return { value: 'Hors ligne', tone: 'error' };
  }
}

export function deviceBadge(status: DeviceStatus): Badge {
  switch (status) {
    case 'online':
      return { value: 'En ligne', tone: 'ok' };
    case 'offline':
      return { value: 'Hors ligne', tone: 'error' };
    case 'unknown':
      return { value: 'Inconnu', tone: 'wait' };
  }
}

export function ledLabel(led: LedState): string {
  switch (led) {
    case 'on':
      return 'allumée';
    case 'off':
      return 'éteinte';
    case 'unknown':
      return 'état inconnu';
  }
}
