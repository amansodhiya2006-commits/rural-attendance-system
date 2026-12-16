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
import java.util.*;
import java.util.stream.Collectors;

@Service
public class AttendanceService {

    private static final Set<String> VALID_STATUSES = Set.of("PRESENT", "ABSENT", "LEAVE");

    private final AttendanceSessionRepository sessionRepository;
    private final AttendanceRecordRepository recordRepository;
    private final AttendanceAuditLogRepository auditLogRepository;
    private final ClassRepository classRepository;
    private final StudentRepository studentRepository;
    private final TeacherClassAssignmentRepository assignmentRepository;

    public AttendanceService(AttendanceSessionRepository sessionRepository,
                             AttendanceRecordRepository recordRepository,
                             AttendanceAuditLogRepository auditLogRepository,
                             ClassRepository classRepository,
                             StudentRepository studentRepository,
                             TeacherClassAssignmentRepository assignmentRepository) {
        this.sessionRepository = sessionRepository;
        this.recordRepository = recordRepository;
        this.auditLogRepository = auditLogRepository;
        this.classRepository = classRepository;
        this.studentRepository = studentRepository;
        this.assignmentRepository = assignmentRepository;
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
    }

    @Transactional
    public SessionDto createSession(SessionCreateRequest request, User currentUser) {
        verifyTodayAttendanceDate(request.getAttendanceDate());
        ClassEntity classEntity = classRepository.findById(request.getClassId())
                .orElseThrow(() -> new ResourceNotFoundException("Class not found with id: " + request.getClassId()));
        verifyClassAccess(currentUser, classEntity.getId());

        String period = (request.getPeriod() != null && !request.getPeriod().trim().isEmpty())
                ? request.getPeriod().trim()
                : "DAILY";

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
                session = new AttendanceSession();
                session.setSchoolClass(classEntity);
                session.setAttendanceDate(date);
                session.setPeriod(request.getPeriod() != null ? request.getPeriod() : "DAILY");
                session.setSessionName(request.getSessionName());
                session.setCreatedBy(currentUser);
                session.setClientSessionId(request.getClientSessionId());
                session = sessionRepository.save(session);
            }
        } else {
            LocalDate date = request.getAttendanceDate() != null ? request.getAttendanceDate() : LocalDate.now();
            verifyTodayAttendanceDate(date);
            ClassEntity classEntity = classRepository.findById(request.getClassId())
                    .orElseThrow(() -> new ResourceNotFoundException("Class not found with id: " + request.getClassId()));
            verifyClassAccess(currentUser, classEntity.getId());
            String period = request.getPeriod() != null ? request.getPeriod() : "DAILY";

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

                if (!student.getSchoolClass().getId().equals(session.getSchoolClass().getId())) {
                    throw new BadRequestException("Student " + student.getFullName() + " does not belong to class " + session.getSchoolClass().getClassName());
                }

                Optional<AttendanceRecord> existingRec = recordRepository.findBySessionIdAndStudentId(session.getId(), student.getId());
                if (existingRec.isPresent()) {
                    AttendanceRecord rec = existingRec.get();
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

        List<AttendanceRecord> records = recordRepository.findHistoryByStudentId(studentId);

        long present = records.stream().filter(r -> "PRESENT".equalsIgnoreCase(r.getStatus())).count();
        long absent = records.stream().filter(r -> "ABSENT".equalsIgnoreCase(r.getStatus())).count();
        long leave = records.stream().filter(r -> "LEAVE".equalsIgnoreCase(r.getStatus())).count();
        long total = records.size();

        double percentage = total > 0 ? (double) present / total * 100.0 : 0.0;

        StudentHistoryDto dto = new StudentHistoryDto();
        dto.setStudentId(student.getId());
        dto.setAdmissionNumber(student.getAdmissionNumber());
        dto.setFullName(student.getFullName());
        dto.setClassName(student.getSchoolClass().getClassName());
        dto.setSection(student.getSchoolClass().getSection());
        dto.setQrCodeUuid(student.getQrCodeUuid());
        dto.setTotalSessions(total);
        dto.setPresentCount(present);
        dto.setAbsentCount(absent);
        dto.setLeaveCount(leave);
        dto.setOverallPercentage(Math.round(percentage * 10.0) / 10.0);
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
