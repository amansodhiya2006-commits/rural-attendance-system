package com.rural.attendance.service;

import com.rural.attendance.dto.DailyReportDto;
import com.rural.attendance.dto.MonthlyReportDto;
import com.rural.attendance.dto.StudentMonthlySummaryDto;
import com.rural.attendance.entity.AttendanceRecord;
import com.rural.attendance.entity.AttendanceSession;
import com.rural.attendance.entity.ClassEntity;
import com.rural.attendance.entity.Student;
import com.rural.attendance.exception.ResourceNotFoundException;
import com.rural.attendance.repository.AttendanceRecordRepository;
import com.rural.attendance.repository.AttendanceSessionRepository;
import com.rural.attendance.repository.ClassRepository;
import com.rural.attendance.repository.StudentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class ReportService {

    private final ClassRepository classRepository;
    private final StudentRepository studentRepository;
    private final AttendanceSessionRepository sessionRepository;
    private final AttendanceRecordRepository recordRepository;

    public ReportService(ClassRepository classRepository,
                         StudentRepository studentRepository,
                         AttendanceSessionRepository sessionRepository,
                         AttendanceRecordRepository recordRepository) {
        this.classRepository = classRepository;
        this.studentRepository = studentRepository;
        this.sessionRepository = sessionRepository;
        this.recordRepository = recordRepository;
    }

    @Transactional(readOnly = true)
    public DailyReportDto getDailyReport(Long classId, LocalDate date) {
        ClassEntity classEntity = classRepository.findById(classId)
                .orElseThrow(() -> new ResourceNotFoundException("Class not found with id: " + classId));

        List<Student> students = studentRepository.findBySchoolClassIdAndActive(classId, true);
        List<AttendanceSession> sessions = sessionRepository.findBySchoolClassIdAndAttendanceDate(classId, date);

        Map<Long, AttendanceRecord> recordByStudent = new HashMap<>();
        if (!sessions.isEmpty()) {
            AttendanceSession mainSession = sessions.get(0);
            List<AttendanceRecord> records = recordRepository.findBySessionId(mainSession.getId());
            for (AttendanceRecord r : records) {
                recordByStudent.put(r.getStudent().getId(), r);
            }
        }

        List<DailyReportDto.StudentDailyRecordDto> studentRecords = new ArrayList<>();
        long presentCount = 0;
        long absentCount = 0;
        long leaveCount = 0;

        for (Student s : students) {
            DailyReportDto.StudentDailyRecordDto row = new DailyReportDto.StudentDailyRecordDto();
            row.setStudentId(s.getId());
            row.setAdmissionNumber(s.getAdmissionNumber());
            row.setFullName(s.getFullName());
            row.setRollNumber(s.getRollNumber());

            AttendanceRecord rec = recordByStudent.get(s.getId());
            if (rec != null) {
                row.setStatus(rec.getStatus());
                row.setMarkingMethod(rec.getMarkingMethod());
                row.setRemarks(rec.getRemarks());

                if ("PRESENT".equalsIgnoreCase(rec.getStatus())) presentCount++;
                else if ("ABSENT".equalsIgnoreCase(rec.getStatus())) absentCount++;
                else if ("LEAVE".equalsIgnoreCase(rec.getStatus())) leaveCount++;
            } else {
                row.setStatus("NOT_RECORDED");
                absentCount++; // Unrecorded counted as absent for the day
            }
            studentRecords.add(row);
        }

        long totalEnrolled = students.size();
        double percentage = totalEnrolled > 0 ? ((double) presentCount / totalEnrolled * 100.0) : 0.0;

        DailyReportDto report = new DailyReportDto();
        report.setReportDate(date);
        report.setClassId(classEntity.getId());
        report.setClassName(classEntity.getClassName());
        report.setSection(classEntity.getSection());
        report.setTotalEnrolled(totalEnrolled);
        report.setPresentCount(presentCount);
        report.setAbsentCount(absentCount);
        report.setLeaveCount(leaveCount);
        report.setAttendancePercentage(Math.round(percentage * 10.0) / 10.0);
        report.setRecords(studentRecords);

        return report;
    }

    @Transactional(readOnly = true)
    public MonthlyReportDto getMonthlyReport(Long classId, int year, int month, Double threshold) {
        ClassEntity classEntity = classRepository.findById(classId)
                .orElseThrow(() -> new ResourceNotFoundException("Class not found with id: " + classId));

        YearMonth yearMonth = YearMonth.of(year, month);
        LocalDate startDate = yearMonth.atDay(1);
        LocalDate endDate = yearMonth.atEndOfMonth();

        double cutoff = (threshold != null && threshold > 0) ? threshold : 75.0;

        List<AttendanceSession> sessions = sessionRepository.findBySchoolClassIdAndAttendanceDateBetween(classId, startDate, endDate);
        int totalSessionsConducted = sessions.size();

        List<Student> students = studentRepository.findBySchoolClassIdAndActive(classId, true);
        List<AttendanceRecord> monthRecords = recordRepository.findByClassAndDateRange(classId, startDate, endDate);

        // Group records by student ID
        Map<Long, List<AttendanceRecord>> studentRecordsMap = monthRecords.stream()
                .collect(Collectors.groupingBy(r -> r.getStudent().getId()));

        List<StudentMonthlySummaryDto> summaries = new ArrayList<>();
        double totalStudentPercentages = 0;

        for (Student s : students) {
            List<AttendanceRecord> sRecords = studentRecordsMap.getOrDefault(s.getId(), Collections.emptyList());

            int present = (int) sRecords.stream().filter(r -> "PRESENT".equalsIgnoreCase(r.getStatus())).count();
            int absent = (int) sRecords.stream().filter(r -> "ABSENT".equalsIgnoreCase(r.getStatus())).count();
            int leave = (int) sRecords.stream().filter(r -> "LEAVE".equalsIgnoreCase(r.getStatus())).count();

            // Total working sessions conducted is the denominator if sessions were conducted, else student record count
            int divisor = totalSessionsConducted > 0 ? totalSessionsConducted : (present + absent + leave);
            double pct = divisor > 0 ? ((double) present / divisor * 100.0) : 0.0;
            pct = Math.round(pct * 10.0) / 10.0;

            StudentMonthlySummaryDto summary = new StudentMonthlySummaryDto();
            summary.setStudentId(s.getId());
            summary.setAdmissionNumber(s.getAdmissionNumber());
            summary.setFullName(s.getFullName());
            summary.setRollNumber(s.getRollNumber());
            summary.setPresentDays(present);
            summary.setAbsentDays(absent);
            summary.setLeaveDays(leave);
            summary.setTotalSessions(divisor);
            summary.setAttendancePercentage(pct);
            summary.setBelowThreshold(pct < cutoff);

            summaries.add(summary);
            totalStudentPercentages += pct;
        }

        double overallClassPct = !summaries.isEmpty() ? (totalStudentPercentages / summaries.size()) : 0.0;

        MonthlyReportDto report = new MonthlyReportDto();
        report.setYear(year);
        report.setMonth(month);
        report.setClassId(classEntity.getId());
        report.setClassName(classEntity.getClassName());
        report.setSection(classEntity.getSection());
        report.setTotalWorkingDays(totalSessionsConducted);
        report.setOverallClassPercentage(Math.round(overallClassPct * 10.0) / 10.0);
        report.setThresholdPercentage(cutoff);
        report.setStudentSummaries(summaries);

        return report;
    }
}
