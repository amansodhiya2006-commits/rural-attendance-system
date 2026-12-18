import React, { useState, useEffect } from 'react';
import {
  Download,
  Printer,
  FileSpreadsheet,
  AlertTriangle,
  BellRing,
  Send,
  X,
  Search
} from 'lucide-react';
import { classService } from '../services/classService';
import { studentService } from '../services/studentService';
import { reportService } from '../services/reportService';
import { attendanceService } from '../services/attendanceService';
import { noticeService } from '../services/noticeService';
import { exportDailyReportToPdf, exportMonthlyReportToPdf, exportGenericTableToPdf } from '../utils/exportPdf';
import { exportDailyReportToExcel, exportMonthlyReportToExcel, exportGenericRowsToExcel } from '../utils/exportExcel';
import { useLanguage } from '../hooks/useLanguage';
import { useToast } from '../hooks/useToast';
import StatusBadge from '../components/common/StatusBadge';
import Pagination from '../components/common/Pagination';
import { AttendanceBreakdownChart, AttendancePercentageChart } from '../components/charts/AttendanceCharts';

const REPORT_TABS = [
  { id: 'DAILY', label: '1. Daily Report' },
  { id: 'MONTHLY', label: '2. Monthly Report' },
  { id: 'SESSION', label: '3. Yearly / Session' },
  { id: 'STUDENT', label: '4. Student-Wise' },
  { id: 'CLASS_WISE', label: '5. Class-Wise' },
  { id: 'TEACHER_ACTIVITY', label: '6. Teacher Activity' },
  { id: 'LOW_ATTENDANCE', label: '7. Low Attendance' },
  { id: 'CUSTOM_RANGE', label: '8. Custom Date Range' },
];

const PERIOD_LABELS = {
  DAILY: 'Daily Session (Full Day)',
  MORNING: 'Morning Session',
  AFTERNOON: 'Afternoon Session',
  PERIOD_1: 'Period 1',
  PERIOD_2: 'Period 2',
};

const STANDARD_PERIODS = ['DAILY', 'MORNING', 'AFTERNOON', 'PERIOD_1', 'PERIOD_2'];

const RANGE_PRESETS = [
  { label: 'All Students (0-100%)', min: '', max: '' },
  { label: '0-10%', min: 0, max: 10 },
  { label: '10-20%', min: 10, max: 20 },
  { label: '20-30%', min: 20, max: 30 },
  { label: '30-40%', min: 30, max: 40 },
  { label: '40-50%', min: 40, max: 50 },
  { label: '50-60%', min: 50, max: 60 },
  { label: '60-70%', min: 60, max: 70 },
  { label: '70-80%', min: 70, max: 80 },
  { label: '80-90%', min: 80, max: 90 },
  { label: '90-100%', min: 90, max: 100 },
];

const getDefaultAcademicYear = () => {
  const now = new Date();
  const y = now.getFullYear();
  return now.getMonth() + 1 >= 4 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
};

