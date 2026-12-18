import * as XLSX from 'xlsx';

/**
 * Prevents CSV / Excel formula injection by escaping cells starting with =, +, -, @, tab, or CR.
 */
export function sanitizeSpreadsheetCell(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  const str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function sanitizeRow(row) {
  const out = {};
  Object.entries(row || {}).forEach(([k, v]) => {
    out[k] = sanitizeSpreadsheetCell(v);
  });
  return out;
}

export function exportDailyReportToExcel(report) {
  const rows = (report.records || []).map((r, idx) =>
    sanitizeRow({
      'S.No': idx + 1,
      'Scholar Number': r.admissionNumber,
      'Student Name': r.fullName,
      'Roll Number': r.rollNumber || '',
      'Status': r.status,
      'Marking Method': r.markingMethod || 'MANUAL',
      'Remarks': r.remarks || '',
      'Date': report.reportDate,
      'Class': report.className,
      'Section': report.section,
    })
  );

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Daily Attendance');
  XLSX.writeFile(workbook, `Daily_Attendance_${report.className}_${report.section}_${report.reportDate}.xlsx`);
}

export function exportMonthlyReportToExcel(report) {
  const threshold = report.thresholdPercentage ?? 50;
  const isSession = Boolean(report.academicYear) || report.month === 0;
  const rows = (report.studentSummaries || []).map((s, idx) =>
    sanitizeRow({
      'S.No': idx + 1,
      'Scholar Number': s.admissionNumber,
      'Student Name': s.fullName,
      'Roll Number': s.rollNumber || '',
      'Present Days': s.presentDays,
      'Half Days': s.halfDays || 0,
      'Absent Days': s.absentDays,
      'Leave Days': s.leaveDays,
      'Total Working Days': s.totalSessions,
      'Attendance %': s.attendancePercentage,
      'Below Threshold Alert': s.belowThreshold ? `YES (< ${threshold}%)` : 'NO',
    })
  );

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, isSession ? 'Session Attendance' : 'Monthly Attendance');
  const fileSuffix = isSession
    ? `Session_${(report.academicYear || `${report.year}-${report.year + 1}`).replace(/[^a-zA-Z0-9_-]/g, '_')}`
    : `${report.year}_${report.month}`;
  XLSX.writeFile(workbook, `Attendance_${report.className}_${report.section}_${fileSuffix}.xlsx`);
}

export function exportGenericRowsToExcel(sheetName, rows, filename) {
  const safeRows = rows && rows.length > 0 ? rows.map(sanitizeRow) : [{ Info: 'No data' }];
  const worksheet = XLSX.utils.json_to_sheet(safeRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName || 'Report');
  XLSX.writeFile(workbook, filename || 'Attendance_Report.xlsx');
}
