import { useSyncExternalStore } from 'react';
import { getSyncSnapshot, subscribeSync, SyncSnapshot } from '../services/sync';

export function useSyncStatus(): SyncSnapshot {
  return useSyncExternalStore(subscribeSync, getSyncSnapshot);
}
