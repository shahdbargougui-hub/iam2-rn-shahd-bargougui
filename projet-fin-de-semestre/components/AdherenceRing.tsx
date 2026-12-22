import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';

type Props = {
  percent: number | null;
  size?: number;
  stroke?: number;
  caption?: string;
};

/** Circular adherence donut rendered with pure Views so it works in Expo Go without extra native deps. */
export function AdherenceRing({ percent, size = 132, stroke = 14, caption = 'Observance globale' }: Props) {
  const value = percent === null ? 0 : Math.max(0, Math.min(100, percent));
  const angle = (value / 100) * 360;
  const rightDeg = Math.min(180, angle);
  const leftDeg = Math.max(0, angle - 180);
  const innerSize = size - stroke * 2;

  return (
    <View
      accessible
      accessibilityLabel={`${percent ?? 0}% ${caption}`}
      style={[styles.ring, { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.chartTrack }]}
    >
      {/* Right half (0% -> 50%) */}
      <View style={[styles.halfClip, { right: 0, width: size / 2, height: size }]}>
        <View
          style={[
            styles.rotator,
            { width: size, height: size, left: -size / 2, transform: [{ rotate: `${rightDeg}deg` }] },
          ]}
        >
          <View style={{ width: size / 2, height: size, backgroundColor: colors.primary }} />
        </View>
      </View>

      {/* Left half (50% -> 100%) */}
      <View style={[styles.halfClip, { left: 0, width: size / 2, height: size }]}>
        <View
          style={[
            styles.rotator,
            { width: size, height: size, left: 0, transform: [{ rotate: `${leftDeg}deg` }] },
          ]}
        >
          <View style={{ position: 'absolute', right: 0, width: size / 2, height: size, backgroundColor: colors.primary }} />
        </View>
      </View>

      {/* Inner cutout */}
      <View
        style={[
          styles.inner,
          {
            width: innerSize,
            height: innerSize,
            borderRadius: innerSize / 2,
          },
        ]}
      >
        <Text style={styles.percent}>{percent === null ? '–' : `${value}%`}</Text>
        <Text style={styles.caption} numberOfLines={2}>
          {caption}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ring: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  halfClip: {
    position: 'absolute',
    top: 0,
    overflow: 'hidden',
  },
  rotator: {
    position: 'absolute',
    top: 0,
  },
  inner: {
    backgroundColor: colors.surface,
    backgroundImage: 'radial-gradient(circle at 40% 25%, #FFFFFF 0%, #F3FBFC 60%, #E4F5F7 100%)',
    boxShadow: '0px 6px 14px rgba(8, 92, 104, 0.18), inset 0px 1px 0px rgba(255, 255, 255, 1)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  percent: {
    fontSize: 28,
    lineHeight: 32,
    fontWeight: '800',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  caption: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600',
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 2,
  },
});
