import type { TextStyle, ViewStyle } from 'react-native';

// Frosted glass over soft cyan and turquoise light. Text stays deep teal ink so it reads on every glass layer.
export const colors = {
  primary: '#0C8C97',
  primaryPressed: '#087481',
  primaryDeep: '#07606A',
  primarySoft: '#DDF4F6',

  aqua: '#5EE2EA',
  turquoise: '#19C2C9',
  cyan: '#7FD6F2',

  background: '#ECF8FA',
  surface: '#FFFFFF',
  surfaceMuted: '#F1FAFB',
  border: 'rgba(12, 140, 151, 0.14)',
  borderStrong: 'rgba(12, 140, 151, 0.30)',

  glass: 'rgba(255, 255, 255, 0.62)',
  glassStrong: 'rgba(255, 255, 255, 0.80)',
  glassSubtle: 'rgba(255, 255, 255, 0.44)',
  glassPressed: 'rgba(221, 244, 246, 0.85)',
  rim: 'rgba(255, 255, 255, 0.92)',

  text: '#0B2E36',
  textMuted: '#557178',
  white: '#FFFFFF',

  // Status text colours are at least 5:1 on their own chip and on glass.
  amber: '#A05506',
  amberSoft: 'rgba(255, 241, 220, 0.92)',

  taken: '#0E7553',
  takenSoft: 'rgba(221, 245, 236, 0.92)',
  missed: '#BB3328',
  missedSoft: 'rgba(253, 232, 229, 0.92)',
  pending: '#A05506',
  pendingSoft: 'rgba(255, 241, 220, 0.92)',

  overlay: 'rgba(8, 52, 60, 0.38)',

  chart: '#0C8C97',
  chartTrack: 'rgba(12, 140, 151, 0.12)',
  grid: 'rgba(12, 140, 151, 0.10)',
} as const;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

// Radius grows with importance: the floating hero is the roundest, small controls the tightest.
export const radius = {
  sm: 12,
  md: 16,
  lg: 22,
  xl: 28,
  hero: 32,
  pill: 999,
} as const;

export const typography = {
  display: { fontSize: 32, fontWeight: '800', lineHeight: 38, color: colors.text, letterSpacing: -0.6 },
  title: { fontSize: 24, fontWeight: '800', lineHeight: 30, color: colors.text, letterSpacing: -0.4 },
  heading: { fontSize: 19, fontWeight: '700', lineHeight: 25, color: colors.text, letterSpacing: -0.2 },
  body: { fontSize: 16, fontWeight: '400', lineHeight: 23, color: colors.text },
  bodyStrong: { fontSize: 17, fontWeight: '600', lineHeight: 23, color: colors.text },
  label: { fontSize: 16, fontWeight: '600', lineHeight: 21, color: colors.text },
  caption: { fontSize: 14, fontWeight: '400', lineHeight: 20, color: colors.textMuted },
  small: { fontSize: 13, fontWeight: '600', lineHeight: 17, color: colors.textMuted },
  time: { fontSize: 24, fontWeight: '800', lineHeight: 28, color: colors.text, fontVariant: ['tabular-nums'] },
} satisfies Record<string, TextStyle>;

export const touch = {
  min: 52,
  compact: 44,
} as const;

// CSS gradients, rendered natively by React Native's backgroundImage. The first layer is drawn on top.
export const gradients = {
  sheen: 'linear-gradient(180deg, rgba(255,255,255,0.60) 0%, rgba(255,255,255,0) 42%)',
  // The middle stop sits behind the label: white on #097F8B is 4.75:1, and the sheen has faded out before the text.
  primary:
    'linear-gradient(180deg, rgba(255,255,255,0.30) 0%, rgba(255,255,255,0.03) 40%, rgba(255,255,255,0) 46%), linear-gradient(135deg, #17A9B5 0%, #097F8B 50%, #066470 100%)',
  primaryPressed:
    'linear-gradient(180deg, rgba(255,255,255,0.20) 0%, rgba(255,255,255,0) 50%), linear-gradient(135deg, #129FAB 0%, #087784 50%, #055B66 100%)',
  danger:
    'linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.03) 40%, rgba(255,255,255,0) 46%), linear-gradient(135deg, #E2594E 0%, #C2372B 52%, #9C2A21 100%)',
  dangerPressed:
    'linear-gradient(180deg, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0) 50%), linear-gradient(135deg, #D4544A 0%, #B8352A 52%, #8E241C 100%)',
  track: 'linear-gradient(90deg, #2CC9D2 0%, #0C8C97 100%)',
} as const;

