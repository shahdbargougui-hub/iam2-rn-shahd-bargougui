import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  addDays,
  addMonths,
  formatDateWithWeekday,
  formatMonth,
  isValidDateKey,
  parseDateKey,
  toDateKey,
  weekStart,
} from '../services/dates';
import { colors, luminous, radius, spacing, typography } from '../theme';
import { AppButton } from './AppButton';
import { Sheet } from './Sheet';

type Props = {
  visible: boolean;
  title: string;
  value: string;
  minDate?: string;
  onCancel: () => void;
  onConfirm: (value: string) => void;
};

const weekdayLabels = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

export function DatePickerSheet({ visible, title, value, minDate, onCancel, onConfirm }: Props) {
  const initial = isValidDateKey(value) ? value : toDateKey(new Date());
  const [selected, setSelected] = useState(initial);
  const [month, setMonth] = useState(() => {
    const date = parseDateKey(initial);
    return new Date(date.getFullYear(), date.getMonth(), 1);
  });

  useEffect(() => {
    if (!visible) return;
    const next = isValidDateKey(value) ? value : toDateKey(new Date());
    setSelected(next);
    const date = parseDateKey(next);
    setMonth(new Date(date.getFullYear(), date.getMonth(), 1));
  }, [visible, value]);

  const todayKey = toDateKey(new Date());

  const weeks = useMemo(() => {
    const first = weekStart(month);
    return Array.from({ length: 6 }, (_, row) =>
      Array.from({ length: 7 }, (_, column) => addDays(first, row * 7 + column))
    );
  }, [month]);

  return (
    <Sheet visible={visible} onClose={onCancel} title={title}>
      <Text style={styles.selected} accessibilityLiveRegion="polite">
        {formatDateWithWeekday(parseDateKey(selected))}
      </Text>

      <View style={styles.monthRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mois précédent"
          onPress={() => setMonth((current) => addMonths(current, -1))}
          style={({ pressed }) => [styles.monthButton, pressed ? styles.pressed : null]}
        >
          <Ionicons name="chevron-back" size={24} color={colors.primaryDeep} />
        </Pressable>
        <Text style={styles.monthLabel} accessibilityRole="header">
          {formatMonth(month)}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mois suivant"
          onPress={() => setMonth((current) => addMonths(current, 1))}
          style={({ pressed }) => [styles.monthButton, pressed ? styles.pressed : null]}
        >
          <Ionicons name="chevron-forward" size={24} color={colors.primaryDeep} />
        </Pressable>
      </View>

      <View>
        <View style={styles.week}>
          {weekdayLabels.map((label, index) => (
            <Text key={index} style={styles.weekday} importantForAccessibility="no">
              {label}
            </Text>
          ))}
        </View>
        {weeks.map((days, row) => (
          <View key={row} style={styles.week}>
            {days.map((day) => {
              const key = toDateKey(day);
              const inMonth = day.getMonth() === month.getMonth();
              const disabled = Boolean(minDate && key < minDate);
              const isSelected = key === selected;
              const isToday = key === todayKey;
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityLabel={formatDateWithWeekday(day)}
                  accessibilityState={{ selected: isSelected, disabled }}
                  disabled={disabled}
                  onPress={() => setSelected(key)}
                  style={styles.dayCell}
                >
                  <View
                    style={[
                      styles.dayCircle,
                      isToday && !isSelected ? styles.todayCircle : null,
                      isSelected ? styles.selectedCircle : null,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayText,
                        !inMonth ? styles.outsideText : null,
                        disabled ? styles.disabledText : null,
                        isSelected ? styles.selectedText : null,
                      ]}
                    >
                      {day.getDate()}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      <AppButton title="Valider la date" onPress={() => onConfirm(selected)} />
      <AppButton title="Annuler" variant="ghost" onPress={onCancel} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  selected: {
    ...typography.heading,
    color: colors.primaryDeep,
  },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  monthButton: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    backgroundColor: colors.glassPressed,
  },
  monthLabel: {
    ...typography.label,
    fontSize: 18,
  },
  week: {
    flexDirection: 'row',
  },
  weekday: {
    flex: 1,
    textAlign: 'center',
    ...typography.small,
    paddingVertical: spacing.xs,
  },
  dayCell: {
    flex: 1,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayCircle: {
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  selectedCircle: {
    ...luminous,
    borderWidth: 1,
  },
  dayText: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  outsideText: {
    color: colors.textMuted,
    fontWeight: '400',
  },
  disabledText: {
    color: 'rgba(85, 113, 120, 0.35)',
  },
  selectedText: {
    color: colors.white,
  },
});
