import React, { useState } from 'react';
import { WifiOff, LogOut, Menu, AlertTriangle, Sun, Moon, Languages, UserCheck } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { useTheme } from '../../hooks/useTheme';
import { useLanguage } from '../../hooks/useLanguage';
import { Link } from 'react-router-dom';
import UserProfileModal from './UserProfileModal';

export default function Navbar({ onToggleSidebar }) {
  const { user, logout } = useAuth();
  const { isOnline, pendingCount } = useNetworkStatus();
  const { isDark, toggleTheme } = useTheme();
  const { language, toggleLanguage, t } = useLanguage();
  const [showLogoutWarning, setShowLogoutWarning] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);

  const handleLogoutClick = () => {
    if (pendingCount > 0) {
      setShowLogoutWarning(true);
    } else {
      logout();
    }
  };

  return (
    <>
      <header className="sticky top-0 z-30 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shadow-sm glass-header no-print transition-colors">
        <div className="px-4 py-2.5 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={onToggleSidebar}
              className="md:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              aria-label="Toggle Navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white flex items-center justify-center font-bold text-lg shadow-sm">
                🏫
              </div>
              <div>
                <h1 className="text-base font-bold text-slate-900 dark:text-slate-100 leading-tight">
                  {t('appTitle')}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 hidden sm:block">
                  {t('appSubtitle')}
                </p>
              </div>
            </div>
          </div>

          {/* Right Section: Language, Theme, Status Pill & User Profile */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Hindi / English Language Switcher */}
            <button
              type="button"
              onClick={toggleLanguage}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 transition"
              title="Switch English / Hindi Language"
            >
              <Languages className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>{language === 'en' ? 'EN / हिं' : 'हिन्दी / EN'}</span>
            </button>

            {/* Light / Dark Mode Switcher */}
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition"
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label="Toggle Light or Dark Mode"
            >
              {isDark ? (
                <Sun className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-slate-600" />
              )}
              <span className="hidden lg:inline">{isDark ? t('lightMode') : t('darkMode')}</span>
            </button>

            {isOnline ? (
              <span className="online-badge flex items-center gap-1.5" title="Connected to Central Server">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span className="hidden sm:inline">{t('onlineStatus')}</span>
              </span>
            ) : (
              <span className="offline-badge flex items-center gap-1.5" title="Offline - Cached session active">
                <WifiOff className="w-3.5 h-3.5 text-amber-600" />
                <span className="hidden sm:inline">{t('offlineStatus')}</span>
              </span>
            )}

            {/* User Profile & Logout */}
            <div className="flex items-center gap-2 border-l border-slate-200 dark:border-slate-700 pl-2 sm:pl-3">
              <button
                type="button"
                onClick={() => setShowProfileModal(true)}
                className="flex items-center gap-2 px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-right transition"
                title="View Personal Profile & Change Password"
              >
                <div className="hidden sm:flex flex-col text-right">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100">{user?.name}</span>
                  <span className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold uppercase">
                    {user?.role === 'ROLE_ADMIN' ? t('roleAdmin') : t('roleTeacher')}
                  </span>
                </div>
                <UserCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              </button>
              <button
                onClick={handleLogoutClick}
                className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 transition"
                title={t('signOut')}
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Pending Offline Records Warning Before Logout */}
      {showLogoutWarning && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 border border-slate-200">
            <div className="flex items-center gap-2.5 text-amber-700 font-bold text-sm mb-2">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
              <span>Unsynchronized Attendance Records Found</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed mb-4">
              You currently have <strong>{pendingCount}</strong> attendance record{pendingCount > 1 ? 's' : ''} saved
              only on this device. Please synchronize with the server before signing out to avoid
              jeopardizing local data on a shared device.
            </p>
            <div className="flex flex-wrap justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setShowLogoutWarning(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold"
              >
                Cancel
              </button>
              <Link
                to="/sync"
                onClick={() => setShowLogoutWarning(false)}
                className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
              >
                Go to Sync Center
              </Link>
              <button
                type="button"
                onClick={() => {
                  setShowLogoutWarning(false);
                  logout();
                }}
                className="px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold"
              >
                Sign Out Anyway
              </button>
            </div>
          </div>
        </div>
      )}

      <UserProfileModal open={showProfileModal} onClose={() => setShowProfileModal(false)} />
    </>
  );
}