// Glow is reserved for things the person can act on.
export const glow = {
  primary: {
    boxShadow:
      '0px 12px 26px -8px rgba(10, 137, 150, 0.70), 0px 0px 22px rgba(94, 226, 234, 0.42), inset 0px 1px 0px rgba(255, 255, 255, 0.50)',
  },
  primaryPressed: {
    boxShadow: '0px 6px 14px -6px rgba(10, 137, 150, 0.70), inset 0px 1px 0px rgba(255, 255, 255, 0.30)',
  },
  danger: {
    boxShadow:
      '0px 12px 26px -8px rgba(207, 63, 51, 0.60), 0px 0px 20px rgba(240, 120, 110, 0.30), inset 0px 1px 0px rgba(255, 255, 255, 0.45)',
  },
  soft: {
    boxShadow: '0px 0px 18px rgba(94, 226, 234, 0.55)',
  },
} satisfies Record<string, ViewStyle>;

// Frosted glass layers, from the most raised to the most transparent.
export const glass = {
  hero: {
    backgroundColor: colors.glassStrong,
    backgroundImage: gradients.sheen,
    borderWidth: 1,
    borderColor: colors.rim,
    boxShadow:
      '0px 24px 48px -16px rgba(8, 92, 104, 0.30), 0px 4px 14px rgba(8, 92, 104, 0.06), inset 0px 1px 0px rgba(255, 255, 255, 1)',
  },
  card: {
    backgroundColor: colors.glass,
    backgroundImage: gradients.sheen,
    borderWidth: 1,
    borderColor: colors.rim,
    boxShadow: '0px 12px 30px -12px rgba(8, 92, 104, 0.22), inset 0px 1px 0px rgba(255, 255, 255, 0.95)',
  },
  subtle: {
    backgroundColor: colors.glassSubtle,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.78)',
    boxShadow: 'inset 0px 1px 0px rgba(255, 255, 255, 0.85)',
  },
  inset: {
    backgroundColor: 'rgba(12, 140, 151, 0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.70)',
    boxShadow: 'inset 0px 2px 4px rgba(8, 92, 104, 0.10)',
  },
  /** A lit glass sphere that cradles a 3D medicine image. Give it a size and a matching borderRadius. */
  orb: {
    borderWidth: 1,
    borderColor: colors.rim,
    backgroundImage:
      'radial-gradient(circle at 34% 28%, rgba(255, 255, 255, 1) 0%, rgba(232, 248, 250, 0.85) 45%, rgba(190, 234, 240, 0.55) 100%)',
    boxShadow: '0px 8px 16px -8px rgba(8, 92, 104, 0.35), inset 0px -3px 6px rgba(12, 140, 151, 0.10)',
  },
} satisfies Record<string, ViewStyle>;

/** The glowing turquoise fill for the selected or primary control. */
export const luminous = {
  backgroundColor: colors.primary,
  backgroundImage: gradients.primary,
  borderColor: 'rgba(255, 255, 255, 0.38)',
  ...glow.primary,
} satisfies ViewStyle;

export const luminousPressed = {
  backgroundImage: gradients.primaryPressed,
  ...glow.primaryPressed,
} satisfies ViewStyle;

export const elevation = {
  card: {
    boxShadow: '0px 12px 30px -12px rgba(8, 92, 104, 0.22)',
  },
  raised: {
    boxShadow: '0px 22px 50px -14px rgba(8, 72, 82, 0.34), 0px 4px 12px rgba(8, 72, 82, 0.08)',
  },
} satisfies Record<string, ViewStyle>;

export const statusColor = {
  taken: colors.taken,
  missed: colors.missed,
  pending: colors.pending,
} as const;

export const statusSoft = {
  taken: colors.takenSoft,
  missed: colors.missedSoft,
  pending: colors.pendingSoft,
} as const;
