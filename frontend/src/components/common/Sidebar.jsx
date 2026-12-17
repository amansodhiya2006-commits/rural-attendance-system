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
  CalendarOff,
  CalendarRange,
  ShieldCheck,
  X
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { useLanguage } from '../../hooks/useLanguage';

export default function Sidebar({ isOpen, onClose }) {
  const { isAdmin } = useAuth();
  const { pendingCount } = useNetworkStatus();
  const { t } = useLanguage();

  const sections = [
    {
      heading: t('navOverview'),
      items: [{ to: '/dashboard', label: t('navDashboard'), icon: LayoutDashboard }],
    },
    {
      heading: t('navAdmin'),
      items: [
        ...(isAdmin ? [{ to: '/classes', label: t('navClasses'), icon: BookOpen }] : []),
        { to: '/students', label: t('navStudents'), icon: Users },
        ...(isAdmin
          ? [
              { to: '/holidays', label: t('navHolidays', 'Holiday Management'), icon: CalendarOff },
              { to: '/academic-years', label: t('navAcademicYears', 'Academic Years'), icon: CalendarRange },
              { to: '/admin/tools', label: t('navAdminTools', 'Principal Admin & Backup'), icon: ShieldCheck },
            ]
          : []),
      ],
    },
    {
      heading: t('navAttendance'),
      items: [
        { to: '/attendance/session', label: t('navTakeAttendance'), icon: CheckSquare },
        { to: '/attendance/qr', label: t('navQrScan'), icon: QrCode },
        { to: '/attendance/correction', label: t('navCorrection'), icon: Edit3 },
        { to: '/attendance/leaves', label: t('navLeaves'), icon: CalendarDays },
      ],
    },
    {
      heading: t('navAnalytics'),
      items: [
        { to: '/reports', label: t('navReports'), icon: BarChart2 },
        {
          to: '/sync',
          label: t('navSync'),
          icon: RefreshCw,
          badge: pendingCount > 0 ? pendingCount : null,
        },
      ],
    },
  ];

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 z-40 md:hidden backdrop-blur-sm transition-opacity"
          onClick={onClose}
        />
      )}

      {/* Sidebar Aside */}
      <aside
        className={`fixed md:sticky top-0 md:top-[57px] left-0 z-50 md:z-20 h-screen md:h-[calc(100vh-57px)] w-64 bg-slate-900 dark:bg-slate-950 border-r border-slate-800 text-slate-100 flex flex-col transition-transform duration-300 ease-in-out no-print ${
          isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Mobile Header */}
        <div className="p-4 flex items-center justify-between border-b border-slate-800 md:hidden">
          <span className="font-bold text-sm text-slate-200">{t('navigation')}</span>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Sections */}
        <nav className="flex-1 px-3 py-4 space-y-4 overflow-y-auto">
          {sections.map((section) => (
            <div key={section.heading} className="space-y-1">
              <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {section.heading}
              </div>
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => onClose && onClose()}
                    className={({ isActive }) =>
                      `group flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
                        isActive
                          ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-950/40'
                          : 'text-slate-300 hover:bg-slate-800/80 hover:text-white hover:translate-x-0.5'
                      }`
                    }
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon className="w-4 h-4 shrink-0 transition-transform group-hover:scale-105" />
                      <span className="truncate">{item.label}</span>
                    </div>
                    {item.badge && (
                      <span className="bg-amber-500 text-slate-950 font-bold text-xs px-2 py-0.5 rounded-full">
                        {item.badge}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Offline notice in sidebar footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/50 text-xs text-slate-400 space-y-1">
          <p className="font-semibold text-slate-300">{t('offlineEngineTitle')}</p>
          <p className="text-[11px] leading-relaxed text-slate-400">
            {t('offlineEngineDesc')}
          </p>
        </div>
      </aside>
    </>
  );
}
