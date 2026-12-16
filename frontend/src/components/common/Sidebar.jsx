import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  Users,
  CheckSquare,
  QrCode,
  Edit3,
  BarChart2,
  RefreshCw,
  CalendarDays,
  X
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';

export default function Sidebar({ isOpen, onClose }) {
  const { isAdmin } = useAuth();
  const { pendingCount } = useNetworkStatus();

  const links = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    ...(isAdmin ? [{ to: '/classes', label: 'Class Management', icon: BookOpen }] : []),
    { to: '/students', label: 'Student Management', icon: Users },
    { to: '/attendance/session', label: 'Take Attendance', icon: CheckSquare },
    { to: '/attendance/qr', label: 'QR Scan Attendance', icon: QrCode },
    { to: '/attendance/correction', label: 'Attendance Correction', icon: Edit3 },
    { to: '/attendance/leaves', label: 'Leave Applications', icon: CalendarDays },
    { to: '/reports', label: 'Reports & Analytics', icon: BarChart2 },
    {
      to: '/sync',
      label: 'Sync Center',
      icon: RefreshCw,
      badge: pendingCount > 0 ? pendingCount : null,
    },
  ];

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 z-40 md:hidden backdrop-blur-sm"
          onClick={onClose}
        />
      )}

      {/* Sidebar Aside */}
      <aside
        className={`fixed md:sticky top-0 md:top-[57px] left-0 z-50 md:z-20 h-screen md:h-[calc(100vh-57px)] w-64 bg-slate-900 text-slate-100 flex flex-col transition-transform duration-300 ease-in-out no-print ${
          isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Mobile Header */}
        <div className="p-4 flex items-center justify-between border-b border-slate-800 md:hidden">
          <span className="font-bold text-sm text-slate-200">Navigation</span>
          <button onClick={onClose} className="p-1 rounded text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {links.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => onClose && onClose()}
                className={({ isActive }) =>
                  `flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-medium transition ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`
                }
              >
                <div className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span className="bg-amber-500 text-slate-950 font-bold text-xs px-2 py-0.5 rounded-full">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Offline notice in sidebar footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/40 text-xs text-slate-400 space-y-1">
          <p className="font-medium text-slate-300">Offline-First Engine</p>
          <p className="text-[11px] leading-relaxed text-slate-400">
            Records persist in IndexedDB and synchronize when internet returns.
          </p>
        </div>
      </aside>
    </>
  );
}
