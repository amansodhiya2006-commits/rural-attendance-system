import React, { useState, useEffect, useRef } from 'react';
import {
  Users,
  Plus,
  Search,
  QrCode,
  Download,
  Printer,
  Edit2,
  Check,
  X,
  AlertCircle,
  Eye,
  Filter,
  History,
  Upload,
  FileSpreadsheet,
  Trash2,
  BellRing,
  Send,
  AlertTriangle
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { studentService } from '../services/studentService';
import { classService } from '../services/classService';
import { attendanceService } from '../services/attendanceService';
import { noticeService } from '../services/noticeService';
import { parseCsvText, getCsvField } from '../utils/csvParser';
import { useAuth } from '../hooks/useAuth';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import StatusBadge from '../components/common/StatusBadge';
import {
  validateScholarNumber,
  validatePersonName,
  validateDigitsOnly,
  validateIndianMobile
} from '../utils/validators';

export default function StudentManagement() {
  const { isAdmin } = useAuth();
  const { isOnline } = useNetworkStatus();
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [thresholdFilter, setThresholdFilter] = useState(50);
  const [onlyBelowThreshold, setOnlyBelowThreshold] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Modals
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [studentHistory, setStudentHistory] = useState(null);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Form Fields
  const [admissionNumber, setAdmissionNumber] = useState('');
  const [fullName, setFullName] = useState('');
  const [gender, setGender] = useState('Male');
  const [rollNumber, setRollNumber] = useState('');
  const [formClassId, setFormClassId] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [guardianEmail, setGuardianEmail] = useState('');
  const [formError, setFormError] = useState('');

  // Guardian Alert Notice Pass Modal
  const [noticeStudent, setNoticeStudent] = useState(null);
  const [noticeChannel, setNoticeChannel] = useState('ALL');
  const [noticeEmail, setNoticeEmail] = useState('');
  const [noticePhone, setNoticePhone] = useState('');
  const [noticeCustomMsg, setNoticeCustomMsg] = useState('');
  const [sendingNotice, setSendingNotice] = useState(false);
  const [issuedNoticePass, setIssuedNoticePass] = useState(null);
  const [noticeError, setNoticeError] = useState('');

  // CSV Import Modal State
  const [isCsvModalOpen, setIsCsvModalOpen] = useState(false);
  const [csvClassId, setCsvClassId] = useState('');
  const [csvPreview, setCsvPreview] = useState(null);
  const [csvError, setCsvError] = useState('');
  const [csvImporting, setCsvImporting] = useState(false);

  // Deactivate -> Remove permanently / Decline modal
  const [removePromptStudent, setRemovePromptStudent] = useState(null);
  const [isRemovingStudent, setIsRemovingStudent] = useState(false);

  const qrBadgeRef = useRef(null);

  const loadData = async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const cls = await classService.getAssignedClasses();
      const classList = cls || [];
      setClasses(classList);
      if (!isAdmin && classList.length === 0) {
        setStudents([]);
        return;
      }
      // For teachers with assigned classes, auto-focus first class if not chosen yet, or keep chosen class
      const effectiveClassId = selectedClassId || (!isAdmin && classList.length === 1 ? String(classList[0].id) : '');
      if (!selectedClassId && effectiveClassId) {
        setSelectedClassId(effectiveClassId);
      }
      const std = await studentService.getStudents(effectiveClassId || null, searchQuery, null, thresholdFilter);
      setStudents(std || []);
    } catch (err) {
      setErrorMessage(err.message || 'Failed to load students');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const handleCacheUpdate = () => loadData();
    window.addEventListener('rural-offline-cache-updated', handleCacheUpdate);
    return () => window.removeEventListener('rural-offline-cache-updated', handleCacheUpdate);
  }, [selectedClassId, thresholdFilter, isOnline]);

  const handleSearch = (e) => {
    e.preventDefault();
    loadData();
  };

  const computeLocalNextScholarNumber = () => {
    let maxSeq = 0;
    (students || []).forEach((st) => {
      const m = String(st.admissionNumber || '').trim().match(/^SCH-(\d+)$/i);
      if (m) {
        const val = parseInt(m[1], 10);
        if (val > maxSeq) maxSeq = val;
      }
    });
    return `SCH-${String(maxSeq + 1).padStart(3, '0')}`;
  };

  const openCreateModal = async () => {
    setSelectedStudent(null);
    setAdmissionNumber(computeLocalNextScholarNumber());
    setFullName('');
    setGender('Male');
    setRollNumber('');
    setFormClassId(classes[0]?.id || '');
    setGuardianName('');
    setGuardianPhone('');
    setGuardianEmail('');
    setIsFormModalOpen(true);
    setErrorMessage('');
    setFormError('');
    if (isOnline) {
      try {
        const nextCode = await studentService.getNextScholarNumber();
        if (nextCode) setAdmissionNumber(nextCode);
      } catch (err) {
        console.warn('Could not fetch next scholar number from server:', err);
      }
    }
  };

  const openEditModal = (s) => {
    setSelectedStudent(s);
    setAdmissionNumber(s.admissionNumber);
    setFullName(s.fullName);
    setGender(s.gender || 'Male');
    setRollNumber(s.rollNumber || '');
    setFormClassId(s.classId);
    setGuardianName(s.guardianName || '');
    setGuardianPhone(s.guardianPhone || '');
    setGuardianEmail(s.guardianEmail || '');
    setIsFormModalOpen(true);
    setErrorMessage('');
    setFormError('');
  };

  const openQrModal = (s) => {
    setSelectedStudent(s);
    setIsQrModalOpen(true);
  };

  const openHistoryModal = async (s) => {
    setSelectedStudent(s);
    setStudentHistory(null);
    setIsHistoryModalOpen(true);
    setLoadingHistory(true);
    try {
      const history = await attendanceService.getStudentHistory(s.id);
      setStudentHistory(history);
    } catch (err) {
      setErrorMessage(err.message || 'Failed to load student attendance history');
    } finally {
      setLoadingHistory(false);
    }
  };

  const downloadQrPng = () => {
    if (!qrBadgeRef.current || !selectedStudent) return;
    const svgEl = qrBadgeRef.current.querySelector('svg');
    if (!svgEl) return;
    const svgData = new XMLSerializer().serializeToString(svgEl);
    const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 400;
      canvas.height = 400;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 20, 20, 360, 360);
      URL.revokeObjectURL(url);
      const pngUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = pngUrl;
      link.download = `QR_${selectedStudent.admissionNumber}_${selectedStudent.fullName.replace(/\s+/g, '_')}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    };
    img.src = url;
  };

  const handleSaveStudent = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setFormError('');

    const admErr = validateScholarNumber(admissionNumber);
    if (admErr) return setFormError(admErr);

    const nameErr = validatePersonName(fullName, 'Student full name', true);
    if (nameErr) return setFormError(nameErr);

    const rollErr = validateDigitsOnly(rollNumber, 'Roll number', { required: false, minLength: 1, maxLength: 5 });
    if (rollErr) return setFormError(rollErr);

    const guardNameErr = validatePersonName(guardianName, 'Guardian name', false);
    if (guardNameErr) return setFormError(guardNameErr);

    const phoneErr = validateIndianMobile(guardianPhone, 'Guardian phone', false);
    if (phoneErr) return setFormError(phoneErr);

    try {
      if (selectedStudent) {
        await studentService.updateStudent(selectedStudent.id, {
          admissionNumber: admissionNumber.trim(),
          fullName: fullName.trim(),
          gender,
          rollNumber: rollNumber.trim(),
          classId: Number(formClassId),
          guardianName: guardianName.trim(),
          guardianPhone: guardianPhone.trim(),
          guardianEmail: guardianEmail.trim(),
        });
        setSuccessMessage('Student details updated successfully.');
      } else {
        await studentService.createStudent({
          admissionNumber: admissionNumber.trim(),
          fullName: fullName.trim(),
          gender,
          rollNumber: rollNumber.trim(),
          classId: Number(formClassId),
          guardianName: guardianName.trim(),
          guardianPhone: guardianPhone.trim(),
          guardianEmail: guardianEmail.trim(),
        });
        setSuccessMessage('Student added and QR code generated successfully.');
      }
      setIsFormModalOpen(false);
      await loadData();
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err) {
      setFormError(err.message || 'Failed to save student');
    }
  };

  const handleToggleActive = async (student) => {
    const wasActive = Boolean(student.active);
    setErrorMessage('');
    try {
      const updated = await studentService.toggleStudentActive(student.id);
      await loadData();
      if (wasActive) {
        setRemovePromptStudent(updated || { ...student, active: false });
      } else {
        setSuccessMessage(`Student ${student.fullName} reactivated.`);
        setTimeout(() => setSuccessMessage(''), 3000);
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to change student status');
    }
  };

  const handleConfirmPermanentDelete = async () => {
    if (!removePromptStudent) return;
    setIsRemovingStudent(true);
    setErrorMessage('');
    try {
      await studentService.deleteStudentPermanently(removePromptStudent.id);
      const removedName = removePromptStudent.fullName;
      setRemovePromptStudent(null);
      setSuccessMessage(`Student "${removedName}" and all their records were permanently removed.`);
      await loadData();
      setTimeout(() => setSuccessMessage(''), 4000);
    } catch (err) {
      setErrorMessage(err.message || 'Failed to permanently remove student');
    } finally {
      setIsRemovingStudent(false);
    }
  };

  const printBadge = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Student Management</h2>
          <p className="text-xs text-slate-500 mt-1">
            Student enrollment, QR attendance badge generation, and profile management
          </p>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              onClick={() => {
                setCsvError('');
                setCsvPreview(null);
                setCsvClassId(selectedClassId || classes[0]?.id || '');
                setIsCsvModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-sm transition"
            >
              <Upload className="w-4 h-4" />
              <span>Upload CSV</span>
            </button>
            <button
              onClick={openCreateModal}
              className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Student</span>
            </button>
          </div>
        )}
      </div>

      {/* Feedback Messages */}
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

      {!isLoading && !isAdmin && classes.length === 0 && (
        <div className="p-4 bg-amber-50 border border-amber-300 text-amber-900 text-xs rounded-xl flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">No classes assigned to your account yet</p>
            <p className="mt-0.5 text-amber-800">
              You can only view students and take attendance for classes assigned to you. Ask your Principal / Administrator to assign a class in Class Management.
            </p>
          </div>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
        {/* Quick Class Filter Pills */}
        {classes.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1 mr-1">
              <Filter className="w-3.5 h-3.5 text-blue-600" />
              Class:
            </span>
            <button
              type="button"
              onClick={() => setSelectedClassId('')}
              className={`px-3 py-1 rounded-full font-semibold transition ${
                selectedClassId === ''
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {isAdmin ? 'All Classes' : 'All Assigned Classes'}
            </button>
            {classes.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedClassId(String(c.id))}
                className={`px-3 py-1 rounded-full font-semibold transition ${
                  String(selectedClassId) === String(c.id)
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {c.className} - {c.section}
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-col lg:flex-row gap-3">
          <div className="sm:w-56">
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
            >
              <option value="">{isAdmin ? 'All Classes' : 'All Assigned Classes'}</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.className} - Section {c.section}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <label className="text-[11px] font-semibold text-slate-600 whitespace-nowrap">
              Threshold (%):
            </label>
            <input
              type="number"
              min="0"
              max="100"
              value={thresholdFilter}
              onChange={(e) => setThresholdFilter(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
              className="w-16 px-2.5 py-1.5 rounded-lg border border-slate-200 font-bold text-slate-800"
            />
            <button
              type="button"
              onClick={() => setOnlyBelowThreshold((prev) => !prev)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition border ${
                onlyBelowThreshold
                  ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                  : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>
                Below {thresholdFilter}% ({students.filter((st) => st.belowThreshold).length})
              </span>
            </button>
          </div>

          <form onSubmit={handleSearch} className="flex-1 flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by student name or scholar number..."
                className="w-full pl-9 pr-4 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-semibold"
            >
              Search
            </button>
          </form>
        </div>
      </div>

      {/* Students Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] font-semibold border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Sch. No</th>
                <th className="px-5 py-3">Student Name</th>
                <th className="px-5 py-3">Class</th>
                <th className="px-5 py-3">Roll No</th>
                <th className="px-5 py-3">Guardian</th>
                <th className="px-5 py-3 text-center">Attendance %</th>
                <th className="px-5 py-3 text-center">QR Badge</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="px-5 py-8 text-center text-slate-400">
                    Loading students...
                  </td>
                </tr>
              ) : (() => {
                const visibleStudents = onlyBelowThreshold
                  ? students.filter((st) => st.belowThreshold)
                  : students;
                return visibleStudents.length > 0 ? (
                visibleStudents.map((s) => (
                  <tr key={s.id} className={s.belowThreshold ? 'bg-rose-50/40 hover:bg-rose-50/80 transition' : 'hover:bg-slate-50 transition'}>
                    <td className="px-5 py-3 font-mono font-semibold text-slate-900">
                      {s.admissionNumber}
                    </td>
                    <td className="px-5 py-3 font-bold text-slate-900">{s.fullName}</td>
                    <td className="px-5 py-3 text-blue-700 font-semibold">
                      {s.className} - {s.section}
                    </td>
                    <td className="px-5 py-3">{s.rollNumber || '-'}</td>
                    <td className="px-5 py-3 text-slate-600">
                      <div>{s.guardianName ? `${s.guardianName} (${s.guardianPhone || ''})` : '-'}</div>
                      {s.guardianEmail && (
                        <div className="text-[10px] text-slate-400 font-mono">{s.guardianEmail}</div>
                      )}
                    </td>
                    <td className="px-5 py-3 text-center">
                      {s.totalSessions > 0 ? (
                        <div className="inline-flex flex-col items-center gap-1">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                              s.belowThreshold
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {s.attendancePercentage}% ({s.presentDays}/{s.totalSessions})
                          </span>
                          {s.belowThreshold && (
                            <button
                              type="button"
                              onClick={() => {
                                setNoticeStudent(s);
                                setNoticeChannel('ALL');
                                setNoticeEmail(s.guardianEmail || '');
                                setNoticePhone(s.guardianPhone || '');
                                setNoticeCustomMsg(
                                  `Dear ${s.guardianName || 'Parent/Guardian'}, your ward ${s.fullName} (Scholar No: ${s.admissionNumber}, ${s.className} - Sec ${s.section}) currently has ${s.attendancePercentage}% attendance (${s.presentDays}/${s.totalSessions} sessions), which is below the ${thresholdFilter}% threshold. Please contact the Class Teacher / Principal urgently.`
                                );
                                setIssuedNoticePass(null);
                                setNoticeError('');
                              }}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold shadow-sm transition"
                              title="Send Parent Alert / Generate Notice Pass"
                            >
                              <BellRing className="w-3 h-3" />
                              <span>Send Notice Pass</span>
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400 text-[11px]">No sessions</span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-center">
                      <button
                        onClick={() => openQrModal(s)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 transition text-[11px] font-semibold"
                        title="View / Print QR Badge"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>View Badge</span>
                      </button>
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          s.active
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {s.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => openHistoryModal(s)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded text-[11px] font-semibold"
                          title="View Attendance History"
                        >
                          <History className="w-3.5 h-3.5" />
                          <span>History</span>
                        </button>
                        {isAdmin && (
                          <>
                            <button
                              onClick={() => openEditModal(s)}
                              className="p-1 text-slate-600 hover:bg-slate-100 rounded"
                              title="Edit Student"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleToggleActive(s)}
                              className={`p-1 rounded text-xs font-semibold ${
                                s.active ? 'text-red-600 hover:bg-red-50' : 'text-emerald-600 hover:bg-emerald-50'
                              }`}
                              title={s.active ? 'Deactivate Student' : 'Activate Student'}
                            >
                              {s.active ? 'Deactivate' : 'Activate'}
                            </button>
                            {!s.active && (
                              <button
                                onClick={() => setRemovePromptStudent(s)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded text-red-700 bg-red-50 hover:bg-red-100 text-[11px] font-semibold"
                                title="Remove student permanently (if left school)"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Remove</span>
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={9} className="px-5 py-8 text-center text-slate-400">
                    No students found matching current filters.
                  </td>
                </tr>
              );
              })()}
            </tbody>
          </table>
        </div>
      </div>

      {/* QR Code Identification Badge Modal */}
      {isQrModalOpen && selectedStudent && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 border border-slate-200 text-center">
            <div className="flex justify-between items-center mb-4 no-print">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Official Student ID Badge
              </span>
              <button
                onClick={() => setIsQrModalOpen(false)}
                className="p-1 rounded text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Printable ID Card Container */}
            <div
              ref={qrBadgeRef}
              className="p-5 rounded-2xl border-2 border-blue-600 bg-gradient-to-b from-blue-50/60 to-white shadow-sm space-y-3"
            >
              <div className="border-b border-blue-200 pb-2">
                <h4 className="font-extrabold text-blue-900 text-sm tracking-tight">
                  GOVT. ADARSH RURAL SCHOOL
                </h4>
                <p className="text-[10px] text-blue-700 font-medium">Digital Attendance Card</p>
              </div>

              {/* QR Code Container */}
              <div className="flex justify-center py-2">
                <div className="p-3 bg-white rounded-xl shadow-inner border border-slate-200 inline-block">
                  <QRCodeSVG
                    value={selectedStudent.qrCodeUuid}
                    size={160}
                    level="H"
                    includeMargin={true}
                  />
                </div>
              </div>

              {/* Student Details */}
              <div className="space-y-1">
                <h3 className="font-bold text-slate-900 text-base">{selectedStudent.fullName}</h3>
                <p className="text-xs font-semibold text-blue-600">
                  {selectedStudent.className} - Section {selectedStudent.section}
                </p>
                <div className="flex justify-center gap-3 text-[11px] text-slate-600 font-mono pt-1">
                  <span>Sch: {selectedStudent.admissionNumber}</span>
                  <span>Roll: {selectedStudent.rollNumber || 'N/A'}</span>
                </div>
                <div className="text-[10px] text-slate-400 font-mono mt-1">
                  ID: {selectedStudent.qrCodeUuid}
                </div>
              </div>
            </div>

            {/* Print & Download Controls */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2 no-print">
              <button
                onClick={downloadQrPng}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-sm transition"
              >
                <Download className="w-4 h-4" />
                <span>Download QR</span>
              </button>
              <button
                onClick={printBadge}
                className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-sm transition"
              >
                <Printer className="w-4 h-4" />
                <span>Print Badge</span>
              </button>
              <button
                onClick={() => setIsQrModalOpen(false)}
                className="px-3.5 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-lg text-xs font-semibold transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Student Attendance History Modal */}
      {isHistoryModalOpen && selectedStudent && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full p-6 border border-slate-200 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Attendance History — {selectedStudent.fullName}
                </h3>
                <p className="text-xs text-slate-500">
                  Sch: {selectedStudent.admissionNumber} • {selectedStudent.className} - {selectedStudent.section}
                </p>
              </div>
              <button
                onClick={() => setIsHistoryModalOpen(false)}
                className="p-1 rounded text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {loadingHistory ? (
              <div className="py-12 text-center text-xs text-slate-400">Loading student history...</div>
            ) : studentHistory ? (
              <div className="mt-4 flex-1 overflow-y-auto space-y-4">
                <div className="grid grid-cols-4 gap-2 text-center bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs">
                  <div>
                    <div className="font-extrabold text-slate-900">{studentHistory.totalSessions}</div>
                    <div className="text-[11px] text-slate-500">Sessions</div>
                  </div>
                  <div>
                    <div className="font-extrabold text-emerald-600">{studentHistory.presentCount}</div>
                    <div className="text-[11px] text-slate-500">Present</div>
                  </div>
                  <div>
                    <div className="font-extrabold text-red-600">{studentHistory.absentCount}</div>
                    <div className="text-[11px] text-slate-500">Absent</div>
                  </div>
                  <div>
                    <div className="font-extrabold text-blue-600">{studentHistory.overallPercentage}%</div>
                    <div className="text-[11px] text-slate-500">Attendance %</div>
                  </div>
                </div>

                {studentHistory.historyRecords?.length > 0 ? (
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-semibold border-b border-slate-200">
                      <tr>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2">Method</th>
                        <th className="px-3 py-2">Recorded By</th>
                        <th className="px-3 py-2">Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {studentHistory.historyRecords.map((rec) => (
                        <tr key={rec.id}>
                          <td className="px-3 py-2">
                            <StatusBadge status={rec.status} />
                          </td>
                          <td className="px-3 py-2 font-mono text-[11px]">{rec.markingMethod}</td>
                          <td className="px-3 py-2">{rec.recordedByName}</td>
                          <td className="px-3 py-2 text-slate-500 italic">{rec.remarks || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="py-8 text-center text-xs text-slate-400">
                    No attendance records found for this student yet.
                  </div>
                )}
              </div>
            ) : (
              <div className="py-10 text-center text-xs text-slate-400">
                Historical records are available when connected to the school server.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add / Edit Student Modal */}
      {isFormModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6 border border-slate-200">
            <h3 className="text-base font-bold text-slate-900 mb-4">
              {selectedStudent ? 'Edit Student Details' : 'Enroll New Student'}
            </h3>

            {formError && (
              <div className="mb-3 p-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSaveStudent} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Scholar Number (Unique Series)
                  </label>
                  <input
                    type="text"
                    value={admissionNumber}
                    onChange={(e) => setAdmissionNumber(e.target.value.toUpperCase())}
                    placeholder="e.g. SCH-001"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    required
                  />
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    Series ID without year/date (e.g. SCH-001, SCH-002)
                  </p>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Roll Number (Digits Only)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={5}
                    value={rollNumber}
                    onChange={(e) => setRollNumber(e.target.value.replace(/\D/g, ''))}
                    placeholder="e.g. 01"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter student full name"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Class & Section</label>
                  <select
                    value={formClassId}
                    onChange={(e) => setFormClassId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    required
                  >
                    <option value="">-- Choose Class --</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.className} - Section {c.section}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Gender</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Guardian Name</label>
                  <input
                    type="text"
                    value={guardianName}
                    onChange={(e) => setGuardianName(e.target.value)}
                    placeholder="Father/Mother name"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Contact Phone (10 Digits)</label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={14}
                    value={guardianPhone}
                    onChange={(e) => setGuardianPhone(e.target.value.replace(/[^0-9+\-\s]/g, ''))}
                    placeholder="e.g. 9811100001"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Parent / Guardian Email (Optional — for Attendance Notice Alerts)
                </label>
                <input
                  type="email"
                  value={guardianEmail}
                  onChange={(e) => setGuardianEmail(e.target.value)}
                  placeholder="e.g. parent@gmail.com"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div className="pt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsFormModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold shadow-sm"
                >
                  Save Student
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk CSV Student Import Modal */}
      {isCsvModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-indigo-600" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Import Students from CSV File</h3>
                  <p className="text-[11px] text-slate-500">
                    Columns supported: scholarNumber, fullName, gender, rollNumber, classId (or className/section), guardianName, guardianPhone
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Default Class (if classId missing in CSV)</label>
                  <select
                    value={csvClassId}
                    onChange={(e) => setCsvClassId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-semibold"
                  >
                    <option value="">-- Select Default Class --</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.className} - Section {c.section}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2">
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
                            setCsvError('The selected CSV file is empty or has no student rows.');
                            setCsvPreview(null);
                            return;
                          }
                          const mappedRows = rows.map((row) => {
                            const admissionNumber = getCsvField(row, ['scholarNumber', 'scholar_number', 'scholarNo', 'scholar_no', 'admissionNumber', 'admission_number', 'admNo', 'adm_no']);
                            const fullName = getCsvField(row, ['fullName', 'full_name', 'studentName', 'name']);
                            const genderVal = getCsvField(row, ['gender']) || 'Male';
                            const rollNumberVal = getCsvField(row, ['rollNumber', 'roll_number', 'roll']);
                            const classIdRaw = getCsvField(row, ['classId', 'class_id']);
                            const classNameRaw = getCsvField(row, ['className', 'class_name', 'class']);
                            const sectionRaw = getCsvField(row, ['section']);
                            const guardianNameVal = getCsvField(row, ['guardianName', 'guardian_name', 'parentName']);
                            const guardianPhoneVal = getCsvField(row, ['guardianPhone', 'guardian_phone', 'phone', 'mobile']);
                            const guardianEmailVal = getCsvField(row, ['guardianEmail', 'guardian_email', 'email']);

                            let resolvedClassId = classIdRaw ? Number(classIdRaw) : null;
                            if (!resolvedClassId && classNameRaw) {
                              const matchCls = classes.find(
                                (c) =>
                                  c.className.toLowerCase() === classNameRaw.toLowerCase() &&
                                  (!sectionRaw || c.section.toLowerCase() === sectionRaw.toLowerCase())
                              );
                              if (matchCls) resolvedClassId = matchCls.id;
                            }

                            return {
                              raw: row,
                              payload: {
                                admissionNumber,
                                fullName,
                                gender: genderVal,
                                rollNumber: rollNumberVal,
                                classId: resolvedClassId,
                                guardianName: guardianNameVal,
                                guardianPhone: guardianPhoneVal,
                                guardianEmail: guardianEmailVal,
                              },
                            };
                          });
                          setCsvPreview({ fileName: file.name, headers, rows: mappedRows });
                        };
                        reader.readAsText(file);
                      }}
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      const sampleCsv = [
                        'scholarNumber,fullName,gender,rollNumber,guardianName,guardianPhone',
                        'SCH-101,Aarti Devi,Female,12,Ramesh Kumar,9811100901',
                        'SCH-102,Suresh Patel,Male,13,Mahesh Patel,9811100902',
                      ].join('\n');
                      const blob = new Blob([sampleCsv], { type: 'text/csv;charset=utf-8;' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = 'sample_students_import.csv';
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                    className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold"
                  >
                    Sample CSV
                  </button>
                </div>
              </div>

              {csvPreview && (
                <div className="space-y-2">
                  <div className="px-3 py-2 bg-slate-50 rounded-lg border border-slate-200 flex justify-between">
                    <span>
                      Previewing <strong>{csvPreview.fileName}</strong> — Showing all <strong>{csvPreview.rows.length}</strong> row(s)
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
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {csvPreview.rows.map((entry, idx) => (
                          <tr key={idx} className="hover:bg-slate-50">
                            <td className="px-3 py-2 text-slate-400">{idx + 1}</td>
                            {csvPreview.headers.map((h) => (
                              <td key={h} className="px-3 py-2 text-slate-800">{entry.raw[h] || '-'}</td>
                            ))}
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
                disabled={csvImporting || !csvPreview || csvPreview.rows.length === 0 || !isOnline}
                onClick={async () => {
                  setCsvImporting(true);
                  setCsvError('');
                  try {
                    const result = await studentService.importStudents(
                      csvClassId || null,
                      csvPreview.rows.map((r) => r.payload)
                    );
                    if (result.failedCount > 0 && result.importedCount === 0) {
                      setCsvError(result.errors.join(' | '));
                    } else {
                      setIsCsvModalOpen(false);
                      setSuccessMessage(
                        `CSV Import complete: ${result.importedCount} imported${
                          result.skippedCount ? `, ${result.skippedCount} skipped` : ''
                        }${result.failedCount ? `, ${result.failedCount} failed` : ''}.`
                      );
                      if (result.errors && result.errors.length > 0) {
                        setErrorMessage(`Some CSV rows had issues: ${result.errors.slice(0, 3).join('; ')}`);
                      }
                      await loadData();
                    }
                  } catch (err) {
                    setCsvError(err.message || 'Failed to import CSV students');
                  } finally {
                    setCsvImporting(false);
                  }
                }}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold disabled:opacity-50"
              >
                {csvImporting ? 'Importing...' : `Import ${csvPreview?.rows?.length || 0} Students`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Deactivate -> Permanent Removal Confirmation Modal */}
      {removePromptStudent && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border border-slate-200 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-100 text-red-700 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Student Deactivated — Remove Data Permanently?
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  <strong>{removePromptStudent.fullName}</strong> (Sch:{' '}
                  <span className="font-mono font-semibold">{removePromptStudent.admissionNumber}</span>) is now{' '}
                  <span className="font-semibold text-amber-700">Deactivated</span>.
                </p>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
              <p>
                • Agar student ne <strong>school permanently leave</strong> kar diya hai, toh aap{' '}
                <strong className="text-red-700">Remove Permanently</strong> par click karke unka poora student, attendance aur leave data delete kar sakte hain.
              </p>
              <p>
                • Agar sirf temporary deactivate rakhna hai (past attendance records save rakhne ke liye), toh{' '}
                <strong>Decline (Keep Deactivated)</strong> par click karein.
              </p>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2 text-xs">
              <button
                type="button"
                disabled={isRemovingStudent}
                onClick={() => {
                  setSuccessMessage(`Student "${removePromptStudent.fullName}" kept deactivated (historical records preserved).`);
                  setRemovePromptStudent(null);
                  setTimeout(() => setSuccessMessage(''), 3000);
                }}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold"
              >
                Decline (Keep Deactivated)
              </button>
              <button
                type="button"
                disabled={isRemovingStudent || !isOnline}
                onClick={handleConfirmPermanentDelete}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isRemovingStudent ? 'Removing...' : 'Remove Permanently'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Guardian Low-Attendance Alert Notice Pass Modal */}
      {noticeStudent && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200">
            <div className="px-5 py-3.5 border-b border-slate-100 bg-rose-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BellRing className="w-4 h-4" />
                <div>
                  <h4 className="text-sm font-bold">Parent / Guardian Attendance Alert Pass</h4>
                  <p className="text-[11px] text-rose-100">
                    {noticeStudent.fullName} ({noticeStudent.admissionNumber}) • {noticeStudent.attendancePercentage}%
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setNoticeStudent(null)}
                className="p-1 rounded-lg hover:bg-rose-700 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {noticeError && (
                <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 rounded-lg">{noticeError}</div>
              )}

              {!issuedNoticePass ? (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Guardian Mobile (SMS)</label>
                      <input
                        type="tel"
                        value={noticePhone}
                        onChange={(e) => setNoticePhone(e.target.value)}
                        placeholder="10-digit mobile number"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Guardian Email (Optional)</label>
                      <input
                        type="email"
                        value={noticeEmail}
                        onChange={(e) => setNoticeEmail(e.target.value)}
                        placeholder="parent@gmail.com"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Notice Delivery Mode</label>
                    <select
                      value={noticeChannel}
                      onChange={(e) => setNoticeChannel(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 font-semibold"
                    >
                      <option value="ALL">Send Email/SMS + Frame Printable Notice Pass</option>
                      <option value="EMAIL">Email Alert + Notice Pass</option>
                      <option value="SMS">SMS Alert + Notice Pass</option>
                      <option value="PRINT_PASS">Generate Printable Notice Pass Only</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Notice Message</label>
                    <textarea
                      rows={4}
                      value={noticeCustomMsg}
                      onChange={(e) => setNoticeCustomMsg(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setNoticeStudent(null)}
                      className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={sendingNotice || !isOnline}
                      onClick={async () => {
                        setSendingNotice(true);
                        setNoticeError('');
                        try {
                          const res = await noticeService.sendNotice({
                            studentId: noticeStudent.id,
                            thresholdPercentage: thresholdFilter,
                            periodLabel: 'Overall Attendance Alert',
                            channel: noticeChannel,
                            guardianEmail: noticeEmail,
                            guardianPhone: noticePhone,
                            customMessage: noticeCustomMsg,
                          });
                          setIssuedNoticePass(res);
                          await loadData();
                        } catch (err) {
                          setNoticeError(err.message || 'Failed to send guardian notice');
                        } finally {
                          setSendingNotice(false);
                        }
                      }}
                      className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{sendingNotice ? 'Processing...' : 'Send & Frame Notice Pass'}</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl border-2 border-rose-500 bg-rose-50/40 space-y-2">
                    <div className="flex justify-between items-center border-b border-rose-200 pb-2">
                      <div>
                        <h5 className="font-extrabold text-rose-900 text-sm">GOVERNMENT ADARSH RURAL SCHOOL</h5>
                        <p className="text-[11px] text-rose-700 font-semibold">LOW-ATTENDANCE PARENT / GUARDIAN ALERT PASS</p>
                      </div>
                      <span className="font-mono text-[11px] font-bold px-2 py-1 rounded bg-white border border-rose-300 text-rose-800">
                        {issuedNoticePass.noticeRef}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <div><strong>Student:</strong> {issuedNoticePass.studentName}</div>
                      <div><strong>Scholar No:</strong> {issuedNoticePass.scholarNumber}</div>
                      <div><strong>Class:</strong> {issuedNoticePass.className} - Sec {issuedNoticePass.section}</div>
                      <div><strong>Attendance:</strong> <span className="text-red-700 font-bold">{issuedNoticePass.attendancePercentage}%</span> (Min {issuedNoticePass.thresholdPercentage}%)</div>
                      <div><strong>Guardian:</strong> {issuedNoticePass.guardianName || '-'}</div>
                      <div><strong>Contact:</strong> {issuedNoticePass.guardianPhone || issuedNoticePass.guardianEmail || '-'}</div>
                    </div>
                    <p className="bg-white p-2.5 rounded border border-rose-200 text-slate-800">{issuedNoticePass.messageText}</p>
                    <div className="text-[11px] text-slate-600">
                      <strong>Status:</strong> {issuedNoticePass.deliveryStatus} {issuedNoticePass.deliveryDetail ? `(${issuedNoticePass.deliveryDetail})` : ''}
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 text-white font-semibold inline-flex items-center gap-1.5"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print Notice Pass</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setNoticeStudent(null)}
                      className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold"
                    >
                      Close
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
