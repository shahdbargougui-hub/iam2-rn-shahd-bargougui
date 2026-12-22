import { useEffect, useState } from 'react';

import { useReadingRepo } from '@/db/useReadingRepo';
import { parseDeviceStatus, parseReading, type DeviceStatus, type LedState, type Reading } from '@/features/device/reading';
import { MQTT_URL, TOPICS } from '@/lib/config';
import { useMqtt } from '@/lib/useMqtt';

// Declared once, outside the hook: the same array on every render.
const SUBSCRIPTIONS = [TOPICS.sensors, TOPICS.status, TOPICS.ledState];
const ACK_TIMEOUT_MS = 5000;

export function useDevice() {
  const repo = useReadingRepo();
  const [reading, setReading] = useState<Reading | null>(null);
  const [deviceStatus, setDeviceStatus] = useState<DeviceStatus>('unknown');
  const [led, setLed] = useState<LedState>('unknown');
  const [pendingLed, setPendingLed] = useState<'on' | 'off' | null>(null);
  const [ledError, setLedError] = useState<string | null>(null);
  const [savedCount, setSavedCount] = useState<number>(0);

  // At startup, read how many readings the database already holds.
  useEffect(() => {
    let isCurrent = true;
    repo
      .count()
      .then((n) => {
        if (isCurrent) {
          setSavedCount(n);
        }
      })
      .catch((e: unknown) => console.error(e));
    return () => {
      isCurrent = false;
    };
  }, [repo]);

  const saveReading = async (next: Reading) => {
    try {
      await repo.add(next);
      setSavedCount(await repo.count());
    } catch (e) {
      console.error(e);
    }
  };

  const { status: connection, publish } = useMqtt({
    url: MQTT_URL,
    topics: SUBSCRIPTIONS,
    onMessage: (topic, payload) => {
      if (topic === TOPICS.sensors) {
        const next = parseReading(payload, Date.now());
        if (next) {
          setReading(next);
          // No await: the screen does not wait for the database to show the reading.
          saveReading(next);
        } else {
          console.warn(`[mqtt] ignored payload: ${payload}`);
        }
      } else if (topic === TOPICS.status) {
        setDeviceStatus(parseDeviceStatus(payload));
      } else if (topic === TOPICS.ledState && (payload === 'on' || payload === 'off')) {
        // The device's acknowledgement is the only source of truth for the LED.
        setLed(payload);
        setPendingLed(null);
      }
    },
  });

  // No acknowledgement after 5 seconds: give the button back and explain why.
  useEffect(() => {
    if (pendingLed === null) {
      return;
    }
    const timer = setTimeout(() => {
      setPendingLed(null);
      setLedError("Pas de réponse de l'appareil.");
    }, ACK_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [pendingLed]);

  const toggleLed = () => {
    const next = led === 'on' ? 'off' : 'on';
    setLedError(null);
    setPendingLed(next);
    publish(TOPICS.ledCommand, next);
  };

  const canToggleLed = connection === 'connected' && deviceStatus === 'online' && pendingLed === null;

  return { connection, deviceStatus, reading, led, pendingLed, ledError, canToggleLed, toggleLed, savedCount };
}
