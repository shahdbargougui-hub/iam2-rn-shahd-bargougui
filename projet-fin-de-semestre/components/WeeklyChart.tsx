import { Pressable, StyleSheet, Text, View } from 'react-native';
import { WeekTally } from '../services/adherence';
import { formatShortDate } from '../services/dates';
import { colors, radius, spacing } from '../theme';

const plotHeight = 148;
const ticks = [100, 50, 0];

export function describeWeek(week: WeekTally): string {
  const label = `Semaine du ${formatShortDate(week.start)}`;
  if (week.rate === null) return `${label} : aucune prise prévue`;
  return `${label} : ${week.rate}% (${week.taken} prises, ${week.missed} manquées)`;
}

type Props = {
  weeks: WeekTally[];
  selected: number;
  onSelect: (index: number) => void;
};

/** Diagramme en barres hebdomadaire fidèle à la maquette (S-7 .. Cette sem.). */
export function WeeklyChart({ weeks, selected, onSelect }: Props) {
  const last = weeks.length - 1;

  return (
    <View style={styles.chart}>
      <View style={styles.plotRow}>
        <View style={styles.axis} importantForAccessibility="no-hide-descendants">
          {ticks.map((tick) => (
            <Text key={tick} style={[styles.tick, { top: plotHeight - (tick / 100) * plotHeight - 9 }]}>
              {tick}%
            </Text>
          ))}
        </View>

        <View style={styles.plot}>
          {ticks.map((tick) => (
            <View key={tick} style={[styles.gridline, { top: plotHeight - (tick / 100) * plotHeight }]} />
          ))}

          <View style={styles.columns}>
            {weeks.map((week, index) => {
              const height = week.rate === null ? 0 : Math.max(6, (week.rate / 100) * plotHeight);
              const isSelected = index === selected;
              return (
                <Pressable
                  key={week.start.toISOString()}
                  accessibilityRole="button"
                  accessibilityLabel={describeWeek(week)}
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => onSelect(index)}
                  style={[styles.slot, isSelected ? styles.slotSelected : null]}
                >
                  <View style={styles.barArea}>
                    {isSelected && week.rate !== null ? (
                      <Text style={[styles.valueLabel, { bottom: height + 4 }]}>{week.rate}%</Text>
                    ) : null}
                    {week.rate === null ? (
                      <View style={styles.noData} />
                    ) : (
                      <View
                        style={[
                          styles.bar,
                          { height },
                          index === last ? styles.barCurrent : null,
                          isSelected ? styles.barSelected : null,
                        ]}
                      />
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      <View style={styles.labelRow} importantForAccessibility="no-hide-descendants">
        <View style={styles.axis} />
        <View style={styles.labels}>
          {weeks.map((week, index) => {
            const offset = last - index;
            const shortLabel = offset === 0 ? 'Cette\nsem.' : `S-${offset}`;
            return (
              <View key={week.start.toISOString()} style={styles.labelSlot}>
                <Text style={[styles.weekLabel, index === selected ? styles.labelSelected : null]}>
                  {shortLabel}
                </Text>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chart: {
    gap: spacing.xs,
  },
  plotRow: {
    flexDirection: 'row',
    height: plotHeight,
  },
  axis: {
    width: 42,
  },
  tick: {
    position: 'absolute',
    right: spacing.sm,
    fontSize: 12,
    lineHeight: 16,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  plot: {
    flex: 1,
  },
  gridline: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.grid,
  },
  columns: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
  },
  slot: {
    flex: 1,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  slotSelected: {
    backgroundColor: 'rgba(255, 255, 255, 0.50)',
    borderColor: colors.rim,
  },
  barArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  // Each bar is a glossy cylinder: a light streak down its left side over a turquoise fall-off.
  bar: {
    width: 18,
    borderRadius: 9,
    backgroundColor: colors.chart,
    backgroundImage:
      'linear-gradient(90deg, rgba(255, 255, 255, 0) 8%, rgba(255, 255, 255, 0.55) 26%, rgba(255, 255, 255, 0) 52%), linear-gradient(180deg, #5EE2EA 0%, #0C8C97 100%)',
  },
  barCurrent: {
    backgroundImage:
      'linear-gradient(90deg, rgba(255, 255, 255, 0) 8%, rgba(255, 255, 255, 0.45) 26%, rgba(255, 255, 255, 0) 52%), linear-gradient(180deg, #19C2C9 0%, #07606A 100%)',
  },
  barSelected: {
    boxShadow: '0px 0px 14px rgba(94, 226, 234, 0.75)',
  },
  noData: {
    width: 10,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.borderStrong,
    marginBottom: 1,
  },
  valueLabel: {
    position: 'absolute',
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryDeep,
  },
  labelRow: {
    flexDirection: 'row',
    marginTop: 2,
  },
  labels: {
    flex: 1,
    flexDirection: 'row',
  },
  labelSlot: {
    flex: 1,
    alignItems: 'center',
  },
  weekLabel: {
    fontSize: 12,
    lineHeight: 14,
    fontWeight: '600',
    color: colors.textMuted,
    textAlign: 'center',
  },
  labelSelected: {
    color: colors.primaryDeep,
    fontWeight: '700',
  },
});
