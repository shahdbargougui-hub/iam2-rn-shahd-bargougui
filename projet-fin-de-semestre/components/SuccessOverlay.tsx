import LottieView from 'lottie-react-native';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useReducedMotion } from '../hooks/useReducedMotion';

type Props = {
  visible: boolean;
  onFinish: () => void;
};

export function SuccessOverlay({ visible, onFinish }: Props) {
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (visible && reducedMotion) onFinish();
  }, [visible, reducedMotion, onFinish]);

  if (!visible || reducedMotion) return null;

  return (
    <View pointerEvents="none" style={styles.overlay} importantForAccessibility="no-hide-descendants">
      <LottieView
        source={require('../assets/animations/success.json')}
        autoPlay
        loop={false}
        onAnimationFinish={onFinish}
        style={styles.animation}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  animation: {
    width: 180,
    height: 180,
  },
});
