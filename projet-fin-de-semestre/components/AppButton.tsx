import { Ionicons } from '@expo/vector-icons';
import { ComponentProps } from 'react';
import { ActivityIndicator, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { colors, glow, gradients, radius, spacing, touch } from '../theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'dangerOutline';

type Props = {
  title: string;
  onPress: () => void;
  variant?: Variant;
  size?: 'regular' | 'compact';
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  accessibilityHint?: string;
};

export function AppButton({
  title,
  onPress,
  variant = 'primary',
  size = 'regular',
  icon,
  disabled,
  loading,
  style,
  accessibilityLabel,
  accessibilityHint,
}: Props) {
  const inactive = disabled || loading;
  const luminous = variant === 'primary' || variant === 'danger';
  const textColor = textColors[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: Boolean(inactive), busy: Boolean(loading) }}
      disabled={inactive}
      onPress={onPress}
      hitSlop={size === 'compact' ? 4 : 0}
      style={({ pressed }) => [
        styles.base,
        size === 'compact' ? styles.compact : null,
        variantStyles[variant],
        pressed ? pressedStyles[variant] : null,
        pressed ? styles.pressed : null,
        inactive ? styles.inactive : null,
        inactive && luminous ? styles.noGlow : null,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <View style={styles.content}>
          {icon ? <Ionicons name={icon} size={size === 'compact' ? 18 : 20} color={textColor} /> : null}
          <Text
            style={[
              styles.label,
              size === 'compact' ? styles.compactLabel : null,
              luminous ? styles.luminousLabel : null,
              { color: textColor },
            ]}
          >
            {title}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const textColors: Record<Variant, string> = {
  primary: colors.white,
  secondary: colors.primaryDeep,
  outline: colors.primaryDeep,
  ghost: colors.primaryDeep,
  danger: colors.white,
  dangerOutline: colors.missed,
};

const variantStyles = StyleSheet.create({
  primary: {
    backgroundColor: colors.primary,
    backgroundImage: gradients.primary,
    borderColor: 'rgba(255, 255, 255, 0.38)',
    ...glow.primary,
  },
  secondary: {
    backgroundColor: 'rgba(221, 244, 246, 0.78)',
    borderColor: colors.rim,
    boxShadow: '0px 6px 16px -10px rgba(8, 92, 104, 0.35), inset 0px 1px 0px rgba(255, 255, 255, 0.95)',
  },
  outline: {
    backgroundColor: colors.glass,
    borderColor: colors.borderStrong,
    boxShadow: '0px 6px 16px -10px rgba(8, 92, 104, 0.35), inset 0px 1px 0px rgba(255, 255, 255, 0.95)',
  },
  ghost: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
  },
  danger: {
    backgroundColor: colors.missed,
    backgroundImage: gradients.danger,
    borderColor: 'rgba(255, 255, 255, 0.34)',
    ...glow.danger,
  },
  dangerOutline: {
    backgroundColor: colors.glass,
    borderColor: 'rgba(207, 63, 51, 0.38)',
    boxShadow: 'inset 0px 1px 0px rgba(255, 255, 255, 0.95)',
  },
});

const pressedStyles = StyleSheet.create({
  primary: {
    backgroundImage: gradients.primaryPressed,
    ...glow.primaryPressed,
  },
  secondary: {
    backgroundColor: 'rgba(196, 234, 238, 0.92)',
  },
  outline: {
    backgroundColor: colors.glassPressed,
  },
  ghost: {
    backgroundColor: 'rgba(12, 140, 151, 0.08)',
  },
  danger: {
    backgroundImage: gradients.dangerPressed,
    boxShadow: '0px 6px 14px -6px rgba(207, 63, 51, 0.60)',
  },
  dangerOutline: {
    backgroundColor: colors.missedSoft,
  },
});

const styles = StyleSheet.create({
  base: {
    minHeight: touch.min,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compact: {
    minHeight: touch.compact - 4,
    paddingHorizontal: spacing.md,
  },
  pressed: {
    transform: [{ scale: 0.98 }],
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  label: {
    fontSize: 18,
    fontWeight: '700',
  },
  compactLabel: {
    fontSize: 16,
  },
  luminousLabel: {
    textShadowColor: 'rgba(4, 52, 60, 0.35)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  inactive: {
    opacity: 0.45,
  },
  noGlow: {
    boxShadow: [],
  },
});
