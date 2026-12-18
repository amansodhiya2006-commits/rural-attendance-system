package com.rural.attendance.service;

import com.rural.attendance.dto.*;
import com.rural.attendance.entity.*;
import com.rural.attendance.exception.BadRequestException;
import com.rural.attendance.exception.ResourceNotFoundException;
import com.rural.attendance.repository.*;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class AttendanceService {

    private static final Set<String> VALID_STATUSES = Set.of("PRESENT", "ABSENT", "LEAVE", "HALF_DAY");
    private static final long MAX_CORRECTION_WINDOW_HOURS = 72L;

    private final AttendanceSessionRepository sessionRepository;
    private final AttendanceRecordRepository recordRepository;
    private final AttendanceAuditLogRepository auditLogRepository;
    private final ClassRepository classRepository;
    private final StudentRepository studentRepository;
    private final TeacherClassAssignmentRepository assignmentRepository;
    private final HolidayService holidayService;
    private final AttendanceCorrectionRequestRepository correctionRequestRepository;

    public AttendanceService(AttendanceSessionRepository sessionRepository,
                             AttendanceRecordRepository recordRepository,
                             AttendanceAuditLogRepository auditLogRepository,
                             ClassRepository classRepository,
                             StudentRepository studentRepository,
                             TeacherClassAssignmentRepository assignmentRepository,
                             HolidayService holidayService,
                             AttendanceCorrectionRequestRepository correctionRequestRepository) {
        this.sessionRepository = sessionRepository;
        this.recordRepository = recordRepository;
        this.auditLogRepository = auditLogRepository;
        this.classRepository = classRepository;
        this.studentRepository = studentRepository;
        this.assignmentRepository = assignmentRepository;
        this.holidayService = holidayService;
        this.correctionRequestRepository = correctionRequestRepository;
    }

    private void verifyClassAccess(User currentUser, Long classId) {
        if (currentUser == null || "ROLE_ADMIN".equals(currentUser.getRole())) {
            return;
        }
        if (!assignmentRepository.existsByTeacherIdAndSchoolClassId(currentUser.getId(), classId)) {
            throw new AccessDeniedException("You are not assigned to manage attendance for this class");
        }
    }

    private void verifyTodayAttendanceDate(LocalDate date) {
        LocalDate today = LocalDate.now();
        if (date == null || !date.equals(today)) {
            throw new BadRequestException(
                    "Attendance can only be marked for today's date (" + today + "). Use Attendance Correction to update past records."
            );
        }
        String holidayReason = holidayService.getNonWorkingReason(date);
        if (holidayReason != null) {
            throw new BadRequestException(
                    "Today (" + date + ") is marked as non-working / Holiday: " + holidayReason + ". Attendance is discarded and excluded from reports."
            );
        }
    }

    private void verifyWithin72HourCorrectionWindow(LocalDate recordDate) {
        if (recordDate == null) return;
        long hoursOld = ChronoUnit.HOURS.between(recordDate.atStartOfDay(), LocalDateTime.now());
        if (hoursOld > MAX_CORRECTION_WINDOW_HOURS) {
            throw new BadRequestException(
                    "Attendance records older than 72 hours (" + recordDate + ") are locked and cannot be modified."
            );
        }
    }

    @Transactional
    public SessionDto createSession(SessionCreateRequest request, User currentUser) {
        if (currentUser != null && !Boolean.TRUE.equals(currentUser.getActive())) {
            throw new AccessDeniedException("Teacher / Staff account is deactivated or resigned.");
        }
        verifyTodayAttendanceDate(request.getAttendanceDate());
        ClassEntity classEntity = classRepository.findById(request.getClassId())
                .orElseThrow(() -> new ResourceNotFoundException("Class not found with id: " + request.getClassId()));
        verifyClassAccess(currentUser, classEntity.getId());

        String period = "DAILY";

        Optional<AttendanceSession> existing = sessionRepository.findBySchoolClassIdAndAttendanceDateAndPeriod(
                classEntity.getId(), request.getAttendanceDate(), period
        );

        if (existing.isPresent()) {
            return toSessionDto(existing.get());
        }

        AttendanceSession session = new AttendanceSession();
        session.setSchoolClass(classEntity);
        session.setAttendanceDate(request.getAttendanceDate());
        session.setPeriod(period);
        session.setSessionName(request.getSessionName() != null ? request.getSessionName() :
                (classEntity.getClassName() + " - " + classEntity.getSection() + " (" + request.getAttendanceDate() + ")"));
        session.setStatus("DRAFT");
        session.setCreatedBy(currentUser);
        session.setClientSessionId(request.getClientSessionId());

        return toSessionDto(sessionRepository.save(session));
    }

    @Transactional
    public SessionDto submitAttendance(AttendanceSubmitRequest request, User currentUser) {
        if (currentUser != null && !Boolean.TRUE.equals(currentUser.getActive())) {
            throw new AccessDeniedException("Teacher / Staff account is deactivated or resigned.");
        }
        AttendanceSession session;
        if (request.getSessionId() != null) {
            session = sessionRepository.findById(request.getSessionId())
                    .orElseThrow(() -> new ResourceNotFoundException("Session not found with id: " + request.getSessionId()));
            verifyClassAccess(currentUser, session.getSchoolClass().getId());
            verifyTodayAttendanceDate(session.getAttendanceDate());
        } else if (request.getClientSessionId() != null && !request.getClientSessionId().trim().isEmpty()) {
            Optional<AttendanceSession> byClient = sessionRepository.findByClientSessionId(request.getClientSessionId());
            if (byClient.isPresent()) {
                session = byClient.get();
                verifyClassAccess(currentUser, session.getSchoolClass().getId());
                verifyTodayAttendanceDate(session.getAttendanceDate());
            } else {
                LocalDate date = request.getAttendanceDate() != null ? request.getAttendanceDate() : LocalDate.now();
                verifyTodayAttendanceDate(date);
                ClassEntity classEntity = classRepository.findById(request.getClassId())
                        .orElseThrow(() -> new ResourceNotFoundException("Class not found with id: " + request.getClassId()));
                verifyClassAccess(currentUser, classEntity.getId());
                session = sessionRepository.findBySchoolClassIdAndAttendanceDateAndPeriod(classEntity.getId(), date, "DAILY")
                        .orElseGet(() -> {
                            AttendanceSession s = new AttendanceSession();
                            s.setSchoolClass(classEntity);
                            s.setAttendanceDate(date);
                            s.setPeriod("DAILY");
                            s.setSessionName(request.getSessionName());
                            s.setCreatedBy(currentUser);
                            s.setClientSessionId(request.getClientSessionId());
                            return sessionRepository.save(s);
                        });
            }
        } else {
            LocalDate date = request.getAttendanceDate() != null ? request.getAttendanceDate() : LocalDate.now();
            verifyTodayAttendanceDate(date);
            ClassEntity classEntity = classRepository.findById(request.getClassId())
                    .orElseThrow(() -> new ResourceNotFoundException("Class not found with id: " + request.getClassId()));
            verifyClassAccess(currentUser, classEntity.getId());
            String period = "DAILY";

            session = sessionRepository.findBySchoolClassIdAndAttendanceDateAndPeriod(classEntity.getId(), date, period)
                    .orElseGet(() -> {
                        AttendanceSession s = new AttendanceSession();
                        s.setSchoolClass(classEntity);
                        s.setAttendanceDate(date);
                        s.setPeriod(period);
                        s.setSessionName(request.getSessionName());
                        s.setCreatedBy(currentUser);
                        return sessionRepository.save(s);
                    });
        }

        session.setStatus("SUBMITTED");
        session.setSubmissionTimestamp(LocalDateTime.now());
        sessionRepository.save(session);

        if (request.getItems() != null) {
            for (AttendanceItemDto item : request.getItems()) {
                String normalizedStatus = item.getStatus() != null ? item.getStatus().trim().toUpperCase() : "";
                if (!VALID_STATUSES.contains(normalizedStatus)) {
                    throw new BadRequestException("Invalid attendance status: " + item.getStatus());
                }

                Student student = studentRepository.findById(item.getStudentId())
                        .orElseThrow(() -> new ResourceNotFoundException("Student not found with id: " + item.getStudentId()));

                if (!Boolean.TRUE.equals(student.getActive()) || !"ACTIVE".equalsIgnoreCase(student.getStudentStatus())) {
                    throw new BadRequestException("Cannot mark attendance for inactive/TC-issued/transferred student: " + student.getFullName());
                }
                if (!student.getSchoolClass().getId().equals(session.getSchoolClass().getId())) {
                    throw new BadRequestException("Student " + student.getFullName() + " does not belong to class " + session.getSchoolClass().getClassName());
                }

                Optional<AttendanceRecord> existingRec = recordRepository
                        .findByStudentIdAndAttendanceDate(student.getId(), session.getAttendanceDate())
                        .or(() -> recordRepository.findBySessionIdAndStudentId(session.getId(), student.getId()));
                if (existingRec.isPresent()) {
                    AttendanceRecord rec = existingRec.get();
                    rec.setSession(session);
                    rec.setAttendanceDate(session.getAttendanceDate());
                    rec.setStatus(normalizedStatus);
                    rec.setMarkingMethod(item.getMarkingMethod() != null ? item.getMarkingMethod() : "MANUAL");
                    rec.setRemarks(item.getRemarks());
                    rec.setSyncStatus("SYNCED");
                    rec.setRecordedBy(currentUser);
                    recordRepository.save(rec);
                } else {
                    AttendanceRecord rec = new AttendanceRecord();
                    rec.setSession(session);
                    rec.setStudent(student);
                    rec.setAttendanceDate(session.getAttendanceDate());
                    rec.setStatus(normalizedStatus);
                    rec.setMarkingMethod(item.getMarkingMethod() != null ? item.getMarkingMethod() : "MANUAL");
                    rec.setRecordedBy(currentUser);
                    rec.setClientOperationId(item.getClientOperationId() != null ? item.getClientOperationId() : UUID.randomUUID().toString());
                    rec.setRemarks(item.getRemarks());
                    rec.setSyncStatus("SYNCED");
                    recordRepository.save(rec);
                }
            }
        }

        return toSessionDto(session);
    }

    @Transactional(readOnly = true)
    public SessionDto getSessionById(Long sessionId, User currentUser) {
        AttendanceSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResourceNotFoundException("Session not found with id: " + sessionId));
        verifyClassAccess(currentUser, session.getSchoolClass().getId());
        return toSessionDto(session);
    }

    @Transactional(readOnly = true)
    public List<AttendanceRecordDto> getSessionRecords(Long sessionId, User currentUser) {
        AttendanceSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResourceNotFoundException("Session not found with id: " + sessionId));
        verifyClassAccess(currentUser, session.getSchoolClass().getId());
        return recordRepository.findBySessionId(sessionId)
                .stream()
                .map(this::toRecordDto)
                .collect(Collectors.toList());
    }

    @Transactional
    public AttendanceRecordDto correctAttendance(AttendanceCorrectionRequest request, User currentUser) {
        AttendanceRecord record = recordRepository.findById(request.getRecordId())
                .orElseThrow(() -> new ResourceNotFoundException("Attendance record not found with id: " + request.getRecordId()));

        verifyClassAccess(currentUser, record.getSession().getSchoolClass().getId());

        if (currentUser != null && !Boolean.TRUE.equals(currentUser.getActive())) {
            throw new AccessDeniedException("Teacher / Staff account is deactivated or resigned.");
        }
        LocalDate recordDate = record.getSession().getAttendanceDate();
        verifyWithin72HourCorrectionWindow(recordDate);

        boolean isAdmin = currentUser != null && "ROLE_ADMIN".equals(currentUser.getRole());
        if (!isAdmin && recordDate != null && !recordDate.equals(LocalDate.now())) {
            throw new AccessDeniedException(
                    "Teachers can only edit today's (" + LocalDate.now() + ") attendance directly. Submit a Past-Date Correction Request for Principal approval."
            );
        }

        String oldStatus = record.getStatus();
        String newStatus = request.getNewStatus().trim().toUpperCase();

        if (!VALID_STATUSES.contains(newStatus)) {
            throw new BadRequestException("Invalid attendance status: " + request.getNewStatus());
        }

        if (oldStatus.equalsIgnoreCase(newStatus)) {
            return toRecordDto(record);
        }

        record.setStatus(newStatus);
        record.setRecordedBy(currentUser);
        AttendanceRecord updated = recordRepository.save(record);

        AttendanceAuditLog auditLog = new AttendanceAuditLog(
                record,
                oldStatus,
                newStatus,
                currentUser,
                request.getChangeReason(),
                request.getClientOperationId()
        );
        auditLogRepository.save(auditLog);

        return toRecordDto(updated);
    }

    @Transactional
    public Map<String, Object> submitPastDateCorrectionRequest(AttendanceCorrectionRequest request, User currentUser) {
        AttendanceRecord record = recordRepository.findById(request.getRecordId())
                .orElseThrow(() -> new ResourceNotFoundException("Attendance record not found with id: " + request.getRecordId()));
        verifyClassAccess(currentUser, record.getSession().getSchoolClass().getId());
        verifyWithin72HourCorrectionWindow(record.getSession().getAttendanceDate());

        String requestedStatus = request.getNewStatus() != null ? request.getNewStatus().trim().toUpperCase() : "";
        if (!VALID_STATUSES.contains(requestedStatus)) {
            throw new BadRequestException("Invalid attendance status: " + request.getNewStatus());
        }
        if (request.getChangeReason() == null || request.getChangeReason().isBlank()) {
            throw new BadRequestException("Correction reason is required.");
        }
        if (correctionRequestRepository.existsByRecordIdAndStatus(record.getId(), "PENDING")) {
            throw new BadRequestException("A Principal approval request is already pending for this attendance record.");
        }

        AttendanceCorrectionRequestEntity entity = new AttendanceCorrectionRequestEntity();
        entity.setRecord(record);
        entity.setSession(record.getSession());
        entity.setStudent(record.getStudent());
        entity.setRequestedBy(currentUser);
        entity.setCurrentStatus(record.getStatus());
        entity.setRequestedStatus(requestedStatus);
        entity.setReason(request.getChangeReason().trim());
        entity.setStatus("PENDING");

        return toCorrectionRequestMap(correctionRequestRepository.save(entity));
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getCorrectionRequests(String status, User currentUser) {
        boolean isAdmin = currentUser != null && "ROLE_ADMIN".equals(currentUser.getRole());
        List<AttendanceCorrectionRequestEntity> list;
        if (isAdmin) {
            list = (status != null && !status.isBlank())
                    ? correctionRequestRepository.findByStatusOrderByCreatedAtDesc(status.trim().toUpperCase())
                    : correctionRequestRepository.findAllByOrderByCreatedAtDesc();
        } else {
            list = correctionRequestRepository.findByRequestedByIdOrderByCreatedAtDesc(currentUser.getId());
            if (status != null && !status.isBlank()) {
                String st = status.trim().toUpperCase();
                list = list.stream().filter(c -> st.equals(c.getStatus())).collect(Collectors.toList());
            }
        }
        return list.stream().map(this::toCorrectionRequestMap).collect(Collectors.toList());
    }

    @Transactional
    public Map<String, Object> reviewCorrectionRequest(Long requestId, boolean approved, String remarks, User admin) {
        AttendanceCorrectionRequestEntity req = correctionRequestRepository.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Correction request not found with id: " + requestId));
        if (!"PENDING".equals(req.getStatus())) {
            throw new BadRequestException("Correction request has already been reviewed.");
        }

        req.setStatus(approved ? "APPROVED" : "REJECTED");
        req.setReviewedBy(admin);
        req.setReviewRemarks(remarks != null && !remarks.isBlank() ? remarks.trim() : (approved ? "Approved by Principal" : "Rejected by Principal"));
        req.setReviewedAt(LocalDateTime.now());

        if (approved) {
            AttendanceRecord rec = req.getRecord();
            String oldStatus = rec.getStatus();
            if (!oldStatus.equalsIgnoreCase(req.getRequestedStatus())) {
                rec.setStatus(req.getRequestedStatus());
                rec.setRecordedBy(admin);
                recordRepository.save(rec);

                auditLogRepository.save(new AttendanceAuditLog(
                        rec,
                        oldStatus,
                        req.getRequestedStatus(),
                        admin,
                        "Principal approved past correction (" + req.getRequestedBy().getName() + "): " + req.getReason(),
                        "CORR-REQ-" + req.getId()
                ));
            }
        }

        return toCorrectionRequestMap(correctionRequestRepository.save(req));
    }

    private Map<String, Object> toCorrectionRequestMap(AttendanceCorrectionRequestEntity e) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", e.getId());
        m.put("recordId", e.getRecord().getId());
        m.put("sessionId", e.getSession().getId());
        m.put("attendanceDate", e.getSession().getAttendanceDate());
        m.put("sessionDate", e.getSession().getAttendanceDate());
        m.put("period", e.getSession().getPeriod());
        m.put("classId", e.getSession().getSchoolClass().getId());
        m.put("className", e.getSession().getSchoolClass().getClassName());
        m.put("section", e.getSession().getSchoolClass().getSection());
        m.put("studentId", e.getStudent().getId());
        m.put("studentName", e.getStudent().getFullName());
        m.put("scholarNumber", e.getStudent().getAdmissionNumber());
        m.put("admissionNumber", e.getStudent().getAdmissionNumber());
        m.put("currentStatus", e.getCurrentStatus());
        m.put("requestedFromStatus", e.getCurrentStatus());
        m.put("requestedStatus", e.getRequestedStatus());
        m.put("requestedToStatus", e.getRequestedStatus());
        m.put("reason", e.getReason());
        m.put("changeReason", e.getReason());
        m.put("status", e.getStatus());
        m.put("requestedByName", e.getRequestedBy().getName());
        m.put("reviewedByName", e.getReviewedBy() != null ? e.getReviewedBy().getName() : null);
        m.put("reviewRemarks", e.getReviewRemarks());
        m.put("reviewedAt", e.getReviewedAt());
        m.put("createdAt", e.getCreatedAt());
        return m;
    }

    @Transactional(readOnly = true)
    public List<AttendanceAuditLogDto> getSessionAuditLogs(Long sessionId, User currentUser) {
        AttendanceSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResourceNotFoundException("Session not found with id: " + sessionId));
        verifyClassAccess(currentUser, session.getSchoolClass().getId());
        return auditLogRepository.findBySessionId(sessionId)
                .stream()
                .map(this::toAuditLogDto)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public StudentHistoryDto getStudentHistory(Long studentId, User currentUser) {
        Student student = studentRepository.findById(studentId)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found with id: " + studentId));
        verifyClassAccess(currentUser, student.getSchoolClass().getId());

        List<AttendanceRecord> records = recordRepository.findHistoryByStudentId(studentId).stream()
                .filter(r -> holidayService.isWorkingDay(r.getSession().getAttendanceDate()))
                .collect(Collectors.toList());

        long present = records.stream().filter(r -> "PRESENT".equalsIgnoreCase(r.getStatus())).count();
        long absent = records.stream().filter(r -> "ABSENT".equalsIgnoreCase(r.getStatus())).count();
        long leave = records.stream().filter(r -> "LEAVE".equalsIgnoreCase(r.getStatus())).count();
        long halfDays = records.stream().filter(r -> "HALF_DAY".equalsIgnoreCase(r.getStatus())).count();
        long late = records.stream().filter(r -> "LATE".equalsIgnoreCase(r.getStatus())).count();
        long total = records.size();

        // Count unique working dates recorded for student's class in current academic session
        LocalDate today = LocalDate.now();
        int startYr = today.getMonthValue() >= 4 ? today.getYear() : today.getYear() - 1;
        LocalDate sessionStart = LocalDate.of(startYr, 4, 1);
        long workingDaysInSessions = sessionRepository
                .findBySchoolClassIdAndAttendanceDateBetween(student.getSchoolClass().getId(), sessionStart, today)
                .stream()
                .map(AttendanceSession::getAttendanceDate)
                .filter(holidayService::isWorkingDay)
                .distinct()
                .count();
        long totalWorkingDays = Math.max(workingDaysInSessions, records.stream()
                .map(r -> r.getSession().getAttendanceDate())
                .distinct()
                .count());

        double divisor = total > 0 ? total : totalWorkingDays;
        double effectivePresent = present + (0.5 * halfDays);
        double percentage = divisor > 0 ? Math.min(100.0, effectivePresent / divisor * 100.0) : 0.0;

        // Build Monthly Summaries map (YYYY-MM)
        Map<String, List<AttendanceRecord>> byMonth = records.stream()
                .collect(Collectors.groupingBy(r -> r.getSession().getAttendanceDate().toString().substring(0, 7)));
        List<Map<String, Object>> monthlySummaries = byMonth.entrySet().stream()
                .sorted(Map.Entry.<String, List<AttendanceRecord>>comparingByKey().reversed())
                .map(entry -> {
                    List<AttendanceRecord> list = entry.getValue();
                    long p = list.stream().filter(r -> "PRESENT".equalsIgnoreCase(r.getStatus())).count();
                    long a = list.stream().filter(r -> "ABSENT".equalsIgnoreCase(r.getStatus())).count();
                    long l = list.stream().filter(r -> "LEAVE".equalsIgnoreCase(r.getStatus())).count();
                    long hd = list.stream().filter(r -> "HALF_DAY".equalsIgnoreCase(r.getStatus())).count();
                    long lt = list.stream().filter(r -> "LATE".equalsIgnoreCase(r.getStatus())).count();
                    double mpct = !list.isEmpty() ? Math.round(((p + 0.5 * hd) / list.size()) * 1000.0) / 10.0 : 0.0;
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("monthKey", entry.getKey());
                    m.put("total", list.size());
                    m.put("present", p);
                    m.put("absent", a);
                    m.put("leave", l);
                    m.put("halfDay", hd);
                    m.put("late", lt);
                    m.put("percentage", mpct);
                    return m;
                }).collect(Collectors.toList());

        // Yearly summary map
        Map<Integer, List<AttendanceRecord>> byYear = records.stream()
                .collect(Collectors.groupingBy(r -> r.getSession().getAttendanceDate().getYear()));
        List<Map<String, Object>> yearlySummaries = byYear.entrySet().stream()
                .sorted(Map.Entry.<Integer, List<AttendanceRecord>>comparingByKey().reversed())
                .map(entry -> {
                    List<AttendanceRecord> list = entry.getValue();
                    long p = list.stream().filter(r -> "PRESENT".equalsIgnoreCase(r.getStatus())).count();
                    long a = list.stream().filter(r -> "ABSENT".equalsIgnoreCase(r.getStatus())).count();
                    long l = list.stream().filter(r -> "LEAVE".equalsIgnoreCase(r.getStatus())).count();
                    long hd = list.stream().filter(r -> "HALF_DAY".equalsIgnoreCase(r.getStatus())).count();
                    double ypct = !list.isEmpty() ? Math.round(((p + 0.5 * hd) / list.size()) * 1000.0) / 10.0 : 0.0;
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("year", entry.getKey());
                    m.put("total", list.size());
                    m.put("present", p);
                    m.put("absent", a);
                    m.put("leave", l);
                    m.put("halfDay", hd);
                    m.put("percentage", ypct);
                    return m;
                }).collect(Collectors.toList());

        StudentHistoryDto dto = new StudentHistoryDto();
        dto.setStudentId(student.getId());
        dto.setStudentCode(student.getStudentCode());
        dto.setAdmissionNumber(student.getAdmissionNumber());
        dto.setFullName(student.getFullName());
        dto.setClassName(student.getSchoolClass().getClassName());
        dto.setSection(student.getSchoolClass().getSection());
        dto.setRollNumber(student.getRollNumber());
        dto.setQrCodeUuid(student.getQrCodeUuid());
        dto.setTotalWorkingDays(totalWorkingDays);
        dto.setTotalSessions(total);
        dto.setPresentCount(present);
        dto.setAbsentCount(absent);
        dto.setLeaveCount(leave);
        dto.setHalfDayCount(halfDays);
        dto.setLateCount(late);
        dto.setOverallPercentage(Math.round(percentage * 10.0) / 10.0);
        dto.setMonthlySummaries(monthlySummaries);
        dto.setYearlySummaries(yearlySummaries);
        dto.setHistoryRecords(records.stream().map(this::toRecordDto).collect(Collectors.toList()));

        return dto;
    }

    public SessionDto toSessionDto(AttendanceSession session) {
        SessionDto dto = new SessionDto();
        dto.setId(session.getId());
        dto.setClassId(session.getSchoolClass().getId());
        dto.setClassName(session.getSchoolClass().getClassName());
        dto.setSection(session.getSchoolClass().getSection());
        dto.setAttendanceDate(session.getAttendanceDate());
        dto.setPeriod(session.getPeriod());
        dto.setSessionName(session.getSessionName());
        dto.setStatus(session.getStatus());
        dto.setCreatedById(session.getCreatedBy().getId());
        dto.setCreatedByName(session.getCreatedBy().getName());
        dto.setClientSessionId(session.getClientSessionId());
        dto.setSubmissionTimestamp(session.getSubmissionTimestamp());

        List<AttendanceRecord> records = recordRepository.findBySessionId(session.getId());
        long total = records.size();
        long present = records.stream().filter(r -> "PRESENT".equalsIgnoreCase(r.getStatus())).count();
        long absent = records.stream().filter(r -> "ABSENT".equalsIgnoreCase(r.getStatus())).count();
        long leave = records.stream().filter(r -> "LEAVE".equalsIgnoreCase(r.getStatus())).count();

        dto.setTotalStudents(total);
        dto.setPresentCount(present);
        dto.setAbsentCount(absent);
        dto.setLeaveCount(leave);
        dto.setAttendancePercentage(total > 0 ? Math.round(((double) present / total * 100.0) * 10.0) / 10.0 : 0.0);

        return dto;
    }

    public AttendanceRecordDto toRecordDto(AttendanceRecord r) {
        AttendanceRecordDto dto = new AttendanceRecordDto();
        dto.setId(r.getId());
        dto.setSessionId(r.getSession().getId());
        dto.setStudentId(r.getStudent().getId());
        dto.setStudentName(r.getStudent().getFullName());
        dto.setAdmissionNumber(r.getStudent().getAdmissionNumber());
        dto.setRollNumber(r.getStudent().getRollNumber());
        dto.setStatus(r.getStatus());
        dto.setMarkingMethod(r.getMarkingMethod());
        dto.setRecordedById(r.getRecordedBy().getId());
        dto.setRecordedByName(r.getRecordedBy().getName());
        dto.setClientOperationId(r.getClientOperationId());
        dto.setRemarks(r.getRemarks());
        dto.setSyncStatus(r.getSyncStatus());
        dto.setUpdatedAt(r.getUpdatedAt());
        if (r.getSession() != null) {
            dto.setAttendanceDate(r.getSession().getAttendanceDate());
        }
        return dto;
    }

    public AttendanceAuditLogDto toAuditLogDto(AttendanceAuditLog a) {
        AttendanceAuditLogDto dto = new AttendanceAuditLogDto();
        dto.setId(a.getId());
        dto.setRecordId(a.getAttendanceRecord().getId());
        dto.setStudentId(a.getAttendanceRecord().getStudent().getId());
        dto.setStudentName(a.getAttendanceRecord().getStudent().getFullName());
        dto.setAdmissionNumber(a.getAttendanceRecord().getStudent().getAdmissionNumber());
        dto.setPreviousStatus(a.getPreviousStatus());
        dto.setNewStatus(a.getNewStatus());
        dto.setChangedById(a.getChangedBy().getId());
        dto.setChangedByName(a.getChangedBy().getName());
        dto.setChangeReason(a.getChangeReason());
        dto.setChangeTimestamp(a.getChangeTimestamp());
        dto.setClientOperationId(a.getClientOperationId());
        return dto;
    }
}
