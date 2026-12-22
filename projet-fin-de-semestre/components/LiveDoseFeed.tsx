import { useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { usePathname, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { missedAfterMs } from '../db/doses';
import { MedicationForm } from '../db/types';
import { queryKeys, useDayDoses } from '../hooks/useQueries';
import { formatCountdownFr, formatSinceFr, formatTime, toDateKey } from '../services/dates';
import { takeDose, undoDose } from '../services/medicationService';
import { ReminderData, showRemindersInApp } from '../services/notifications';
import { medicationFormMeta } from '../theme/assets';
import { LiveAlertInput, LiveDoseInput, useLivePillControl, useToast } from './Toast';

// The resting next-dose pill appears on these tabs. "Aujourd'hui" already shows the next dose in its own card.
const restingScreens = new Set(['/medications', '/history', '/settings']);
const alertDuration = 20000;

type ReminderSource = {
  doseId: string;
  followUp: boolean;
  name: string;
  title: string;
  form: MedicationForm;
  scheduledAt: string;
};

function formFrom(value: unknown): MedicationForm {
  return typeof value === 'string' && value in medicationFormMeta ? (value as MedicationForm) : 'capsule';
}

/**
 * Feeds the live pill while someone is signed in: the next dose with a live countdown, and reminders that
 * arrive while Medika is open, which open the pill into a card with "Prendre". Renders nothing itself.
 */
export function LiveDoseFeed() {
  const pathname = usePathname();
  const router = useRouter();
  const client = useQueryClient();
  const toast = useToast();
  const { setAlert, setLive } = useLivePillControl();

  const [now, setNow] = useState(() => new Date());
  const [reminder, setReminder] = useState<ReminderSource | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const reminderTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const tick = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(tick);
  }, []);

  const doses = useDayDoses(toDateKey(now));
  const list = useMemo(() => doses.data ?? [], [doses.data]);

  const closeReminder = useCallback(() => {
    if (reminderTimer.current) clearTimeout(reminderTimer.current);
    setReminder(null);
  }, []);

  const take = useCallback(
    async (doseId: string, name: string) => {
      setBusyId(doseId);
      try {
        await takeDose(doseId);
        await client.invalidateQueries({ queryKey: queryKeys.doses });
        setReminder((current) => (current?.doseId === doseId ? null : current));
        toast.show({
          message: `${name} marqué comme pris`,
          actionLabel: 'Annuler',
          onAction: () => {
            undoDose(doseId)
              .then(() => client.invalidateQueries({ queryKey: queryKeys.doses }))
              .catch(() => toast.show({ message: 'Impossible d’annuler cette prise. Réessayez.', tone: 'error' }));
          },
        });
      } catch {
        toast.show({ message: 'Cette prise n’est plus dans votre planning.', tone: 'error' });
      } finally {
        setBusyId(null);
      }
    },
    [client, toast]
  );

  // Reminders that fire while the app is open come here instead of the system banner.
  useEffect(() => {
    showRemindersInApp(true);
    const subscription = Notifications.addNotificationReceivedListener((notification) => {
      const content = notification.request.content;
      const data = (content.data ?? {}) as Partial<ReminderData>;
      if (typeof data.doseId !== 'string') return;
      const name =
        typeof data.name === 'string'
          ? data.name
          : (content.title ?? '').replace(/^💊\s*/, '').replace(/^C’est l’heure : /, '') || 'Votre médicament';
      setReminder({
        doseId: data.doseId,
        followUp: data.followUp === true,
        name,
        title: typeof data.dosage === 'string' ? `${name} ${data.dosage}` : name,
        form: formFrom(data.form),
        scheduledAt: typeof data.scheduledAt === 'string' ? data.scheduledAt : new Date(notification.date).toISOString(),
      });
      setNow(new Date());
      void client.invalidateQueries({ queryKey: queryKeys.doses });
      if (reminderTimer.current) clearTimeout(reminderTimer.current);
      reminderTimer.current = setTimeout(() => setReminder(null), alertDuration);
    });
    return () => {
      showRemindersInApp(false);
      subscription.remove();
      if (reminderTimer.current) clearTimeout(reminderTimer.current);
    };
  }, [client]);

  const alert = useMemo<LiveAlertInput | null>(() => {
    if (!reminder) return null;
    const dose = list.find((item) => item.id === reminder.doseId);
    // Taken or marked missed somewhere else in the meantime: nothing left to remind about.
    if (dose && dose.status !== 'pending') return null;
    const scheduledAt = dose?.scheduledAt ?? reminder.scheduledAt;
    const name = dose?.name ?? reminder.name;
    return {
      id: reminder.doseId,
      label: reminder.followUp ? 'Pas encore pris' : 'C’est l’heure',
      title: dose ? `${dose.name} ${dose.dosage}` : reminder.title,
      detail: `Prévu à ${formatTime(scheduledAt)} · ${formatSinceFr(new Date(scheduledAt), now)}`,
      image: medicationFormMeta[dose?.form ?? reminder.form].image,
      busy: busyId === reminder.doseId,
      onTake: () => void take(reminder.doseId, name),
      onLater: closeReminder,
    };
  }, [reminder, list, now, busyId, take, closeReminder]);

  // A dose still pending two hours after its time becomes missed. Refresh the day when one crosses that line.
  const cutoff = now.getTime() - missedAfterMs;
  const hasExpired = list.some((dose) => dose.status === 'pending' && new Date(dose.scheduledAt).getTime() < cutoff);
  useEffect(() => {
    if (hasExpired) void client.invalidateQueries({ queryKey: queryKeys.doses });
  }, [hasExpired, client]);

  const live = useMemo<LiveDoseInput | null>(() => {
    if (!restingScreens.has(pathname)) return null;
    const pending = list.filter((dose) => dose.status === 'pending' && new Date(dose.scheduledAt).getTime() >= cutoff);
    const due = pending.filter((dose) => new Date(dose.scheduledAt) <= now);
    const next = due[0] ?? pending.find((dose) => new Date(dose.scheduledAt) > now);
    if (!next) return null;

    const scheduled = new Date(next.scheduledAt);
    const others = due.length - 1;
    const detail =
      due.length > 0
        ? `À prendre · ${formatSinceFr(scheduled, now)}${others > 0 ? ` · +${others} ${others === 1 ? 'autre' : 'autres'}` : ''}`
        : `${formatCountdownFr(scheduled, now)} · à ${formatTime(next.scheduledAt)}`;

    return {
      id: next.id,
      title: `${next.name} ${next.dosage}`,
      detail,
      image: medicationFormMeta[next.form].image,
      due: due.length > 0,
      busy: busyId === next.id,
      onOpen: () => router.navigate('/'),
      onTake: () => void take(next.id, next.name),
    };
  }, [pathname, list, now, cutoff, busyId, router, take]);

  useEffect(() => setAlert(alert), [alert, setAlert]);
  useEffect(() => setLive(live), [live, setLive]);
  useEffect(
    () => () => {
      setAlert(null);
      setLive(null);
    },
    [setAlert, setLive]
  );

  return null;
}
