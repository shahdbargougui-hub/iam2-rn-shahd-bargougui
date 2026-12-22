import { StyleSheet, View, ViewStyle } from 'react-native';

export type Segment = 'taken' | 'missed' | 'due' | 'upcoming';

const capsuleHalf: Record<Exclude<Segment, 'upcoming'>, ViewStyle> = {
  taken: { backgroundImage: 'linear-gradient(180deg, #52D9AB 0%, #14946A 100%)' },
  missed: { backgroundImage: 'linear-gradient(180deg, #F2928A 0%, #CF3F33 100%)' },
  due: { backgroundImage: 'linear-gradient(180deg, #F5BC66 0%, #B35F07 100%)' },
};

const capsuleShadow: Record<Exclude<Segment, 'upcoming'>, ViewStyle> = {
  taken: { boxShadow: '0px 4px 8px -3px rgba(20, 148, 106, 0.55)' },
  missed: { boxShadow: '0px 4px 8px -3px rgba(207, 63, 51, 0.50)' },
  due: { boxShadow: '0px 4px 8px -3px rgba(179, 95, 7, 0.55), 0px 0px 12px rgba(245, 188, 102, 0.65)' },
};

/** One glossy capsule per dose of the day, in time order: filled when taken, missed or due, hollow glass when upcoming. */
export function ProgressSegments({ segments }: { segments: Segment[] }) {
  if (segments.length === 0) return null;
  return (
    <View style={styles.row} importantForAccessibility="no-hide-descendants">
      {segments.map((segment, index) =>
        segment === 'upcoming' ? (
          <View key={index} style={[styles.slot, styles.hollow]} />
        ) : (
          <View key={index} style={[styles.slot, capsuleShadow[segment]]}>
            <View style={styles.capsule}>
              <View style={[styles.half, capsuleHalf[segment]]} />
              <View style={[styles.half, styles.whiteHalf]} />
              <View style={styles.gloss} />
            </View>
          </View>
        )
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 6,
  },
  slot: {
    flex: 1,
    maxWidth: 54,
    height: 20,
    borderRadius: 999,
  },
  hollow: {
    backgroundColor: 'rgba(12, 140, 151, 0.07)',
    borderWidth: 1,
    borderColor: 'rgba(12, 140, 151, 0.20)',
    boxShadow: 'inset 0px 2px 3px rgba(8, 92, 104, 0.10)',
  },
  capsule: {
    flex: 1,
    flexDirection: 'row',
    borderRadius: 999,
    overflow: 'hidden',
  },
  half: {
    flex: 1,
  },
  whiteHalf: {
    backgroundImage: 'linear-gradient(180deg, #FFFFFF 0%, #D6ECEF 100%)',
  },
  gloss: {
    position: 'absolute',
    top: 2,
    left: '10%',
    right: '10%',
    height: '42%',
    borderRadius: 999,
    backgroundImage: 'linear-gradient(180deg, rgba(255, 255, 255, 0.85) 0%, rgba(255, 255, 255, 0) 100%)',
  },
});
