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
  WifiOff,
  Upload,
  FileSpreadsheet,
  X
} from 'lucide-react';
import { studentService } from '../services/studentService';
import { attendanceService } from '../services/attendanceService';
import { holidayService } from '../services/holidayService';
import { leaveService } from '../services/leaveService';
import { getLocalSessionRecords } from '../offline/offlineStorage';
import { parseCsvText, getCsvField } from '../utils/csvParser';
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
  const [leaveByStudent, setLeaveByStudent] = useState({});
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [holidayStatus, setHolidayStatus] = useState(null);
  const [successInfo, setSuccessInfo] = useState(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // CSV Upload Modal state
  const [isCsvModalOpen, setIsCsvModalOpen] = useState(false);
  const [csvPreview, setCsvPreview] = useState(null);
  const [csvError, setCsvError] = useState('');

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

        const targetDate = attendanceDate || new Date().toLocaleDateString('en-CA');
        let classLeaves = [];
        if (navigator.onLine) {
          try {
            classLeaves = await leaveService.getLeavesForClassOnDate(classId, targetDate);
          } catch (leaveErr) {
            console.warn('Could not load leave applications for class:', leaveErr);
          }
        }
        const leaveMap = {};
        (classLeaves || []).forEach((lv) => {
          const existing = leaveMap[lv.studentId];
          if (!existing || lv.status === 'APPROVED') {
            leaveMap[lv.studentId] = lv;
          }
        });
        setLeaveByStudent(leaveMap);

        const clientSessionId = session?.clientSessionId || `SESS-${classId}-${targetDate}-${period || 'DAILY'}`;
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
          const lv = leaveMap[s.id];
          let defaultStatus = 'PRESENT';
          let defaultRemarks = '';
          if (lv) {
            if (lv.status === 'APPROVED') {
              defaultStatus = 'LEAVE';
              defaultRemarks = `Approved Leave (${lv.startDate} to ${lv.endDate})`;
            } else if (lv.status === 'PENDING') {
              defaultStatus = 'ABSENT';
              defaultRemarks = 'Pending Principal leave approval (default Absent)';
            } else if (lv.status === 'REJECTED') {
              defaultStatus = 'ABSENT';
              defaultRemarks = 'Leave rejected (Absent)';
            }
          }
          initialMap[s.id] = {
            status: prev ? prev.status : defaultStatus,
            markingMethod: prev ? prev.markingMethod : 'MANUAL',
            remarks: prev ? (prev.remarks || '') : defaultRemarks,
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
    holidayService
      .checkDateStatus(attendanceDate)
      .then((res) => setHolidayStatus(res || null))
      .catch(() => {});
  }, [classId, attendanceDate]);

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
        attendanceDate: attendanceDate || new Date().toLocaleDateString('en-CA'),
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
  const lateCount = Object.values(attendanceMap).filter((v) => v.status === 'LATE').length;
  const attendancePercentage = totalStudents > 0 ? Math.round(((presentCount + lateCount) / totalStudents) * 100) : 0;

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
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            onClick={() => {
              setCsvError('');
              setCsvPreview(null);
              setIsCsvModalOpen(true);
            }}
            type="button"
            className="px-3 py-1.5 rounded-lg border border-indigo-300 bg-indigo-50 text-indigo-800 hover:bg-indigo-100 text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload CSV</span>
          </button>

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
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm text-center">
        <div className="p-2 border-r border-slate-100 dark:border-slate-800">
          <div className="text-lg font-extrabold text-slate-900 dark:text-slate-100">{totalStudents}</div>
          <div className="text-[11px] text-slate-500 font-medium">Total Enrolled</div>
        </div>
        <div className="p-2 border-r border-slate-100 dark:border-slate-800">
          <div className="text-lg font-extrabold text-emerald-600">{presentCount}</div>
          <div className="text-[11px] text-slate-500 font-medium">Present</div>
        </div>
        <div className="p-2 border-r border-slate-100 dark:border-slate-800">
          <div className="text-lg font-extrabold text-red-600">{absentCount}</div>
          <div className="text-[11px] text-slate-500 font-medium">Absent</div>
        </div>
        <div className="p-2 border-r border-slate-100 dark:border-slate-800">
          <div className="text-lg font-extrabold text-amber-600">{leaveCount}</div>
          <div className="text-[11px] text-slate-500 font-medium">On Leave</div>
        </div>
        <div className="p-2 border-r border-slate-100 dark:border-slate-800">
          <div className="text-lg font-extrabold text-purple-600">{lateCount}</div>
          <div className="text-[11px] text-slate-500 font-medium">Late</div>
        </div>
        <div className="col-span-2 sm:col-span-1 p-2">
          <div className="text-lg font-extrabold text-blue-600">{attendancePercentage}%</div>
          <div className="text-[11px] text-slate-500 font-medium">Attendance %</div>
        </div>
      </div>

      {holidayStatus?.isNonWorkingDay && (
        <div className="p-3 bg-purple-50 border border-purple-300 text-purple-900 text-xs rounded-lg flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-purple-600 shrink-0" />
          <span>
            Holiday / Weekly Off ({holidayStatus.title || holidayStatus.reason}): Submissions are disabled for this date.
          </span>
        </div>
      )}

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
          placeholder="Filter students by name, scholar no, or roll number..."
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
                        Sch: {s.admissionNumber} {s.gender ? `• ${s.gender}` : ''}
                      </p>
                      {leaveByStudent[s.id] && (
                        <span
                          className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            leaveByStudent[s.id].status === 'APPROVED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : leaveByStudent[s.id].status === 'PENDING'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {leaveByStudent[s.id].status === 'APPROVED'
                            ? `Approved Leave (${leaveByStudent[s.id].startDate} to ${leaveByStudent[s.id].endDate})`
                            : leaveByStudent[s.id].status === 'PENDING'
                            ? 'Leave Pending Principal Approval (Default: Absent)'
                            : 'Leave Rejected (Marked Absent)'}
                        </span>
                      )}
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

                    <button
                      type="button"
                      onClick={() => handleStatusChange(s.id, 'LATE')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 ${
                        currentStatus === 'LATE'
                          ? 'bg-purple-600 text-white shadow-sm ring-2 ring-purple-300'
                          : 'bg-purple-50 text-purple-800 hover:bg-purple-100'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>Late</span>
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
            disabled={isSubmitting || totalStudents === 0 || Boolean(holidayStatus?.isNonWorkingDay)}
            className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>Save Draft Locally</span>
          </button>

          <button
            type="button"
            onClick={() => handleSaveOrSubmit(false)}
            disabled={isSubmitting || totalStudents === 0 || Boolean(holidayStatus?.isNonWorkingDay)}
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

      {/* Attendance CSV Upload Modal */}
      {isCsvModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-indigo-600" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Upload Attendance CSV Data</h3>
                  <p className="text-[11px] text-slate-500">
                    Supports columns: scholarNumber (or admissionNumber), studentName, rollNumber, status (PRESENT / ABSENT / LEAVE), remarks
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCsvModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto text-xs flex-1">
              {csvError && (
                <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 rounded-lg flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{csvError}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold cursor-pointer inline-flex items-center gap-2">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Choose CSV File</span>
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setCsvError('');
                      const reader = new FileReader();
                      reader.onload = () => {
                        const { headers, rows } = parseCsvText(String(reader.result || ''));
                        if (rows.length === 0) {
                          setCsvError('The CSV file is empty or contains no data rows.');
                          setCsvPreview(null);
                          return;
                        }
                        const normalizedStudents = students.map((st) => ({
                          ...st,
                          _adm: (st.admissionNumber || '').trim().toLowerCase(),
                          _name: (st.fullName || '').trim().toLowerCase(),
                          _roll: (st.rollNumber || '').trim().toLowerCase(),
                        }));

                        const enrichedRows = rows.map((row) => {
                          const adm = getCsvField(row, ['scholarNumber', 'scholar_number', 'scholarNo', 'scholar_no', 'admissionNumber', 'admission_number', 'admNo', 'adm_no']);
                          const name = getCsvField(row, ['studentName', 'fullName', 'full_name', 'name']);
                          const roll = getCsvField(row, ['rollNumber', 'roll_number', 'roll']);
                          const rawStatus = getCsvField(row, ['status', 'attendanceStatus', 'attendance']).toUpperCase();
                          const remarks = getCsvField(row, ['remarks', 'remark', 'note']);

                          let normalizedStatus = rawStatus;
                          if (rawStatus === 'P') normalizedStatus = 'PRESENT';
                          else if (rawStatus === 'A') normalizedStatus = 'ABSENT';
                          else if (rawStatus === 'L') normalizedStatus = 'LEAVE';

                          const validStatus = ['PRESENT', 'ABSENT', 'LEAVE'].includes(normalizedStatus);
                          const matchedStudent = normalizedStudents.find(
                            (st) =>
                              (adm && st._adm === adm.toLowerCase()) ||
                              (name && st._name === name.toLowerCase()) ||
                              (roll && st._roll === roll.toLowerCase())
                          );

                          return {
                            raw: row,
                            matchedStudent,
                            normalizedStatus: validStatus ? normalizedStatus : '',
                            remarks,
                            isApplicable: Boolean(matchedStudent && validStatus),
                          };
                        });

                        setCsvPreview({
                          fileName: file.name,
                          headers,
                          rows: enrichedRows,
                        });
                      };
                      reader.readAsText(file);
                    }}
                  />
                </label>

                <button
                  type="button"
                  onClick={() => {
                    const sampleLines = [
                      'scholarNumber,studentName,rollNumber,status,remarks',
                      ...students.map((st, idx) => `${st.admissionNumber},"${st.fullName}",${st.rollNumber || idx + 1},PRESENT,`),
                    ].join('\n');
                    const blob = new Blob([sampleLines], { type: 'text/csv;charset=utf-8;' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `attendance_template_${className || 'class'}.csv`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold"
                >
                  Download Class CSV Template
                </button>
              </div>

              {csvPreview && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-50 rounded-lg border border-slate-200">
                    <span>
                      File: <strong>{csvPreview.fileName}</strong> • Total Rows: <strong>{csvPreview.rows.length}</strong>
                    </span>
                    <span>
                      Matched Ready: <strong className="text-emerald-700">{csvPreview.rows.filter((r) => r.isApplicable).length}</strong> / {csvPreview.rows.length}
                    </span>
                  </div>

                  <div className="border border-slate-200 rounded-xl overflow-x-auto max-h-[45vh]">
                    <table className="w-full text-left text-[11px]">
                      <thead className="bg-slate-100 text-slate-700 uppercase sticky top-0">
                        <tr>
                          <th className="px-3 py-2">#</th>
                          {csvPreview.headers.map((h) => (
                            <th key={h} className="px-3 py-2">{h}</th>
                          ))}
                          <th className="px-3 py-2">Roster Match</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {csvPreview.rows.map((entry, idx) => (
                          <tr key={idx} className={entry.isApplicable ? 'bg-white' : 'bg-amber-50/60'}>
                            <td className="px-3 py-2 text-slate-400">{idx + 1}</td>
                            {csvPreview.headers.map((h) => (
                              <td key={h} className="px-3 py-2 text-slate-800">{entry.raw[h] || '-'}</td>
                            ))}
                            <td className="px-3 py-2 font-semibold">
                              {entry.isApplicable ? (
                                <span className="text-emerald-700">
                                  ✓ {entry.matchedStudent.fullName} ({entry.normalizedStatus})
                                </span>
                              ) : (
                                <span className="text-amber-700">
                                  {!entry.matchedStudent ? 'Student not in class' : 'Invalid status'}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50 flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setIsCsvModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!csvPreview || csvPreview.rows.filter((r) => r.isApplicable).length === 0}
                onClick={() => {
                  const nextMap = { ...attendanceMap };
                  let applied = 0;
                  csvPreview.rows.forEach((entry) => {
                    if (entry.isApplicable) {
                      nextMap[entry.matchedStudent.id] = {
                        ...nextMap[entry.matchedStudent.id],
                        status: entry.normalizedStatus,
                        markingMethod: 'MANUAL',
                        remarks: entry.remarks || nextMap[entry.matchedStudent.id]?.remarks || 'Imported via CSV',
                      };
                      applied++;
                    }
                  });
                  setAttendanceMap(nextMap);
                  setHasUnsavedChanges(true);
                  setIsCsvModalOpen(false);
                  setErrorMessage('');
                  alert(`Applied CSV attendance for ${applied} student(s). Review and click Final Submit.`);
                }}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold disabled:opacity-50"
              >
                Apply CSV Data to Attendance Sheet
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
