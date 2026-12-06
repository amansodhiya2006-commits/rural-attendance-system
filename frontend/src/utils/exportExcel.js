import * as XLSX from 'xlsx';

export function exportDailyReportToExcel(report) {
  const rows = (report.records || []).map((r, idx) => ({
    'S.No': idx + 1,
    'Admission Number': r.admissionNumber,
    'Student Name': r.fullName,
    'Roll Number': r.rollNumber || '',
    'Status': r.status,
    'Marking Method': r.markingMethod || 'MANUAL',
    'Remarks': r.remarks || '',
    'Date': report.reportDate,
    'Class': report.className,
    'Section': report.section,
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Daily Attendance');
  XLSX.writeFile(workbook, `Daily_Attendance_${report.className}_${report.section}_${report.reportDate}.xlsx`);
}

export function exportMonthlyReportToExcel(report) {
  const rows = (report.studentSummaries || []).map((s, idx) => ({
    'S.No': idx + 1,
    'Admission Number': s.admissionNumber,
    'Student Name': s.fullName,
    'Roll Number': s.rollNumber || '',
    'Present Days': s.presentDays,
    'Absent Days': s.absentDays,
    'Leave Days': s.leaveDays,
    'Total Conducted': s.totalSessions,
    'Attendance %': s.attendancePercentage,
    'Below Threshold Alert': s.belowThreshold ? 'YES (< 75%)' : 'NO',
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Monthly Attendance');
  XLSX.writeFile(workbook, `Monthly_Attendance_${report.className}_${report.section}_${report.year}_${report.month}.xlsx`);
}
