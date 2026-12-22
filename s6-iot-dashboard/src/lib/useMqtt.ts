import mqtt, { type MqttClient } from 'mqtt';
import { useEffect, useRef, useState } from 'react';

export type ConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'offline';

type UseMqttOptions = {
  url: string;
  // Pass an array declared outside the component: it must stay the same between renders.
  topics: readonly string[];
  onMessage: (topic: string, payload: string) => void;
};

export function useMqtt({ url, topics, onMessage }: UseMqttOptions) {
  // A ref keeps a value between renders; changing it does not trigger a render.
  const clientRef = useRef<MqttClient | null>(null);
  const onMessageRef = useRef(onMessage);
  const [status, setStatus] = useState<ConnectionStatus>('connecting');

  // After every render, remember the latest onMessage without reconnecting.
  useEffect(() => {
    onMessageRef.current = onMessage;
  });

  useEffect(() => {
    const client = mqtt.connect(url, {
      clientId: `iam2-app-${Math.random().toString(16).slice(2, 10)}`,
      clean: true,
      keepalive: 30,
      reconnectPeriod: 2000,
      connectTimeout: 10_000,
    });
    clientRef.current = client;

    client.on('connect', () => {
      setStatus('connected');
      client.subscribe([...topics], { qos: 1 });
    });
    client.on('reconnect', () => setStatus('reconnecting'));
    client.on('offline', () => setStatus('offline'));
    client.on('error', (error) => console.warn(`[mqtt] ${error.message}`));
    client.on('message', (topic, payload) => {
      onMessageRef.current(topic, payload.toString());
    });

    // Cleanup: close the connection when the component unmounts.
    return () => {
      clientRef.current = null;
      client.end(true);
    };
  }, [url, topics]);

  const publish = (topic: string, message: string) => {
    clientRef.current?.publish(topic, message, { qos: 1, retain: false });
  };

  return { status, publish };
}
