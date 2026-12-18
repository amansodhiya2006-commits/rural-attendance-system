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
import com.rural.attendance.repository.UserRepository;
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
    private final HolidayService holidayService;
    private final UserRepository userRepository;

    public ReportService(ClassRepository classRepository,
                         StudentRepository studentRepository,
                         AttendanceSessionRepository sessionRepository,
                         AttendanceRecordRepository recordRepository,
                         TeacherClassAssignmentRepository assignmentRepository,
                         HolidayService holidayService,
                         UserRepository userRepository) {
        this.classRepository = classRepository;
        this.studentRepository = studentRepository;
        this.sessionRepository = sessionRepository;
        this.recordRepository = recordRepository;
        this.assignmentRepository = assignmentRepository;
        this.holidayService = holidayService;
        this.userRepository = userRepository;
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
        long halfDayCount = 0;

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
                else if ("HALF_DAY".equalsIgnoreCase(rec.getStatus())) halfDayCount++;
                else if ("ABSENT".equalsIgnoreCase(rec.getStatus())) absentCount++;
                else if ("LEAVE".equalsIgnoreCase(rec.getStatus())) leaveCount++;
            } else {
                row.setStatus("NOT_RECORDED");
                absentCount++;
            }
            studentRecords.add(row);
        }

        long totalEnrolled = students.size();
        double effectivePresent = presentCount + (0.5 * halfDayCount);
        double percentage = totalEnrolled > 0 ? Math.min(100.0, effectivePresent / totalEnrolled * 100.0) : 0.0;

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
        report.setHalfDayCount(halfDayCount);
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

        List<AttendanceSession> sessions = sessionRepository.findBySchoolClassIdAndAttendanceDateBetween(classId, startDate, endDate)
                .stream()
                .filter(s -> holidayService.isWorkingDay(s.getAttendanceDate()))
                .collect(Collectors.toList());
        int totalWorkingCalendarDays = holidayService.countWorkingDays(startDate, endDate);
        int conductedWorkingSessions = (int) sessions.stream().map(AttendanceSession::getAttendanceDate).distinct().count();
        int effectiveWorkingDays = totalWorkingCalendarDays > 0 ? totalWorkingCalendarDays : conductedWorkingSessions;

        List<Student> students = studentRepository.findBySchoolClassIdAndActive(classId, true);
        List<AttendanceRecord> periodRecords = recordRepository.findByClassAndDateRange(classId, startDate, endDate)
                .stream()
                .filter(r -> holidayService.isWorkingDay(r.getSession().getAttendanceDate()))
                .collect(Collectors.toList());

        Map<Long, List<AttendanceRecord>> studentRecordsMap = periodRecords.stream()
                .collect(Collectors.groupingBy(r -> r.getStudent().getId()));

        List<StudentMonthlySummaryDto> allSummaries = new ArrayList<>();
        double totalStudentPercentages = 0;

        for (Student s : students) {
            List<AttendanceRecord> sRecords = studentRecordsMap.getOrDefault(s.getId(), Collections.emptyList());

            // Deduplicate by date so multiple periods on one day don't exceed 1 working day
            Map<LocalDate, String> dayStatusMap = new HashMap<>();
            for (AttendanceRecord r : sRecords) {
                LocalDate d = r.getSession().getAttendanceDate();
                String existingSt = dayStatusMap.get(d);
                if (existingSt == null || "PRESENT".equalsIgnoreCase(r.getStatus())) {
                    dayStatusMap.put(d, r.getStatus());
                }
            }

            int present = (int) dayStatusMap.values().stream().filter(v -> "PRESENT".equalsIgnoreCase(v)).count();
            int halfDays = (int) dayStatusMap.values().stream().filter(v -> "HALF_DAY".equalsIgnoreCase(v)).count();
            int absent = (int) dayStatusMap.values().stream().filter(v -> "ABSENT".equalsIgnoreCase(v)).count();
            int leave = (int) dayStatusMap.values().stream().filter(v -> "LEAVE".equalsIgnoreCase(v)).count();

            int divisor = effectiveWorkingDays > 0 ? effectiveWorkingDays : (present + halfDays + absent + leave);
            double effectivePresent = present + (0.5 * halfDays);
            double pct = divisor > 0 ? Math.min(100.0, (effectivePresent / divisor * 100.0)) : 0.0;
            pct = Math.round(pct * 10.0) / 10.0;

            StudentMonthlySummaryDto summary = new StudentMonthlySummaryDto();
            summary.setStudentId(s.getId());
            summary.setAdmissionNumber(s.getAdmissionNumber());
            summary.setFullName(s.getFullName());
            summary.setRollNumber(s.getRollNumber());
            summary.setPresentDays(present);
            summary.setHalfDays(halfDays);
            summary.setAbsentDays(absent);
            summary.setLeaveDays(leave);
            summary.setGuardianPhone(s.getGuardianPhone());
            summary.setGuardianEmail(s.getGuardianEmail());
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
        report.setTotalWorkingDays(effectiveWorkingDays);
        report.setOverallClassPercentage(Math.round(overallClassPct * 10.0) / 10.0);
        report.setThresholdPercentage(cutoff);
        report.setMinPercentage(minPct);
        report.setMaxPercentage(maxPct);
        report.setTotalEnrolledCount(allSummaries.size());
        report.setMatchingStudentsCount(filteredSummaries.size());
        report.setStudentSummaries(filteredSummaries);

        return report;
    }

    @Transactional(readOnly = true)
    public MonthlyReportDto getCustomDateRangeReport(Long classId, LocalDate startDate, LocalDate endDate,
                                                     Double threshold, Double minPct, Double maxPct, User currentUser) {
        verifyClassAccess(currentUser, classId);
        if (startDate == null || endDate == null || endDate.isBefore(startDate)) {
            throw new BadRequestException("Valid startDate and endDate are required.");
        }
        MonthlyReportDto report = buildRangeSummaryReport(classId, startDate, endDate, threshold, minPct, maxPct);
        report.setYear(startDate.getYear());
        report.setMonth(0);
        report.setAcademicYear(startDate + " to " + endDate);
        return report;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getClassWiseReport(LocalDate startDate, LocalDate endDate, String academicYear, User currentUser) {
        LocalDate end = endDate != null ? endDate : LocalDate.now();
        LocalDate start = startDate != null ? startDate : end.minusDays(30);
        if (end.isBefore(start)) {
            throw new BadRequestException("End date cannot be before start date.");
        }
        boolean isAdmin = currentUser == null || "ROLE_ADMIN".equals(currentUser.getRole());

        List<ClassEntity> classes = isAdmin
                ? classRepository.findByActive(true)
                : classRepository.findClassesAssignedToTeacher(currentUser.getId());

        if (academicYear != null && !academicYear.isBlank()) {
            String yr = academicYear.trim();
            classes = classes.stream().filter(c -> yr.equals(c.getAcademicYear())).collect(Collectors.toList());
        }

        int workingDays = holidayService.countWorkingDays(start, end);
        List<Map<String, Object>> result = new ArrayList<>();
        for (ClassEntity c : classes) {
            List<Student> students = studentRepository.findBySchoolClassIdAndActive(c.getId(), true);
            List<AttendanceRecord> recs = recordRepository.findByClassAndDateRange(c.getId(), start, end).stream()
                    .filter(r -> holidayService.isWorkingDay(r.getSession().getAttendanceDate()))
                    .collect(Collectors.toList());
            long present = recs.stream().filter(r -> "PRESENT".equalsIgnoreCase(r.getStatus())).count();
            long halfDays = recs.stream().filter(r -> "HALF_DAY".equalsIgnoreCase(r.getStatus())).count();
            long absent = recs.stream().filter(r -> "ABSENT".equalsIgnoreCase(r.getStatus())).count();
            long leave = recs.stream().filter(r -> "LEAVE".equalsIgnoreCase(r.getStatus())).count();
            long possible = (long) students.size() * Math.max(1, workingDays);
            double pct = (!students.isEmpty() && workingDays > 0 && possible > 0)
                    ? Math.round(Math.min(100.0, ((present + 0.5 * halfDays) / possible) * 100.0) * 10.0) / 10.0
                    : 0.0;

            Map<String, Object> m = new LinkedHashMap<>();
            m.put("classId", c.getId());
            m.put("className", c.getClassName());
            m.put("section", c.getSection());
            m.put("academicYear", c.getAcademicYear());
            m.put("enrolledStudents", students.size());
            m.put("workingDays", workingDays);
            m.put("presentCount", present);
            m.put("halfDayCount", halfDays);
            m.put("absentCount", absent);
            m.put("leaveCount", leave);
            m.put("attendancePercentage", pct);
            result.add(m);
        }
        return result;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getTeacherActivityReport(LocalDate startDate, LocalDate endDate, User currentUser) {
        LocalDate end = endDate != null ? endDate : LocalDate.now();
        LocalDate start = startDate != null ? startDate : end.minusDays(30);
        if (end.isBefore(start)) {
            throw new BadRequestException("End date cannot be before start date.");
        }
        boolean isAdmin = currentUser == null || "ROLE_ADMIN".equals(currentUser.getRole());

        List<User> teachers = isAdmin
                ? userRepository.findByRoleAndActive("ROLE_TEACHER", true)
                : List.of(currentUser);
        List<AttendanceSession> allSessions = sessionRepository.findAllRecentSessions().stream()
                .filter(s -> !s.getAttendanceDate().isBefore(start) && !s.getAttendanceDate().isAfter(end))
                .collect(Collectors.toList());

        List<Map<String, Object>> rows = new ArrayList<>();
        for (User teacher : teachers) {
            List<ClassEntity> assigned = classRepository.findClassesAssignedToTeacher(teacher.getId());
            List<AttendanceSession> teacherSessions = allSessions.stream()
                    .filter(s -> s.getCreatedBy() != null && s.getCreatedBy().getId().equals(teacher.getId()))
                    .collect(Collectors.toList());
            LocalDate lastMarked = teacherSessions.stream()
                    .map(AttendanceSession::getAttendanceDate)
                    .max(LocalDate::compareTo)
                    .orElse(null);

            Map<String, Object> m = new LinkedHashMap<>();
            m.put("teacherId", teacher.getId());
            m.put("teacherCode", teacher.getTeacherCode());
            m.put("teacherName", teacher.getName());
            m.put("assignedClasses", assigned.stream().map(c -> c.getClassName() + " - " + c.getSection()).collect(Collectors.joining(", ")));
            m.put("sessionsConducted", teacherSessions.size());
            m.put("lastSessionDate", lastMarked != null ? lastMarked.toString() : null);
            rows.add(m);
        }
        return rows;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getLowAttendanceReport(Long classId, LocalDate startDate, LocalDate endDate,
                                                            Double threshold, User currentUser) {
        LocalDate end = endDate != null ? endDate : LocalDate.now();
        LocalDate start = startDate != null ? startDate : end.minusDays(30);
        if (end.isBefore(start)) {
            throw new BadRequestException("End date cannot be before start date.");
        }
        double cutoff = (threshold != null && threshold >= 0 && threshold <= 100) ? threshold : 50.0;
        boolean isAdmin = currentUser == null || "ROLE_ADMIN".equals(currentUser.getRole());

        List<ClassEntity> targetClasses;
        if (classId != null) {
            verifyClassAccess(currentUser, classId);
            targetClasses = List.of(classRepository.findById(classId)
                    .orElseThrow(() -> new ResourceNotFoundException("Class not found")));
        } else {
            targetClasses = isAdmin
                    ? classRepository.findByActive(true)
                    : classRepository.findClassesAssignedToTeacher(currentUser.getId());
        }

        List<Map<String, Object>> lowStudents = new ArrayList<>();
        for (ClassEntity c : targetClasses) {
            MonthlyReportDto summary = buildRangeSummaryReport(c.getId(), start, end, cutoff, null, null);
            for (StudentMonthlySummaryDto s : summary.getStudentSummaries()) {
                if (s.isBelowThreshold()) {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("studentId", s.getStudentId());
                    m.put("admissionNumber", s.getAdmissionNumber());
                    m.put("fullName", s.getFullName());
                    m.put("rollNumber", s.getRollNumber());
                    m.put("classId", c.getId());
                    m.put("className", c.getClassName());
                    m.put("section", c.getSection());
                    m.put("presentDays", s.getPresentDays());
                    m.put("halfDays", s.getHalfDays());
                    m.put("absentDays", s.getAbsentDays());
                    m.put("leaveDays", s.getLeaveDays());
                    m.put("guardianPhone", s.getGuardianPhone());
                    m.put("guardianEmail", s.getGuardianEmail());
                    m.put("totalWorkingDays", s.getTotalSessions());
                    m.put("attendancePercentage", s.getAttendancePercentage());
                    m.put("thresholdPercentage", cutoff);
                    lowStudents.add(m);
                }
            }
        }
        return lowStudents;
    }
}
