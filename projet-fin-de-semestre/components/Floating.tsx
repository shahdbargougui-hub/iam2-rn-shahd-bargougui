import { PropsWithChildren, useEffect, useRef } from 'react';
import { Animated, Easing, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { useReducedMotion } from '../hooks/useReducedMotion';

type Props = PropsWithChildren<{
  /** How far the object rises, in points. */
  distance?: number;
  /** One full rise and fall, in milliseconds. */
  duration?: number;
  /** Adds a soft aqua light behind the object. */
  halo?: boolean;
  style?: StyleProp<ViewStyle>;
}>;

/**
 * Makes a 3D object hover: it rises and settles slowly while its shadow on the "floor" tightens and fades.
 * Holds still when the person has asked the system to reduce motion.
 */
export function Floating({ children, distance = 8, duration = 3600, halo = false, style }: Props) {
  const reducedMotion = useReducedMotion();
  const lift = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) {
      lift.setValue(0);
      return;
    }
    const half = duration / 2;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(lift, { toValue: 1, duration: half, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(lift, { toValue: 0, duration: half, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [reducedMotion, lift, duration]);

  const translateY = lift.interpolate({ inputRange: [0, 1], outputRange: [0, -distance] });
  const shadowScale = lift.interpolate({ inputRange: [0, 1], outputRange: [1, 0.78] });
  const shadowOpacity = lift.interpolate({ inputRange: [0, 1], outputRange: [1, 0.55] });

  return (
    <View style={[styles.wrap, style]} pointerEvents="none" importantForAccessibility="no-hide-descendants">
      {halo ? <View style={styles.halo} /> : null}
      <Animated.View style={[styles.shadow, { opacity: shadowOpacity, transform: [{ scaleX: shadowScale }] }]} />
      <Animated.View style={{ transform: [{ translateY }] }}>{children}</Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: {
    position: 'absolute',
    top: '-20%',
    left: '-20%',
    right: '-20%',
    bottom: '-20%',
    borderRadius: 999,
    backgroundImage: 'radial-gradient(circle at 50% 50%, rgba(94, 226, 234, 0.55) 0%, rgba(94, 226, 234, 0) 68%)',
  },
  shadow: {
    position: 'absolute',
    bottom: -4,
    left: '14%',
    right: '14%',
    height: 16,
    borderRadius: 999,
    backgroundImage: 'radial-gradient(ellipse at 50% 50%, rgba(8, 72, 82, 0.30) 0%, rgba(8, 72, 82, 0) 70%)',
  },
});
