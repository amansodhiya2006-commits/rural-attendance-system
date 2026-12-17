import React, { useState } from 'react';
import { useLanguage } from '../../hooks/useLanguage';

/**
 * Interactive Donut / Ring Chart for Present, Absent, and Leave breakdown.
 */
export function AttendanceBreakdownChart({
  present = 0,
  absent = 0,
  leave = 0,
  title,
}) {
  const { t } = useLanguage();
  const [hoveredKey, setHoveredKey] = useState(null);

  const total = present + absent + leave;
  const segments = [
    { key: 'PRESENT', label: t('present'), count: present, color: '#16a34a', bg: 'bg-emerald-500' },
    { key: 'ABSENT', label: t('absent'), count: absent, color: '#dc2626', bg: 'bg-red-500' },
    { key: 'LEAVE', label: t('leave'), count: leave, color: '#d97706', bg: 'bg-amber-500' },
  ];

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let cumulativeOffset = 0;

  const activeSegment = segments.find((s) => s.key === hoveredKey);
  const overallRate = total > 0 ? Math.round((present / total) * 1000) / 10 : 0;

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-col justify-between transition hover:shadow-md">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          {title || t('todayBreakdownChart')}
        </h3>
        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
          n = {total}
        </span>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-6 my-auto">
        <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
          <svg className="w-36 h-36 -rotate-90" viewBox="0 0 132 132">
            <circle
              cx="66"
              cy="66"
              r={radius}
              fill="transparent"
              stroke="currentColor"
              strokeWidth="16"
              className="text-slate-100 dark:text-slate-800"
            />
            {total > 0 &&
              segments.map((seg) => {
                if (seg.count <= 0) return null;
                const sliceLength = (seg.count / total) * circumference;
                const offset = cumulativeOffset;
                cumulativeOffset += sliceLength;
                const isHovered = hoveredKey === seg.key;
                return (
                  <circle
                    key={seg.key}
                    cx="66"
                    cy="66"
                    r={radius}
                    fill="transparent"
                    stroke={seg.color}
                    strokeWidth={isHovered ? 20 : 16}
                    strokeDasharray={`${sliceLength} ${circumference}`}
                    strokeDashoffset={-offset}
                    className="cursor-pointer transition-all duration-300"
                    onMouseEnter={() => setHoveredKey(seg.key)}
                    onMouseLeave={() => setHoveredKey(null)}
                  />
                );
              })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
            <span className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
              {activeSegment
                ? `${total > 0 ? Math.round((activeSegment.count / total) * 1000) / 10 : 0}%`
                : `${overallRate}%`}
            </span>
            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
              {activeSegment ? activeSegment.label : t('present')}
            </span>
          </div>
        </div>

        <div className="flex-1 w-full space-y-2.5 text-xs">
          {segments.map((seg) => {
            const pct = total > 0 ? Math.round((seg.count / total) * 1000) / 10 : 0;
            const isHovered = hoveredKey === seg.key;
            return (
              <div
                key={seg.key}
                onMouseEnter={() => setHoveredKey(seg.key)}
                onMouseLeave={() => setHoveredKey(null)}
                className={`p-2 rounded-lg border transition cursor-pointer ${
                  isHovered
                    ? 'border-blue-400 bg-blue-50/50 dark:bg-slate-800'
                    : 'border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-200">
                    <span className={`w-2.5 h-2.5 rounded-full ${seg.bg}`} />
                    <span>{seg.label}</span>
                  </div>
                  <span className="font-bold text-slate-900 dark:text-slate-100">
                    {seg.count} ({pct}%)
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${seg.bg} transition-all duration-300`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/**
 * Interactive Horizontal/Vertical Bar Chart for Session or Student Attendance %.
 */
export function AttendancePercentageChart({
  items = [], // [{ label, sublabel, value, statusColor }]
  threshold = 50,
  title,
  emptyText = 'No attendance data recorded yet to plot chart.',
}) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-col justify-between transition hover:shadow-md">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{title}</h3>
        <div className="flex items-center gap-3 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500" /> ≥75%
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-blue-500" /> {threshold}–74%
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-red-500" /> &lt;{threshold}%
          </span>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="py-10 text-center text-xs text-slate-400 dark:text-slate-500">
          {emptyText}
        </div>
      ) : (
        <div className="relative pt-4">
          <div className="grid gap-3 items-end h-44 px-2 border-b border-l border-slate-200 dark:border-slate-700 relative"
               style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
            {/* Threshold guide line */}
            <div
              className="absolute left-0 right-0 border-t border-dashed border-rose-400/80 pointer-events-none z-10"
              style={{ bottom: `${Math.min(100, Math.max(0, threshold))}%` }}
            >
              <span className="absolute -top-4 right-1 text-[9px] font-bold text-rose-600 dark:text-rose-400 bg-white/80 dark:bg-slate-900/80 px-1 rounded">
                Min {threshold}%
              </span>
            </div>

            {items.map((item, idx) => {
              const val = Math.max(0, Math.min(100, Number(item.value) || 0));
              const barColor =
                val < threshold
                  ? 'bg-red-500 hover:bg-red-600'
                  : val >= 75
                  ? 'bg-emerald-500 hover:bg-emerald-600'
                  : 'bg-blue-500 hover:bg-blue-600';
              const isHovered = hoveredIdx === idx;
              return (
                <div
                  key={idx}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="h-full flex flex-col items-center justify-end relative group cursor-pointer"
                >
                  {isHovered && (
                    <div className="absolute -top-11 z-20 px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-[10px] font-bold shadow-lg whitespace-nowrap pointer-events-none">
                      {item.label}: {val}%{item.sublabel ? ` (${item.sublabel})` : ''}
                    </div>
                  )}
                  <div className="text-[10px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {val}%
                  </div>
                  <div
                    className={`w-full max-w-[34px] rounded-t-md transition-all duration-300 ${barColor} ${
                      isHovered ? 'ring-2 ring-blue-300 dark:ring-blue-700' : ''
                    }`}
                    style={{ height: `${Math.max(4, val)}%` }}
                  />
                </div>
              );
            })}
          </div>

          <div
            className="grid gap-3 px-2 pt-1.5 text-center"
            style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
          >
            {items.map((item, idx) => (
              <div
                key={idx}
                className="text-[10px] font-semibold text-slate-600 dark:text-slate-400 truncate"
                title={item.label}
              >
                {item.label}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
