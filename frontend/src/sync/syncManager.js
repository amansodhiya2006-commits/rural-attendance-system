import api from '../services/api';
import { getDb, setMeta, getMeta } from '../offline/db';
import { getAllPendingQueueItems, removeQueueItem, updateQueueItemStatus } from '../offline/offlineStorage';

class SyncManager {
  constructor() {
    this.isOnline = navigator.onLine;
    this.isSyncing = false;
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
      this.notifyListeners();
      // Automatic foreground sync on network restoration
      this.triggerAutoSync();
    });

    window.addEventListener('offline', () => {
      this.isOnline = false;
      this.notifyListeners();
    });

    this.syncStats.lastSyncSuccess = await getMeta('last_successful_sync', null);
    await this.updatePendingCount();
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
    const count = await this.updatePendingCount();
    if (count > 0) {
      console.log(`[SyncManager] Network online. Auto-syncing ${count} pending items...`);
      await this.syncNow();
    }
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
    this.syncStats.lastSyncAttempt = new Date().toISOString();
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

      // Group into batch payload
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

      // Process individual results
      const db = await getDb();
      if (batchResult && batchResult.results) {
        for (const res of batchResult.results) {
          const queueItem = waitingItems.find((w) => w.clientOperationId === res.clientOperationId);
          if (res.syncStatus === 'ACKNOWLEDGED') {
            if (queueItem) {
              await removeQueueItem(queueItem.id);
            }
            // Update local record status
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
      return { success: false, error: err.message };
    }
  }

  // Resolve conflict: accept local override or keep server version
  async resolveConflict(queueItemId, decision) {
    const db = await getDb();
    const item = await db.get('pending_sync_queue', queueItemId);
    if (!item) return;

    if (decision === 'ACCEPT_LOCAL') {
      // Re-queue with flag
      item.syncStatus = 'WAITING';
      item.data.forceOverride = true;
      await db.put('pending_sync_queue', item);
      await this.syncNow();
    } else if (decision === 'ACCEPT_SERVER') {
      // Discard local pending change
      await removeQueueItem(queueItemId);
      await this.updatePendingCount();
      this.notifyListeners();
    }
  }
}

export const syncManager = new SyncManager();
