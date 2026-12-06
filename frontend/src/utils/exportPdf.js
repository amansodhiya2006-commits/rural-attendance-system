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
    head: [['#', 'Adm No', 'Student Name', 'Roll', 'Status', 'Method', 'Remarks']],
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

  doc.setFontSize(18);
  doc.setTextColor(30, 58, 138);
  doc.text('Government Adarsh Rural School', 14, 18);

  doc.setFontSize(13);
  doc.setTextColor(71, 85, 105);
  doc.text(`Monthly Attendance Summary: ${report.className} - Section ${report.section} (${report.month}/${report.year})`, 14, 26);

  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(`Total Working Sessions Conducted: ${report.totalWorkingDays} | Class Average: ${report.overallClassPercentage}% | Minimum Threshold: ${report.thresholdPercentage}%`, 14, 32);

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
    s.belowThreshold ? 'BELOW 75%' : 'NORMAL',
  ]);

  doc.autoTable({
    startY: 38,
    head: [['#', 'Adm No', 'Student Name', 'Roll', 'Present', 'Absent', 'Leave', 'Conducted', 'Attendance %', 'Alert Status']],
    body: tableData,
    theme: 'striped',
    headStyles: { fillColor: [30, 64, 175], halign: 'center' },
    bodyStyles: { halign: 'center' },
    didParseCell: (data) => {
      if (data.column.index === 9 && data.cell.raw === 'BELOW 75%') {
        data.cell.styles.textColor = [220, 38, 38];
        data.cell.styles.fontStyle = 'bold';
      }
    },
  });

  doc.save(`Monthly_Attendance_${report.className}_${report.section}_${report.year}_${report.month}.pdf`);
}
