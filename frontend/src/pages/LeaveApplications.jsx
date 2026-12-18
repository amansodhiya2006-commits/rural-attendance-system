import React, { useEffect, useState } from 'react';
import {
  CalendarDays,
  FileUp,
  CheckCircle2,
  XCircle,
  Clock,
  Eye,
  AlertCircle,
  Send,
  Paperclip,
  Download,
  X
} from 'lucide-react';
import { leaveService } from '../services/leaveService';
import { classService } from '../services/classService';
import { studentService } from '../services/studentService';
import { useAuth } from '../hooks/useAuth';
import { useNetworkStatus } from '../hooks/useNetworkStatus';

export default function LeaveApplications() {
  const { isAdmin } = useAuth();
  const { isOnline } = useNetworkStatus();

  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [students, setStudents] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [startDate, setStartDate] = useState(() => new Date().toLocaleDateString('en-CA'));
  const [endDate, setEndDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toLocaleDateString('en-CA');
  });
  const [reason, setReason] = useState('');
  const [attachmentFile, setAttachmentFile] = useState(null);

  const [leaves, setLeaves] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Attachment preview modal
  const [previewAttachment, setPreviewAttachment] = useState(null);
  const [loadingAttachment, setLoadingAttachment] = useState(false);

  const loadInitialData = async () => {
    setIsLoading(true);
    setErrorMsg('');
    try {
      const cls = await classService.getAssignedClasses();
      setClasses(cls || []);
      if (cls && cls.length > 0 && !selectedClassId) {
        setSelectedClassId(String(cls[0].id));
      }
      if (isOnline) {
        const filter = statusFilter === 'ALL' ? null : statusFilter;
        const leaveList = await leaveService.getLeaves(filter);
        setLeaves(leaveList || []);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load leave applications');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadInitialData();
  }, [statusFilter, isOnline]);

  useEffect(() => {
    if (!selectedClassId) {
      setStudents([]);
      setSelectedStudentId('');
      return;
    }
    let active = true;
    (async () => {
      try {
        const list = await studentService.getStudentsByClass(selectedClassId);
        if (!active) return;
        const activeStudents = (list || []).filter((s) => s.isActive !== false);
        setStudents(activeStudents);
        setSelectedStudentId(activeStudents.length > 0 ? String(activeStudents[0].id) : '');
      } catch (err) {
        console.warn('Error loading students for leave form:', err);
      }
    })();
    return () => {
      active = false;
    };
  }, [selectedClassId]);

  const computeTotalDays = () => {
    if (!startDate || !endDate) return 0;
    const s = new Date(startDate);
    const e = new Date(endDate);
    if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return 0;
    return Math.round((e - s) / (1000 * 60 * 60 * 24)) + 1;
  };

  const handleFileChange = (e) => {
    setErrorMsg('');
    const file = e.target.files?.[0];
    if (!file) {
      setAttachmentFile(null);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Attachment file must be 5 MB or smaller.');
      e.target.value = '';
      setAttachmentFile(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      const base64 = commaIdx >= 0 ? result.slice(commaIdx + 1) : result;
      setAttachmentFile({
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        base64,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitLeave = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!isOnline) {
      setErrorMsg('Leave application submission requires an active internet connection so it reaches the Principal dashboard.');
      return;
    }
    if (!selectedStudentId) {
      setErrorMsg('Please select a student.');
      return;
    }
    if (!startDate || !endDate || endDate < startDate) {
      setErrorMsg('End date must be on or after start date.');
      return;
    }
    if (!reason.trim()) {
      setErrorMsg('Please enter the leave reason or teacher remarks.');
      return;
    }

    setIsSubmitting(true);
    try {
      await leaveService.submitLeave({
        studentId: Number(selectedStudentId),
        startDate,
        endDate,
        reason: reason.trim(),
        attachmentName: attachmentFile?.name || null,
        attachmentMimeType: attachmentFile?.mimeType || null,
        attachmentBase64: attachmentFile?.base64 || null,
      });
      setReason('');
      setAttachmentFile(null);
      setSuccessMsg(
        'Leave application submitted to the Principal dashboard for approval. Attendance remains Absent by default until Principal approves.'
      );
      await loadInitialData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to submit leave application');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReview = async (leaveId, approved) => {
    const remarks = window.prompt(
      approved ? 'Optional approval note for teacher:' : 'Optional reason for rejecting leave:',
      approved ? 'Approved by Principal' : 'Leave not approved; attendance remains Absent'
    );
    if (remarks === null) return;
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await leaveService.reviewLeave(leaveId, approved, remarks);
      setSuccessMsg(
        approved
          ? 'Leave approved. Attendance records across the leave period can now reflect Leave.'
          : 'Leave rejected. Attendance remains Absent by default for those dates.'
      );
      await loadInitialData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update leave status');
    }
  };

  const handleViewAttachment = async (leave) => {
    setLoadingAttachment(true);
    setErrorMsg('');
    try {
      const data = await leaveService.getLeaveAttachment(leave.id);
      setPreviewAttachment({
        ...data,
        studentName: leave.studentName,
      });
    } catch (err) {
      setErrorMsg(err.message || 'Unable to load attachment');
    } finally {
      setLoadingAttachment(false);
    }
  };

  const totalDays = computeTotalDays();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Student Leave Applications</h2>
          <p className="text-xs text-slate-500 mt-1">
            Submit multi-day student leave applications (e.g., 8–10 days) with document upload and remarks for Principal approval.
          </p>
        </div>
      </div>

      {/* Info Banner */}
      <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-900 flex items-start gap-2.5">
        <AlertCircle className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
        <div>
          <strong>Workflow Policy:</strong> Until the Principal approves a leave request, attendance for those dates defaults to{' '}
          <strong className="text-red-700">ABSENT</strong>. Once approved by the Principal, attendance is updated to{' '}
          <strong className="text-amber-700">LEAVE</strong> and can also be adjusted via Attendance Correction.
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Submit Leave Form (Teachers only; Principal receives requests for approval) */}
        {!isAdmin && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50 flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-800">Submit Leave Application</h3>
          </div>

          <form onSubmit={handleSubmitLeave} className="p-5 space-y-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Class</label>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-semibold"
                required
              >
                {classes.length === 0 && <option value="">No assigned classes</option>}
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.className} - Section {c.section}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Student</label>
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-semibold"
                required
              >
                {students.length === 0 && <option value="">No active students found</option>}
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.admissionNumber})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">End Date</label>
                <input
                  type="date"
                  value={endDate}
                  min={startDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
            </div>

            <div className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-semibold text-slate-700 flex items-center justify-between">
              <span>Leave Duration:</span>
              <span className="text-blue-700 font-bold">{totalDays} {totalDays === 1 ? 'day' : 'days'}</span>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Leave Reason / Teacher Remarks *
              </label>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Medical leave / family function for 10 days; parent letter attached"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Upload Leave Application Letter (Image / PDF, max 5 MB)
              </label>
              <label className="flex items-center justify-center gap-2 px-3 py-2.5 border-2 border-dashed border-slate-300 rounded-lg cursor-pointer hover:border-blue-400 hover:bg-blue-50/40 transition text-slate-600">
                <FileUp className="w-4 h-4 text-blue-600" />
                <span className="truncate">
                  {attachmentFile ? attachmentFile.name : 'Choose application photo or PDF'}
                </span>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={isSubmitting || !isOnline || students.length === 0}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg shadow-sm flex items-center justify-center gap-2 transition disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>{isSubmitting ? 'Submitting...' : 'Send to Principal for Approval'}</span>
            </button>
          </form>
        </div>
        )}

        {/* Leave Requests List */}
        <div className={`${isAdmin ? 'lg:col-span-3' : 'lg:col-span-2'} bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden`}>
          <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-800">Submitted Leave Requests</h3>
            <div className="flex items-center gap-1.5 text-xs">
              {['ALL', 'PENDING', 'APPROVED', 'REJECTED'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition ${
                    statusFilter === st
                      ? 'bg-blue-600 text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {isLoading ? (
              <div className="p-8 text-center text-xs text-slate-400">Loading leave applications...</div>
            ) : !isOnline ? (
              <div className="p-8 text-center text-xs text-amber-700 bg-amber-50/40">
                Connect to the internet to view or submit leave applications with the Principal.
              </div>
            ) : leaves.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No leave applications found for this filter.
              </div>
            ) : (
              leaves.map((leave) => (
                <div key={leave.id} className="p-4 space-y-2 hover:bg-slate-50/70 transition">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">{leave.studentName}</span>
                        <span className="text-[11px] font-mono text-slate-500">({leave.admissionNumber})</span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {leave.className} - Sec {leave.section} •{' '}
                        <span className="font-semibold text-slate-700">
                          {leave.startDate} to {leave.endDate}
                        </span>{' '}
                        ({leave.totalDays} days)
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {leave.status === 'PENDING' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
                          <Clock className="w-3 h-3" /> Pending Approval (Default: Absent)
                        </span>
                      )}
                      {leave.status === 'APPROVED' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                          <CheckCircle2 className="w-3 h-3" /> Approved (Leave)
                        </span>
                      )}
                      {leave.status === 'REJECTED' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-100 text-red-800 text-[11px] font-bold">
                          <XCircle className="w-3 h-3" /> Rejected (Absent)
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-slate-700 bg-slate-50 px-3 py-2 rounded-lg border border-slate-100">
                    {leave.reason}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 pt-1">
                    <div className="flex items-center gap-3">
                      <span>Submitted by: <strong>{leave.submittedByName}</strong></span>
                      {leave.reviewedByName && (
                        <span>
                          Reviewed by: <strong>{leave.reviewedByName}</strong>
                          {leave.reviewRemarks ? ` (${leave.reviewRemarks})` : ''}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {leave.hasAttachment && (
                        <button
                          type="button"
                          onClick={() => handleViewAttachment(leave)}
                          disabled={loadingAttachment}
                          className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold inline-flex items-center gap-1"
                        >
                          <Paperclip className="w-3 h-3 text-blue-600" />
                          <span>{leave.attachmentName || 'View Application'}</span>
                        </button>
                      )}

                      {isAdmin && leave.status === 'PENDING' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleReview(leave.id, true)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold inline-flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Approve</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReview(leave.id, false)}
                            className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold inline-flex items-center gap-1"
                          >
                            <XCircle className="w-3 h-3" />
                            <span>Reject</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Attachment Modal */}
      {previewAttachment && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-slate-200">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  Leave Application Letter — {previewAttachment.studentName}
                </h4>
                <p className="text-[11px] text-slate-500">{previewAttachment.fileName}</p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={`data:${previewAttachment.mimeType};base64,${previewAttachment.base64Data}`}
                  download={previewAttachment.fileName}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewAttachment(null)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-5 max-h-[75vh] overflow-auto flex items-center justify-center bg-slate-50">
              {previewAttachment.mimeType?.startsWith('image/') ? (
                <img
                  src={`data:${previewAttachment.mimeType};base64,${previewAttachment.base64Data}`}
                  alt={previewAttachment.fileName}
                  className="max-w-full max-h-[65vh] rounded-lg shadow"
                />
              ) : (
                <div className="text-center space-y-3 py-8">
                  <Eye className="w-10 h-10 text-blue-600 mx-auto" />
                  <p className="text-xs text-slate-700 font-semibold">
                    {previewAttachment.fileName} ({previewAttachment.mimeType})
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Click Download above to open this document locally.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
