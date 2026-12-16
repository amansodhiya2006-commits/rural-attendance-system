package com.rural.attendance.service;

import com.rural.attendance.dto.DailyReportDto;
import com.rural.attendance.dto.MonthlyReportDto;
import com.rural.attendance.dto.StudentMonthlySummaryDto;
import com.rural.attendance.entity.AttendanceRecord;
import com.rural.attendance.entity.AttendanceSession;
import com.rural.attendance.entity.ClassEntity;
import com.rural.attendance.entity.Student;
import com.rural.attendance.entity.User;
import com.rural.attendance.exception.BadRequestException;
import com.rural.attendance.exception.ResourceNotFoundException;
import com.rural.attendance.repository.AttendanceRecordRepository;
import com.rural.attendance.repository.AttendanceSessionRepository;
import com.rural.attendance.repository.ClassRepository;
import com.rural.attendance.repository.StudentRepository;
import com.rural.attendance.repository.TeacherClassAssignmentRepository;
import org.springframework.security.access.AccessDeniedException;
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
    private final TeacherClassAssignmentRepository assignmentRepository;

    public ReportService(ClassRepository classRepository,
                         StudentRepository studentRepository,
                         AttendanceSessionRepository sessionRepository,
                         AttendanceRecordRepository recordRepository,
                         TeacherClassAssignmentRepository assignmentRepository) {
        this.classRepository = classRepository;
        this.studentRepository = studentRepository;
        this.sessionRepository = sessionRepository;
        this.recordRepository = recordRepository;
        this.assignmentRepository = assignmentRepository;
    }

    private void verifyClassAccess(User currentUser, Long classId) {
        if (currentUser == null || "ROLE_ADMIN".equals(currentUser.getRole())) {
            return;
        }
        if (!assignmentRepository.existsByTeacherIdAndSchoolClassId(currentUser.getId(), classId)) {
            throw new AccessDeniedException("You are not assigned to access reports for this class");
        }
    }

    @Transactional(readOnly = true)
    public DailyReportDto getDailyReport(Long classId, LocalDate date, User currentUser) {
        return getDailyReport(classId, date, null, currentUser);
    }

    @Transactional(readOnly = true)
    public DailyReportDto getDailyReport(Long classId, LocalDate date, String period, User currentUser) {
        verifyClassAccess(currentUser, classId);

        ClassEntity classEntity = classRepository.findById(classId)
                .orElseThrow(() -> new ResourceNotFoundException("Class not found with id: " + classId));

        List<Student> students = studentRepository.findBySchoolClassIdAndActive(classId, true);
        List<AttendanceSession> sessions = sessionRepository.findBySchoolClassIdAndAttendanceDate(classId, date)
                .stream()
                .sorted(Comparator.comparing(AttendanceSession::getId))
                .collect(Collectors.toList());

        List<DailyReportDto.SessionOptionDto> availableSessions = sessions.stream()
                .map(s -> new DailyReportDto.SessionOptionDto(
                        s.getId(),
                        s.getPeriod(),
                        s.getSessionName(),
                        s.getStatus()
                ))
                .collect(Collectors.toList());

        String normalizedPeriod = (period != null && !period.isBlank()) ? period.trim().toUpperCase() : null;
        AttendanceSession mainSession = null;
        if (!sessions.isEmpty()) {
            if (normalizedPeriod != null) {
                mainSession = sessions.stream()
                        .filter(s -> normalizedPeriod.equalsIgnoreCase(s.getPeriod()))
                        .findFirst()
                        .orElse(null);
            } else {
                mainSession = sessions.get(0);
            }
        }

        Long mainSessionId = null;
        Map<Long, AttendanceRecord> recordByStudent = new HashMap<>();
        if (mainSession != null) {
            mainSessionId = mainSession.getId();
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
            row.setSessionId(mainSessionId);

            AttendanceRecord rec = recordByStudent.get(s.getId());
            if (rec != null) {
                row.setRecordId(rec.getId());
                row.setClientOperationId(rec.getClientOperationId());
                row.setStatus(rec.getStatus());
                row.setMarkingMethod(rec.getMarkingMethod());
                row.setRemarks(rec.getRemarks());

                if ("PRESENT".equalsIgnoreCase(rec.getStatus())) presentCount++;
                else if ("ABSENT".equalsIgnoreCase(rec.getStatus())) absentCount++;
                else if ("LEAVE".equalsIgnoreCase(rec.getStatus())) leaveCount++;
            } else {
                row.setStatus("NOT_RECORDED");
                absentCount++;
            }
            studentRecords.add(row);
        }

        long totalEnrolled = students.size();
        double percentage = totalEnrolled > 0 ? ((double) presentCount / totalEnrolled * 100.0) : 0.0;

        DailyReportDto report = new DailyReportDto();
        report.setReportDate(date);
        report.setSessionId(mainSessionId);
        report.setPeriod(mainSession != null ? mainSession.getPeriod() : normalizedPeriod);
        report.setSessionName(mainSession != null ? mainSession.getSessionName() : null);
        report.setAvailableSessions(availableSessions);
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
    public MonthlyReportDto getMonthlyReport(Long classId, int year, int month, Double threshold, User currentUser) {
        return getMonthlyReport(classId, year, month, threshold, null, null, currentUser);
    }

    @Transactional(readOnly = true)
    public MonthlyReportDto getMonthlyReport(Long classId, int year, int month, Double threshold,
                                             Double minPct, Double maxPct, User currentUser) {
        verifyClassAccess(currentUser, classId);

        if (month < 1 || month > 12) {
            throw new BadRequestException("Month must be between 1 and 12");
        }
        if (year < 2000 || year > 2100) {
            throw new BadRequestException("Year must be between 2000 and 2100");
        }

        YearMonth yearMonth = YearMonth.of(year, month);
        MonthlyReportDto report = buildRangeSummaryReport(
                classId, yearMonth.atDay(1), yearMonth.atEndOfMonth(), threshold, minPct, maxPct
        );
        report.setYear(year);
        report.setMonth(month);
        return report;
    }

    @Transactional(readOnly = true)
    public MonthlyReportDto getSessionReport(Long classId, String academicYear, Double threshold,
                                             Double minPct, Double maxPct, User currentUser) {
        verifyClassAccess(currentUser, classId);

        ClassEntity classEntity = classRepository.findById(classId)
                .orElseThrow(() -> new ResourceNotFoundException("Class not found with id: " + classId));

        String rawYear = (academicYear != null && !academicYear.isBlank())
                ? academicYear.trim()
                : classEntity.getAcademicYear();

        String normalizedYear = normalizeAcademicYear(rawYear);
        String[] parts = normalizedYear.split("-");
        int startYear = Integer.parseInt(parts[0]);
        int endYear = Integer.parseInt(parts[1]);

        if (endYear < startYear || startYear < 2000 || endYear > 2100) {
            throw new BadRequestException("Invalid academic session year range: " + normalizedYear);
        }

        LocalDate startDate = LocalDate.of(startYear, 4, 1);
        LocalDate endDate = LocalDate.of(endYear, 3, 31);

        MonthlyReportDto report = buildRangeSummaryReport(
                classId, startDate, endDate, threshold, minPct, maxPct
        );
        report.setYear(startYear);
        report.setMonth(0);
        report.setAcademicYear(normalizedYear);
        return report;
    }

    private String normalizeAcademicYear(String rawYear) {
        if (rawYear == null) {
            throw new BadRequestException("Academic year is required (e.g. 2026-2027)");
        }
        String trimmed = rawYear.trim();
        if (trimmed.matches("^\\d{4}-\\d{4}$")) {
            return trimmed;
        }
        if (trimmed.matches("^\\d{4}-\\d{2}$")) {
            String start = trimmed.substring(0, 4);
            String century = start.substring(0, 2);
            return start + "-" + century + trimmed.substring(5, 7);
        }
        throw new BadRequestException("Academic year must be in YYYY-YYYY format (e.g. 2026-2027)");
    }

    private MonthlyReportDto buildRangeSummaryReport(Long classId, LocalDate startDate, LocalDate endDate,
                                                     Double threshold, Double minPct, Double maxPct) {
        ClassEntity classEntity = classRepository.findById(classId)
                .orElseThrow(() -> new ResourceNotFoundException("Class not found with id: " + classId));

        double cutoff = (threshold != null && threshold >= 0 && threshold <= 100) ? threshold : 50.0;
        if (minPct != null && (minPct < 0 || minPct > 100)) {
            throw new BadRequestException("Minimum percentage filter must be between 0 and 100");
        }
        if (maxPct != null && (maxPct < 0 || maxPct > 100)) {
            throw new BadRequestException("Maximum percentage filter must be between 0 and 100");
        }
        if (minPct != null && maxPct != null && minPct > maxPct) {
            throw new BadRequestException("Minimum percentage cannot exceed maximum percentage");
        }

        List<AttendanceSession> sessions = sessionRepository.findBySchoolClassIdAndAttendanceDateBetween(classId, startDate, endDate);
        int totalSessionsConducted = sessions.size();

        List<Student> students = studentRepository.findBySchoolClassIdAndActive(classId, true);
        List<AttendanceRecord> periodRecords = recordRepository.findByClassAndDateRange(classId, startDate, endDate);

        Map<Long, List<AttendanceRecord>> studentRecordsMap = periodRecords.stream()
                .collect(Collectors.groupingBy(r -> r.getStudent().getId()));

        List<StudentMonthlySummaryDto> allSummaries = new ArrayList<>();
        double totalStudentPercentages = 0;

        for (Student s : students) {
            List<AttendanceRecord> sRecords = studentRecordsMap.getOrDefault(s.getId(), Collections.emptyList());

            int present = (int) sRecords.stream().filter(r -> "PRESENT".equalsIgnoreCase(r.getStatus())).count();
            int absent = (int) sRecords.stream().filter(r -> "ABSENT".equalsIgnoreCase(r.getStatus())).count();
            int leave = (int) sRecords.stream().filter(r -> "LEAVE".equalsIgnoreCase(r.getStatus())).count();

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

            allSummaries.add(summary);
            totalStudentPercentages += pct;
        }

        List<StudentMonthlySummaryDto> filteredSummaries = allSummaries.stream()
                .filter(s -> minPct == null || s.getAttendancePercentage() >= minPct)
                .filter(s -> maxPct == null || s.getAttendancePercentage() <= maxPct)
                .collect(Collectors.toList());

        double overallClassPct = !allSummaries.isEmpty() ? (totalStudentPercentages / allSummaries.size()) : 0.0;

        MonthlyReportDto report = new MonthlyReportDto();
        report.setClassId(classEntity.getId());
        report.setClassName(classEntity.getClassName());
        report.setSection(classEntity.getSection());
        report.setAcademicYear(classEntity.getAcademicYear());
        report.setTotalWorkingDays(totalSessionsConducted);
        report.setOverallClassPercentage(Math.round(overallClassPct * 10.0) / 10.0);
        report.setThresholdPercentage(cutoff);
        report.setMinPercentage(minPct);
        report.setMaxPercentage(maxPct);
        report.setTotalEnrolledCount(allSummaries.size());
        report.setMatchingStudentsCount(filteredSummaries.size());
        report.setStudentSummaries(filteredSummaries);

        return report;
    }
}