export default function Reports() {
  const { t } = useLanguage();
  const toast = useToast();

  const [reportType, setReportType] = useState('DAILY');
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [sectionFilter, setSectionFilter] = useState('');
  const [studentsInClass, setStudentsInClass] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');

  // Dates / Filters
  const todayIso = new Date().toLocaleDateString('en-CA');
  const thirtyDaysAgoIso = new Date(Date.now() - 30 * 86400000).toLocaleDateString('en-CA');
  const [dailyDate, setDailyDate] = useState(todayIso);
  const [dailyPeriod, setDailyPeriod] = useState('');
  const [startDate, setStartDate] = useState(thirtyDaysAgoIso);
  const [endDate, setEndDate] = useState(todayIso);

  const currentDate = new Date();
  const [selectedYear, setSelectedYear] = useState(currentDate.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(currentDate.getMonth() + 1);
  const [academicYear, setAcademicYear] = useState(getDefaultAcademicYear);
  const [threshold, setThreshold] = useState(50.0);
  const [minPct, setMinPct] = useState('');
  const [maxPct, setMaxPct] = useState('');
  const [selectedBucket, setSelectedBucket] = useState('ALL');
  const [searchText, setSearchText] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // Report Payloads
  const [dailyReport, setDailyReport] = useState(null);
  const [monthlyReport, setMonthlyReport] = useState(null);
  const [studentHistory, setStudentHistory] = useState(null);
  const [classWiseRows, setClassWiseRows] = useState([]);
  const [teacherRows, setTeacherRows] = useState([]);
  const [lowRows, setLowRows] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Guardian Alert Notice Pass Modal
  const [noticeStudent, setNoticeStudent] = useState(null);
  const [noticeChannel, setNoticeChannel] = useState('ALL');
  const [noticeEmail, setNoticeEmail] = useState('');
  const [noticePhone, setNoticePhone] = useState('');
  const [noticeCustomMsg, setNoticeCustomMsg] = useState('');
  const [sendingNotice, setSendingNotice] = useState(false);
  const [issuedNoticePass, setIssuedNoticePass] = useState(null);
  const [noticeError, setNoticeError] = useState('');

  useEffect(() => {
    async function initClasses() {
      try {
        const cls = await classService.getAssignedClasses();
        setClasses(cls || []);
        if (cls && cls.length > 0) {
          setSelectedClassId(String(cls[0].id));
        }
      } catch (err) {
        console.warn('Error loading classes:', err);
      }
    }
    initClasses();
  }, []);

  useEffect(() => {
    if (!selectedClassId) return;
    studentService
      .getStudents(selectedClassId, '', true)
      .then((list) => {
        setStudentsInClass(list || []);
        if (list && list.length > 0) {
          setSelectedStudentId(String(list[0].id));
        } else {
          setSelectedStudentId('');
        }
      })
      .catch(() => setStudentsInClass([]));
  }, [selectedClassId]);

  const filteredClassesForDropdown = sectionFilter
    ? classes.filter((c) => c.section === sectionFilter)
    : classes;

  const generateReport = async () => {
    setPage(1);
    setIsLoading(true);
    setErrorMessage('');
    try {
      if (reportType === 'DAILY') {
        if (!selectedClassId) return;
        const data = await reportService.getDailyReport(selectedClassId, dailyDate, dailyPeriod);
        setDailyReport(data);
      } else if (reportType === 'MONTHLY') {
        if (!selectedClassId) return;
        const data = await reportService.getMonthlyReport(
          selectedClassId,
          selectedYear,
          selectedMonth,
          threshold,
          minPct === '' ? null : Number(minPct),
          maxPct === '' ? null : Number(maxPct)
        );
        setMonthlyReport(data);
      } else if (reportType === 'SESSION') {
        if (!selectedClassId) return;
        const data = await reportService.getSessionReport(
          selectedClassId,
          academicYear,
          threshold,
          minPct === '' ? null : Number(minPct),
          maxPct === '' ? null : Number(maxPct)
        );
        setMonthlyReport(data);
      } else if (reportType === 'CUSTOM_RANGE') {
        if (!selectedClassId) return;
        const data = await reportService.getRangeReport(
          selectedClassId,
          startDate,
          endDate,
          threshold,
          minPct === '' ? null : Number(minPct),
          maxPct === '' ? null : Number(maxPct)
        );
        setMonthlyReport(data);
      } else if (reportType === 'STUDENT') {
        if (!selectedStudentId) {
          setStudentHistory(null);
          return;
        }
        const data = await attendanceService.getStudentHistory(selectedStudentId);
        setStudentHistory(data);
      } else if (reportType === 'CLASS_WISE') {
        const rows = await reportService.getClassWiseReport(startDate, endDate, academicYear);
        setClassWiseRows(rows || []);
      } else if (reportType === 'TEACHER_ACTIVITY') {
        const rows = await reportService.getTeacherActivityReport(startDate, endDate);
        setTeacherRows(rows || []);
      } else if (reportType === 'LOW_ATTENDANCE') {
        const rows = await reportService.getLowAttendanceReport(selectedClassId || null, startDate, endDate, threshold);
        setLowRows(rows || []);
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to generate report');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    generateReport();
  }, [
    reportType,
    selectedClassId,
    selectedStudentId,
    dailyDate,
    dailyPeriod,
    selectedYear,
    selectedMonth,
    academicYear,
    startDate,
    endDate,
    threshold,
    minPct,
    maxPct,
  ]);

  const handleExportPdf = () => {
    if (reportType === 'DAILY' && dailyReport) {
      exportDailyReportToPdf(dailyReport);
    } else if (['MONTHLY', 'SESSION', 'CUSTOM_RANGE'].includes(reportType) && monthlyReport) {
      exportMonthlyReportToPdf(monthlyReport);
    } else if (reportType === 'CLASS_WISE') {
      exportGenericTableToPdf(
        'Class-Wise Attendance Report',
        `Period: ${startDate} to ${endDate} | Year: ${academicYear}`,
        ['Class & Section', 'Academic Year', 'Enrolled', 'Working Days', 'Present', 'Absent', 'Leave', 'Attendance %'],
        classWiseRows.map((r) => [
          `${r.className} - Section ${r.section}`,
          r.academicYear,
          r.enrolledStudents,
          r.workingDays,
          r.presentCount,
          r.absentCount,
          r.leaveCount,
          `${r.attendancePercentage}%`,
        ]),
        `Class_Wise_Attendance_${startDate}_${endDate}.pdf`
      );
    } else if (reportType === 'TEACHER_ACTIVITY') {
      exportGenericTableToPdf(
        'Teacher-Wise Attendance Activity Report',
        `Period: ${startDate} to ${endDate}`,
        ['Teacher ID', 'Teacher Name', 'Assigned Classes', 'Sessions Conducted', 'Last Session Date'],
        teacherRows.map((r) => [
          r.teacherCode || `#${r.teacherId}`,
          r.teacherName,
          r.assignedClasses || 'None',
          r.sessionsConducted,
          r.lastSessionDate || 'Never',
        ]),
        `Teacher_Activity_${startDate}_${endDate}.pdf`
      );
    } else if (reportType === 'LOW_ATTENDANCE') {
      exportGenericTableToPdf(
        `Low Attendance Alert Report (Below ${threshold}%)`,
        `Period: ${startDate} to ${endDate}`,
        ['Sch No', 'Student Name', 'Class & Section', 'Roll', 'Present', 'Working Days', 'Attendance %'],
        lowRows.map((r) => [
          r.admissionNumber,
          r.fullName,
          `${r.className} - ${r.section}`,
          r.rollNumber || '-',
          r.presentDays,
          r.totalWorkingDays,
          `${r.attendancePercentage}%`,
        ]),
        `Low_Attendance_Below_${threshold}_${endDate}.pdf`
      );
    } else if (reportType === 'STUDENT' && studentHistory) {
      exportGenericTableToPdf(
        `Student Attendance Report: ${studentHistory.fullName}`,
        `Sch: ${studentHistory.admissionNumber} | ${studentHistory.className} - Section ${studentHistory.section} | Overall: ${studentHistory.overallPercentage}%`,
        ['Date', 'Status', 'Method', 'Recorded By', 'Remarks'],
        (studentHistory.historyRecords || []).map((rec) => [
          rec.attendanceDate || rec.sessionDate || '-',
          rec.status,
          rec.markingMethod || 'MANUAL',
          rec.recordedByName || '-',
          rec.remarks || '-',
        ]),
        `Student_Attendance_${studentHistory.admissionNumber}.pdf`
      );
    } else {
      toast.info('Generate a report with rows before exporting.');
    }
  };

  const handleExportExcel = () => {
    if (reportType === 'DAILY' && dailyReport) {
      exportDailyReportToExcel(dailyReport);
    } else if (['MONTHLY', 'SESSION', 'CUSTOM_RANGE'].includes(reportType) && monthlyReport) {
      exportMonthlyReportToExcel(monthlyReport);
    } else if (reportType === 'CLASS_WISE') {
      exportGenericRowsToExcel(
        'Class-Wise Attendance',
        classWiseRows.map((r) => ({
          Class: `${r.className} - Section ${r.section}`,
          'Academic Year': r.academicYear,
          Enrolled: r.enrolledStudents,
          'Working Days': r.workingDays,
          Present: r.presentCount,
          Absent: r.absentCount,
          Leave: r.leaveCount,
          'Attendance %': r.attendancePercentage,
        })),
        `Class_Wise_Attendance_${startDate}_${endDate}.xlsx`
      );
    } else if (reportType === 'TEACHER_ACTIVITY') {
      exportGenericRowsToExcel(
        'Teacher Activity',
        teacherRows.map((r) => ({
          'Teacher ID': r.teacherCode || `#${r.teacherId}`,
          Name: r.teacherName,
          'Assigned Classes': r.assignedClasses || 'None',
          'Sessions Conducted': r.sessionsConducted,
          'Last Session Date': r.lastSessionDate || 'Never',
        })),
        `Teacher_Activity_${startDate}_${endDate}.xlsx`
      );
    } else if (reportType === 'LOW_ATTENDANCE') {
      exportGenericRowsToExcel(
        'Low Attendance',
        lowRows.map((r) => ({
          'Scholar No': r.admissionNumber,
          Name: r.fullName,
          Class: `${r.className} - Section ${r.section}`,
          Roll: r.rollNumber || '',
          Present: r.presentDays,
          Absent: r.absentDays,
          Leave: r.leaveDays,
          'Working Days': r.totalWorkingDays,
          'Attendance %': r.attendancePercentage,
        })),
        `Low_Attendance_Below_${threshold}.xlsx`
      );
    } else if (reportType === 'STUDENT' && studentHistory) {
      exportGenericRowsToExcel(
        'Student History',
        (studentHistory.historyRecords || []).map((rec) => ({
          Date: rec.attendanceDate || rec.sessionDate || '-',
          Status: rec.status,
          Method: rec.markingMethod || 'MANUAL',
          'Recorded By': rec.recordedByName || '-',
          Remarks: rec.remarks || '',
        })),
        `Student_Attendance_${studentHistory.admissionNumber}.xlsx`
      );
    } else {
      toast.info('Generate a report with rows before exporting.');
    }
  };

  const q = searchText.trim().toLowerCase();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 no-print">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">{t('reportsTitle')}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Formula: (Present Days / Total Working Days) &times; 100 — excluding Sundays, weekly offs, public holidays, vacations &amp; future dates
          </p>
        </div>

        {/* All 8 Report Switcher Pills */}
        <div className="flex flex-wrap gap-1.5 bg-slate-200/70 dark:bg-slate-800 p-1.5 rounded-xl">
          {REPORT_TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setReportType(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                reportType === tab.id
                  ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap items-end gap-3 text-xs no-print">
        <div>
          <label className="block text-slate-500 font-semibold mb-1">Section</label>
          <select
            value={sectionFilter}
            onChange={(e) => {
              const sec = e.target.value;
              setSectionFilter(sec);
              const matched = classes.filter((c) => !sec || c.section === sec);
              if (matched.length > 0 && !matched.some((c) => String(c.id) === String(selectedClassId))) {
                setSelectedClassId(String(matched[0].id));
              }
            }}
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold"
          >
            <option value="">All (A–D)</option>
            {['A', 'B', 'C', 'D'].map((s) => (
              <option key={s} value={s}>Sec {s}</option>
            ))}
          </select>
        </div>

        {['DAILY', 'MONTHLY', 'SESSION', 'CUSTOM_RANGE', 'STUDENT', 'LOW_ATTENDANCE'].includes(reportType) && (
          <div>
            <label className="block text-slate-500 font-semibold mb-1">Class &amp; Section</label>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
            >
              {reportType === 'LOW_ATTENDANCE' && <option value="">All Accessible Classes</option>}
              {filteredClassesForDropdown.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.className} - Section {c.section}
                </option>
              ))}
            </select>
          </div>
        )}

        {reportType === 'STUDENT' && (
          <div>
            <label className="block text-slate-500 font-semibold mb-1">Select Student</label>
            <select
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold min-w-[200px]"
            >
              {studentsInClass.length === 0 && <option value="">No students in class</option>}
              {studentsInClass.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.fullName} ({st.admissionNumber})
                </option>
              ))}
            </select>
          </div>
        )}

        {reportType === 'DAILY' && (
          <>
            <div>
              <label className="block text-slate-500 font-semibold mb-1">Date</label>
              <input
                type="date"
                value={dailyDate}
                onChange={(e) => setDailyDate(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold"
              />
            </div>
            <div>
              <label className="block text-slate-500 font-semibold mb-1">Period / Slot</label>
              <select
                value={dailyPeriod}
                onChange={(e) => setDailyPeriod(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold"
              >
                <option value="">Auto (First Recorded)</option>
                {STANDARD_PERIODS.map((p) => (
                  <option key={p} value={p}>{PERIOD_LABELS[p] || p}</option>
                ))}
              </select>
            </div>
          </>
        )}

        {reportType === 'MONTHLY' && (
          <>
            <div>
              <label className="block text-slate-500 font-semibold mb-1">Month</label>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold"
              >
                {[
                  'January', 'February', 'March', 'April', 'May', 'June',
                  'July', 'August', 'September', 'October', 'November', 'December'
                ].map((m, idx) => (
                  <option key={m} value={idx + 1}>{m}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-500 font-semibold mb-1">Year</label>
              <input
                type="number"
                min="2000"
                max="2100"
                value={selectedYear}
                onChange={(e) => setSelectedYear(Math.max(2000, Math.min(2100, Number(e.target.value) || 2026)))}
                className="w-24 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold"
              />
            </div>
          </>
        )}

        {['SESSION', 'CLASS_WISE'].includes(reportType) && (
          <div>
            <label className="block text-slate-500 font-semibold mb-1">Academic Year</label>
            <select
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold"
            >
              {['2025-2026', '2026-2027', '2027-2028'].map((yr) => (
                <option key={yr} value={yr}>{yr} (Apr–Mar)</option>
              ))}
            </select>
          </div>
        )}

        {['CUSTOM_RANGE', 'CLASS_WISE', 'TEACHER_ACTIVITY', 'LOW_ATTENDANCE'].includes(reportType) && (
          <>
            <div>
              <label className="block text-slate-500 font-semibold mb-1">Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold"
              />
            </div>
            <div>
              <label className="block text-slate-500 font-semibold mb-1">End Date</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold"
              />
            </div>
          </>
        )}

        {['MONTHLY', 'SESSION', 'CUSTOM_RANGE', 'LOW_ATTENDANCE'].includes(reportType) && (
          <div>
            <label className="block text-slate-500 font-semibold mb-1">Threshold (%)</label>
            <input
              type="number"
              value={threshold}
              onChange={(e) => setThreshold(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
              min="0"
              max="100"
              className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold"
            />
          </div>
        )}

        {['MONTHLY', 'SESSION', 'CUSTOM_RANGE'].includes(reportType) && (
          <>
            <div>
              <label className="block text-slate-500 font-semibold mb-1">% Range Preset</label>
              <select
                value={selectedBucket}
                onChange={(e) => {
                  const label = e.target.value;
                  setSelectedBucket(label);
                  const found = RANGE_PRESETS.find((p) => p.label === label);
                  if (found) {
                    setMinPct(found.min === '' ? '' : String(found.min));
                    setMaxPct(found.max === '' ? '' : String(found.max));
                  }
                }}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold"
              >
                {RANGE_PRESETS.map((p) => (
                  <option key={p.label} value={p.label}>{p.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-500 font-semibold mb-1">Min %</label>
              <input
                type="number"
                min="0"
                max="100"
                value={minPct}
                onChange={(e) => { setSelectedBucket('CUSTOM'); setMinPct(e.target.value); }}
                className="w-16 px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold"
              />
            </div>
            <div>
              <label className="block text-slate-500 font-semibold mb-1">Max %</label>
              <input
                type="number"
                min="0"
                max="100"
                value={maxPct}
                onChange={(e) => { setSelectedBucket('CUSTOM'); setMaxPct(e.target.value); }}
                className="w-16 px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold"
              />
            </div>
          </>
        )}

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-8" />
          <label className="block text-slate-500 font-semibold mb-1">Search Rows</label>
          <input
            type="text"
            value={searchText}
            onChange={(e) => { setSearchText(e.target.value); setPage(1); }}
            placeholder="Name, ID, class..."
            className="pl-7 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 w-44"
          />
        </div>

        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={handleExportPdf}
            className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg font-semibold flex items-center gap-1.5 shadow-sm transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span>PDF</span>
          </button>
          <button
            onClick={handleExportExcel}
            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold flex items-center gap-1.5 shadow-sm transition"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Excel</span>
          </button>
          <button
            onClick={() => window.print()}
            className="px-3 py-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-lg font-semibold flex items-center gap-1.5 transition"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print</span>
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg">
          {errorMessage}
        </div>
      )}

      {/* 1. DAILY REPORT */}
      {reportType === 'DAILY' && dailyReport && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm text-center">
            <div className="p-2"><div className="text-xl font-black">{dailyReport.totalEnrolled}</div><div className="text-[11px] text-slate-500">Enrolled</div></div>
            <div className="p-2"><div className="text-xl font-black text-emerald-600">{dailyReport.presentCount}</div><div className="text-[11px] text-slate-500">Present</div></div>
            <div className="p-2"><div className="text-xl font-black text-red-600">{dailyReport.absentCount}</div><div className="text-[11px] text-slate-500">Absent</div></div>
            <div className="p-2"><div className="text-xl font-black text-amber-600">{dailyReport.leaveCount}</div><div className="text-[11px] text-slate-500">On Leave</div></div>
            <div className="p-2"><div className="text-xl font-black text-blue-600">{dailyReport.attendancePercentage}%</div><div className="text-[11px] text-slate-500">Attendance %</div></div>
          </div>

          <AttendanceBreakdownChart
            present={dailyReport.presentCount}
            absent={dailyReport.absentCount}
            leave={dailyReport.leaveCount}
            title={`Daily Attendance Split (${dailyReport.className} - Sec ${dailyReport.section})`}
          />

          {(() => {
            const rows = (dailyReport.records || []).filter(
              (r) => !q || r.fullName?.toLowerCase().includes(q) || r.admissionNumber?.toLowerCase().includes(q)
            );
            const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
            const safePage = Math.min(page, totalPages);
            const slice = rows.slice((safePage - 1) * pageSize, safePage * pageSize);
            return (
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 font-bold text-xs">
                  Daily Attendance: {dailyReport.className} - Section {dailyReport.section} ({dailyReport.reportDate})
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800/40 text-slate-600 dark:text-slate-300 uppercase text-[11px] font-semibold border-b">
                      <tr>
                        <th className="px-5 py-3">#</th>
                        <th className="px-5 py-3">Sch No</th>
                        <th className="px-5 py-3">Student Name</th>
                        <th className="px-5 py-3">Roll No</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3">Method</th>
                        <th className="px-5 py-3">Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {slice.map((r, idx) => (
                        <tr key={r.studentId}>
                          <td className="px-5 py-3 text-slate-400">{(safePage - 1) * pageSize + idx + 1}</td>
                          <td className="px-5 py-3 font-mono font-semibold">{r.admissionNumber}</td>
                          <td className="px-5 py-3 font-bold">{r.fullName}</td>
                          <td className="px-5 py-3">{r.rollNumber || '-'}</td>
                          <td className="px-5 py-3"><StatusBadge status={r.status} /></td>
                          <td className="px-5 py-3 font-mono text-[11px] text-slate-500">{r.markingMethod || 'MANUAL'}</td>
                          <td className="px-5 py-3 text-slate-500 italic">{r.remarks || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pagination totalItems={rows.length} currentPage={safePage} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={(sz) => { setPageSize(sz); setPage(1); }} />
              </div>
            );
          })()}
        </div>
      )}

      {/* 2, 3, 8. MONTHLY / SESSION / CUSTOM DATE RANGE REPORT */}
      {['MONTHLY', 'SESSION', 'CUSTOM_RANGE'].includes(reportType) && monthlyReport && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm text-center">
            <div className="p-2"><div className="text-xl font-black">{monthlyReport.totalWorkingDays}</div><div className="text-[11px] text-slate-500">Working Days / Sessions</div></div>
            <div className="p-2"><div className="text-xl font-black text-blue-600">{monthlyReport.overallClassPercentage}%</div><div className="text-[11px] text-slate-500">Class Average</div></div>
            <div className="p-2"><div className="text-xl font-black text-indigo-600">{monthlyReport.matchingStudentsCount ?? monthlyReport.studentSummaries.length}</div><div className="text-[11px] text-slate-500">Matching Students</div></div>
            <div className="p-2"><div className="text-xl font-black text-red-600">{monthlyReport.studentSummaries.filter((s) => s.belowThreshold).length}</div><div className="text-[11px] text-slate-500">Below {monthlyReport.thresholdPercentage}%</div></div>
          </div>

          {monthlyReport.studentSummaries?.length > 0 && (
            <AttendancePercentageChart
              title={`Student Attendance % Overview (${monthlyReport.className} - Sec ${monthlyReport.section})`}
              threshold={threshold}
              items={monthlyReport.studentSummaries.slice(0, 12).map((s) => ({
                label: s.fullName.split(' ')[0],
                sublabel: s.admissionNumber,
                value: s.attendancePercentage,
              }))}
            />
          )}

          {(() => {
            const rows = (monthlyReport.studentSummaries || []).filter(
              (s) => !q || s.fullName?.toLowerCase().includes(q) || s.admissionNumber?.toLowerCase().includes(q)
            );
            const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
            const safePage = Math.min(page, totalPages);
            const slice = rows.slice((safePage - 1) * pageSize, safePage * pageSize);
            return (
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 flex justify-between text-xs font-bold">
                  <span>{monthlyReport.className} - Section {monthlyReport.section}</span>
                  <span className="text-slate-500 font-normal">Formula: (Present / Working Days) &times; 100</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800/40 text-slate-600 dark:text-slate-300 uppercase text-[11px] font-semibold border-b">
                      <tr>
                        <th className="px-5 py-3">#</th>
                        <th className="px-5 py-3">Sch No</th>
                        <th className="px-5 py-3">Student Name</th>
                        <th className="px-5 py-3">Roll</th>
                        <th className="px-5 py-3 text-center">Present</th>
                        <th className="px-5 py-3 text-center">Absent</th>
                        <th className="px-5 py-3 text-center">Leave</th>
                        <th className="px-5 py-3 text-center">Attendance %</th>
                        <th className="px-5 py-3 text-right">Alert</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {slice.map((s, idx) => (
                        <tr key={s.studentId} className={s.belowThreshold ? 'bg-red-50/40 dark:bg-red-950/20' : ''}>
                          <td className="px-5 py-3 text-slate-400">{(safePage - 1) * pageSize + idx + 1}</td>
                          <td className="px-5 py-3 font-mono font-semibold">{s.admissionNumber}</td>
                          <td className="px-5 py-3 font-bold">{s.fullName}</td>
                          <td className="px-5 py-3">{s.rollNumber || '-'}</td>
                          <td className="px-5 py-3 text-center font-bold text-emerald-600">{s.presentDays}</td>
                          <td className="px-5 py-3 text-center font-bold text-red-600">{s.absentDays}</td>
                          <td className="px-5 py-3 text-center font-bold text-amber-600">{s.leaveDays}</td>
                          <td className="px-5 py-3 text-center font-black">{s.attendancePercentage}%</td>
                          <td className="px-5 py-3 text-right">
                            {s.belowThreshold ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setNoticeStudent(s);
                                  setNoticeChannel('ALL');
                                  setNoticeEmail('');
                                  setNoticePhone('');
                                  setNoticeCustomMsg(
                                    `Dear Parent/Guardian, your ward ${s.fullName} (Scholar No: ${s.admissionNumber}, ${monthlyReport.className} - Sec ${monthlyReport.section}) has ${s.attendancePercentage}% attendance (below ${monthlyReport.thresholdPercentage}%). Please meet the teacher.`
                                  );
                                  setIssuedNoticePass(null);
                                  setNoticeError('');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold"
                              >
                                <BellRing className="w-3 h-3" />
                                <span>Notice Pass</span>
                              </button>
                            ) : (
                              <span className="text-emerald-600 font-semibold text-[11px]">Normal</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pagination totalItems={rows.length} currentPage={safePage} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={(sz) => { setPageSize(sz); setPage(1); }} />
              </div>
            );
          })()}
        </div>
      )}

      {/* 4. STUDENT-WISE ATTENDANCE REPORT */}
      {reportType === 'STUDENT' && studentHistory && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm text-center">
            <div><div className="text-xl font-black">{studentHistory.totalWorkingDays ?? studentHistory.totalSessions}</div><div className="text-[11px] text-slate-500">Working Days</div></div>
            <div><div className="text-xl font-black text-emerald-600">{studentHistory.presentCount}</div><div className="text-[11px] text-slate-500">Present</div></div>
            <div><div className="text-xl font-black text-red-600">{studentHistory.absentCount}</div><div className="text-[11px] text-slate-500">Absent</div></div>
            <div><div className="text-xl font-black text-amber-600">{studentHistory.leaveCount || 0}</div><div className="text-[11px] text-slate-500">Leave</div></div>
            <div><div className="text-xl font-black text-purple-600">{studentHistory.lateCount || 0}</div><div className="text-[11px] text-slate-500">Late</div></div>
            <div><div className="text-xl font-black text-blue-600">{studentHistory.overallPercentage}%</div><div className="text-[11px] text-slate-500">Percentage</div></div>
          </div>

          {studentHistory.monthlySummaries?.length > 0 && (
            <AttendancePercentageChart
              title={`Monthly Attendance Trend — ${studentHistory.fullName} (${studentHistory.className} - Sec ${studentHistory.section})`}
              threshold={threshold}
              items={studentHistory.monthlySummaries.map((m) => ({
                label: m.monthKey,
                value: m.percentage,
                sublabel: `${m.present}/${m.total}`,
              }))}
            />
          )}

          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="px-5 py-3 border-b bg-slate-50 dark:bg-slate-800/60 font-bold text-xs">
              Daily Attendance History — {studentHistory.fullName} ({studentHistory.admissionNumber})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/40 uppercase text-[11px] font-semibold border-b">
                  <tr>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Method</th>
                    <th className="px-5 py-3">Recorded By</th>
                    <th className="px-5 py-3">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(studentHistory.historyRecords || []).map((rec) => (
                    <tr key={rec.id}>
                      <td className="px-5 py-3 font-mono">{rec.attendanceDate || rec.sessionDate || '-'}</td>
                      <td className="px-5 py-3"><StatusBadge status={rec.status} /></td>
                      <td className="px-5 py-3 font-mono text-[11px]">{rec.markingMethod}</td>
                      <td className="px-5 py-3">{rec.recordedByName}</td>
                      <td className="px-5 py-3 text-slate-500">{rec.remarks || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 5. CLASS-WISE REPORT */}
      {reportType === 'CLASS_WISE' && (
        <div className="space-y-4">
          {classWiseRows.length > 0 && (
            <AttendancePercentageChart
              title="Class-Wise Attendance Percentage Comparison"
              threshold={threshold}
              items={classWiseRows.slice(0, 12).map((r) => ({
                label: `${r.className.replace('Class ', 'C')}-${r.section}`,
                value: r.attendancePercentage,
                sublabel: `${r.enrolledStudents} students`,
              }))}
            />
          )}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/40 uppercase text-[11px] font-semibold border-b">
                  <tr>
                    <th className="px-5 py-3">Class &amp; Section</th>
                    <th className="px-5 py-3">Academic Year</th>
                    <th className="px-5 py-3 text-center">Enrolled</th>
                    <th className="px-5 py-3 text-center">Working Days</th>
                    <th className="px-5 py-3 text-center">Present</th>
                    <th className="px-5 py-3 text-center">Absent</th>
                    <th className="px-5 py-3 text-center">Leave</th>
                    <th className="px-5 py-3 text-center">Attendance %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {classWiseRows
                    .filter((r) => !q || `${r.className} ${r.section}`.toLowerCase().includes(q))
                    .map((r) => (
                      <tr key={r.classId}>
                        <td className="px-5 py-3 font-bold text-blue-700">{r.className} - Section {r.section}</td>
                        <td className="px-5 py-3">{r.academicYear}</td>
                        <td className="px-5 py-3 text-center font-semibold">{r.enrolledStudents}</td>
                        <td className="px-5 py-3 text-center">{r.workingDays}</td>
                        <td className="px-5 py-3 text-center font-bold text-emerald-600">{r.presentCount}</td>
                        <td className="px-5 py-3 text-center font-bold text-red-600">{r.absentCount}</td>
                        <td className="px-5 py-3 text-center font-bold text-amber-600">{r.leaveCount}</td>
                        <td className="px-5 py-3 text-center font-black">{r.attendancePercentage}%</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 6. TEACHER ACTIVITY REPORT */}
      {reportType === 'TEACHER_ACTIVITY' && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/40 uppercase text-[11px] font-semibold border-b">
                <tr>
                  <th className="px-5 py-3">Teacher ID</th>
                  <th className="px-5 py-3">Teacher Name</th>
                  <th className="px-5 py-3">Assigned Class Sections</th>
                  <th className="px-5 py-3 text-center">Sessions Marked</th>
                  <th className="px-5 py-3">Last Session Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {teacherRows
                  .filter((r) => !q || r.teacherName?.toLowerCase().includes(q) || r.teacherCode?.toLowerCase().includes(q))
                  .map((r) => (
                    <tr key={r.teacherId}>
                      <td className="px-5 py-3 font-mono font-bold text-blue-700">{r.teacherCode || `#${r.teacherId}`}</td>
                      <td className="px-5 py-3 font-bold">{r.teacherName}</td>
                      <td className="px-5 py-3">{r.assignedClasses || 'None assigned'}</td>
                      <td className="px-5 py-3 text-center font-extrabold text-emerald-600">{r.sessionsConducted}</td>
                      <td className="px-5 py-3 font-mono">{r.lastSessionDate || 'Never'}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 7. LOW ATTENDANCE REPORT */}
      {reportType === 'LOW_ATTENDANCE' && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b bg-rose-50/70 dark:bg-rose-950/30 flex items-center justify-between text-xs font-bold text-rose-900 dark:text-rose-100">
            <span>Students Below {threshold}% Attendance ({lowRows.length})</span>
            <span>{startDate} to {endDate}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/40 uppercase text-[11px] font-semibold border-b">
                <tr>
                  <th className="px-5 py-3">Sch No</th>
                  <th className="px-5 py-3">Student Name</th>
                  <th className="px-5 py-3">Class &amp; Section</th>
                  <th className="px-5 py-3 text-center">Present</th>
                  <th className="px-5 py-3 text-center">Absent</th>
                  <th className="px-5 py-3 text-center">Working Days</th>
                  <th className="px-5 py-3 text-center">Attendance %</th>
                  <th className="px-5 py-3 text-right">Notice Pass</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {lowRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-5 py-8 text-center text-slate-400">
                      No students fall below {threshold}% in the selected period.
                    </td>
                  </tr>
                ) : (
                  lowRows
                    .filter((r) => !q || r.fullName?.toLowerCase().includes(q) || r.admissionNumber?.toLowerCase().includes(q))
                    .map((r) => (
                      <tr key={`${r.studentId}-${r.classId}`} className="bg-red-50/30 dark:bg-red-950/10">
                        <td className="px-5 py-3 font-mono font-semibold">{r.admissionNumber}</td>
                        <td className="px-5 py-3 font-bold">{r.fullName}</td>
                        <td className="px-5 py-3 text-blue-700 font-semibold">{r.className} - Section {r.section}</td>
                        <td className="px-5 py-3 text-center font-bold text-emerald-600">{r.presentDays}</td>
                        <td className="px-5 py-3 text-center font-bold text-red-600">{r.absentDays}</td>
                        <td className="px-5 py-3 text-center">{r.totalWorkingDays}</td>
                        <td className="px-5 py-3 text-center font-black text-red-600">{r.attendancePercentage}%</td>
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setNoticeStudent(r);
                              setNoticeChannel('ALL');
                              setNoticeEmail('');
                              setNoticePhone('');
                              setNoticeCustomMsg(
                                `Dear Parent/Guardian, your ward ${r.fullName} (Scholar No: ${r.admissionNumber}, ${r.className} - Sec ${r.section}) has ${r.attendancePercentage}% attendance (below ${threshold}%). Please meet the teacher.`
                              );
                              setIssuedNoticePass(null);
                              setNoticeError('');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold"
                          >
                            <BellRing className="w-3 h-3" />
                            <span>Notice Pass</span>
                          </button>
                        </td>
                      </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {isLoading && (
        <div className="text-center py-6 text-xs text-slate-400">Generating report...</div>
      )}

      {/* Guardian Low-Attendance Alert Notice Pass Modal */}
      {noticeStudent && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200 dark:border-slate-700">
            <div className="px-5 py-3.5 border-b border-slate-100 bg-rose-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BellRing className="w-4 h-4" />
                <div>
                  <h4 className="text-sm font-bold">Parent / Guardian Attendance Alert Pass</h4>
                  <p className="text-[11px] text-rose-100">
                    {noticeStudent.fullName} ({noticeStudent.admissionNumber}) &bull; {noticeStudent.attendancePercentage}%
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
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Guardian Mobile (SMS)</label>
                      <input
                        type="tel"
                        value={noticePhone}
                        onChange={(e) => setNoticePhone(e.target.value)}
                        placeholder="10-digit mobile"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Guardian Email (Optional)</label>
                      <input
                        type="email"
                        value={noticeEmail}
                        onChange={(e) => setNoticeEmail(e.target.value)}
                        placeholder="parent@gmail.com"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Notice Delivery Mode</label>
                    <select
                      value={noticeChannel}
                      onChange={(e) => setNoticeChannel(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold"
                    >
                      <option value="ALL">Send Email/SMS + Frame Printable Notice Pass</option>
                      <option value="EMAIL">Email Alert + Notice Pass</option>
                      <option value="SMS">SMS Alert + Notice Pass</option>
                      <option value="PRINT_PASS">Generate Printable Notice Pass Only</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Notice Message</label>
                    <textarea
                      rows={4}
                      value={noticeCustomMsg}
                      onChange={(e) => setNoticeCustomMsg(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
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
                      disabled={sendingNotice}
                      onClick={async () => {
                        setSendingNotice(true);
                        setNoticeError('');
                        try {
                          const res = await noticeService.sendNotice({
                            studentId: noticeStudent.studentId,
                            thresholdPercentage: threshold || 50.0,
                            periodLabel: `${startDate} to ${endDate}`,
                            channel: noticeChannel,
                            guardianEmail: noticeEmail,
                            guardianPhone: noticePhone,
                            customMessage: noticeCustomMsg,
                          });
                          setIssuedNoticePass(res);
                        } catch (err) {
                          setNoticeError(err.message || 'Failed to issue guardian notice');
                        } finally {
                          setSendingNotice(false);
                        }
                      }}
                      className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold inline-flex items-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{sendingNotice ? 'Processing...' : 'Send & Generate Notice Pass'}</span>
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
