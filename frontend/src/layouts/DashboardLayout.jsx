import React, { useState, useEffect } from 'react';
import { Outlet, Navigate } from 'react-router-dom';
import Navbar from '../components/common/Navbar';
import Sidebar from '../components/common/Sidebar';
import OfflineBanner from '../components/common/OfflineBanner';
import { useAuth } from '../hooks/useAuth';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import {
  preloadAuthorizedOfflineData,
  ensureOfflineSnapshotLoaded
} from '../offline/offlinePreloader';

export default function DashboardLayout() {
  const { user, isAuthenticated, loading } = useAuth();
  const { isOnline } = useNetworkStatus();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Automatically cache authorized classes and enrolled students whenever authenticated & online,
  // or restore from the user's saved offline snapshot when offline.
  useEffect(() => {
    if (!isAuthenticated || !user?.id) return;
    if (isOnline) {
      preloadAuthorizedOfflineData();
    } else {
      ensureOfflineSnapshotLoaded(user.id);
    }
  }, [isAuthenticated, isOnline, user?.id]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-slate-600 font-medium">Loading session...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 dark:bg-slate-950 text-slate-800 dark:text-slate-100 transition-colors duration-200">
      <OfflineBanner />
      <Navbar onToggleSidebar={() => setSidebarOpen(!sidebarOpen)} />

      <div className="flex flex-1">
        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
