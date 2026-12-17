import jsPDF from 'jspdf';
import 'jspdf-autotable';

export function exportDailyReportToPdf(report) {
  const doc = new jsPDF();

  // Header
  doc.setFontSize(18);
  doc.setTextColor(30, 58, 138); // Dark blue
  doc.text('Government Adarsh Rural School', 14, 20);
  
  doc.setFontSize(14);
  doc.setTextColor(71, 85, 105);
  doc.text(`Daily Attendance Report: ${report.className} - Section ${report.section}`, 14, 28);

  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(`Date: ${report.reportDate} | Generated: ${new Date().toLocaleDateString()}`, 14, 35);

  // Summary Cards Table
  doc.autoTable({
    startY: 42,
    head: [['Total Enrolled', 'Present', 'Absent', 'On Leave', 'Attendance %']],
    body: [
      [
        report.totalEnrolled,
        report.presentCount,
        report.absentCount,
        report.leaveCount,
        `${report.attendancePercentage}%`,
      ],
    ],
    theme: 'grid',
    headStyles: { fillColor: [37, 99, 235], halign: 'center' },
    bodyStyles: { halign: 'center', fontStyle: 'bold' },
  });

  // Students Table
  const tableData = (report.records || []).map((r, idx) => [
    idx + 1,
    r.admissionNumber,
    r.fullName,
    r.rollNumber || '-',
    r.status,
    r.markingMethod || 'MANUAL',
    r.remarks || '-',
  ]);

  doc.autoTable({
    startY: doc.lastAutoTable.finalY + 10,
    head: [['#', 'Sch No', 'Student Name', 'Roll', 'Status', 'Method', 'Remarks']],
    body: tableData,
    theme: 'striped',
    headStyles: { fillColor: [30, 64, 175] },
    didParseCell: (data) => {
      if (data.column.index === 4) {
        if (data.cell.raw === 'PRESENT') {
          data.cell.styles.textColor = [22, 163, 74];
          data.cell.styles.fontStyle = 'bold';
        } else if (data.cell.raw === 'ABSENT') {
          data.cell.styles.textColor = [220, 38, 38];
          data.cell.styles.fontStyle = 'bold';
        } else if (data.cell.raw === 'LEAVE') {
          data.cell.styles.textColor = [217, 119, 6];
          data.cell.styles.fontStyle = 'bold';
        }
      }
    },
  });

  doc.save(`Daily_Attendance_${report.className}_${report.section}_${report.reportDate}.pdf`);
}

export function exportMonthlyReportToPdf(report) {
  const doc = new jsPDF('landscape');
  const threshold = report.thresholdPercentage ?? 50;
  const isSession = Boolean(report.academicYear) || report.month === 0;
  const subtitle = isSession
    ? `Full Session Attendance Summary: ${report.className} - Section ${report.section} (${report.academicYear || `${report.year}-${report.year + 1}`})`
    : `Monthly Attendance Summary: ${report.className} - Section ${report.section} (${report.month}/${report.year})`;

  doc.setFontSize(18);
  doc.setTextColor(30, 58, 138);
  doc.text('Government Adarsh Rural School', 14, 18);

  doc.setFontSize(13);
  doc.setTextColor(71, 85, 105);
  doc.text(subtitle, 14, 26);

  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  const rangeNote =
    report.minPercentage !== null && report.minPercentage !== undefined && report.maxPercentage !== null && report.maxPercentage !== undefined
      ? ` | Range: ${report.minPercentage}%-${report.maxPercentage}% (${report.matchingStudentsCount ?? (report.studentSummaries || []).length}/${report.totalEnrolledCount ?? (report.studentSummaries || []).length})`
      : '';
  doc.text(
    `Total Working Sessions Conducted: ${report.totalWorkingDays} | Class Average: ${report.overallClassPercentage}% | Minimum Threshold: ${threshold}%${rangeNote}`,
    14,
    32
  );

  const tableData = (report.studentSummaries || []).map((s, idx) => [
    idx + 1,
    s.admissionNumber,
    s.fullName,
    s.rollNumber || '-',
    s.presentDays,
    s.absentDays,
    s.leaveDays,
    s.totalSessions,
    `${s.attendancePercentage}%`,
    s.belowThreshold ? `BELOW ${threshold}%` : 'NORMAL',
  ]);

  doc.autoTable({
    startY: 38,
    head: [['#', 'Sch No', 'Student Name', 'Roll', 'Present', 'Absent', 'Leave', 'Conducted', 'Attendance %', 'Alert Status']],
    body: tableData,
    theme: 'striped',
    headStyles: { fillColor: [30, 64, 175], halign: 'center' },
    bodyStyles: { halign: 'center' },
    didParseCell: (data) => {
      if (data.column.index === 9 && typeof data.cell.raw === 'string' && data.cell.raw.startsWith('BELOW ')) {
        data.cell.styles.textColor = [220, 38, 38];
        data.cell.styles.fontStyle = 'bold';
      }
    },
  });

  const fileSuffix = isSession
    ? `Session_${(report.academicYear || `${report.year}-${report.year + 1}`).replace(/[^a-zA-Z0-9_-]/g, '_')}`
    : `${report.year}_${report.month}`;
  doc.save(`Attendance_${report.className}_${report.section}_${fileSuffix}.pdf`);
}

export function exportGenericTableToPdf(title, subtitle, head, rows, filename) {
  const doc = new jsPDF('landscape');
  doc.setFontSize(18);
  doc.setTextColor(30, 58, 138);
  doc.text('Government Adarsh Rural School', 14, 18);

  doc.setFontSize(13);
  doc.setTextColor(71, 85, 105);
  doc.text(title, 14, 26);

  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(`${subtitle} | Generated: ${new Date().toLocaleDateString()}`, 14, 32);

  doc.autoTable({
    startY: 38,
    head: [head],
    body: rows,
    theme: 'striped',
    headStyles: { fillColor: [30, 64, 175] },
  });

  doc.save(filename || 'Attendance_Report.pdf');
}
