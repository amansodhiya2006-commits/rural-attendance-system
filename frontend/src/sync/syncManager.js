import api from '../services/api';
import { getDb, setMeta, getMeta } from '../offline/db';
import { getAllPendingQueueItems, removeQueueItem, updateQueueItemStatus } from '../offline/offlineStorage';

const BACKOFF_DELAYS_MS = [5000, 15000, 45000];

class SyncManager {
  constructor() {
    this.isOnline = navigator.onLine;
    this.isSyncing = false;
    this.retryAttempt = 0;
    this.retryTimer = null;
    this.listeners = new Set();
    this.syncStats = {
      pendingCount: 0,
      lastSyncAttempt: null,
      lastSyncSuccess: null,
      lastError: null,
      status: 'IDLE', // IDLE, SYNCING, SUCCESS, ERROR, CONFLICT
    };

    this.init();
  }

  async init() {
    window.addEventListener('online', () => {
      this.isOnline = true;
      this.retryAttempt = 0;
      this.notifyListeners();
      this.triggerAutoSync();
    });

    window.addEventListener('offline', () => {
      this.isOnline = false;
      if (this.retryTimer) {
        clearTimeout(this.retryTimer);
        this.retryTimer = null;
      }
      this.notifyListeners();
    });

    this.syncStats.lastSyncSuccess = await getMeta('last_successful_sync', null);
    this.syncStats.lastSyncAttempt = await getMeta('last_sync_attempt', null);
    await this.updatePendingCount();

    if (this.isOnline && localStorage.getItem('rural_auth_token')) {
      this.triggerAutoSync();
    }
  }

  subscribe(callback) {
    this.listeners.add(callback);
    callback({ isOnline: this.isOnline, isSyncing: this.isSyncing, ...this.syncStats });
    return () => this.listeners.delete(callback);
  }

  notifyListeners() {
    const state = { isOnline: this.isOnline, isSyncing: this.isSyncing, ...this.syncStats };
    this.listeners.forEach((cb) => {
      try { cb(state); } catch (e) { console.error(e); }
    });
  }

  async updatePendingCount() {
    try {
      const items = await getAllPendingQueueItems();
      this.syncStats.pendingCount = items.filter((i) => i.syncStatus !== 'SYNCED').length;
      this.notifyListeners();
      return this.syncStats.pendingCount;
    } catch (e) {
      return 0;
    }
  }

  async triggerAutoSync() {
    if (!this.isOnline || this.isSyncing) return;
    if (!localStorage.getItem('rural_auth_token')) return;
    const count = await this.updatePendingCount();
    if (count > 0) {
      await this.syncNow();
    }
  }

  scheduleBackoffRetry() {
    if (!this.isOnline || this.retryAttempt >= BACKOFF_DELAYS_MS.length) {
      return;
    }
    if (this.retryTimer) clearTimeout(this.retryTimer);
    const delayMs = BACKOFF_DELAYS_MS[this.retryAttempt];
    this.retryAttempt += 1;
    this.retryTimer = setTimeout(() => {
      this.triggerAutoSync();
    }, delayMs);
  }

  async syncNow() {
    if (this.isSyncing) return { success: false, message: 'Sync already in progress' };
    if (!this.isOnline) {
      this.syncStats.status = 'OFFLINE';
      this.syncStats.lastError = 'Device is currently offline. Cannot connect to central server.';
      this.notifyListeners();
      return { success: false, message: this.syncStats.lastError };
    }

    this.isSyncing = true;
    this.syncStats.status = 'SYNCING';
    const attemptIso = new Date().toISOString();
    this.syncStats.lastSyncAttempt = attemptIso;
    await setMeta('last_sync_attempt', attemptIso);
    this.notifyListeners();

    try {
      const items = await getAllPendingQueueItems();
      const waitingItems = items.filter((i) => i.syncStatus === 'WAITING' || i.syncStatus === 'FAILED');

      if (waitingItems.length === 0) {
        this.isSyncing = false;
        this.syncStats.status = 'IDLE';
        await this.updatePendingCount();
        this.notifyListeners();
        return { success: true, processed: 0, message: 'No items waiting to synchronize' };
      }

      const sessions = [];
      const records = [];
      const corrections = [];

      waitingItems.forEach((item) => {
        if (item.operationType === 'SESSION') sessions.push(item.data);
        else if (item.operationType === 'RECORD') records.push(item.data);
        else if (item.operationType === 'CORRECTION') corrections.push(item.data);
      });

      const payload = {
        deviceIdentifier: navigator.userAgent.substring(0, 80),
        sessions,
        records,
        corrections,
      };

      const response = await api.post('/sync/batch', payload);
      const batchResult = response.data;

      const db = await getDb();
      if (batchResult && batchResult.results) {
        for (const res of batchResult.results) {
          const queueItem = waitingItems.find((w) => w.clientOperationId === res.clientOperationId);
          if (res.syncStatus === 'ACKNOWLEDGED') {
            if (queueItem) {
              await removeQueueItem(queueItem.id);
            }
            if (res.entityType === 'RECORD') {
              const rec = await db.get('attendance_records', res.clientOperationId);
              if (rec) {
                rec.syncStatus = 'SYNCED';
                await db.put('attendance_records', rec);
              }
            }
          } else if (res.syncStatus === 'CONFLICT') {
            await updateQueueItemStatus(res.clientOperationId, 'CONFLICT', res.message);
          } else if (res.syncStatus === 'FAILED') {
            await updateQueueItemStatus(res.clientOperationId, 'FAILED', res.message);
          }
        }
      }

      const now = new Date().toISOString();
      this.syncStats.lastSyncSuccess = now;
      await setMeta('last_successful_sync', now);

      this.isSyncing = false;
      this.retryAttempt = 0;
      this.syncStats.status = batchResult.conflictCount > 0 ? 'CONFLICT' : 'SUCCESS';
      this.syncStats.lastError = null;

      await this.updatePendingCount();
      this.notifyListeners();

      return {
        success: true,
        total: batchResult.totalProcessed,
        acknowledged: batchResult.acknowledgedCount,
        conflicts: batchResult.conflictCount,
        failed: batchResult.failedCount,
      };
    } catch (err) {
      console.error('[SyncManager] Sync failed:', err);
      this.isSyncing = false;
      this.syncStats.status = 'ERROR';
      this.syncStats.lastError = err.message || 'Sync failed due to server connection error';
      await this.updatePendingCount();
      this.notifyListeners();
      this.scheduleBackoffRetry();
      return { success: false, error: err.message };
    }
  }

  async resolveConflict(queueItemId, decision) {
    const db = await getDb();
    const item = await db.get('pending_sync_queue', queueItemId);
    if (!item) return;

    if (decision === 'ACCEPT_LOCAL') {
      item.syncStatus = 'WAITING';
      item.data.forceOverride = true;
      await db.put('pending_sync_queue', item);
      await this.syncNow();
    } else if (decision === 'ACCEPT_SERVER') {
      await removeQueueItem(queueItemId);
      await this.updatePendingCount();
      this.notifyListeners();
    }
  }
}

export const syncManager = new SyncManager();
