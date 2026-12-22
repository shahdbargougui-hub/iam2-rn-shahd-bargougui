import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  cancelReminder,
  listReminders,
  scheduleDailyReminder,
  scheduleReminderIn,
} from '@/lib/notifications';

const REMINDERS_KEY = ['reminders'] as const;

type PriceReminder = { title: string; price: number; seconds: number };
type DailyReminder = { hour: number; minute: number };

// Reminders are local: every hook must run even without network.
export function useReminders() {
  return useQuery({
    queryKey: REMINDERS_KEY,
    queryFn: listReminders,
    staleTime: 0, // a reminder that has fired leaves the list
    networkMode: 'always',
  });
}

export function useScheduleReminder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ title, price, seconds }: PriceReminder) =>
      scheduleReminderIn('Prix à vérifier', `${title} : ${price.toFixed(2)} $`, seconds),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: REMINDERS_KEY }),
    networkMode: 'always',
  });
}

export function useScheduleDailyReminder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ hour, minute }: DailyReminder) => {
      const time = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
      return scheduleDailyReminder(
        `Rappel quotidien de ${time}`,
        'Consultez les prix du catalogue.',
        hour,
        minute,
      );
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: REMINDERS_KEY }),
    networkMode: 'always',
  });
}

export function useCancelReminder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: cancelReminder,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: REMINDERS_KEY }),
    networkMode: 'always',
  });
}
