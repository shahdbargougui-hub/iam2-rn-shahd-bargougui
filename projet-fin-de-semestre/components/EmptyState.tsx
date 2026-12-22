import LottieView from 'lottie-react-native';
import { Image, ImageSourcePropType, StyleSheet, Text, View } from 'react-native';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { colors, spacing, typography } from '../theme';
import { AppButton, IconName } from './AppButton';
import { Floating } from './Floating';

type Props = {
  title: string;
  message: string;
  image?: ImageSourcePropType;
  actionTitle?: string;
  actionIcon?: IconName;
  onAction?: () => void;
};

export function EmptyState({ title, message, image, actionTitle, actionIcon, onAction }: Props) {
  const reducedMotion = useReducedMotion();
  return (
    <View style={styles.container}>
      {image ? (
        <Floating halo distance={10} style={styles.visual}>
          <Image source={image} style={styles.image} resizeMode="contain" />
        </Floating>
      ) : (
        <LottieView
          source={require('../assets/animations/empty.json')}
          autoPlay={!reducedMotion}
          loop={!reducedMotion}
          style={styles.animation}
        />
      )}
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <Text style={styles.message}>{message}</Text>
      {actionTitle && onAction ? (
        <AppButton title={actionTitle} icon={actionIcon} onPress={onAction} style={styles.action} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  visual: {
    marginBottom: spacing.md,
  },
  image: {
    width: 170,
    height: 170,
  },
  animation: {
    width: 180,
    height: 180,
  },
  title: {
    ...typography.title,
    textAlign: 'center',
  },
  message: {
    ...typography.body,
    textAlign: 'center',
    color: colors.textMuted,
    maxWidth: 360,
  },
  action: {
    alignSelf: 'stretch',
    marginTop: spacing.md,
  },
});
