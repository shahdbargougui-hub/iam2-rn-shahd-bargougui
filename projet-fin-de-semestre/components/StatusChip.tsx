import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../theme';
import { IconName } from './AppButton';

export type ChipTone = 'taken' | 'missed' | 'due' | 'neutral' | 'info';

const tones: Record<ChipTone, { background: string; text: string; rim: string }> = {
  taken: { background: colors.takenSoft, text: colors.taken, rim: 'rgba(20, 148, 106, 0.18)' },
  missed: { background: colors.missedSoft, text: colors.missed, rim: 'rgba(207, 63, 51, 0.18)' },
  due: { background: colors.amberSoft, text: colors.amber, rim: 'rgba(179, 95, 7, 0.20)' },
  neutral: { background: 'rgba(255, 255, 255, 0.70)', text: colors.textMuted, rim: colors.border },
  info: { background: 'rgba(221, 244, 246, 0.90)', text: colors.primaryDeep, rim: 'rgba(12, 140, 151, 0.18)' },
};

type Props = {
  label: string;
  tone: ChipTone;
  icon?: IconName;
};

export function StatusChip({ label, tone, icon }: Props) {
  const palette = tones[tone];
  return (
    <View style={[styles.chip, { backgroundColor: palette.background, borderColor: palette.rim }]}>
      {icon ? <Ionicons name={icon} size={15} color={palette.text} /> : null}
      <Text style={[styles.label, { color: palette.text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    boxShadow: 'inset 0px 1px 0px rgba(255, 255, 255, 0.85)',
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
  },
});
