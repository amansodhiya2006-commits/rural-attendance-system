package com.rural.attendance.service;

import com.rural.attendance.dto.BatchSyncRequest;
import com.rural.attendance.dto.BatchSyncResponse;
import com.rural.attendance.entity.*;
import com.rural.attendance.exception.ResourceNotFoundException;
import com.rural.attendance.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

@Service
public class SyncService {

    private final AttendanceSessionRepository sessionRepository;
    private final AttendanceRecordRepository recordRepository;
    private final AttendanceAuditLogRepository auditLogRepository;
    private final ClassRepository classRepository;
    private final StudentRepository studentRepository;
    private final SyncLogRepository syncLogRepository;

    public SyncService(AttendanceSessionRepository sessionRepository,
                       AttendanceRecordRepository recordRepository,
                       AttendanceAuditLogRepository auditLogRepository,
                       ClassRepository classRepository,
                       StudentRepository studentRepository,
                       SyncLogRepository syncLogRepository) {
        this.sessionRepository = sessionRepository;
        this.recordRepository = recordRepository;
        this.auditLogRepository = auditLogRepository;
        this.classRepository = classRepository;
        this.studentRepository = studentRepository;
        this.syncLogRepository = syncLogRepository;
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
                        }
                    }

                    if (session == null) {
                        ClassEntity classEntity = classRepository.findById(sessionItem.getClassId())
                                .orElseThrow(() -> new ResourceNotFoundException("Class not found: " + sessionItem.getClassId()));

                        LocalDate date = sessionItem.getAttendanceDate() != null 
                                ? LocalDate.parse(sessionItem.getAttendanceDate()) 
                                : LocalDate.now();

                        String period = sessionItem.getPeriod() != null ? sessionItem.getPeriod() : "DAILY";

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
                    // Idempotency check: if this client operation ID was already stored, return acknowledged
                    if (clientOpId != null) {
                        Optional<AttendanceRecord> byOp = recordRepository.findByClientOperationId(clientOpId);
                        if (byOp.isPresent()) {
                            AttendanceRecord existingRec = byOp.get();
                            ackCount++;
                            response.getResults().add(new BatchSyncResponse.SyncResultItem(
                                    clientOpId, "RECORD", "ACKNOWLEDGED", existingRec.getId(), "Already synchronized (idempotent)"
                            ));
                            continue;
                        }
                    }

                    // Resolve session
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

                    if (session == null) {
                        throw new ResourceNotFoundException("Associated session not found for record");
                    }

                    Student student = studentRepository.findById(recItem.getStudentId())
                            .orElseThrow(() -> new ResourceNotFoundException("Student not found: " + recItem.getStudentId()));

                    // Check for conflict: record exists for session + student with different status
                    Optional<AttendanceRecord> existingForStudent = recordRepository.findBySessionIdAndStudentId(session.getId(), student.getId());
                    if (existingForStudent.isPresent()) {
                        AttendanceRecord serverRec = existingForStudent.get();
                        if (!serverRec.getStatus().equalsIgnoreCase(recItem.getStatus())) {
                            // CONFLICT DETECTED
                            conflictCount++;
                            logSync(clientOpId, request.getDeviceIdentifier(), "RECORD", "CONFLICT", "Status mismatch: server=" + serverRec.getStatus() + ", local=" + recItem.getStatus());
                            
                            BatchSyncResponse.SyncResultItem conflictResult = new BatchSyncResponse.SyncResultItem(
                                    clientOpId, "RECORD", "CONFLICT", serverRec.getId(),
                                    "Conflict detected: server has status " + serverRec.getStatus() + ", client submitted " + recItem.getStatus()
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

                    // Insert new record
                    AttendanceRecord newRec = new AttendanceRecord();
                    newRec.setSession(session);
                    newRec.setStudent(student);
                    newRec.setStatus(recItem.getStatus().toUpperCase());
                    newRec.setMarkingMethod(recItem.getMarkingMethod() != null ? recItem.getMarkingMethod() : "MANUAL");
                    newRec.setRecordedBy(currentUser);
                    newRec.setClientOperationId(clientOpId);
                    newRec.setRemarks(recItem.getRemarks());
                    newRec.setSyncStatus("SYNCED");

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

                    String oldStatus = record.getStatus();
                    String newStatus = corrItem.getNewStatus().toUpperCase();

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
