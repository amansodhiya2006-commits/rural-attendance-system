import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  BookOpen,
  CheckCircle,
  XCircle,
  Clock,
  Percent,
  Calendar,
  RefreshCw,
  QrCode,
  FileText,
  AlertTriangle,
  Wifi,
  WifiOff,
  PlusCircle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Paperclip,
  X
} from 'lucide-react';
import { reportService } from '../services/reportService';
import { leaveService } from '../services/leaveService';
import { attendanceService } from '../services/attendanceService';
import { useAuth } from '../hooks/useAuth';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import { useLanguage } from '../hooks/useLanguage';
import { useToast } from '../hooks/useToast';
import StatusBadge from '../components/common/StatusBadge';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { AttendanceBreakdownChart, AttendancePercentageChart } from '../components/charts/AttendanceCharts';
import {
  getCachedClasses,
  getAllCachedStudents,
  getAllLocalSessions,
  getAllLocalRecords
} from '../offline/offlineStorage';

export default function Dashboard() {
  const { user, isAdmin } = useAuth();
  const { isOnline, isSyncing, pendingCount, lastSyncSuccess, syncNow } = useNetworkStatus();
  const { t } = useLanguage();
  const toast = useToast();

  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pendingLeaves, setPendingLeaves] = useState([]);
  const [pendingCorrections, setPendingCorrections] = useState([]);
  const [leaveReviewNote, setLeaveReviewNote] = useState('');
  const [leaveActionError, setLeaveActionError] = useState('');
  const [previewAttachment, setPreviewAttachment] = useState(null);
  const [leaveConfirm, setLeaveConfirm] = useState(null); // { leave, approved }
  const [isReviewingLeave, setIsReviewingLeave] = useState(false);

  const fetchPendingLeaves = async () => {
    if (!isAdmin || !navigator.onLine) return;
    try {
      const [leaveList, corrList] = await Promise.all([
        leaveService.getLeaves('PENDING'),
        attendanceService.getCorrectionRequests('PENDING').catch(() => []),
      ]);
      setPendingLeaves(leaveList || []);
      setPendingCorrections(corrList || []);
    } catch (err) {
      console.warn('Could not load pending approval queues:', err);
    }
  };

  const fetchStats = async () => {
    setLoading(true);
    if (navigator.onLine) {
      try {
        const data = await reportService.getDashboardStats();
        setStats(data);
        if (isAdmin) {
          fetchPendingLeaves();
        }
        setLoading(false);
        return;
      } catch (err) {
        console.warn('Network error loading dashboard stats, calculating from local cache:', err);
      }
    }

    // Offline stats calculation from real local IndexedDB stores (never invented numbers)
    try {
      const todayStr = new Date().toLocaleDateString('en-CA');
      const [classes, students, localSessions, localRecords] = await Promise.all([
        getCachedClasses(),
        getAllCachedStudents('', true),
        getAllLocalSessions(),
        getAllLocalRecords(),
      ]);

      const todaySessions = localSessions.filter((s) => s.attendanceDate === todayStr);
      const todaySessionIds = new Set(todaySessions.map((s) => s.clientSessionId));
      const todayRecs = localRecords.filter((r) => todaySessionIds.has(r.clientSessionId));

      const presentCount = todayRecs.filter((r) => r.status === 'PRESENT').length;
      const absentCount = todayRecs.filter((r) => r.status === 'ABSENT').length;
      const leaveCount = todayRecs.filter((r) => r.status === 'LEAVE').length;
      const totalMarked = presentCount + absentCount + leaveCount;
      const pct = totalMarked > 0 ? Math.round((presentCount / totalMarked) * 1000) / 10 : 0;

      setStats({
        todayDate: todayStr,
        totalStudents: students.length,
        totalClasses: classes.filter((c) => c.active !== false).length,
        totalTeachers: 0,
        todaySessionsCount: todaySessions.length,
        todayPresentCount: presentCount,
        todayAbsentCount: absentCount,
        todayLeaveCount: leaveCount,
        todayAttendancePercentage: pct,
        recentSessions: localSessions.slice(-5).reverse().map((s) => {
          const recs = localRecords.filter((r) => r.clientSessionId === s.clientSessionId);
          const p = recs.filter((r) => r.status === 'PRESENT').length;
          const a = recs.filter((r) => r.status === 'ABSENT').length;
          return {
            id: s.clientSessionId,
            className: s.className || `Class #${s.classId}`,
            section: s.section || '',
            attendanceDate: s.attendanceDate,
            sessionName: s.sessionName,
            presentCount: p,
            absentCount: a,
            attendancePercentage: recs.length > 0 ? Math.round((p / recs.length) * 1000) / 10 : 0,
            status: s.status || 'SAVED_LOCAL',
          };
        }),
        isLocalFallback: true,
      });
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
    const handleCacheUpdate = () => {
      if (!navigator.onLine) {
        fetchStats();
      }
    };
    window.addEventListener('rural-offline-cache-updated', handleCacheUpdate);
    return () => window.removeEventListener('rural-offline-cache-updated', handleCacheUpdate);
  }, [isOnline]);

  return (
    <div className="space-y-6">
      {/* Welcome Banner & Sync Header */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            {t('welcomeBack')}, {user?.name || 'Educator'}!
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-2">
            <span>{isAdmin ? t('adminPortalSub') : t('teacherPortalSub')}</span>
            {stats?.isLocalFallback && (
              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                Showing Local Cached Data
              </span>
            )}
          </p>
        </div>

        {/* Sync Status Card */}
        <div className="flex items-center gap-3 self-stretch sm:self-auto bg-slate-50 p-2.5 rounded-lg border border-slate-200">
          <div className="flex items-center gap-2">
            {isOnline ? (
              <Wifi className="w-4 h-4 text-emerald-600" />
            ) : (
              <WifiOff className="w-4 h-4 text-amber-600" />
            )}
            <div className="text-xs">
              <div className="font-semibold text-slate-800">
                {isOnline ? 'Connected (Online)' : 'Local Mode (Offline)'}
              </div>
              <div className="text-[11px] text-slate-500">
                {lastSyncSuccess
                  ? `Last sync: ${new Date(lastSyncSuccess).toLocaleTimeString()}`
                  : 'No sync recorded yet'}
              </div>
            </div>
          </div>

          <button
            onClick={() => syncNow()}
            disabled={isSyncing || !isOnline}
            className="ml-2 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-sm transition disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Syncing...' : 'Sync'}</span>
          </button>
        </div>
      </div>

      {/* Local Pending Alert Banner (if unsynced records exist) */}
      {pendingCount > 0 && (
        <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            <div>
              <h4 className="text-xs font-bold text-amber-900">
                {pendingCount} attendance record{pendingCount > 1 ? 's' : ''} stored locally on this device
              </h4>
              <p className="text-[11px] text-amber-700">
                These records are waiting to be uploaded to the central school server.
              </p>
            </div>
          </div>
          <Link
            to="/sync"
            className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg shrink-0 transition"
          >
            View in Sync Center
          </Link>
        </div>
      )}

      {stats?.holidayToday && (
        <div className="bg-purple-50 dark:bg-purple-900/30 border border-purple-300 dark:border-purple-700 rounded-xl p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Calendar className="w-5 h-5 text-purple-600 shrink-0" />
            <div>
              <p className="text-xs font-bold text-purple-900 dark:text-purple-100">
                School Holiday / Non-Working Day Today: {stats.holidayTitle || stats.holidayReason}
              </p>
              <p className="text-[11px] text-purple-700 dark:text-purple-200">
                Excluded automatically from working-day attendance percentages.
              </p>
            </div>
          </div>
          {isAdmin && (
            <Link
              to="/holidays"
              className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold rounded-lg shrink-0"
            >
              Manage Holidays
            </Link>
          )}
        </div>
      )}

      {/* Metrics Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Students */}
        <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-lg bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xl font-bold text-slate-900 dark:text-slate-100">
              {loading ? '...' : stats?.totalStudents || 0}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">{t('totalEnrolled')}</div>
          </div>
        </div>

        {/* Classes & Teachers */}
        <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-lg bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xl font-bold text-slate-900 dark:text-slate-100">
              {loading ? '...' : `${stats?.totalClasses || 0} (${stats?.totalSections || stats?.totalClasses || 0})`}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              {t('activeClasses')} • Teachers: {stats?.totalTeachers || 0}
            </div>
          </div>
        </div>

        {/* Present Today */}
        <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-lg bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
            <CheckCircle className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xl font-bold text-slate-900 dark:text-slate-100">
              {loading ? '...' : stats?.todayPresentCount || 0}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              {t('presentToday')} {stats?.todayLateCount ? `(+${stats.todayLateCount} Half Day)` : ''}
            </div>
          </div>
        </div>

        {/* Absent Today */}
        <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-lg bg-red-50 dark:bg-red-950 text-red-600 dark:text-red-400 flex items-center justify-center font-bold">
            <XCircle className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xl font-bold text-slate-900 dark:text-slate-100">
              {loading ? '...' : stats?.todayAbsentCount || 0}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              {t('absentToday')} • Leave: {stats?.todayLeaveCount || 0}
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Analytics Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <AttendanceBreakdownChart
          present={stats?.todayPresentCount || 0}
          absent={stats?.todayAbsentCount || 0}
          leave={stats?.todayLeaveCount || 0}
          title={t('todayBreakdownChart')}
        />
        <AttendancePercentageChart
          title={t('recentSessionsChart')}
          threshold={50}
          items={(stats?.recentSessions || []).map((s) => ({
            label: `${s.className?.replace('Class ', 'C')}-${s.section}`,
            sublabel: s.attendanceDate,
            value: s.attendancePercentage || 0,
          }))}
        />
      </div>

      {/* Second Row: Percentage, Leave, and Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Attendance Rate Card */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Percent className="w-4 h-4 text-blue-600" />
              Today's Attendance Rate
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">Calculated from recorded sessions today</p>
          </div>

          <div className="my-6 text-center">
            <div className="text-4xl font-extrabold text-blue-600">
              {loading ? '...' : `${stats?.todayAttendancePercentage || 0}%`}
            </div>
            <div className="text-xs text-slate-500 mt-1">Overall Student Presence</div>
          </div>

          <div className="flex items-center justify-between text-xs pt-3 border-t border-slate-100 text-slate-600">
            <span>Approved Leaves:</span>
            <span className="font-bold text-amber-700">{stats?.todayLeaveCount || 0}</span>
          </div>
        </div>

        {/* Quick Actions Card */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900 mb-3">Quick Actions</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Link
              to="/attendance/session"
              className="p-4 rounded-xl border border-blue-200 bg-blue-50/40 hover:bg-blue-50 transition flex flex-col justify-between group"
            >
              <div>
                <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center mb-2">
                  <CheckCircle className="w-5 h-5" />
                </div>
                <h4 className="text-xs font-bold text-slate-900">Manual Attendance</h4>
                <p className="text-[11px] text-slate-500 mt-0.5">Mark present, absent or leave list-wise</p>
              </div>
              <div className="mt-3 flex items-center gap-1 text-xs font-semibold text-blue-600 group-hover:translate-x-0.5 transition">
                <span>Start Session</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </Link>

            <Link
              to="/attendance/qr"
              className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/40 hover:bg-emerald-50 transition flex flex-col justify-between group"
            >
              <div>
                <div className="w-9 h-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center mb-2">
                  <QrCode className="w-5 h-5" />
                </div>
                <h4 className="text-xs font-bold text-slate-900">QR Code Scanner</h4>
                <p className="text-[11px] text-slate-500 mt-0.5">Scan student ID badges via camera</p>
              </div>
              <div className="mt-3 flex items-center gap-1 text-xs font-semibold text-emerald-600 group-hover:translate-x-0.5 transition">
                <span>Open Scanner</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </Link>

            <Link
              to="/reports"
              className="p-4 rounded-xl border border-purple-200 bg-purple-50/40 hover:bg-purple-50 transition flex flex-col justify-between group"
            >
              <div>
                <div className="w-9 h-9 rounded-lg bg-purple-600 text-white flex items-center justify-center mb-2">
                  <FileText className="w-5 h-5" />
                </div>
                <h4 className="text-xs font-bold text-slate-900">Attendance Reports</h4>
                <p className="text-[11px] text-slate-500 mt-0.5">Generate daily/monthly PDF & Excel</p>
              </div>
              <div className="mt-3 flex items-center gap-1 text-xs font-semibold text-purple-600 group-hover:translate-x-0.5 transition">
                <span>View Reports</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </Link>
          </div>
        </div>
      </div>

      {/* Principal Pending Past-Date Attendance Correction Requests */}
      {isAdmin && pendingCorrections.length > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-indigo-200 dark:border-indigo-800 shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 border-b border-indigo-100 dark:border-indigo-800 flex items-center justify-between bg-indigo-50/50 dark:bg-indigo-950/30">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Pending Teacher Past-Date Correction Requests ({pendingCorrections.length})
              </h3>
            </div>
            <Link to="/attendance/correct" className="text-xs text-blue-600 font-semibold hover:underline">
              Review All
            </Link>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {pendingCorrections.slice(0, 5).map((req) => (
              <div key={req.id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-bold text-slate-900 dark:text-slate-100">{req.studentName}</span> ({req.className} - {req.section}, {req.sessionDate || req.attendanceDate})
                  <div className="text-[11px] text-slate-500">
                    {req.requestedFromStatus || req.currentStatus} → <strong className="text-emerald-600">{req.requestedToStatus || req.requestedStatus}</strong> &bull; Reason: <span className="italic text-slate-700 dark:text-slate-300">&ldquo;{req.changeReason || req.reason}&rdquo;</span> &bull; By {req.requestedByName}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      await attendanceService.reviewCorrectionRequest(req.id, true, 'Approved on Dashboard');
                      toast.success('Correction approved & applied.');
                      fetchStats();
                    }}
                    className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await attendanceService.reviewCorrectionRequest(req.id, false, 'Rejected on Dashboard');
                      toast.info('Correction request rejected.');
                      fetchStats();
                    }}
                    className="px-3 py-1 rounded bg-red-600 hover:bg-red-700 text-white font-semibold"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Principal Pending Leave Approvals */}
      {isAdmin && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-amber-50/50">
            <div className="flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-amber-600" />
              <h3 className="text-sm font-bold text-slate-900">
                Pending Student Leave Approvals ({pendingLeaves.length})
              </h3>
            </div>
            <Link to="/attendance/leaves" className="text-xs text-blue-600 font-semibold hover:underline">
              Open Leave Center
            </Link>
          </div>

          {leaveActionError && (
            <div className="mx-5 mt-3 p-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg">
              {leaveActionError}
            </div>
          )}

          <div className="divide-y divide-slate-100">
            {pendingLeaves.length === 0 ? (
              <div className="px-5 py-6 text-center text-xs text-slate-400">
                No pending student leave applications awaiting Principal approval.
              </div>
            ) : (
              pendingLeaves.map((lv) => (
                <div key={lv.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900">{lv.studentName}</span>
                      <span className="text-[11px] font-mono text-slate-500">({lv.admissionNumber})</span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                        {lv.totalDays} days ({lv.startDate} to {lv.endDate})
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600">
                      {lv.className} - Sec {lv.section} • Submitted by <strong>{lv.submittedByName}</strong>
                    </p>
                    <p className="text-xs text-slate-700 bg-slate-50 px-2.5 py-1.5 rounded border border-slate-100">
                      {lv.reason}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {lv.hasAttachment && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const att = await leaveService.getLeaveAttachment(lv.id);
                            setPreviewAttachment({ ...att, studentName: lv.studentName });
                          } catch (err) {
                            setLeaveActionError(err.message || 'Unable to load leave attachment');
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <Paperclip className="w-3.5 h-3.5 text-blue-600" />
                        <span>View Application</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setLeaveConfirm({ leave: lv, approved: true })}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1 transition"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Approve</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setLeaveConfirm({ leave: lv, approved: false })}
                      className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1 transition"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Recent Sessions Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">Recent Attendance Sessions</h3>
          <Link to="/reports" className="text-xs text-blue-600 font-semibold hover:underline">
            View All Reports
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] font-semibold border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Class</th>
                <th className="px-5 py-3">Date</th>
                <th className="px-5 py-3">Session Name</th>
                <th className="px-5 py-3 text-center">Present</th>
                <th className="px-5 py-3 text-center">Absent</th>
                <th className="px-5 py-3 text-center">Attendance %</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {stats?.recentSessions && stats.recentSessions.length > 0 ? (
                stats.recentSessions.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50 transition">
                    <td className="px-5 py-3 font-semibold text-slate-900">
                      {s.className} - {s.section}
                    </td>
                    <td className="px-5 py-3 text-slate-600">{s.attendanceDate}</td>
                    <td className="px-5 py-3">{s.sessionName || 'Daily Attendance'}</td>
                    <td className="px-5 py-3 text-center font-bold text-emerald-600">
                      {s.presentCount}
                    </td>
                    <td className="px-5 py-3 text-center font-bold text-red-600">
                      {s.absentCount}
                    </td>
                    <td className="px-5 py-3 text-center font-bold text-blue-600">
                      {s.attendancePercentage}%
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge status={s.status} />
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-slate-400">
                    No recent attendance sessions found. Create a new session to begin.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Attachment Preview Modal */}
      {previewAttachment && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full overflow-hidden border border-slate-200">
            <div className="px-5 py-3 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-900">
                Leave Application — {previewAttachment.studentName}
              </h4>
              <button
                type="button"
                onClick={() => setPreviewAttachment(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 max-h-[75vh] overflow-auto flex flex-col items-center gap-3">
              {previewAttachment.mimeType?.startsWith('image/') ? (
                <img
                  src={`data:${previewAttachment.mimeType};base64,${previewAttachment.base64Data}`}
                  alt={previewAttachment.fileName}
                  className="max-w-full max-h-[60vh] rounded-lg shadow"
                />
              ) : (
                <p className="text-xs text-slate-700">{previewAttachment.fileName}</p>
              )}
              <a
                href={`data:${previewAttachment.mimeType};base64,${previewAttachment.base64Data}`}
                download={previewAttachment.fileName}
                className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold"
              >
                Download Attachment
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog for Leave Approval / Rejection */}
      <ConfirmDialog
        open={Boolean(leaveConfirm)}
        variant={leaveConfirm?.approved ? 'success' : 'danger'}
        title={leaveConfirm?.approved ? 'Approve Student Leave?' : 'Reject Student Leave?'}
        message={
          leaveConfirm
            ? `${leaveConfirm.approved ? 'Approve' : 'Reject'} ${leaveConfirm.leave.totalDays}-day leave (${leaveConfirm.leave.startDate} to ${leaveConfirm.leave.endDate}) for ${leaveConfirm.leave.studentName}?`
            : ''
        }
        confirmLabel={leaveConfirm?.approved ? 'Confirm Approval' : 'Confirm Rejection'}
        cancelLabel={t('cancel')}
        withInput
        inputLabel="Principal Remarks (Optional)"
        defaultInputValue={
          leaveConfirm?.approved ? 'Approved by Principal' : 'Rejected; attendance remains Absent'
        }
        isLoading={isReviewingLeave}
        onCancel={() => setLeaveConfirm(null)}
        onConfirm={async (remarks) => {
          if (!leaveConfirm) return;
          setIsReviewingLeave(true);
          setLeaveActionError('');
          try {
            await leaveService.reviewLeave(leaveConfirm.leave.id, leaveConfirm.approved, remarks);
            toast.success(
              leaveConfirm.approved
                ? `Approved leave for ${leaveConfirm.leave.studentName}.`
                : `Rejected leave for ${leaveConfirm.leave.studentName}; attendance remains Absent.`
            );
            setLeaveConfirm(null);
            await fetchPendingLeaves();
            fetchStats();
          } catch (err) {
            const msg = err.message || 'Leave review failed';
            setLeaveActionError(msg);
            toast.error(msg);
          } finally {
            setIsReviewingLeave(false);
          }
        }}
      />
    </div>
  );
}
