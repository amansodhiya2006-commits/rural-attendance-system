import React, { useEffect, useState } from 'react';
import {
  CalendarRange,
  CheckCircle2,
  Plus,
  ArrowUpRight,
  AlertCircle,
  GraduationCap
} from 'lucide-react';
import { academicYearService } from '../services/academicYearService';
import { classService } from '../services/classService';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import Pagination from '../components/common/Pagination';

export default function AcademicYearManagement() {
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [years, setYears] = useState([]);
  const [classes, setClasses] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [filterYear, setFilterYear] = useState('2026-2027');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // Create Year Form
  const [yearCode, setYearCode] = useState('2027-2028');
  const [startDate, setStartDate] = useState('2027-04-01');
  const [endDate, setEndDate] = useState('2028-03-31');
  const [makeActive, setMakeActive] = useState(false);

  // Promote Students Form
  const [sourceClassId, setSourceClassId] = useState('');
  const [targetClassId, setTargetClassId] = useState('');
  const [targetAcademicYear, setTargetAcademicYear] = useState('2027-2028');
  const [isPromoting, setIsPromoting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = async () => {
    setErrorMsg('');
    try {
      const [yList, clsList, enrList] = await Promise.all([
        academicYearService.getAll(),
        classService.getAllClasses(),
        academicYearService.getEnrollments(filterYear),
      ]);
      setYears(yList || []);
      setClasses(clsList || []);
      setEnrollments(enrList || []);
      if (clsList?.length > 1 && !sourceClassId) {
        setSourceClassId(String(clsList[0].id));
        setTargetClassId(String(clsList[1].id));
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load academic year data');
    }
  };

  useEffect(() => {
    loadData();
  }, [filterYear]);

  if (!isAdmin) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800">
        Access Restricted: Only the Principal can manage Academic Years and Student Promotions.
      </div>
    );
  }

  const handleCreateYear = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      await academicYearService.create({
        yearCode: yearCode.trim(),
        startDate,
        endDate,
        isActive: makeActive,
      });
      toast.success(`Academic year ${yearCode} created.`);
      await loadData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to create academic year');
    }
  };

  const handleActivate = async (yr) => {
    try {
      await academicYearService.activate(yr.id);
      toast.success(`${yr.yearCode} is now the active academic year.`);
      setFilterYear(yr.yearCode);
      await loadData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to activate academic year');
    }
  };

  const handlePromote = async (e) => {
    e.preventDefault();
    if (!sourceClassId || !targetClassId) {
      return setErrorMsg('Select both source class and target promotion class.');
    }
    if (sourceClassId === targetClassId) {
      return setErrorMsg('Target class must differ from source class.');
    }
    setIsPromoting(true);
    setErrorMsg('');
    try {
      const res = await academicYearService.promoteStudents({
        sourceClassId: Number(sourceClassId),
        targetClassId: Number(targetClassId),
        targetAcademicYear,
      });
      toast.success(
        `Promoted ${res.promotedCount} student(s) to ${res.targetClass} (${res.targetAcademicYear}).`
      );
      setFilterYear(res.targetAcademicYear);
      await loadData();
    } catch (err) {
      setErrorMsg(err.message || 'Promotion failed');
    } finally {
      setIsPromoting(false);
    }
  };

  const pagedEnrollments = enrollments.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          Academic Year &amp; Student Promotion Management
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Create academic sessions, switch the active year, promote students cleanly while preserving historical attendance records.
        </p>
      </div>

      {errorMsg && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Academic Years List & Creation */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 p-5 shadow-sm space-y-4 text-xs">
          <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
            <CalendarRange className="w-4 h-4 text-blue-600" />
            <span>Academic Sessions</span>
          </div>

          <div className="space-y-2">
            {years.map((y) => {
              const isPastSession = y.endDate && y.endDate < new Date().toLocaleDateString('en-CA');
              return (
              <div
                key={y.id}
                className="p-3 rounded-xl border border-slate-200 flex items-center justify-between bg-slate-50/70"
              >
                <div>
                  <div className="font-bold text-slate-900 flex items-center gap-2">
                    <span>{y.yearCode}</span>
                    {y.isActive && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                        ACTIVE
                      </span>
                    )}
                    {isPastSession && (
                      <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-600 text-[10px] font-semibold">
                        PAST
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono">
                    {y.startDate} → {y.endDate}
                  </div>
                </div>
                {!y.isActive && (
                  <button
                    type="button"
                    disabled={isPastSession}
                    onClick={() => handleActivate(y)}
                    title={isPastSession ? 'Past academic sessions cannot be set as active' : 'Activate this academic session'}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-[11px] disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {isPastSession ? 'Past Session' : 'Set Active'}
                  </button>
                )}
              </div>
              );
            })}
          </div>

          <form onSubmit={handleCreateYear} className="pt-3 border-t border-slate-100 space-y-3">
            <div className="font-bold text-slate-800">Add New Academic Year</div>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                value={yearCode}
                onChange={(e) => setYearCode(e.target.value)}
                placeholder="2027-2028"
                className="px-3 py-2 rounded-lg border border-slate-300 font-mono"
                required
              />
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300"
                required
              />
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300"
                required
              />
            </div>
            <div className="flex items-center justify-between">
              <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={makeActive}
                  onChange={(e) => setMakeActive(e.target.checked)}
                />
                <span>Set as active immediately</span>
              </label>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 text-white font-bold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Year</span>
              </button>
            </div>
          </form>
        </div>

        {/* Promote Students to Next Class */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 p-5 shadow-sm space-y-4 text-xs">
          <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
            <GraduationCap className="w-4 h-4 text-emerald-600" />
            <span>Promote Class Students to Next Grade</span>
          </div>

          <p className="text-slate-600 leading-relaxed">
            Promoting students creates a new academic year enrollment while keeping all previous class enrollments and attendance history intact. Transferred students are automatically skipped.
          </p>

          <form onSubmit={handlePromote} className="space-y-3">
            <div>
              <label className="block font-semibold mb-1">From Current Class &amp; Section</label>
              <select
                value={sourceClassId}
                onChange={(e) => setSourceClassId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-semibold"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.className} - Section {c.section} ({c.studentCount} students)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold mb-1">Promote To Next Class &amp; Section</label>
              <select
                value={targetClassId}
                onChange={(e) => setTargetClassId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-semibold"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.className} - Section {c.section}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold mb-1">Target Academic Year</label>
              <select
                value={targetAcademicYear}
                onChange={(e) => setTargetAcademicYear(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-semibold"
              >
                {years.map((y) => (
                  <option key={y.id} value={y.yearCode}>
                    {y.yearCode}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={isPromoting}
              className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center justify-center gap-1.5"
            >
              <ArrowUpRight className="w-4 h-4" />
              <span>{isPromoting ? 'Promoting...' : 'Promote Class Students'}</span>
            </button>
          </form>
        </div>
      </div>

      {/* Yearly Enrollment History Table */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900">
            Student Enrollments History ({enrollments.length})
          </h3>
          <select
            value={filterYear}
            onChange={(e) => { setFilterYear(e.target.value); setPage(1); }}
            className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
          >
            {years.map((y) => (
              <option key={y.id} value={y.yearCode}>
                Session: {y.yearCode}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] font-semibold border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Scholar No</th>
                <th className="px-5 py-3">Student Name</th>
                <th className="px-5 py-3">Class &amp; Section</th>
                <th className="px-5 py-3">Roll</th>
                <th className="px-5 py-3">Promoted From</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pagedEnrollments.map((enr) => (
                <tr key={enr.id} className="hover:bg-slate-50">
                  <td className="px-5 py-3 font-mono font-semibold">{enr.scholarNumber}</td>
                  <td className="px-5 py-3 font-bold text-slate-900">{enr.studentName}</td>
                  <td className="px-5 py-3 text-blue-700 font-semibold">
                    {enr.className} - Sec {enr.section}
                  </td>
                  <td className="px-5 py-3">{enr.rollNumber || '-'}</td>
                  <td className="px-5 py-3 text-slate-500">{enr.promotedFromClass || '-'}</td>
                  <td className="px-5 py-3">
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                      {enr.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination
          totalItems={enrollments.length}
          currentPage={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(sz) => { setPageSize(sz); setPage(1); }}
        />
      </div>
    </div>
  );
}
