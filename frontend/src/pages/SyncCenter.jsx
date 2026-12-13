import React, { useState, useEffect } from 'react';
import {
  RefreshCw,
  Wifi,
  WifiOff,
  CheckCircle,
  AlertTriangle,
  Clock,
  Trash2,
  AlertOctagon,
  HelpCircle,
  Layers,
  Database
} from 'lucide-react';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import { getAllPendingQueueItems, removeQueueItem } from '../offline/offlineStorage';
import { reportService } from '../services/reportService';
import StatusBadge from '../components/common/StatusBadge';

export default function SyncCenter() {
  const {
    isOnline,
    isSyncing,
    pendingCount,
    lastSyncAttempt,
    lastSyncSuccess,
    lastError,
    syncNow,
    resolveConflict,
  } = useNetworkStatus();

  const [queueItems, setQueueItems] = useState([]);
  const [syncHistory, setSyncHistory] = useState([]);
  const [selectedConflict, setSelectedConflict] = useState(null);
  const [syncFeedback, setSyncFeedback] = useState(null);

  const loadLocalQueue = async () => {
    try {
      const items = await getAllPendingQueueItems();
      setQueueItems(items || []);
    } catch (err) {
      console.error('Error reading queue:', err);
    }
  };

  const loadServerSyncLogs = async () => {
    if (navigator.onLine) {
      try {
        const logs = await reportService.getSyncLogs();
        setSyncHistory(logs || []);
      } catch (err) {
        console.warn('Could not fetch server sync logs:', err);
      }
    }
  };

  useEffect(() => {
    loadLocalQueue();
    loadServerSyncLogs();
  }, [isSyncing, pendingCount]);

  const handleManualSync = async () => {
    setSyncFeedback(null);
    const result = await syncNow();
    if (result.success) {
      setSyncFeedback({
        type: 'success',
        message: `Sync completed: ${result.acknowledged || 0} items acknowledged, ${
          result.conflicts || 0
        } conflicts.`,
      });
    } else {
      setSyncFeedback({
        type: 'error',
        message: result.error || result.message || 'Sync failed',
      });
    }
    await loadLocalQueue();
    await loadServerSyncLogs();
  };

  const handleResolveConflict = async (decision) => {
    if (!selectedConflict) return;
    await resolveConflict(selectedConflict.id, decision);
    setSelectedConflict(null);
    await loadLocalQueue();
  };

  const conflictCount = queueItems.filter((i) => i.syncStatus === 'CONFLICT').length;
  const failedCount = queueItems.filter((i) => i.syncStatus === 'FAILED').length;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Synchronization Center</h2>
          <p className="text-xs text-slate-500 mt-1">
            Manage offline attendance records, monitor sync progress, and resolve conflicts
          </p>
        </div>

        <button
          onClick={handleManualSync}
          disabled={isSyncing || !isOnline}
          className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-md flex items-center gap-2 transition disabled:opacity-50 self-start sm:self-auto"
        >
          <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
          <span>{isSyncing ? 'Synchronizing Records...' : 'Synchronize Now'}</span>
        </button>
      </div>

      {/* Sync Feedback Message */}
      {syncFeedback && (
        <div
          className={`p-4 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
            syncFeedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
              : 'bg-red-50 border-red-300 text-red-800'
          }`}
        >
          {syncFeedback.type === 'success' ? (
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          )}
          <span>{syncFeedback.message}</span>
        </div>
      )}

      {/* System Status Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Connectivity */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center gap-3.5">
          <div
            className={`w-11 h-11 rounded-lg flex items-center justify-center font-bold ${
              isOnline ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'
            }`}
          >
            {isOnline ? <Wifi className="w-5 h-5" /> : <WifiOff className="w-5 h-5" />}
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900">
              {isOnline ? 'Internet Connected' : 'Offline Mode'}
            </div>
            <div className="text-[11px] text-slate-500">
              {isOnline ? 'Direct link to MySQL backend' : 'Using browser IndexedDB'}
            </div>
          </div>
        </div>

        {/* Pending Records Count */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xl font-black text-amber-700">{pendingCount}</div>
            <div className="text-[11px] text-slate-500 font-medium">Pending Uploads</div>
          </div>
        </div>

        {/* Conflicts Count */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center font-bold">
            <AlertOctagon className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xl font-black text-purple-700">{conflictCount}</div>
            <div className="text-[11px] text-slate-500 font-medium">Conflicts Detected</div>
          </div>
        </div>

        {/* Failed Count */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center font-bold">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xl font-black text-rose-700">{failedCount}</div>
            <div className="text-[11px] text-slate-500 font-medium">Failed Uploads</div>
          </div>
        </div>

        {/* Last Successful Sync */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
            <CheckCircle className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-900 truncate">
              {lastSyncSuccess ? new Date(lastSyncSuccess).toLocaleTimeString() : 'Never'}
            </div>
            <div className="text-[11px] text-slate-500 font-medium">Last Successful Sync</div>
            {lastSyncAttempt && (
              <div className="text-[10px] text-slate-400 truncate">
                Attempt: {new Date(lastSyncAttempt).toLocaleTimeString()}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Warning Notice about Browser Data Clearing */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-start gap-3 text-xs text-blue-900">
        <HelpCircle className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
        <div>
          <h4 className="font-bold">Offline Storage Protection Guidelines</h4>
          <p className="mt-0.5 text-blue-800 leading-relaxed text-[11px]">
            Attendance records saved while offline remain safely in your browser’s IndexedDB storage.
            Do not clear browser cookies or browsing history before synchronizing with the central school server.
          </p>
        </div>
      </div>

      {/* Local Queue Table: Records awaiting upload */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-blue-600" />
            <h3 className="text-xs font-bold text-slate-800">
              Locally Stored Queue ({queueItems.length} Total Items)
            </h3>
          </div>
          {queueItems.length > 0 && (
            <span className="text-[11px] text-amber-700 font-semibold">
              Waiting for network transmission
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] font-semibold border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Operation Type</th>
                <th className="px-5 py-3">Client Identifier</th>
                <th className="px-5 py-3">Data Details</th>
                <th className="px-5 py-3 text-center">Attempts</th>
                <th className="px-5 py-3">Local Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {queueItems.length > 0 ? (
                queueItems.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-bold text-slate-900">
                      <span className="bg-slate-100 text-slate-800 px-2 py-0.5 rounded font-mono text-[11px]">
                        {item.operationType}
                      </span>
                    </td>
                    <td className="px-5 py-3 font-mono text-[11px] text-slate-600 truncate max-w-xs">
                      {item.clientOperationId}
                    </td>
                    <td className="px-5 py-3 text-[11px]">
                      {item.operationType === 'RECORD' && (
                        <span>
                          Student ID: {item.data.studentId} → <strong>{item.data.status}</strong> (
                          {item.data.markingMethod})
                        </span>
                      )}
                      {item.operationType === 'SESSION' && (
                        <span>
                          Class: {item.data.classId} • Date: {item.data.attendanceDate}
                        </span>
                      )}
                      {item.operationType === 'CORRECTION' && (
                        <span>
                          Corrected to: <strong>{item.data.newStatus}</strong> ({item.data.changeReason})
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-center font-semibold">{item.attempts || 0}</td>
                    <td className="px-5 py-3">
                      <StatusBadge status={item.syncStatus} />
                      {item.error && (
                        <div className="text-[10px] text-rose-600 mt-1 max-w-xs">{item.error}</div>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right">
                      {item.syncStatus === 'CONFLICT' && (
                        <button
                          onClick={() => setSelectedConflict(item)}
                          className="px-2.5 py-1 bg-purple-600 hover:bg-purple-700 text-white rounded font-bold text-[11px]"
                        >
                          Resolve
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                    All local records are synchronized with the central database.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Conflict Resolution Modal */}
      {selectedConflict && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 border border-slate-200">
            <div className="flex items-center gap-2 text-purple-700 font-bold text-sm mb-2">
              <AlertOctagon className="w-5 h-5" />
              <span>Resolve Attendance Conflict</span>
            </div>
            <p className="text-xs text-slate-600 mb-4">
              This attendance record was updated both locally on this device and on the central server.
              Please choose which record to keep:
            </p>

            <div className="space-y-3 text-xs mb-5">
              <div className="p-3 rounded-lg border border-purple-200 bg-purple-50">
                <span className="font-bold text-purple-900 block mb-1">Local Device Version</span>
                <p className="text-slate-700">
                  Status: <strong>{selectedConflict.data?.status || selectedConflict.data?.newStatus}</strong>
                </p>
                <p className="text-[11px] text-slate-500">Operation ID: {selectedConflict.clientOperationId}</p>
              </div>

              <div className="p-3 rounded-lg border border-slate-200 bg-slate-50">
                <span className="font-bold text-slate-900 block mb-1">Central Server Version</span>
                <p className="text-slate-700">Status already present on school server</p>
              </div>
            </div>

            <div className="flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setSelectedConflict(null)}
                className="px-3 py-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleResolveConflict('ACCEPT_SERVER')}
                className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 text-white font-semibold"
              >
                Accept Server Version
              </button>
              <button
                type="button"
                onClick={() => handleResolveConflict('ACCEPT_LOCAL')}
                className="px-3 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-semibold"
              >
                Keep Local Version
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Server Sync Audit Log (Historical) */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50 font-bold text-xs text-slate-800">
          Server Synchronization Audit Log (Recent 50 Attempts)
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/50 text-slate-600 uppercase text-[11px] font-semibold border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Timestamp</th>
                <th className="px-5 py-3">Operation ID</th>
                <th className="px-5 py-3">Type</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Error / Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {syncHistory.length > 0 ? (
                syncHistory.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 text-slate-500 font-mono text-[11px]">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="px-5 py-3 font-mono text-[11px]">{log.clientOperationId}</td>
                    <td className="px-5 py-3 font-semibold">{log.entityType}</td>
                    <td className="px-5 py-3">
                      <StatusBadge status={log.syncStatus} />
                    </td>
                    <td className="px-5 py-3 text-slate-500 italic text-[11px]">
                      {log.errorMessage || 'Acknowledged successfully'}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-slate-400">
                    No sync logs recorded yet on central server.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
