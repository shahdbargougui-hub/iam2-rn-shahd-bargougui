import { Ionicons } from '@expo/vector-icons';
import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '../theme';
import { IconName } from './AppButton';

type Props = {
  icon: IconName;
  title: string;
  subtitle?: string;
  iconColor?: string;
  iconBackground?: string;
  tone?: 'default' | 'danger';
  right?: ReactNode;
  onPress?: () => void;
  accessibilityHint?: string;
};

export function ListRow({
  icon,
  title,
  subtitle,
  iconColor = colors.primary,
  iconBackground = colors.primarySoft,
  tone = 'default',
  right,
  onPress,
  accessibilityHint,
}: Props) {
  const content = (
    <>
      <View style={[styles.icon, { backgroundColor: tone === 'danger' ? colors.missedSoft : iconBackground }]}>
        <Ionicons name={icon} size={22} color={tone === 'danger' ? colors.missed : iconColor} />
      </View>
      <View style={styles.text}>
        <Text style={[styles.title, tone === 'danger' ? styles.danger : null]}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {right ?? (onPress ? <Ionicons name="chevron-forward" size={20} color={colors.textMuted} /> : null)}
    </>
  );

  if (!onPress) {
    return (
      <View style={styles.row} accessible accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}>
        {content}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed ? styles.pressed : null]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
  },
  pressed: {
    backgroundColor: 'rgba(12, 140, 151, 0.07)',
  },
  icon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.9)',
    boxShadow: '0px 6px 12px -8px rgba(8, 92, 104, 0.40), inset 0px 1px 0px rgba(255, 255, 255, 0.95)',
  },
  text: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.label,
  },
  danger: {
    color: colors.missed,
  },
  subtitle: {
    ...typography.caption,
  },
});
