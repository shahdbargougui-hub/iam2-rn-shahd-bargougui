import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  ImageSourcePropType,
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { colors, glass, gradients, radius, spacing } from '../theme';
import { AppButton } from './AppButton';
import { GlowPulse } from './GlowPulse';

export type PillMessage = {
  kind: 'message';
  key: string;
  message: string;
  tone: 'success' | 'error' | 'neutral';
  actionLabel?: string;
  onAction?: () => void;
};

/** A reminder that arrived while the app is open: the pill opens into a card with the dose and its actions. */
export type PillAlert = {
  kind: 'alert';
  key: string;
  /** "C’est l’heure", or "Pas encore pris" for the follow-up reminder. */
  label: string;
  title: string;
  detail: string;
  image: ImageSourcePropType;
  busy: boolean;
  onTake: () => void;
  onLater: () => void;
};

/** The resting state: the next dose with a live countdown, or a dose that is waiting to be taken. */
export type PillLive = {
  kind: 'live';
  key: string;
  title: string;
  detail: string;
  image: ImageSourcePropType;
  due: boolean;
  busy: boolean;
  onOpen: () => void;
  onTake: () => void;
};

export type PillContent = PillMessage | PillAlert | PillLive;

// The pill grows out of, and shrinks back into, this small seed.
const seedWidth = 96;
const seedHeight = 36;

const toneIcons = {
  success: 'checkmark',
  error: 'alert',
  neutral: 'information',
} as const;

/**
 * Medika’s on-screen notifications, at the top of the screen like a Dynamic Island. Each one grows out of a
 * small glass seed into a pill sized for its content, changes shape when the next one replaces it, and
 * shrinks away when it is done.
 */
