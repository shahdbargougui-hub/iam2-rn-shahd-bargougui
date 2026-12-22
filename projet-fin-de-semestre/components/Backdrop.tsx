import { StyleSheet, View } from 'react-native';

type Props = {
  /** `vivid` is for screens with little content, such as sign-in, where the light can be stronger. */
  intensity?: 'calm' | 'vivid';
};

/** Soft pools of cyan and turquoise light behind the frosted glass. Purely decorative. */
export function Backdrop({ intensity = 'calm' }: Props) {
  const vivid = intensity === 'vivid';
  return (
    <View pointerEvents="none" style={styles.root} importantForAccessibility="no-hide-descendants">
      <View style={[styles.orb, styles.cyan, vivid ? styles.cyanVivid : null]} />
      <View style={[styles.orb, styles.turquoise, vivid ? styles.turquoiseVivid : null]} />
      <View style={[styles.orb, styles.aqua, vivid ? styles.aquaVivid : null]} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
    backgroundImage: 'linear-gradient(180deg, #E2F5F8 0%, #F2FBFC 48%, #E8F7F8 100%)',
  },
  orb: {
    position: 'absolute',
    borderRadius: 999,
  },
  cyan: {
    width: 460,
    height: 460,
    top: -190,
    right: -170,
    backgroundImage: 'radial-gradient(circle at 50% 50%, rgba(127, 214, 242, 0.55) 0%, rgba(127, 214, 242, 0) 70%)',
  },
  cyanVivid: {
    backgroundImage: 'radial-gradient(circle at 50% 50%, rgba(127, 214, 242, 0.85) 0%, rgba(127, 214, 242, 0) 70%)',
  },
  turquoise: {
    width: 420,
    height: 420,
    top: 250,
    left: -230,
    backgroundImage: 'radial-gradient(circle at 50% 50%, rgba(25, 194, 201, 0.30) 0%, rgba(25, 194, 201, 0) 70%)',
  },
  turquoiseVivid: {
    backgroundImage: 'radial-gradient(circle at 50% 50%, rgba(25, 194, 201, 0.48) 0%, rgba(25, 194, 201, 0) 70%)',
  },
  aqua: {
    width: 520,
    height: 520,
    bottom: -260,
    right: -180,
    backgroundImage: 'radial-gradient(circle at 50% 50%, rgba(94, 226, 234, 0.38) 0%, rgba(94, 226, 234, 0) 70%)',
  },
  aquaVivid: {
    backgroundImage: 'radial-gradient(circle at 50% 50%, rgba(94, 226, 234, 0.60) 0%, rgba(94, 226, 234, 0) 70%)',
  },
});
