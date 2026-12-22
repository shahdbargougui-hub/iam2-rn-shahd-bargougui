const pad = (value: number) => String(value).padStart(2, '0');

const dayMs = 24 * 60 * 60 * 1000;
const frLocale = 'fr-FR';

function capitalize(value: string): string {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : value;
}

export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseDateKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function isValidDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = parseDateKey(value);
  return !Number.isNaN(date.getTime()) && toDateKey(date) === value;
}

export function isValidTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function toTimeKey(hours: number, minutes: number): string {
  return `${pad(hours)}:${pad(minutes)}`;
}

export function parseTimeKey(value: string): { hours: number; minutes: number } {
  const [hours, minutes] = value.split(':').map(Number);
  return { hours: hours || 0, minutes: minutes || 0 };
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date: Date, amount: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
}

export function addMonths(date: Date, amount: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1);
}

/** Whole calendar days from `from` to `to` (0 when on the same day). */
export function daysBetween(from: Date, to: Date): number {
  return Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / dayMs);
}

export function isSameDay(a: Date, b: Date): boolean {
  return toDateKey(a) === toDateKey(b);
}

/** Monday of the week that contains `date`. */
export function weekStart(date: Date): Date {
  const day = startOfDay(date);
  const offset = (day.getDay() + 6) % 7;
  return addDays(day, -offset);
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(frLocale, { hour: '2-digit', minute: '2-digit', hour12: false });
}

/** Formats a stored "HH:MM" value in 24-hour clock style. */
export function formatClock(timeKey: string): string {
  const { hours, minutes } = parseTimeKey(timeKey);
  return `${pad(hours)}:${pad(minutes)}`;
}

export function formatDay(date: Date): string {
  const formatted = date.toLocaleDateString(frLocale, { weekday: 'long', day: 'numeric', month: 'long' });
  return formatted
    .split(' ')
    .map((part, index) => (index === 0 || index === 2 ? capitalize(part) : part))
    .join(' ');
}

export function formatShortDate(date: Date): string {
  return date.toLocaleDateString(frLocale, { day: 'numeric', month: 'short' });
}

export function formatDate(date: Date): string {
  return date.toLocaleDateString(frLocale, { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDateSlash(date: Date): string {
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

export function formatDateWithWeekday(date: Date): string {
  return capitalize(
    date.toLocaleDateString(frLocale, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
  );
}

export function formatMonth(date: Date): string {
  return capitalize(date.toLocaleDateString(frLocale, { month: 'long', year: 'numeric' }));
}

export function formatShortWeekday(date: Date): string {
  const labels = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
  return labels[date.getDay()] ?? '';
}

/** "Today", "Yesterday", "Tomorrow" or a long date (kept for compatibility). */
export function formatRelativeDay(date: Date, today: Date = new Date()): string {
  const difference = daysBetween(today, date);
  if (difference === 0) return 'Today';
  if (difference === -1) return 'Yesterday';
  if (difference === 1) return 'Tomorrow';
  return formatDay(date);
}

/** "Aujourd'hui", "Hier", "Demain" ou date longue en français. */
export function formatRelativeDayFr(date: Date, today: Date = new Date()): string {
  const difference = daysBetween(today, date);
  if (difference === 0) return "Aujourd'hui";
  if (difference === -1) return 'Hier';
  if (difference === 1) return 'Demain';
  return formatDay(date);
}

/** "in 5 min", "in 2 h 10 min", or "now". */
export function formatCountdown(target: Date, now: Date = new Date()): string {
  const minutes = Math.round((target.getTime() - now.getTime()) / 60000);
  if (minutes <= 0) return 'now';
  if (minutes < 60) return `in ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `in ${hours} h` : `in ${hours} h ${rest} min`;
}

/** "Dans 5 min", "Dans 1h 25min", ou "Maintenant". */
export function formatCountdownFr(target: Date, now: Date = new Date()): string {
  const minutes = Math.round((target.getTime() - now.getTime()) / 60000);
  if (minutes <= 0) return 'Maintenant';
  if (minutes < 60) return `Dans ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `Dans ${hours}h` : `Dans ${hours}h ${pad(rest)}min`;
}

/** How long ago a dose became due, in lowercase so it can follow other words. */
export function formatSinceFr(target: Date, now: Date = new Date()): string {
  const minutes = Math.floor((now.getTime() - target.getTime()) / 60000);
  if (minutes < 1) return 'maintenant';
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `il y a ${hours}h` : `il y a ${hours}h ${pad(rest)}min`;
}

export function greeting(now: Date = new Date()): string {
  const hour = now.getHours();
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function greetingFr(now: Date = new Date()): string {
  const hour = now.getHours();
  return hour >= 18 || hour < 5 ? 'Bonsoir' : 'Bonjour';
}

export type DayPeriod = 'early' | 'morning' | 'afternoon' | 'evening' | 'night';

/** The compartments of a pill organiser, in the order they come in a day. */
export const dayPeriods: {
  key: DayPeriod;
  label: string;
  labelFr: string;
  icon: 'moon-outline' | 'sunny-outline' | 'partly-sunny-outline' | 'cloudy-night-outline';
}[] = [
  { key: 'early', label: 'Early hours', labelFr: 'Tôt le matin', icon: 'moon-outline' },
  { key: 'morning', label: 'Morning', labelFr: 'Matin', icon: 'sunny-outline' },
  { key: 'afternoon', label: 'Afternoon', labelFr: 'Après-midi', icon: 'partly-sunny-outline' },
  { key: 'evening', label: 'Evening', labelFr: 'Soir', icon: 'cloudy-night-outline' },
  { key: 'night', label: 'Night', labelFr: 'Nuit', icon: 'moon-outline' },
];

export function dayPeriod(date: Date): DayPeriod {
  const hour = date.getHours();
  if (hour < 4) return 'early';
  if (hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}
