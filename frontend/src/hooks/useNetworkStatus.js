import { useState, useEffect } from 'react';
import { syncManager } from '../sync/syncManager';

export function useNetworkStatus() {
  const [syncState, setSyncState] = useState({
    isOnline: navigator.onLine,
    isSyncing: false,
    pendingCount: 0,
    lastSyncAttempt: null,
    lastSyncSuccess: null,
    lastError: null,
    status: 'IDLE',
  });

  useEffect(() => {
    const unsubscribe = syncManager.subscribe((state) => {
      setSyncState(state);
    });
    return unsubscribe;
  }, []);

  const syncNow = () => syncManager.syncNow();
  const resolveConflict = (id, decision) => syncManager.resolveConflict(id, decision);

  return {
    ...syncState,
    syncNow,
    resolveConflict,
  };
}
