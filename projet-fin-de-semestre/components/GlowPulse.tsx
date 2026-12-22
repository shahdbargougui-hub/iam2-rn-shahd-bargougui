import { PropsWithChildren, useEffect, useRef } from 'react';
import { Animated, Easing, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { radius } from '../theme';

type Props = PropsWithChildren<{
  /** Only pulse when something is waiting for the person, such as a dose that is due now. */
  active: boolean;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}>;

/** A slow breathing halo around its child. With reduced motion the halo stays lit without moving. */
export function GlowPulse({ active, borderRadius = radius.pill, style, children }: Props) {
  const reducedMotion = useReducedMotion();
  const level = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!active || reducedMotion) {
      level.setValue(active ? 0.7 : 0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(level, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(level, { toValue: 0.2, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [active, reducedMotion, level]);

  return (
    <View style={style}>
      {active ? (
        <Animated.View pointerEvents="none" style={[styles.halo, { borderRadius, opacity: level }]} />
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  halo: {
    ...StyleSheet.absoluteFill,
    boxShadow: '0px 0px 28px 6px rgba(94, 226, 234, 0.80)',
  },
});
