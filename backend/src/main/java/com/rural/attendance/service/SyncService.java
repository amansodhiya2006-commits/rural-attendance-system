package com.rural.attendance.service;

import com.rural.attendance.dto.BatchSyncRequest;
import com.rural.attendance.dto.BatchSyncResponse;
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

@Service
public class SyncService {

    private static final Set<String> VALID_STATUSES = Set.of("PRESENT", "ABSENT", "LEAVE", "HALF_DAY");

    private final AttendanceSessionRepository sessionRepository;
    private final AttendanceRecordRepository recordRepository;
    private final AttendanceAuditLogRepository auditLogRepository;
    private final ClassRepository classRepository;
    private final StudentRepository studentRepository;
    private final SyncLogRepository syncLogRepository;
    private final TeacherClassAssignmentRepository assignmentRepository;
    private final HolidayService holidayService;

    public SyncService(AttendanceSessionRepository sessionRepository,
                       AttendanceRecordRepository recordRepository,
                       AttendanceAuditLogRepository auditLogRepository,
                       ClassRepository classRepository,
                       StudentRepository studentRepository,
                       SyncLogRepository syncLogRepository,
                       TeacherClassAssignmentRepository assignmentRepository,
                       HolidayService holidayService) {
        this.sessionRepository = sessionRepository;
        this.recordRepository = recordRepository;
        this.auditLogRepository = auditLogRepository;
        this.classRepository = classRepository;
        this.studentRepository = studentRepository;
        this.syncLogRepository = syncLogRepository;
        this.assignmentRepository = assignmentRepository;
        this.holidayService = holidayService;
    }

    private void verifyClassAccess(User currentUser, Long classId) {
        if (currentUser == null || "ROLE_ADMIN".equals(currentUser.getRole())) {
            return;
        }
        if (!assignmentRepository.existsByTeacherIdAndSchoolClassId(currentUser.getId(), classId)) {
            throw new AccessDeniedException("Teacher is not assigned to class ID: " + classId);
        }
    }

