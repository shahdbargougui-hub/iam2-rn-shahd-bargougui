export type Reading = {
  t: number;
  h: number;
  receivedAt: number;
};

export type DeviceStatus = 'unknown' | 'online' | 'offline';
export type LedState = 'unknown' | 'on' | 'off';

// The payload comes from the network: check every field before trusting it.
export function parseReading(payload: string, receivedAt: number): Reading | null {
  try {
    const data: unknown = JSON.parse(payload);
    if (
      typeof data === 'object' &&
      data !== null &&
      't' in data &&
      'h' in data &&
      typeof data.t === 'number' &&
      typeof data.h === 'number'
    ) {
      return { t: data.t, h: data.h, receivedAt };
    }
    return null;
  } catch {
    return null;
  }
}

export function parseDeviceStatus(payload: string): DeviceStatus {
  return payload === 'online' || payload === 'offline' ? payload : 'unknown';
}
