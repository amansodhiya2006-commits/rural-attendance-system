import React, { useState, useEffect } from 'react';
import {
  Edit3,
  Check,
  AlertCircle,
  History,
  X,
  Clock,
  CheckCircle2,
  XCircle
} from 'lucide-react';
import { classService } from '../services/classService';
import { reportService } from '../services/reportService';
import { attendanceService } from '../services/attendanceService';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import StatusBadge from '../components/common/StatusBadge';

const PERIOD_LABELS = {
  DAILY: 'Daily Session (Full Day)',
  MORNING: 'Morning Session',
  AFTERNOON: 'Afternoon Session',
  PERIOD_1: 'Period 1',
  PERIOD_2: 'Period 2',
};

const STANDARD_PERIODS = ['DAILY', 'MORNING', 'AFTERNOON', 'PERIOD_1', 'PERIOD_2'];

export default function AttendanceCorrection() {
  const { user, isAdmin } = useAuth();
  const toast = useToast();
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedDate, setSelectedDate] = useState(
    () => new Date().toLocaleDateString('en-CA')
  );
  const [selectedPeriod, setSelectedPeriod] = useState('');
  const todayStr = new Date().toLocaleDateString('en-CA');
  const isPastDateForTeacher = !isAdmin && selectedDate < todayStr;
  const [correctionRequests, setCorrectionRequests] = useState([]);
  const [reviewingReqId, setReviewingReqId] = useState(null);

  const [dailyReport, setDailyReport] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Correction Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [newStatus, setNewStatus] = useState('PRESENT');
  const [changeReason, setChangeReason] = useState('');
  const [modalError, setModalError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Audit Log Modal State
  const [auditLogs, setAuditLogs] = useState([]);
  const [showAuditLogs, setShowAuditLogs] = useState(false);
  const [loadingAudit, setLoadingAudit] = useState(false);

  useEffect(() => {
    async function initClasses() {
      try {
        const cls = await classService.getAssignedClasses();
        setClasses(cls || []);
        if (cls && cls.length > 0) {
          setSelectedClassId(cls[0].id);
        }
      } catch (err) {
        console.warn('Error loading classes:', err);
      }
    }
    initClasses();
    loadCorrectionRequests();
  }, []);

  const loadCorrectionRequests = async () => {
    if (!navigator.onLine) return;
    try {
      const list = await attendanceService.getCorrectionRequests();
      setCorrectionRequests(list || []);
    } catch {
      // ignore if offline
    }
  };

  const handleReviewRequest = async (reqId, approved) => {
    setReviewingReqId(reqId);
    setErrorMessage('');
    try {
      await attendanceService.reviewCorrectionRequest(
        reqId,
        approved,
        approved ? 'Approved by Principal' : 'Rejected by Principal'
      );
      toast.success(approved ? 'Past-date correction approved and applied.' : 'Correction request rejected.');
      await Promise.all([loadCorrectionRequests(), fetchRecords()]);
    } catch (err) {
      setErrorMessage(err.message || 'Failed to review correction request');
    } finally {
      setReviewingReqId(null);
    }
  };

  const fetchRecords = async (periodOverride = selectedPeriod) => {
    if (!selectedClassId) return;
    setIsLoading(true);
    setErrorMessage('');
    try {
      const data = await reportService.getDailyReport(selectedClassId, selectedDate, periodOverride);
      setDailyReport(data);
    } catch (err) {
      setErrorMessage(err.message || 'Failed to load attendance records for selected date');
      setDailyReport(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchRecords(selectedPeriod);
  }, [selectedClassId, selectedDate, selectedPeriod]);

  const openCorrectionModal = (record) => {
    setSelectedRecord(record);
    setNewStatus(record.status === 'PRESENT' ? 'ABSENT' : 'PRESENT');
    setChangeReason('');
    setModalError('');
    setIsModalOpen(true);
    setErrorMessage('');
  };

  const handleOpenAuditLogs = async () => {
    if (!dailyReport?.sessionId) {
      setErrorMessage('No recorded session exists for this date to inspect audit logs.');
      return;
    }
    setShowAuditLogs(true);
    setLoadingAudit(true);
    try {
      const logs = await attendanceService.getSessionAuditLogs(dailyReport.sessionId);
      setAuditLogs(logs || []);
    } catch (err) {
      setErrorMessage(err.message || 'Failed to load audit logs');
    } finally {
      setLoadingAudit(false);
    }
  };

  const handleApplyCorrection = async (e) => {
    e.preventDefault();
    setModalError('');
    if (!changeReason.trim() || changeReason.trim().length < 3) {
      setModalError('Please provide a clear reason (at least 3 characters) for this correction.');
      return;
    }
    if (!selectedRecord?.recordId && !selectedRecord?.clientOperationId) {
      setModalError('No attendance record exists yet for this student. Take attendance first.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');
    try {
      if (isPastDateForTeacher) {
        if (!selectedRecord.recordId) {
          setModalError('Record must be synced to server before requesting a past-date correction.');
          setIsSubmitting(false);
          return;
        }
        await attendanceService.submitCorrectionRequest(
          selectedRecord.recordId,
          newStatus,
          changeReason.trim()
        );
        toast.success(`Past-date correction request sent to Principal for ${selectedRecord.fullName}.`);
        setSuccessMessage(`Past-date correction request submitted to Principal for approval.`);
        setIsModalOpen(false);
        await loadCorrectionRequests();
        setTimeout(() => setSuccessMessage(''), 4000);
      } else {
        const res = await attendanceService.correctAttendance(
          selectedRecord.recordId,
          newStatus,
          changeReason.trim(),
          `CORR-${Date.now()}`,
          user,
          selectedRecord
        );

        setSuccessMessage(
          res?.isOffline
            ? `Correction for ${selectedRecord.fullName} saved locally (offline). Queued for sync.`
            : `Attendance for ${selectedRecord.fullName} corrected from ${selectedRecord.status} to ${newStatus}. Audit trail updated.`
        );
        setIsModalOpen(false);
        await fetchRecords();
        setTimeout(() => setSuccessMessage(''), 4000);
      }
    } catch (err) {
      setModalError(err.message || 'Failed to apply attendance correction');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Attendance Correction & Audit</h2>
          <p className="text-xs text-slate-500 mt-1">
            Make verified corrections to submitted attendance sessions with documented change reasons
          </p>
        </div>

        <button
          onClick={handleOpenAuditLogs}
          disabled={!dailyReport?.sessionId}
          className="px-4 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 rounded-lg text-xs font-semibold shadow-sm flex items-center gap-1.5 disabled:opacity-50 self-start sm:self-auto"
        >
          <History className="w-4 h-4 text-blue-600" />
          <span>View Session Audit History</span>
        </button>
      </div>

      {/* Filter Selector */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center gap-4 text-xs">
        <div className="w-full sm:w-auto flex-1">
          <label className="block text-slate-500 font-semibold mb-1">Select Class</label>
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 font-bold text-slate-800"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.className} - Section {c.section}
              </option>
            ))}
          </select>
        </div>

        <div className="w-full sm:w-auto flex-1">
          <label className="block text-slate-500 font-semibold mb-1">Session Date</label>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 font-semibold text-slate-800"
          />
        </div>

        <div className="w-full sm:w-auto flex-1">
          <label className="block text-slate-500 font-semibold mb-1">Period / Session Slot</label>
          <select
            value={selectedPeriod}
            onChange={(e) => setSelectedPeriod(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 font-bold text-slate-800"
          >
            <option value="">
              Auto (First Recorded{dailyReport?.period ? `: ${PERIOD_LABELS[dailyReport.period] || dailyReport.period}` : ''})
            </option>
            {Array.from(
              new Set([
                ...STANDARD_PERIODS,
                ...(dailyReport?.availableSessions || []).map((s) => s.period).filter(Boolean),
              ])
            ).map((p) => {
              const recorded = (dailyReport?.availableSessions || []).find((s) => s.period === p);
              const label = PERIOD_LABELS[p] || p;
              return (
                <option key={p} value={p}>
                  {label}{recorded ? ' ✓ (Recorded)' : ''}
                </option>
              );
            })}
          </select>
        </div>

        <div className="self-end pt-2 sm:pt-0">
          <button
            onClick={() => fetchRecords(selectedPeriod)}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white font-semibold rounded-lg shadow-sm"
          >
            Refresh
          </button>
        </div>
      </div>

      {/* Quick Session Switcher when sessions exist on this date */}
      {dailyReport?.availableSessions && dailyReport.availableSessions.length > 0 && (
        <div className="bg-blue-50/70 border border-blue-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-blue-900">
            Recorded sessions on {selectedDate}:
          </span>
          {dailyReport.availableSessions.map((sess) => {
            const isActive = Number(dailyReport.sessionId) === Number(sess.sessionId);
            return (
              <button
                key={sess.sessionId}
                type="button"
                onClick={() => setSelectedPeriod(sess.period)}
                className={`px-3 py-1 rounded-lg font-semibold border transition ${
                  isActive
                    ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                    : 'bg-white text-blue-800 border-blue-200 hover:bg-blue-100'
                }`}
              >
                {PERIOD_LABELS[sess.period] || sess.period}
                {sess.sessionName ? ` — ${sess.sessionName}` : ''}
              </button>
            );
          })}
        </div>
      )}

      {/* Messages */}
      {successMessage && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Records Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-800">
              Attendance Roster for {selectedDate}
            </span>
            {dailyReport?.period && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-100 text-blue-800 border border-blue-200">
                {PERIOD_LABELS[dailyReport.period] || dailyReport.period}
                {dailyReport.sessionId ? ` (#${dailyReport.sessionId})` : ' (No session recorded)'}
              </span>
            )}
          </div>
          {dailyReport && (
            <span className="text-xs font-semibold text-slate-600">
              Present: {dailyReport.presentCount} • Absent: {dailyReport.absentCount} • Leave: {dailyReport.leaveCount}
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/50 text-slate-600 uppercase text-[11px] font-semibold border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Sch. No</th>
                <th className="px-5 py-3">Student Name</th>
                <th className="px-5 py-3">Roll No</th>
                <th className="px-5 py-3">Recorded Status</th>
                <th className="px-5 py-3">Marking Method</th>
                <th className="px-5 py-3">Remarks / Reason</th>
                <th className="px-5 py-3 text-right">Correct</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-slate-400">
                    Loading records...
                  </td>
                </tr>
              ) : dailyReport?.records && dailyReport.records.length > 0 ? (
                dailyReport.records.map((r) => (
                  <tr key={r.studentId} className="hover:bg-slate-50 transition">
                    <td className="px-5 py-3 font-mono font-semibold">{r.admissionNumber}</td>
                    <td className="px-5 py-3 font-bold text-slate-900">{r.fullName}</td>
                    <td className="px-5 py-3">{r.rollNumber || '-'}</td>
                    <td className="px-5 py-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="px-5 py-3 text-slate-500 font-mono text-[11px]">
                      {r.markingMethod || 'MANUAL'}
                    </td>
                    <td className="px-5 py-3 text-slate-500 italic">{r.remarks || '-'}</td>
                    <td className="px-5 py-3 text-right">
                      <button
                        onClick={() => openCorrectionModal(r)}
                        disabled={!r.recordId && !r.clientOperationId}
                        title={
                          !r.recordId && !r.clientOperationId
                            ? 'Record attendance in Take Attendance first'
                            : 'Correct student attendance'
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 rounded font-semibold text-[11px] transition disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Correct</span>
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-slate-400">
                    No attendance records found for this date.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Past-Date Correction Approval Queue */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-600" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {isAdmin ? 'Teacher Past-Date Correction Requests (Principal Approval)' : 'My Past-Date Correction Requests'}
            </h3>
          </div>
          <span className="text-xs font-semibold text-slate-500">
            {correctionRequests.filter((c) => c.status === 'PENDING').length} Pending
          </span>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {correctionRequests.length === 0 ? (
            <div className="px-5 py-6 text-center text-xs text-slate-400">
              No past-date correction requests recorded yet.
            </div>
          ) : (
            correctionRequests.map((req) => (
              <div key={req.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900 dark:text-slate-100">{req.studentName}</span>
                    <span className="font-mono text-[11px] text-slate-500">({req.admissionNumber})</span>
                    <span className="text-blue-700 font-semibold">{req.className} - {req.section}</span>
                    <span className="font-mono text-[11px] bg-slate-100 px-2 py-0.5 rounded">{req.sessionDate}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        req.status === 'APPROVED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : req.status === 'REJECTED'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {req.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1">
                    Change: <span className="font-semibold text-red-600">{req.requestedFromStatus}</span> →{' '}
                    <span className="font-semibold text-emerald-600">{req.requestedToStatus}</span> • Reason: &ldquo;{req.changeReason}&rdquo;
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    Requested by {req.requestedByName}{req.reviewedByName ? ` • Reviewed by ${req.reviewedByName}` : ''}
                  </p>
                </div>

                {isAdmin && req.status === 'PENDING' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={reviewingReqId === req.id}
                      onClick={() => handleReviewRequest(req.id, true)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Approve</span>
                    </button>
                    <button
                      type="button"
                      disabled={reviewingReqId === req.id}
                      onClick={() => handleReviewRequest(req.id, false)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Attendance Correction Modal */}
      {isModalOpen && selectedRecord && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 border border-slate-200">
            <h3 className="text-base font-bold text-slate-900 mb-1">
              Correct Attendance Record
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Student: <span className="font-bold text-slate-800">{selectedRecord.fullName}</span> (Sch:{' '}
              {selectedRecord.admissionNumber})
              {dailyReport?.period && (
                <>
                  {' '}• Slot:{' '}
                  <span className="font-semibold text-blue-700">
                    {PERIOD_LABELS[dailyReport.period] || dailyReport.period}
                  </span>
                </>
              )}
            </p>

            {isPastDateForTeacher && (
              <div className="mb-3 p-2.5 bg-amber-50 border border-amber-300 text-amber-900 text-xs rounded-lg">
                Teachers can directly edit today&apos;s attendance only. Submitting this past-date change sends an approval request to the Principal.
              </div>
            )}

            {modalError && (
              <div className="mb-3 p-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleApplyCorrection} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Current Status</label>
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 font-bold">
                  {selectedRecord.status}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">New Corrected Status</label>
                <div className="grid grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => setNewStatus('PRESENT')}
                    className={`py-2 rounded-lg font-bold border transition ${
                      newStatus === 'PRESENT'
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow'
                        : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    }`}
                  >
                    Present
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewStatus('ABSENT')}
                    className={`py-2 rounded-lg font-bold border transition ${
                      newStatus === 'ABSENT'
                        ? 'bg-red-600 text-white border-red-600 shadow'
                        : 'bg-red-50 text-red-800 border-red-200'
                    }`}
                  >
                    Absent
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewStatus('LEAVE')}
                    className={`py-2 rounded-lg font-bold border transition ${
                      newStatus === 'LEAVE'
                        ? 'bg-amber-600 text-white border-amber-600 shadow'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    Leave
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewStatus('LATE')}
                    className={`py-2 rounded-lg font-bold border transition ${
                      newStatus === 'LATE'
                        ? 'bg-purple-600 text-white border-purple-600 shadow'
                        : 'bg-purple-50 text-purple-800 border-purple-200'
                    }`}
                  >
                    Late
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Reason for Correction (Required for Audit Trail)
                </label>
                <textarea
                  value={changeReason}
                  onChange={(e) => setChangeReason(e.target.value)}
                  placeholder="e.g., Student arrived late with doctor slip; Mark correction requested by parent..."
                  rows={3}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  required
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold shadow-sm transition disabled:opacity-50"
                >
                  {isSubmitting
                    ? 'Saving...'
                    : isPastDateForTeacher
                    ? 'Request Principal Approval'
                    : 'Confirm & Record Audit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Session Audit Trail Modal */}
      {showAuditLogs && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full p-6 border border-slate-200 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between mb-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">Session Correction Audit Trail</h3>
                <p className="text-xs text-slate-500">
                  {dailyReport?.className} - {dailyReport?.section} ({selectedDate})
                </p>
              </div>
              <button
                onClick={() => setShowAuditLogs(false)}
                className="p-1 rounded text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto">
              {loadingAudit ? (
                <div className="py-10 text-center text-xs text-slate-400">Loading audit trail...</div>
              ) : auditLogs.length > 0 ? (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-semibold border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2">Student</th>
                      <th className="px-3 py-2">Change</th>
                      <th className="px-3 py-2">Reason</th>
                      <th className="px-3 py-2">Changed By</th>
                      <th className="px-3 py-2">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {auditLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="px-3 py-2.5 font-semibold text-slate-900">
                          {log.studentName}
                          <div className="text-[10px] text-slate-400 font-mono">{log.admissionNumber}</div>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px]">
                          <span className="text-red-600">{log.previousStatus}</span>
                          {' → '}
                          <span className="text-emerald-600 font-bold">{log.newStatus}</span>
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">{log.changeReason}</td>
                        <td className="px-3 py-2.5 text-slate-700">{log.changedByName}</td>
                        <td className="px-3 py-2.5 text-slate-500 font-mono text-[10px]">
                          {new Date(log.changeTimestamp).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="py-10 text-center text-xs text-slate-400">
                  No corrections have been recorded for this session.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
