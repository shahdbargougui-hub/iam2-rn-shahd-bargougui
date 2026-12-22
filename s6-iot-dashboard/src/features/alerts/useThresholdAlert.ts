import { useEffect, useRef, useState } from 'react';

import type { Reading } from '@/features/device/reading';
import { scheduleReminderIn } from '@/lib/notifications';

const ALERT_DELAY_SECONDS = 1;

export function useThresholdAlert(reading: Reading | null, threshold: number) {
  const [hasAlerted, setHasAlerted] = useState<boolean>(false);
  const hasAlertedRef = useRef<boolean>(false);
  const thresholdRef = useRef<number>(threshold);

  useEffect(() => {
    thresholdRef.current = threshold;
  }, [threshold]);

  useEffect(() => {
    if (reading === null) {
      return;
    }
    const limit = thresholdRef.current;
    if (reading.t > limit && !hasAlertedRef.current) {
      hasAlertedRef.current = true;
      setHasAlerted(true);
      scheduleReminderIn(
        ALERT_DELAY_SECONDS,
        'Température élevée',
        `${reading.t.toFixed(1)} °C dépasse le seuil de ${limit} °C.`,
      );
    } else if (reading.t <= limit && hasAlertedRef.current) {
      hasAlertedRef.current = false;
      setHasAlerted(false);
    }
  }, [reading]);

  return { hasAlerted };
}
