import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import {
  CheckCircle,
  XCircle,
  Clock,
  Save,
  Send,
  Search,
  CheckCheck,
  AlertCircle,
  QrCode,
  ArrowLeft,
  WifiOff
} from 'lucide-react';
import { studentService } from '../services/studentService';
import { attendanceService } from '../services/attendanceService';
import { getLocalSessionRecords } from '../offline/offlineStorage';
import { useAuth } from '../hooks/useAuth';
import { useNetworkStatus } from '../hooks/useNetworkStatus';

export default function ManualAttendance() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isOnline } = useNetworkStatus();

  const state = location.state || {};
  const { classId, className, section, attendanceDate, period, session } = state;

  const [students, setStudents] = useState([]);
  const [attendanceMap, setAttendanceMap] = useState({}); // studentId -> { status: 'PRESENT'|'ABSENT'|'LEAVE', remarks: '' }
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successInfo, setSuccessInfo] = useState(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  useEffect(() => {
    if (!classId) {
      // Redirect back if opened without session state
      navigate('/attendance/session');
      return;
    }

    async function loadRoster() {
      setIsLoading(true);
      try {
        const studentList = await studentService.getStudentsByClass(classId);
        setStudents(studentList || []);

        const clientSessionId = session?.clientSessionId || `SESS-${classId}-${attendanceDate}-${period || 'DAILY'}`;
        let existingRecords = [];
        if (navigator.onLine && session?.id) {
          existingRecords = await attendanceService.getSessionRecords(session.id);
        }
        if (!existingRecords || existingRecords.length === 0) {
          existingRecords = await getLocalSessionRecords(clientSessionId);
        }

        const existingByStudent = {};
        (existingRecords || []).forEach((r) => {
          existingByStudent[r.studentId] = r;
        });

        const initialMap = {};
        (studentList || []).forEach((s) => {
          const prev = existingByStudent[s.id];
          initialMap[s.id] = {
            status: prev ? prev.status : 'PRESENT',
            markingMethod: prev ? prev.markingMethod : 'MANUAL',
            remarks: prev ? (prev.remarks || '') : '',
            clientOperationId: prev?.clientOperationId || null,
          };
        });
        setAttendanceMap(initialMap);
      } catch (err) {
        setErrorMessage(err.message || 'Failed to load students roster');
      } finally {
        setIsLoading(false);
      }
    }

    loadRoster();
  }, [classId]);

  const handleStatusChange = (studentId, status) => {
    setAttendanceMap((prev) => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        status,
        markingMethod: 'MANUAL',
      },
    }));
    setHasUnsavedChanges(true);
  };

  const markAllPresent = () => {
    const updated = {};
    students.forEach((s) => {
      updated[s.id] = {
        ...attendanceMap[s.id],
        status: 'PRESENT',
        markingMethod: 'MANUAL',
      };
    });
    setAttendanceMap(updated);
    setHasUnsavedChanges(true);
  };

  const handleSaveOrSubmit = async (isDraft = false) => {
    setIsSubmitting(true);
    setErrorMessage('');
    try {
      const items = Object.entries(attendanceMap).map(([sId, val]) => ({
        studentId: Number(sId),
        status: val.status,
        markingMethod: val.markingMethod || 'MANUAL',
        clientOperationId:
          val.clientOperationId ||
          (typeof crypto !== 'undefined' && crypto.randomUUID
            ? `REC-${classId}-${sId}-${crypto.randomUUID()}`
            : `REC-${classId}-${sId}-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`),
        remarks: val.remarks || '',
      }));

      const clientSessionId = session?.clientSessionId || `SESS-${classId}-${attendanceDate}-${period || 'DAILY'}`;

      const payload = {
        sessionId: session?.id || null,
        clientSessionId,
        classId: Number(classId),
        className,
        section,
        attendanceDate: attendanceDate || new Date().toISOString().split('T')[0],
        period: period || 'DAILY',
        sessionName: `${className} - ${section} Attendance`,
        items,
      };

      const result = isDraft
        ? await attendanceService.saveLocalDraft(payload)
        : await attendanceService.submitAttendance(payload);
      setHasUnsavedChanges(false);
      setSuccessInfo(result);
    } catch (err) {
      setErrorMessage(err.message || 'Failed to submit attendance');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Live Summary Calculation
  const totalStudents = students.length;
  const presentCount = Object.values(attendanceMap).filter((v) => v.status === 'PRESENT').length;
  const absentCount = Object.values(attendanceMap).filter((v) => v.status === 'ABSENT').length;
  const leaveCount = Object.values(attendanceMap).filter((v) => v.status === 'LEAVE').length;
  const attendancePercentage = totalStudents > 0 ? Math.round((presentCount / totalStudents) * 100) : 0;

  const filteredStudents = students.filter(
    (s) =>
      s.fullName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.admissionNumber?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.rollNumber?.includes(searchQuery)
  );

  return (
    <div className="space-y-5">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/attendance/session')}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
            title="Back to Session Setup"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h2 className="text-lg font-bold text-slate-900 leading-tight">
              {className} - Section {section} Manual Attendance
            </h2>
            <p className="text-xs text-slate-500">
              Date: <span className="font-semibold text-slate-700">{attendanceDate}</span> • Slot:{' '}
              <span className="font-semibold text-slate-700">{period}</span>
            </p>
          </div>
        </div>

        {/* Shortcut Action Buttons */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            onClick={markAllPresent}
            type="button"
            className="px-3 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            <span>Mark All Present</span>
          </button>

          <button
            onClick={() =>
              navigate('/attendance/qr', {
                state: { session, classId, className, section, attendanceDate, period },
              })
            }
            type="button"
            className="px-3 py-1.5 rounded-lg border border-blue-300 bg-blue-50 text-blue-800 hover:bg-blue-100 text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>Switch to QR</span>
          </button>
        </div>
      </div>

      {/* Class Level Live Attendance Summary Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm text-center">
        <div className="p-2 border-r border-slate-100">
          <div className="text-lg font-extrabold text-slate-900">{totalStudents}</div>
          <div className="text-[11px] text-slate-500 font-medium">Total Enrolled</div>
        </div>
        <div className="p-2 border-r border-slate-100">
          <div className="text-lg font-extrabold text-emerald-600">{presentCount}</div>
          <div className="text-[11px] text-slate-500 font-medium">Present</div>
        </div>
        <div className="p-2 border-r border-slate-100">
          <div className="text-lg font-extrabold text-red-600">{absentCount}</div>
          <div className="text-[11px] text-slate-500 font-medium">Absent</div>
        </div>
        <div className="p-2 border-r border-slate-100">
          <div className="text-lg font-extrabold text-amber-600">{leaveCount}</div>
          <div className="text-[11px] text-slate-500 font-medium">On Leave</div>
        </div>
        <div className="col-span-2 sm:col-span-1 p-2">
          <div className="text-lg font-extrabold text-blue-600">{attendancePercentage}%</div>
          <div className="text-[11px] text-slate-500 font-medium">Attendance %</div>
        </div>
      </div>

      {/* Success Notification Banner */}
      {successInfo && (
        <div
          className={`p-4 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
            successInfo.isOffline
              ? 'bg-amber-50 border-amber-300 text-amber-900'
              : 'bg-emerald-50 border-emerald-300 text-emerald-900'
          }`}
        >
          <div className="flex items-center gap-3">
            {successInfo.isOffline ? (
              <WifiOff className="w-5 h-5 text-amber-600 shrink-0" />
            ) : (
              <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
            )}
            <div>
              <h4 className="text-xs font-bold">
                {successInfo.isDraft
                  ? 'Draft Saved Locally on This Device (Not Yet Submitted)'
                  : successInfo.isOffline
                  ? 'Attendance Saved Locally in Device Storage (Offline Mode)'
                  : 'Attendance Confirmed by Central School Server'}
              </h4>
              <p className="text-[11px] mt-0.5">
                {successInfo.isDraft
                  ? 'Your draft is stored in IndexedDB. Click "Final Submit" when ready to finalize.'
                  : successInfo.isOffline
                  ? 'Records are preserved in IndexedDB and will automatically sync when internet reconnects.'
                  : `Successfully updated attendance for ${totalStudents} students.`}
              </p>
            </div>
          </div>
          <Link
            to={successInfo.isOffline ? '/sync' : '/reports'}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-300 shadow-sm shrink-0"
          >
            {successInfo.isOffline ? 'Check Sync Center' : 'View Daily Report'}
          </Link>
        </div>
      )}

      {errorMessage && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Student Filter & Search */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm flex items-center gap-2">
        <Search className="w-4 h-4 text-slate-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Filter students by name, admission no, or roll number..."
          className="w-full text-xs border-none focus:outline-none focus:ring-0 text-slate-800"
        />
      </div>

      {/* Student Attendance List */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="divide-y divide-slate-100">
          {isLoading ? (
            <div className="p-8 text-center text-slate-400 text-xs">Loading students roster...</div>
          ) : filteredStudents.length > 0 ? (
            filteredStudents.map((s) => {
              const currentStatus = attendanceMap[s.id]?.status || 'PRESENT';

              return (
                <div
                  key={s.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/80 transition"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 font-bold flex items-center justify-center text-xs shrink-0">
                      {s.rollNumber || '#'}
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-900">{s.fullName}</h4>
                      <p className="text-[11px] text-slate-500 font-mono">
                        Adm: {s.admissionNumber} {s.gender ? `• ${s.gender}` : ''}
                      </p>
                    </div>
                  </div>

                  {/* Status Toggle Controls (Touch Friendly Buttons) */}
                  <div className="flex items-center gap-1.5 self-end sm:self-auto">
                    <button
                      type="button"
                      onClick={() => handleStatusChange(s.id, 'PRESENT')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 ${
                        currentStatus === 'PRESENT'
                          ? 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-300'
                          : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                      }`}
                    >
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>Present</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleStatusChange(s.id, 'ABSENT')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 ${
                        currentStatus === 'ABSENT'
                          ? 'bg-red-600 text-white shadow-sm ring-2 ring-red-300'
                          : 'bg-red-50 text-red-800 hover:bg-red-100'
                      }`}
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Absent</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleStatusChange(s.id, 'LEAVE')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 ${
                        currentStatus === 'LEAVE'
                          ? 'bg-amber-600 text-white shadow-sm ring-2 ring-amber-300'
                          : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>Leave</span>
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="p-8 text-center text-slate-400 text-xs">
              No students match your search filter.
            </div>
          )}
        </div>
      </div>

      {/* Floating Bottom Bar for Submission */}
      <div className="sticky bottom-4 bg-white/95 backdrop-blur-md p-4 rounded-xl border border-slate-200 shadow-xl flex items-center justify-between no-print">
        <div className="text-xs text-slate-600">
          {hasUnsavedChanges ? (
            <span className="text-amber-600 font-semibold flex items-center gap-1">
              ⚠️ Unsaved changes in roster
            </span>
          ) : (
            <span className="text-slate-500">Ready to save or submit</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleSaveOrSubmit(true)}
            disabled={isSubmitting || totalStudents === 0}
            className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>Save Draft Locally</span>
          </button>

          <button
            type="button"
            onClick={() => handleSaveOrSubmit(false)}
            disabled={isSubmitting || totalStudents === 0}
            className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-md transition disabled:opacity-50"
          >
            {isSubmitting ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <Send className="w-4 h-4" />
            )}
            <span>{isOnline ? 'Final Submit' : 'Save Offline (IndexedDB)'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
