import React from 'react';
import { WifiOff, LogOut, Menu } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';

export default function Navbar({ onToggleSidebar }) {
  const { user, logout } = useAuth();
  const { isOnline } = useNetworkStatus();

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-200 shadow-sm glass-header no-print">
      <div className="px-4 py-2.5 sm:px-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={onToggleSidebar}
            className="md:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            aria-label="Toggle Navigation"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-lg shadow-sm">
              🏫
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900 leading-tight">
                Adarsh Rural Attendance
              </h1>
              <p className="text-xs text-slate-500 hidden sm:block">
                Offline-First Smart School Management
              </p>
            </div>
          </div>
        </div>

        {/* Right Section: Status Pill, Sync Button, User Profile */}
        <div className="flex items-center gap-3">
          {/* Online/Offline Status */}
          {isOnline ? (
            <span className="online-badge flex items-center gap-1.5" title="Connected to Central Server">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span className="hidden sm:inline">Online</span>
            </span>
          ) : (
            <span className="offline-badge flex items-center gap-1.5" title="Offline - Storing records locally">
              <WifiOff className="w-3.5 h-3.5 text-amber-600" />
              <span className="hidden sm:inline">Offline Mode</span>
            </span>
          )}

          {/* User Profile & Logout */}
          <div className="flex items-center gap-2 border-l border-slate-200 pl-3">
            <div className="hidden sm:flex flex-col text-right">
              <span className="text-xs font-bold text-slate-800">{user?.name}</span>
              <span className="text-[10px] text-blue-600 font-medium uppercase">
                {user?.role === 'ROLE_ADMIN' ? 'Administrator' : 'Teacher'}
              </span>
            </div>
            <button
              onClick={logout}
              className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
