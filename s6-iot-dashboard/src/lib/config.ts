// Your device name: lowercase letters, digits and hyphens only.
// Use exactly the same value as STUDENT_ID in device/sketch.ino.
export const STUDENT_ID = 'shahd-bargougui';

// MQTT over secure WebSocket: the only MQTT transport Expo Go can open.
export const MQTT_URL = 'wss://broker.hivemq.com:8884/mqtt';

const BASE = `iset/iam2/${STUDENT_ID}`;

export const TOPICS = {
  sensors: `${BASE}/sensors`,
  status: `${BASE}/status`,
  ledCommand: `${BASE}/cmd/led`,
  ledState: `${BASE}/state/led`,
} as const;