    @Transactional
    public BatchSyncResponse processBatchSync(BatchSyncRequest request, User currentUser) {
        BatchSyncResponse response = new BatchSyncResponse();
        int totalProcessed = 0;
        int ackCount = 0;
        int conflictCount = 0;
        int failedCount = 0;

        Map<String, AttendanceSession> mappedSessions = new HashMap<>();

        // 1. Process Sessions
        if (request.getSessions() != null) {
            for (BatchSyncRequest.SessionSyncItemDto sessionItem : request.getSessions()) {
                totalProcessed++;
                String clientSessionId = sessionItem.getClientSessionId();
                try {
                    AttendanceSession session = null;
                    if (clientSessionId != null && !clientSessionId.isEmpty()) {
                        Optional<AttendanceSession> byClient = sessionRepository.findByClientSessionId(clientSessionId);
                        if (byClient.isPresent()) {
                            session = byClient.get();
                            verifyClassAccess(currentUser, session.getSchoolClass().getId());
                        }
                    }

                    if (session == null) {
                        ClassEntity classEntity = classRepository.findById(sessionItem.getClassId())
                                .orElseThrow(() -> new ResourceNotFoundException("Class not found: " + sessionItem.getClassId()));
                        verifyClassAccess(currentUser, classEntity.getId());

                        LocalDate date = sessionItem.getAttendanceDate() != null
                                ? LocalDate.parse(sessionItem.getAttendanceDate())
                                : LocalDate.now();
                        if (date.isAfter(LocalDate.now())) {
                            throw new BadRequestException("Cannot synchronize attendance for a future date: " + date);
                        }
                        String nonWorkingReason = holidayService.getNonWorkingReason(date);
                        if (nonWorkingReason != null) {
                            throw new BadRequestException("Cannot synchronize attendance on Holiday/Weekly Off (" + nonWorkingReason + "): " + date);
                        }

                        String period = "DAILY";

                        Optional<AttendanceSession> existing = sessionRepository.findBySchoolClassIdAndAttendanceDateAndPeriod(
                                classEntity.getId(), date, period
                        );

                        if (existing.isPresent()) {
                            session = existing.get();
                        } else {
                            session = new AttendanceSession();
                            session.setSchoolClass(classEntity);
                            session.setAttendanceDate(date);
                            session.setPeriod(period);
                            session.setSessionName(sessionItem.getSessionName());
                            session.setStatus("SUBMITTED");
                            session.setCreatedBy(currentUser);
                            session.setClientSessionId(clientSessionId);
                            session.setSubmissionTimestamp(LocalDateTime.now());
                            session = sessionRepository.save(session);
                        }
                    }

                    if (clientSessionId != null) {
                        mappedSessions.put(clientSessionId, session);
                    }

                    logSync(clientSessionId, request.getDeviceIdentifier(), "SESSION", "SUCCESS", null);
                    response.getResults().add(new BatchSyncResponse.SyncResultItem(
                            clientSessionId, "SESSION", "ACKNOWLEDGED", session.getId(), "Session synchronized successfully"
                    ));
                    ackCount++;
                } catch (Exception e) {
                    failedCount++;
                    logSync(clientSessionId, request.getDeviceIdentifier(), "SESSION", "FAILED", e.getMessage());
                    response.getResults().add(new BatchSyncResponse.SyncResultItem(
                            clientSessionId, "SESSION", "FAILED", null, "Failed to sync session: " + e.getMessage()
                    ));
                }
            }
        }

        // 2. Process Records
        if (request.getRecords() != null) {
            for (BatchSyncRequest.RecordSyncItemDto recItem : request.getRecords()) {
                totalProcessed++;
                String clientOpId = recItem.getClientOperationId();
                try {
                    if (currentUser != null && !Boolean.TRUE.equals(currentUser.getActive())) {
                        throw new AccessDeniedException("Teacher / Staff account is deactivated or resigned.");
                    }
                    String normalizedStatus = recItem.getStatus() != null ? recItem.getStatus().trim().toUpperCase() : "";
                    if (!VALID_STATUSES.contains(normalizedStatus)) {
                        throw new BadRequestException("Invalid attendance status: " + recItem.getStatus());
                    }

                    // Resolve session first to check authorization even on idempotency
                    AttendanceSession session = null;
                    if (recItem.getSessionId() != null) {
                        session = sessionRepository.findById(recItem.getSessionId()).orElse(null);
                    }
                    if (session == null && recItem.getClientSessionId() != null) {
                        session = mappedSessions.get(recItem.getClientSessionId());
                        if (session == null) {
                            session = sessionRepository.findByClientSessionId(recItem.getClientSessionId()).orElse(null);
                        }
                    }

                    // Idempotency check unless forceOverride is explicitly requested for conflict resolution
                    if (clientOpId != null && !Boolean.TRUE.equals(recItem.getForceOverride())) {
                        Optional<AttendanceRecord> byOp = recordRepository.findByClientOperationId(clientOpId);
                        if (byOp.isPresent()) {
                            AttendanceRecord existingRec = byOp.get();
                            verifyClassAccess(currentUser, existingRec.getSession().getSchoolClass().getId());
                            ackCount++;
                            response.getResults().add(new BatchSyncResponse.SyncResultItem(
                                    clientOpId, "RECORD", "ACKNOWLEDGED", existingRec.getId(), "Already synchronized (idempotent)"
                            ));
                            continue;
                        }
                    }

                    if (session == null) {
                        throw new ResourceNotFoundException("Associated session not found for record");
                    }
                    verifyClassAccess(currentUser, session.getSchoolClass().getId());

                    Student student = studentRepository.findById(recItem.getStudentId())
                            .orElseThrow(() -> new ResourceNotFoundException("Student not found: " + recItem.getStudentId()));
                    if (!Boolean.TRUE.equals(student.getActive()) || !"ACTIVE".equalsIgnoreCase(student.getStudentStatus())) {
                        throw new BadRequestException("Cannot synchronize attendance for inactive/transferred student: " + student.getFullName());
                    }
                    if (!student.getSchoolClass().getId().equals(session.getSchoolClass().getId())) {
                        throw new BadRequestException("Student " + student.getFullName() + " does not belong to this class");
                    }

                    // Check for existing record by (student_id, attendance_date) or (session_id, student_id)
                    final Long resolvedSessionId = session.getId();
                    Optional<AttendanceRecord> existingForStudent = recordRepository
                            .findByStudentIdAndAttendanceDate(student.getId(), session.getAttendanceDate())
                            .or(() -> recordRepository.findBySessionIdAndStudentId(resolvedSessionId, student.getId()));
                    if (existingForStudent.isPresent()) {
                        AttendanceRecord serverRec = existingForStudent.get();
                        if (!serverRec.getStatus().equalsIgnoreCase(normalizedStatus)) {
                            if (Boolean.TRUE.equals(recItem.getForceOverride())) {
                                String oldStatus = serverRec.getStatus();
                                serverRec.setStatus(normalizedStatus);
                                serverRec.setMarkingMethod(recItem.getMarkingMethod() != null ? recItem.getMarkingMethod() : serverRec.getMarkingMethod());
                                serverRec.setRemarks(recItem.getRemarks());
                                serverRec.setRecordedBy(currentUser);
                                serverRec.setSyncStatus("SYNCED");
                                AttendanceRecord updated = recordRepository.save(serverRec);

                                AttendanceAuditLog auditLog = new AttendanceAuditLog(
                                        updated,
                                        oldStatus,
                                        normalizedStatus,
                                        currentUser,
                                        "Resolved sync conflict: kept local device version",
                                        clientOpId
                                );
                                auditLogRepository.save(auditLog);

                                logSync(clientOpId, request.getDeviceIdentifier(), "RECORD", "SUCCESS", "Conflict resolved using local version");
                                ackCount++;
                                response.getResults().add(new BatchSyncResponse.SyncResultItem(
                                        clientOpId, "RECORD", "ACKNOWLEDGED", updated.getId(), "Conflict resolved using local version"
                                ));
                                continue;
                            }

                            // CONFLICT DETECTED
                            conflictCount++;
                            logSync(clientOpId, request.getDeviceIdentifier(), "RECORD", "CONFLICT", "Status mismatch: server=" + serverRec.getStatus() + ", local=" + normalizedStatus);

                            BatchSyncResponse.SyncResultItem conflictResult = new BatchSyncResponse.SyncResultItem(
                                    clientOpId, "RECORD", "CONFLICT", serverRec.getId(),
                                    "Conflict detected: server has status " + serverRec.getStatus() + ", client submitted " + normalizedStatus
                            );
                            conflictResult.setServerData(Map.of(
                                    "recordId", serverRec.getId(),
                                    "currentStatus", serverRec.getStatus(),
                                    "updatedAt", serverRec.getUpdatedAt() != null ? serverRec.getUpdatedAt().toString() : ""
                            ));
                            response.getResults().add(conflictResult);
                            continue;
                        } else {
                            // Same status already on server, acknowledge
                            ackCount++;
                            response.getResults().add(new BatchSyncResponse.SyncResultItem(
                                    clientOpId, "RECORD", "ACKNOWLEDGED", serverRec.getId(), "Status matches server (idempotent)"
                            ));
                            continue;
                        }
                    }

                    // Insert new record using authoritative server timestamp
                    AttendanceRecord newRec = new AttendanceRecord();
                    newRec.setSession(session);
                    newRec.setStudent(student);
                    newRec.setAttendanceDate(session.getAttendanceDate());
                    newRec.setStatus(normalizedStatus);
                    newRec.setMarkingMethod(recItem.getMarkingMethod() != null ? recItem.getMarkingMethod() : "MANUAL");
                    newRec.setRecordedBy(currentUser);
                    newRec.setClientOperationId(clientOpId);
                    newRec.setRemarks(recItem.getRemarks());
                    newRec.setSyncStatus("SYNCED");
                    newRec.setUpdatedAt(LocalDateTime.now());

                    AttendanceRecord saved = recordRepository.save(newRec);

                    logSync(clientOpId, request.getDeviceIdentifier(), "RECORD", "SUCCESS", null);
                    ackCount++;
                    response.getResults().add(new BatchSyncResponse.SyncResultItem(
                            clientOpId, "RECORD", "ACKNOWLEDGED", saved.getId(), "Record synchronized successfully"
                    ));
                } catch (Exception e) {
                    failedCount++;
                    logSync(clientOpId, request.getDeviceIdentifier(), "RECORD", "FAILED", e.getMessage());
                    response.getResults().add(new BatchSyncResponse.SyncResultItem(
                            clientOpId, "RECORD", "FAILED", null, "Failed: " + e.getMessage()
                    ));
                }
            }
        }

        // 3. Process Corrections
        if (request.getCorrections() != null) {
            for (BatchSyncRequest.CorrectionSyncItemDto corrItem : request.getCorrections()) {
                totalProcessed++;
                String clientOpId = corrItem.getClientOperationId();
                try {
                    String newStatus = corrItem.getNewStatus() != null ? corrItem.getNewStatus().trim().toUpperCase() : "";
                    if (!VALID_STATUSES.contains(newStatus)) {
                        throw new BadRequestException("Invalid correction status: " + corrItem.getNewStatus());
                    }

                    AttendanceRecord record = null;
                    if (corrItem.getRecordId() != null) {
                        record = recordRepository.findById(corrItem.getRecordId()).orElse(null);
                    }
                    if (record == null && corrItem.getClientRecordOperationId() != null) {
                        record = recordRepository.findByClientOperationId(corrItem.getClientRecordOperationId()).orElse(null);
                    }

                    if (record == null) {
                        throw new ResourceNotFoundException("Record to correct not found");
                    }
                    verifyClassAccess(currentUser, record.getSession().getSchoolClass().getId());

                    String oldStatus = record.getStatus();
                    if (!oldStatus.equalsIgnoreCase(newStatus)) {
                        record.setStatus(newStatus);
                        record.setRecordedBy(currentUser);
                        recordRepository.save(record);

                        AttendanceAuditLog auditLog = new AttendanceAuditLog(
                                record, oldStatus, newStatus, currentUser,
                                corrItem.getChangeReason() != null ? corrItem.getChangeReason() : "Offline correction synced",
                                clientOpId
                        );
                        auditLogRepository.save(auditLog);
                    }

                    logSync(clientOpId, request.getDeviceIdentifier(), "CORRECTION", "SUCCESS", null);
                    ackCount++;
                    response.getResults().add(new BatchSyncResponse.SyncResultItem(
                            clientOpId, "CORRECTION", "ACKNOWLEDGED", record.getId(), "Correction synchronized successfully"
                    ));
                } catch (Exception e) {
                    failedCount++;
                    logSync(clientOpId, request.getDeviceIdentifier(), "CORRECTION", "FAILED", e.getMessage());
                    response.getResults().add(new BatchSyncResponse.SyncResultItem(
                            clientOpId, "CORRECTION", "FAILED", null, "Correction failed: " + e.getMessage()
                    ));
                }
            }
        }

        response.setTotalProcessed(totalProcessed);
        response.setAcknowledgedCount(ackCount);
        response.setConflictCount(conflictCount);
        response.setFailedCount(failedCount);

        return response;
    }

    private void logSync(String clientOpId, String deviceId, String type, String status, String error) {
        if (clientOpId == null) return;
        try {
            SyncLog log = new SyncLog();
            log.setClientOperationId(clientOpId);
            log.setDeviceIdentifier(deviceId);
            log.setEntityType(type);
            log.setSyncStatus(status);
            log.setErrorMessage(error);
            log.setLastAttemptTime(LocalDateTime.now());
            if ("SUCCESS".equals(status)) {
                log.setAcknowledgedAt(LocalDateTime.now());
            }
            syncLogRepository.save(log);
        } catch (Exception ignored) {
        }
    }

    @Transactional(readOnly = true)
    public List<SyncLog> getRecentSyncLogs() {
        return syncLogRepository.findTop50ByOrderByCreatedAtDesc();
    }
}
