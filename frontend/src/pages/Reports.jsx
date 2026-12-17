import React, { useState, useEffect } from 'react';
import {
  FileText,
  Calendar,
  BookOpen,
  Download,
  Printer,
  FileSpreadsheet,
  AlertTriangle,
  Percent,
  CheckCircle,
  XCircle,
  Clock,
  Filter,
  BellRing,
  Send,
  Mail,
  MessageSquare,
  X
} from 'lucide-react';
import { classService } from '../services/classService';
import { reportService } from '../services/reportService';
import { noticeService } from '../services/noticeService';
import { exportDailyReportToPdf, exportMonthlyReportToPdf } from '../utils/exportPdf';
import { exportDailyReportToExcel, exportMonthlyReportToExcel } from '../utils/exportExcel';
import StatusBadge from '../components/common/StatusBadge';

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
  // Indian academic year starts April (month 4)
  return now.getMonth() + 1 >= 4 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
};

export default function Reports() {
  const [reportType, setReportType] = useState('DAILY'); // 'DAILY', 'MONTHLY', or 'SESSION'
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');

  // Daily Filters
  const [dailyDate, setDailyDate] = useState(
    () => new Date().toLocaleDateString('en-CA')
  );
  const [dailyPeriod, setDailyPeriod] = useState('');

  // Monthly & Session Filters
  const currentDate = new Date();
  const [selectedYear, setSelectedYear] = useState(currentDate.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(currentDate.getMonth() + 1);
  const [academicYear, setAcademicYear] = useState(getDefaultAcademicYear);
  const [threshold, setThreshold] = useState(50.0);
  const [minPct, setMinPct] = useState('');
  const [maxPct, setMaxPct] = useState('');
  const [selectedBucket, setSelectedBucket] = useState('ALL');

  // Report Data
  const [dailyReport, setDailyReport] = useState(null);
  const [monthlyReport, setMonthlyReport] = useState(null);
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
          setSelectedClassId(cls[0].id);
        }
      } catch (err) {
        console.warn('Error loading classes:', err);
      }
    }
    initClasses();
  }, []);

  const generateReport = async () => {
    if (!selectedClassId) return;
    setIsLoading(true);
    setErrorMessage('');
    try {
      if (reportType === 'DAILY') {
        const data = await reportService.getDailyReport(selectedClassId, dailyDate, dailyPeriod);
        setDailyReport(data);
      } else if (reportType === 'MONTHLY') {
        const data = await reportService.getMonthlyReport(
          selectedClassId,
          selectedYear,
          selectedMonth,
          threshold,
          minPct === '' ? null : Number(minPct),
          maxPct === '' ? null : Number(maxPct)
        );
        setMonthlyReport(data);
      } else {
        const data = await reportService.getSessionReport(
          selectedClassId,
          academicYear,
          threshold,
          minPct === '' ? null : Number(minPct),
          maxPct === '' ? null : Number(maxPct)
        );
        setMonthlyReport(data);
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to generate report');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    generateReport();
  }, [reportType, selectedClassId, dailyDate, dailyPeriod, selectedYear, selectedMonth, academicYear, threshold, minPct, maxPct]);

  const handleExportPdf = () => {
    if (reportType === 'DAILY' && dailyReport) {
      exportDailyReportToPdf(dailyReport);
    } else if ((reportType === 'MONTHLY' || reportType === 'SESSION') && monthlyReport) {
      exportMonthlyReportToPdf(monthlyReport);
    }
  };

  const handleExportExcel = () => {
    if (reportType === 'DAILY' && dailyReport) {
      exportDailyReportToExcel(dailyReport);
    } else if ((reportType === 'MONTHLY' || reportType === 'SESSION') && monthlyReport) {
      exportMonthlyReportToExcel(monthlyReport);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header and Type Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Attendance Reports & Analytics</h2>
          <p className="text-xs text-slate-500 mt-1">
            Generate verifiable daily, monthly, and full academic session attendance audits with PDF and Excel export
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto bg-slate-200/60 p-1 rounded-xl">
          <button
            onClick={() => setReportType('DAILY')}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition ${
              reportType === 'DAILY'
                ? 'bg-white text-blue-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Daily Report
          </button>
          <button
            onClick={() => setReportType('MONTHLY')}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition ${
              reportType === 'MONTHLY'
                ? 'bg-white text-blue-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Monthly Summary
          </button>
          <button
            onClick={() => setReportType('SESSION')}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition ${
              reportType === 'SESSION'
                ? 'bg-white text-blue-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Full Session ({academicYear})
          </button>
        </div>
      </div>

      {/* Filter Card */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-center gap-4 text-xs no-print">
        <div>
          <label className="block text-slate-500 font-semibold mb-1">Select Class</label>
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-300 font-bold text-slate-800"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.className} - Section {c.section}
              </option>
            ))}
          </select>
        </div>

        {reportType === 'DAILY' ? (
          <>
            <div>
              <label className="block text-slate-500 font-semibold mb-1">Date</label>
              <input
                type="date"
                value={dailyDate}
                onChange={(e) => setDailyDate(e.target.value)}
                className="px-3 py-1 rounded-lg border border-slate-300 font-semibold text-slate-800"
              />
            </div>

            <div>
              <label className="block text-slate-500 font-semibold mb-1">Period / Slot</label>
              <select
                value={dailyPeriod}
                onChange={(e) => setDailyPeriod(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 font-semibold text-slate-800"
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
                  return (
                    <option key={p} value={p}>
                      {PERIOD_LABELS[p] || p}{recorded ? ' ✓ (Recorded)' : ''}
                    </option>
                  );
                })}
              </select>
            </div>
          </>
        ) : (
          <>
            {reportType === 'MONTHLY' ? (
              <>
                <div>
                  <label className="block text-slate-500 font-semibold mb-1">Month</label>
                  <select
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(Number(e.target.value))}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 font-semibold"
                  >
                    {[
                      'January', 'February', 'March', 'April', 'May', 'June',
                      'July', 'August', 'September', 'October', 'November', 'December'
                    ].map((m, idx) => (
                      <option key={m} value={idx + 1}>
                        {m}
                      </option>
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
                    onChange={(e) => {
                      const val = Math.max(2000, Math.min(2100, Number(e.target.value) || 2026));
                      setSelectedYear(val);
                    }}
                    className="w-24 px-3 py-1 rounded-lg border border-slate-300 font-semibold"
                  />
                </div>
              </>
            ) : (
              <div>
                <label className="block text-slate-500 font-semibold mb-1">Academic Session</label>
                <select
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 font-semibold text-slate-800"
                >
                  {['2025-2026', '2026-2027', '2027-2028'].map((yr) => (
                    <option key={yr} value={yr}>
                      {yr} (Apr–Mar)
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-slate-500 font-semibold mb-1">
                Threshold Alert (%)
              </label>
              <input
                type="number"
                value={threshold}
                onChange={(e) => {
                  const val = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                  setThreshold(val);
                }}
                min="0"
                max="100"
                className="w-20 px-3 py-1 rounded-lg border border-slate-300 font-semibold"
              />
            </div>

            <div>
              <label className="block text-slate-500 font-semibold mb-1">
                % Range Preset (10% Steps)
              </label>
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
                className="px-3 py-1.5 rounded-lg border border-slate-300 font-semibold text-slate-800"
              >
                {RANGE_PRESETS.map((p) => (
                  <option key={p.label} value={p.label}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-500 font-semibold mb-1">Custom Min %</label>
              <input
                type="number"
                min="0"
                max="100"
                placeholder="0"
                value={minPct}
                onChange={(e) => {
                  setSelectedBucket('CUSTOM');
                  setMinPct(e.target.value);
                }}
                className="w-20 px-3 py-1 rounded-lg border border-slate-300 font-semibold"
              />
            </div>

            <div>
              <label className="block text-slate-500 font-semibold mb-1">Custom Max %</label>
              <input
                type="number"
                min="0"
                max="100"
                placeholder="100"
                value={maxPct}
                onChange={(e) => {
                  setSelectedBucket('CUSTOM');
                  setMaxPct(e.target.value);
                }}
                className="w-20 px-3 py-1 rounded-lg border border-slate-300 font-semibold"
              />
            </div>
          </>
        )}

        {/* Action Buttons: PDF, Excel, Print */}
        <div className="ml-auto flex items-center gap-2 self-end">
          <button
            onClick={handleExportPdf}
            className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg font-semibold flex items-center gap-1.5 shadow-sm transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export PDF</span>
          </button>

          <button
            onClick={handleExportExcel}
            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold flex items-center gap-1.5 shadow-sm transition"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </button>

          <button
            onClick={() => window.print()}
            className="px-3 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 rounded-lg font-semibold flex items-center gap-1.5 transition"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print</span>
          </button>
        </div>
      </div>

      {/* Printable Report View */}
      {reportType === 'DAILY' && dailyReport && (
        <div className="space-y-4">
          {/* Daily Metric Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm text-center">
            <div className="p-2 border-r border-slate-100">
              <div className="text-xl font-black text-slate-900">{dailyReport.totalEnrolled}</div>
              <div className="text-[11px] text-slate-500 font-medium">Total Enrolled</div>
            </div>
            <div className="p-2 border-r border-slate-100">
              <div className="text-xl font-black text-emerald-600">{dailyReport.presentCount}</div>
              <div className="text-[11px] text-slate-500 font-medium">Present</div>
            </div>
            <div className="p-2 border-r border-slate-100">
              <div className="text-xl font-black text-red-600">{dailyReport.absentCount}</div>
              <div className="text-[11px] text-slate-500 font-medium">Absent</div>
            </div>
            <div className="p-2 border-r border-slate-100">
              <div className="text-xl font-black text-amber-600">{dailyReport.leaveCount}</div>
              <div className="text-[11px] text-slate-500 font-medium">On Leave</div>
            </div>
            <div className="col-span-2 sm:col-span-1 p-2">
              <div className="text-xl font-black text-blue-600">{dailyReport.attendancePercentage}%</div>
              <div className="text-[11px] text-slate-500 font-medium">Attendance %</div>
            </div>
          </div>

          {/* Daily Roster Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-100 bg-slate-50 font-bold text-xs text-slate-800">
              Student Attendance Details: {dailyReport.className} - {dailyReport.section} ({dailyReport.reportDate})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] font-semibold border-b border-slate-200">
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
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {dailyReport.records.map((r, idx) => (
                    <tr key={r.studentId} className="hover:bg-slate-50">
                      <td className="px-5 py-3 text-slate-400">{idx + 1}</td>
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
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Monthly or Full Session Report View */}
      {(reportType === 'MONTHLY' || reportType === 'SESSION') && monthlyReport && (
        <div className="space-y-4">
          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm text-center">
            <div className="p-2 border-r border-slate-100">
              <div className="text-xl font-black text-slate-900">{monthlyReport.totalWorkingDays}</div>
              <div className="text-[11px] text-slate-500 font-medium">
                {reportType === 'SESSION' ? `Conducted Sessions (${monthlyReport.academicYear || academicYear})` : 'Conducted Sessions in Month'}
              </div>
            </div>
            <div className="p-2 border-r border-slate-100">
              <div className="text-xl font-black text-blue-600">{monthlyReport.overallClassPercentage}%</div>
              <div className="text-[11px] text-slate-500 font-medium">Class Attendance Average</div>
            </div>
            <div className="p-2 border-r border-slate-100">
              <div className="text-xl font-black text-indigo-600">
                {monthlyReport.matchingStudentsCount ?? monthlyReport.studentSummaries.length}
                <span className="text-xs font-semibold text-slate-400">
                  {' '}/ {monthlyReport.totalEnrolledCount ?? monthlyReport.studentSummaries.length}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 font-medium">
                {minPct !== '' || maxPct !== ''
                  ? `Students in ${minPct || 0}%–${maxPct || 100}% Range`
                  : 'Total Enrolled Students'}
              </div>
            </div>
            <div className="p-2">
              <div className="text-xl font-black text-red-600">
                {monthlyReport.studentSummaries.filter((s) => s.belowThreshold).length}
              </div>
              <div className="text-[11px] text-slate-500 font-medium">
                Students Below {monthlyReport.thresholdPercentage}% Cutoff
              </div>
            </div>
          </div>

          {/* Summary Roster Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-100 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-xs text-slate-800">
                {reportType === 'SESSION'
                  ? `Full Session Breakdown: ${monthlyReport.className} - ${monthlyReport.section} (${monthlyReport.academicYear || academicYear})`
                  : `Monthly Breakdown: ${monthlyReport.className} - ${monthlyReport.section} (${monthlyReport.month}/${monthlyReport.year})`}
              </span>
              <span className="text-[11px] text-slate-500 italic">
                Formula: (Present Days / Total Sessions) * 100
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] font-semibold border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3">#</th>
                    <th className="px-5 py-3">Sch No</th>
                    <th className="px-5 py-3">Student Name</th>
                    <th className="px-5 py-3">Roll</th>
                    <th className="px-5 py-3 text-center">Present</th>
                    <th className="px-5 py-3 text-center">Absent</th>
                    <th className="px-5 py-3 text-center">Leave</th>
                    <th className="px-5 py-3 text-center">Attendance %</th>
                    <th className="px-5 py-3 text-right">Threshold Alert</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {monthlyReport.studentSummaries.map((s, idx) => (
                    <tr
                      key={s.studentId}
                      className={s.belowThreshold ? 'bg-red-50/50 hover:bg-red-50' : 'hover:bg-slate-50'}
                    >
                      <td className="px-5 py-3 text-slate-400">{idx + 1}</td>
                      <td className="px-5 py-3 font-mono font-semibold">{s.admissionNumber}</td>
                      <td className="px-5 py-3 font-bold text-slate-900">{s.fullName}</td>
                      <td className="px-5 py-3">{s.rollNumber || '-'}</td>
                      <td className="px-5 py-3 text-center font-bold text-emerald-600">{s.presentDays}</td>
                      <td className="px-5 py-3 text-center font-bold text-red-600">{s.absentDays}</td>
                      <td className="px-5 py-3 text-center font-bold text-amber-600">{s.leaveDays}</td>
                      <td className="px-5 py-3 text-center font-black text-slate-900">
                        {s.attendancePercentage}%
                      </td>
                      <td className="px-5 py-3 text-right">
                        {s.belowThreshold ? (
                          <div className="inline-flex items-center justify-end gap-2">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 text-red-800 text-[11px] font-bold">
                              <AlertTriangle className="w-3 h-3 text-red-600" />
                              <span>Below {monthlyReport.thresholdPercentage}%</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setNoticeStudent(s);
                                setNoticeChannel('ALL');
                                setNoticeEmail('');
                                setNoticePhone('');
                                setNoticeCustomMsg(
                                  `Dear Parent/Guardian, your ward ${s.fullName} (Scholar No: ${s.admissionNumber}, ${monthlyReport.className} - Sec ${monthlyReport.section}) currently has ${s.attendancePercentage}% attendance, which is below the ${monthlyReport.thresholdPercentage}% requirement. Please meet the class teacher / Principal urgently.`
                                );
                                setIssuedNoticePass(null);
                                setNoticeError('');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold shadow-sm transition"
                              title="Send Alert / Frame Guardian Notice Pass"
                            >
                              <BellRing className="w-3 h-3" />
                              <span>Notice Pass</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-emerald-700 font-semibold text-[11px]">Normal</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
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
                        placeholder="Student's saved phone or enter 10-digit"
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
                      disabled={sendingNotice}
                      onClick={async () => {
                        setSendingNotice(true);
                        setNoticeError('');
                        try {
                          const periodLbl =
                            reportType === 'SESSION'
                              ? `Session ${monthlyReport.academicYear || academicYear}`
                              : `${monthlyReport.month}/${monthlyReport.year}`;
                          const res = await noticeService.sendNotice({
                            studentId: noticeStudent.studentId,
                            thresholdPercentage: monthlyReport.thresholdPercentage || 50.0,
                            periodLabel: periodLbl,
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
