import React from 'react';
import { WifiOff, AlertTriangle } from 'lucide-react';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';

export default function OfflineBanner() {
  const { isOnline, pendingCount } = useNetworkStatus();

  if (isOnline) return null;

  return (
    <div className="bg-amber-500 text-slate-900 px-4 py-2.5 shadow-sm text-sm font-medium flex items-center justify-between no-print">
      <div className="flex items-center gap-2">
        <WifiOff className="w-5 h-5 text-slate-900 shrink-0" />
        <span>
          <strong>Offline Mode Active:</strong> Internet is disconnected. You can continue taking attendance safely — records will be saved on this device.
        </span>
      </div>
      {pendingCount > 0 && (
        <span className="bg-amber-900 text-amber-100 text-xs px-2.5 py-1 rounded-full font-semibold shrink-0">
          {pendingCount} record{pendingCount > 1 ? 's' : ''} saved locally
        </span>
      )}
    </div>
  );
}
