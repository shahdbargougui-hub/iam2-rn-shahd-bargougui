import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { LivePill, PillAlert, PillContent, PillLive, PillMessage } from './LivePill';

type ToastOptions = {
  message: string;
  tone?: 'success' | 'error' | 'neutral';
  actionLabel?: string;
  onAction?: () => void;
};

type ToastApi = { show: (options: ToastOptions) => void };

export type LiveAlertInput = Omit<PillAlert, 'kind' | 'key'> & { id: string };
export type LiveDoseInput = Omit<PillLive, 'kind' | 'key'> & { id: string };

type LivePillControl = {
  setAlert: (alert: LiveAlertInput | null) => void;
  setLive: (live: LiveDoseInput | null) => void;
};

const ToastContext = createContext<ToastApi>({ show: () => undefined });
const ControlContext = createContext<LivePillControl>({ setAlert: () => undefined, setLive: () => undefined });
const SpaceContext = createContext(0);

/** Pop-up messages appear in the live pill. The API is unchanged from the old bottom toast. */
export function useToast(): ToastApi {
  return useContext(ToastContext);
}

/** Lets the dose feed put a reminder or the next dose into the pill. */
export function useLivePillControl(): LivePillControl {
  return useContext(ControlContext);
}

// The pill hangs just below the status bar, like a Dynamic Island.
const pillGap = 6;
// The resting live pill is 56pt tall; screens that show it make room for it and its gaps.
const liveSpace = pillGap + 56 + 2;

/**
 * Goes at the top of a screen that shows the resting next-dose pill. It opens to make room while the pill is
 * there, so the pill never covers the screen's title, and closes when it leaves.
 */
export function LivePillSpacer() {
  const space = useContext(SpaceContext);
  const reducedMotion = useReducedMotion();
  const height = useRef(new Animated.Value(space)).current;

  useEffect(() => {
    Animated.timing(height, { toValue: space, duration: reducedMotion ? 0 : 240, useNativeDriver: false }).start();
  }, [space, reducedMotion, height]);

  return <Animated.View style={{ height }} importantForAccessibility="no" />;
}

export function ToastProvider({ children }: PropsWithChildren) {
  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState<PillMessage | null>(null);
  const [alert, setAlert] = useState<LiveAlertInput | null>(null);
  const [live, setLive] = useState<LiveDoseInput | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismissMessage = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    setMessage(null);
  }, []);

  const show = useCallback(
    (options: ToastOptions) => {
      if (timer.current) clearTimeout(timer.current);
      AccessibilityInfo.announceForAccessibility(options.message);
      const onAction = options.onAction;
      setMessage({
        kind: 'message',
        key: `message-${Date.now()}`,
        message: options.message,
        tone: options.tone ?? 'success',
        actionLabel: options.actionLabel,
        onAction: onAction
          ? () => {
              onAction();
              dismissMessage();
            }
          : undefined,
      });
      timer.current = setTimeout(() => setMessage(null), options.actionLabel ? 6000 : 3500);
    },
    [dismissMessage]
  );

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );

  const announcedAlert = useRef<string | null>(null);
  useEffect(() => {
    if (!alert || announcedAlert.current === `${alert.id}|${alert.label}`) return;
    announcedAlert.current = `${alert.id}|${alert.label}`;
    AccessibilityInfo.announceForAccessibility(`${alert.label} : ${alert.title}`);
  }, [alert]);

  const api = useMemo(() => ({ show }), [show]);
  const control = useMemo(() => ({ setAlert, setLive }), []);

  // A message wins over a reminder, which wins over the resting next-dose pill.
  let content: PillContent | null = message;
  if (!content && alert) {
    const { id, ...rest } = alert;
    content = { kind: 'alert', key: `alert-${id}-${rest.label}`, ...rest };
  }
  if (!content && live) {
    const { id, ...rest } = live;
    content = { kind: 'live', key: `live-${id}-${live.due ? 'due' : 'next'}`, ...rest };
  }

  return (
    <ToastContext.Provider value={api}>
      <ControlContext.Provider value={control}>
        <SpaceContext.Provider value={live ? liveSpace : 0}>
          {children}
          <LivePill content={content} top={insets.top + pillGap} />
        </SpaceContext.Provider>
      </ControlContext.Provider>
    </ToastContext.Provider>
  );
}