export function LivePill({ content, top }: { content: PillContent | null; top: number }) {
  const reducedMotion = useReducedMotion();
  const { width: screenWidth } = useWindowDimensions();
  const fullWidth = Math.min(screenWidth - spacing.md * 2, 440);
  const compactWidth = Math.min(screenWidth - spacing.md * 2, 330);

  const [shown, setShown] = useState<PillContent | null>(null);
  const latest = useRef(content);
  latest.current = content;
  const measured = useRef(-1);

  const presence = useRef(new Animated.Value(0)).current;
  const width = useRef(new Animated.Value(seedWidth)).current;
  const height = useRef(new Animated.Value(seedHeight)).current;
  const inner = useRef(new Animated.Value(0)).current;

  // Same key: show the newest text (live countdown, busy state) without animating the shape.
  const display = content && shown && content.key === shown.key ? content : shown;
  const targetWidth = display?.kind === 'live' ? compactWidth : fullWidth;
  const target = useRef(targetWidth);
  target.current = targetWidth;

  const speed = reducedMotion ? 0 : 1;

  function expand(contentHeight: number) {
    const shape = (value: Animated.Value, toValue: number) =>
      speed
        ? Animated.spring(value, { toValue, friction: 8, tension: 70, useNativeDriver: false })
        : Animated.timing(value, { toValue, duration: 0, useNativeDriver: false });
    Animated.parallel([
      Animated.timing(presence, { toValue: 1, duration: 140 * speed, useNativeDriver: false }),
      shape(width, target.current),
      shape(height, contentHeight),
      Animated.timing(inner, { toValue: 1, duration: 170 * speed, delay: 110 * speed, useNativeDriver: false }),
    ]).start();
  }

  const shownKey = shown?.key ?? null;
  const contentKey = content?.key ?? null;

  useEffect(() => {
    if (contentKey === shownKey) return;

    if (contentKey && !shownKey) {
      presence.setValue(0);
      width.setValue(seedWidth);
      height.setValue(seedHeight);
      inner.setValue(0);
      measured.current = -1;
      setShown(latest.current);
      return;
    }

    // Fade the current content out, then either morph into the next one or shrink back into the seed.
    Animated.timing(inner, { toValue: 0, duration: 90 * speed, useNativeDriver: false }).start(({ finished }) => {
      if (!finished) return;
      const next = latest.current;
      if (next) {
        if (next.key === shownKey) {
          expand(measured.current);
        } else {
          measured.current = -1;
          setShown(next);
        }
        return;
      }
      Animated.parallel([
        Animated.timing(width, { toValue: seedWidth, duration: 200 * speed, easing: Easing.in(Easing.cubic), useNativeDriver: false }),
        Animated.timing(height, { toValue: seedHeight, duration: 200 * speed, easing: Easing.in(Easing.cubic), useNativeDriver: false }),
      ]).start(({ finished: shrunk }) => {
        if (!shrunk || latest.current) return;
        Animated.timing(presence, { toValue: 0, duration: 140 * speed, useNativeDriver: false }).start(({ finished: gone }) => {
          if (gone && !latest.current) setShown(null);
        });
      });
    });
    // `expand` reads refs only; the shape restarts whenever the key changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentKey, shownKey]);

  function onContentLayout(event: LayoutChangeEvent) {
    // +2 for the shell's 1px border above and below.
    const contentHeight = Math.ceil(event.nativeEvent.layout.height) + 2;
    if (contentHeight === measured.current) return;
    measured.current = contentHeight;
    expand(contentHeight);
  }

  if (!display) return null;

  // The glow goes out as soon as the pill starts to leave, so it never outlives the glass.
  const leaving = !content || content.key !== display.key;
  const urgent = !leaving && (display.kind === 'alert' || (display.kind === 'live' && display.due));
  const borderRadius = height.interpolate({
    inputRange: [seedHeight, 64],
    outputRange: [seedHeight / 2, 32],
    extrapolate: 'clamp',
  });
  const translateY = presence.interpolate({ inputRange: [0, 1], outputRange: [-14, 0] });
  const left = Animated.subtract(Animated.multiply(width, 0.5), targetWidth / 2);

  return (
    <View pointerEvents="box-none" style={[styles.host, { top }]}>
      <GlowPulse active={urgent} borderRadius={32}>
        <Animated.View
          style={[
            styles.shell,
            urgent ? styles.shellUrgent : null,
            { width, height, borderRadius, opacity: presence, transform: [{ translateY }] },
          ]}
        >
          <Animated.View style={[styles.clip, { borderRadius }]}>
            <Animated.View
              key={display.key}
              onLayout={onContentLayout}
              style={[styles.content, { width: targetWidth, left, opacity: inner }]}
            >
              {display.kind === 'message' ? <MessageBody pill={display} /> : null}
              {display.kind === 'alert' ? <AlertBody pill={display} /> : null}
              {display.kind === 'live' ? <LiveBody pill={display} /> : null}
            </Animated.View>
          </Animated.View>
        </Animated.View>
      </GlowPulse>
    </View>
  );
}

function MessageBody({ pill }: { pill: PillMessage }) {
  const tone = toneStyles[pill.tone];
  return (
    <View style={styles.messageRow}>
      <View style={[styles.toneOrb, { backgroundColor: tone.background, borderColor: tone.rim }]}>
        <Ionicons name={toneIcons[pill.tone]} size={17} color={tone.icon} />
      </View>
      <Text style={styles.messageText} numberOfLines={3}>
        {pill.message}
      </Text>
      {pill.actionLabel && pill.onAction ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={pill.actionLabel}
          hitSlop={8}
          onPress={pill.onAction}
          style={({ pressed }) => [styles.inlineAction, pressed ? styles.inlineActionPressed : null]}
        >
          <Text style={styles.inlineActionText}>{pill.actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function AlertBody({ pill }: { pill: PillAlert }) {
  return (
    <View style={styles.alert}>
      <View style={styles.alertTop}>
        <View style={styles.imageOrb}>
          <Image source={pill.image} style={styles.alertImage} resizeMode="contain" />
        </View>
        <View style={styles.alertText}>
          <View style={styles.liveLabelRow}>
            <LiveDot color={colors.amber} />
            <Text style={styles.liveLabel}>{pill.label}</Text>
          </View>
          <Text style={styles.alertTitle} numberOfLines={1}>
            {pill.title}
          </Text>
          <Text style={styles.alertDetail} numberOfLines={1}>
            {pill.detail}
          </Text>
        </View>
      </View>
      <View style={styles.alertActions}>
        <AppButton title="Plus tard" variant="outline" size="compact" onPress={pill.onLater} style={styles.later} />
        <AppButton
          title="Prendre"
          icon="checkmark"
          size="compact"
          onPress={pill.onTake}
          loading={pill.busy}
          style={styles.take}
          accessibilityLabel={`Marquer ${pill.title} comme pris`}
        />
      </View>
    </View>
  );
}

function LiveBody({ pill }: { pill: PillLive }) {
  return (
    <View style={styles.liveRow}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${pill.title}. ${pill.detail}`}
        accessibilityHint="Ouvre le planning du jour"
        onPress={pill.onOpen}
        style={styles.liveOpen}
      >
        <View style={styles.miniOrb}>
          <Image source={pill.image} style={styles.miniImage} resizeMode="contain" />
        </View>
        <View style={styles.liveText}>
          <Text style={styles.liveTitle} numberOfLines={1}>
            {pill.title}
          </Text>
          <View style={styles.liveLabelRow}>
            {pill.due ? <LiveDot color={colors.amber} /> : null}
            <Text style={[styles.liveDetail, pill.due ? styles.liveDetailDue : null]} numberOfLines={1}>
              {pill.detail}
            </Text>
          </View>
        </View>
        {pill.due ? null : (
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} style={styles.chevron} />
        )}
      </Pressable>
      {pill.due ? (
        <AppButton
          title="Prendre"
          size="compact"
          onPress={pill.onTake}
          loading={pill.busy}
          style={styles.miniTake}
          accessibilityLabel={`Marquer ${pill.title} comme pris`}
        />
      ) : null}
    </View>
  );
}

/** A small light that breathes while something is live. Holds steady with reduced motion. */
function LiveDot({ color }: { color: string }) {
  const reducedMotion = useReducedMotion();
  const level = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (reducedMotion) {
      level.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(level, { toValue: 0.3, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(level, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [reducedMotion, level]);

  return (
    <Animated.View
      style={[styles.dot, { backgroundColor: color, opacity: level, boxShadow: `0px 0px 6px ${color}` }]}
    />
  );
}

const toneStyles = {
  success: { background: colors.takenSoft, rim: 'rgba(14, 117, 83, 0.20)', icon: colors.taken },
  error: { background: colors.missedSoft, rim: 'rgba(187, 51, 40, 0.20)', icon: colors.missed },
  neutral: { background: 'rgba(221, 244, 246, 0.95)', rim: 'rgba(12, 140, 151, 0.20)', icon: colors.primaryDeep },
} as const;

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  shell: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    backgroundImage: gradients.sheen,
    borderWidth: 1,
    borderColor: colors.rim,
    boxShadow:
      '0px 18px 40px -14px rgba(8, 72, 82, 0.45), 0px 0px 0px 1px rgba(25, 194, 201, 0.16), 0px 0px 24px rgba(94, 226, 234, 0.28)',
  },
  shellUrgent: {
    borderColor: 'rgba(25, 194, 201, 0.55)',
  },
  clip: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
  content: {
    position: 'absolute',
    top: 0,
  },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    paddingVertical: 10,
    paddingLeft: 10,
    paddingRight: spacing.md,
    minHeight: 54,
  },
  toneOrb: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: 'inset 0px 1px 0px rgba(255, 255, 255, 0.9)',
  },
  messageText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600',
    color: colors.text,
  },
  inlineAction: {
    minHeight: 36,
    paddingHorizontal: spacing.md - 2,
    borderRadius: radius.pill,
    justifyContent: 'center',
    backgroundColor: 'rgba(221, 244, 246, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(12, 140, 151, 0.18)',
  },
  inlineActionPressed: {
    backgroundColor: 'rgba(196, 234, 238, 0.95)',
  },
  inlineActionText: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.primaryDeep,
  },
  alert: {
    padding: spacing.md - 2,
    gap: spacing.md - 4,
  },
  alertTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md - 4,
  },
  imageOrb: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    ...glass.orb,
  },
  alertImage: {
    width: 46,
    height: 46,
  },
  alertText: {
    flex: 1,
    gap: 1,
  },
  liveLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  liveLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.amber,
  },
  alertTitle: {
    fontSize: 18,
    lineHeight: 23,
    fontWeight: '800',
    letterSpacing: -0.2,
    color: colors.text,
  },
  alertDetail: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  alertActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  later: {
    flex: 1,
  },
  take: {
    flex: 1.4,
  },
  liveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 7,
    paddingLeft: 7,
    paddingRight: 8,
    minHeight: 54,
  },
  liveOpen: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
  },
  miniOrb: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    ...glass.orb,
  },
  miniImage: {
    width: 32,
    height: 32,
  },
  liveText: {
    flex: 1,
    gap: 1,
  },
  liveTitle: {
    fontSize: 15,
    lineHeight: 19,
    fontWeight: '800',
    color: colors.text,
  },
  liveDetail: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '600',
    color: colors.primaryDeep,
    fontVariant: ['tabular-nums'],
    flexShrink: 1,
  },
  liveDetailDue: {
    color: colors.amber,
  },
  miniTake: {
    paddingHorizontal: spacing.md - 2,
  },
  chevron: {
    marginRight: spacing.xs,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
