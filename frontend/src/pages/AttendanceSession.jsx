import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  BookOpen,
  Clock,
  ArrowRight,
  QrCode,
  CheckSquare,
  AlertCircle,
  CheckCircle2,
  ListFilter
} from 'lucide-react';
import { classService } from '../services/classService';
import { attendanceService } from '../services/attendanceService';
import { holidayService } from '../services/holidayService';
import { useAuth } from '../hooks/useAuth';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import { getCachedStudentsByClass } from '../offline/offlineStorage';

export default function AttendanceSession() {
  const { user } = useAuth();
  const { isOnline } = useNetworkStatus();
  const navigate = useNavigate();

  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [attendanceDate, setAttendanceDate] = useState(
    () => new Date().toLocaleDateString('en-CA')
  );
  const [period, setPeriod] = useState('DAILY');
  const [sessionName, setSessionName] = useState('Daily Morning Attendance');
  const [mode, setMode] = useState('MANUAL'); // 'MANUAL' or 'QR'

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [holidayStatus, setHolidayStatus] = useState(null);

  useEffect(() => {
    async function fetchClasses() {
      setIsLoading(true);
      try {
        const data = await classService.getAssignedClasses();
        const enriched = await Promise.all(
          (data || []).map(async (cls) => {
            if (cls.studentCount !== undefined && cls.studentCount !== null && isOnline) {
              return cls;
            }
            const cachedStudents = await getCachedStudentsByClass(cls.id).catch(() => []);
            return {
              ...cls,
              studentCount: cls.studentCount ?? cachedStudents.length,
            };
          })
        );
        setClasses(enriched);
        if (enriched.length > 0 && !selectedClassId) {
          setSelectedClassId(enriched[0].id);
        }
      } catch (err) {
        setErrorMessage(err.message || 'Failed to load assigned classes');
      } finally {
        setIsLoading(false);
      }
    }
    fetchClasses();
    const handleCacheUpdate = () => fetchClasses();
    window.addEventListener('rural-offline-cache-updated', handleCacheUpdate);
    return () => window.removeEventListener('rural-offline-cache-updated', handleCacheUpdate);
  }, [isOnline]);

  useEffect(() => {
    let active = true;
    holidayService
      .checkDateStatus(attendanceDate)
      .then((res) => {
        if (active) setHolidayStatus(res || null);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [attendanceDate, isOnline]);

  const handleStartSession = async (e) => {
    e.preventDefault();
    if (holidayStatus?.isNonWorkingDay) {
      setErrorMessage(`Cannot start attendance on a non-working day: ${holidayStatus.title || holidayStatus.reason}`);
      return;
    }
    if (!selectedClassId) {
      setErrorMessage('Please select a class first.');
      return;
    }

    try {
      const selectedClass = classes.find((c) => Number(c.id) === Number(selectedClassId));
      const clientSessionId = `SESS-${selectedClassId}-${attendanceDate}-${period}`;

      const session = await attendanceService.createSession({
        classId: Number(selectedClassId),
        attendanceDate,
        period,
        sessionName: sessionName || `${selectedClass?.className} - ${selectedClass?.section} Attendance`,
        clientSessionId,
      });

      // Navigate to attendance marking page with state
      if (mode === 'QR') {
        navigate('/attendance/qr', {
          state: {
            session,
            classId: Number(selectedClassId),
            className: selectedClass?.className,
            section: selectedClass?.section,
            attendanceDate,
            period,
          },
        });
      } else {
        navigate('/attendance/manual', {
          state: {
            session,
            classId: Number(selectedClassId),
            className: selectedClass?.className,
            section: selectedClass?.section,
            attendanceDate,
            period,
          },
        });
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to start attendance session');
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Attendance Session</h2>
        <p className="text-xs text-slate-500 mt-1">
          Select class, date, and method to begin taking student attendance
        </p>
      </div>

      {!isOnline && (
        <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 text-xs rounded-lg flex items-center gap-2">
          <Clock className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            Offline Mode: Showing {classes.length} cached class(es) from your device. Attendance will save locally and sync automatically when internet returns.
          </span>
        </div>
      )}

      {holidayStatus?.isNonWorkingDay && (
        <div className="p-4 bg-purple-50 dark:bg-purple-900/30 border-2 border-purple-300 dark:border-purple-700 text-purple-900 dark:text-purple-100 text-xs rounded-xl flex items-start gap-3">
          <Calendar className="w-5 h-5 text-purple-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-sm">
              Holiday / Non-Working Day: {holidayStatus.title || holidayStatus.reason || 'School Closed'}
            </p>
            <p className="mt-0.5">
              Normal attendance cannot be marked today ({attendanceDate}). This day is automatically excluded from working days in reports.
            </p>
          </div>
        </div>
      )}

      {errorMessage && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
        <form onSubmit={handleStartSession} className="space-y-5">
          {/* Class Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-blue-600" />
              Select Assigned Class
            </label>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-semibold text-slate-800"
              required
            >
              {classes.length === 0 && <option value="">No classes found</option>}
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.className} - Section {c.section} ({c.studentCount || 0} Students)
                </option>
              ))}
            </select>
          </div>

          {/* Date & Period */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-blue-600" />
                Attendance Date (Today Only)
              </label>
              <input
                type="date"
                value={attendanceDate}
                min={new Date().toLocaleDateString('en-CA')}
                max={new Date().toLocaleDateString('en-CA')}
                onChange={(e) => {
                  const today = new Date().toLocaleDateString('en-CA');
                  if (e.target.value !== today) {
                    setError('Only today\'s attendance can be marked. Use Attendance Correction for past dates.');
                    setAttendanceDate(today);
                  } else {
                    setError('');
                    setAttendanceDate(e.target.value);
                  }
                }}
                className="w-full px-3.5 py-2 text-xs rounded-lg border border-slate-300 bg-slate-50 font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Past &amp; future dates are blocked. Use Attendance Correction for past edits.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-blue-600" />
                Period / Slot
              </label>
              <select
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                className="w-full px-3.5 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="DAILY">Daily Session (Full Day)</option>
                <option value="MORNING">Morning Session</option>
                <option value="AFTERNOON">Afternoon Session</option>
                <option value="PERIOD_1">Period 1</option>
                <option value="PERIOD_2">Period 2</option>
              </select>
            </div>
          </div>

          {/* Session Name Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Session Label (Optional)
            </label>
            <input
              type="text"
              value={sessionName}
              onChange={(e) => setSessionName(e.target.value)}
              placeholder="e.g. Regular Morning Attendance"
              className="w-full px-3.5 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Attendance Marking Mode Selection */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Choose Attendance Method
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setMode('MANUAL')}
                className={`p-4 rounded-xl border-2 text-left transition flex flex-col justify-between ${
                  mode === 'MANUAL'
                    ? 'border-blue-600 bg-blue-50/50 shadow-sm'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center">
                    <CheckSquare className="w-4 h-4" />
                  </div>
                  {mode === 'MANUAL' && <CheckCircle2 className="w-4 h-4 text-blue-600" />}
                </div>
                <div>
                  <h4 className="font-bold text-xs text-slate-900">Manual Attendance</h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Tap Present, Absent, or Leave on a roster list
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setMode('QR')}
                className={`p-4 rounded-xl border-2 text-left transition flex flex-col justify-between ${
                  mode === 'QR'
                    ? 'border-emerald-600 bg-emerald-50/50 shadow-sm'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
                    <QrCode className="w-4 h-4" />
                  </div>
                  {mode === 'QR' && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                </div>
                <div>
                  <h4 className="font-bold text-xs text-slate-900">QR Code Scanner</h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Scan student ID badges using device camera
                  </p>
                </div>
              </button>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={isLoading || classes.length === 0 || Boolean(holidayStatus?.isNonWorkingDay)}
              className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg shadow-md transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <span>{holidayStatus?.isNonWorkingDay ? 'Attendance Disabled on Holiday' : 'Proceed to Attendance Sheet'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
