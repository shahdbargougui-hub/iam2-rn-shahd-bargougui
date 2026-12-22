import { PropsWithChildren } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { glass, radius, spacing } from '../theme';

type Props = PropsWithChildren<{
  style?: StyleProp<ViewStyle>;
  /** How high the glass floats: `hero` for the one thing that matters most on a screen, `subtle` for asides. */
  tone?: 'hero' | 'card' | 'subtle';
}>;

export function Card({ children, style, tone = 'card' }: Props) {
  return <View style={[styles.base, glass[tone], tone === 'hero' ? styles.hero : null, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  hero: {
    borderRadius: radius.hero,
    padding: spacing.lg,
  },
});
