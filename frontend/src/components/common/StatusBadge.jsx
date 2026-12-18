import React from 'react';

export default function StatusBadge({ status, size = 'sm' }) {
  const norm = (status || '').toUpperCase();

  const sizeClasses = size === 'lg' ? 'px-3 py-1.5 text-sm font-bold' : 'px-2.5 py-0.5 text-xs font-semibold';

  if (norm === 'PRESENT') {
    return <span className={`inline-flex items-center rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 ${sizeClasses}`}>● Present</span>;
  }
  if (norm === 'ABSENT') {
    return <span className={`inline-flex items-center rounded-full bg-red-100 text-red-800 border border-red-300 ${sizeClasses}`}>● Absent</span>;
  }
  if (norm === 'LEAVE') {
    return <span className={`inline-flex items-center rounded-full bg-amber-100 text-amber-800 border border-amber-300 ${sizeClasses}`}>● On Leave</span>;
  }
  if (norm === 'HALF_DAY') {
    return <span className={`inline-flex items-center rounded-full bg-sky-100 text-sky-800 border border-sky-300 ${sizeClasses}`}>◐ Half Day</span>;
  }
  if (norm === 'LATE') {
    return <span className={`inline-flex items-center rounded-full bg-purple-100 text-purple-800 border border-purple-300 ${sizeClasses}`}>● Half Day (Legacy)</span>;
  }
  if (norm === 'SYNCED') {
    return <span className={`inline-flex items-center rounded-full bg-blue-100 text-blue-800 border border-blue-300 ${sizeClasses}`}>✓ Synchronized</span>;
  }
  if (norm === 'WAITING' || norm === 'SAVED_LOCAL') {
    return <span className={`inline-flex items-center rounded-full bg-orange-100 text-orange-800 border border-orange-300 ${sizeClasses}`}>⏳ Pending Sync</span>;
  }
  if (norm === 'CONFLICT') {
    return <span className={`inline-flex items-center rounded-full bg-purple-100 text-purple-800 border border-purple-300 ${sizeClasses}`}>⚠️ Conflict</span>;
  }
  if (norm === 'FAILED') {
    return <span className={`inline-flex items-center rounded-full bg-rose-100 text-rose-800 border border-rose-300 ${sizeClasses}`}>✕ Sync Failed</span>;
  }

  return <span className={`inline-flex items-center rounded-full bg-gray-100 text-gray-700 ${sizeClasses}`}>{status}</span>;
}
