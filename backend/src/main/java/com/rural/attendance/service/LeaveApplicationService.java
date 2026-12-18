package com.rural.attendance.service;

import com.rural.attendance.dto.LeaveApplicationCreateRequest;
import com.rural.attendance.dto.LeaveApplicationDto;
import com.rural.attendance.dto.LeaveReviewRequest;
import com.rural.attendance.entity.*;
import com.rural.attendance.exception.BadRequestException;
import com.rural.attendance.exception.ResourceNotFoundException;
import com.rural.attendance.repository.*;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class LeaveApplicationService {

    private static final int MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5 MB

    private final LeaveApplicationRepository leaveRepository;
    private final StudentRepository studentRepository;
    private final TeacherClassAssignmentRepository assignmentRepository;
    private final AttendanceSessionRepository sessionRepository;
    private final AttendanceRecordRepository recordRepository;
    private final AttendanceAuditLogRepository auditLogRepository;

    public LeaveApplicationService(LeaveApplicationRepository leaveRepository,
                                   StudentRepository studentRepository,
                                   TeacherClassAssignmentRepository assignmentRepository,
                                   AttendanceSessionRepository sessionRepository,
                                   AttendanceRecordRepository recordRepository,
                                   AttendanceAuditLogRepository auditLogRepository) {
        this.leaveRepository = leaveRepository;
        this.studentRepository = studentRepository;
        this.assignmentRepository = assignmentRepository;
        this.sessionRepository = sessionRepository;
        this.recordRepository = recordRepository;
        this.auditLogRepository = auditLogRepository;
    }

    private void verifyClassAccess(User currentUser, Long classId) {
        if (currentUser == null || "ROLE_ADMIN".equals(currentUser.getRole())) {
            return;
        }
        if (!assignmentRepository.existsByTeacherIdAndSchoolClassId(currentUser.getId(), classId)) {
            throw new AccessDeniedException("You are not assigned to access leave applications for this class");
        }
    }

    @Transactional
    public LeaveApplicationDto submitLeaveApplication(LeaveApplicationCreateRequest request, User currentUser) {
        if (request.getEndDate().isBefore(request.getStartDate())) {
            throw new BadRequestException("End date cannot be before start date");
        }
        long days = ChronoUnit.DAYS.between(request.getStartDate(), request.getEndDate()) + 1;
        if (days > 60) {
            throw new BadRequestException("Leave duration cannot exceed 60 days in a single application");
        }

        Student student = studentRepository.findById(request.getStudentId())
                .orElseThrow(() -> new ResourceNotFoundException("Student not found with id: " + request.getStudentId()));
        if (!Boolean.TRUE.equals(student.getActive())) {
            throw new BadRequestException("Cannot submit leave for an inactive student");
        }

        ClassEntity classEntity = student.getSchoolClass();
        verifyClassAccess(currentUser, classEntity.getId());

        LeaveApplication leave = new LeaveApplication();
        leave.setStudent(student);
        leave.setSchoolClass(classEntity);
        leave.setSubmittedBy(currentUser);
        leave.setStartDate(request.getStartDate());
        leave.setEndDate(request.getEndDate());
        leave.setReason(request.getReason().trim());
        leave.setStatus("PENDING");

        if (StringUtils.hasText(request.getAttachmentBase64())) {
            String rawBase64 = request.getAttachmentBase64().trim();
            int commaIdx = rawBase64.indexOf(',');
            if (commaIdx >= 0) {
                rawBase64 = rawBase64.substring(commaIdx + 1);
            }
            byte[] decoded;
            try {
                decoded = Base64.getDecoder().decode(rawBase64);
            } catch (IllegalArgumentException ex) {
                throw new BadRequestException("Invalid uploaded leave application file encoding");
            }
            if (decoded.length > MAX_ATTACHMENT_BYTES) {
                throw new BadRequestException("Uploaded leave application file exceeds 5 MB limit");
            }
            leave.setAttachmentData(decoded);
            leave.setAttachmentName(StringUtils.hasText(request.getAttachmentName()) ? request.getAttachmentName().trim() : "leave-application");
            leave.setAttachmentMimeType(StringUtils.hasText(request.getAttachmentMimeType()) ? request.getAttachmentMimeType().trim() : "application/octet-stream");
        }

        LeaveApplication saved = leaveRepository.save(leave);

        // By default, while leave is PENDING (not yet approved by Principal), any existing sessions in the leave window default to ABSENT if unrecorded
        applyDefaultAbsentForUnapprovedLeave(saved, currentUser);

        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public List<LeaveApplicationDto> getLeaveApplications(String status, User currentUser) {
        String normalizedStatus = StringUtils.hasText(status) ? status.trim().toUpperCase() : null;
        List<LeaveApplication> list;

        if (currentUser == null || "ROLE_ADMIN".equals(currentUser.getRole())) {
            list = normalizedStatus != null
                    ? leaveRepository.findByStatusOrderByCreatedAtDesc(normalizedStatus)
                    : leaveRepository.findAllByOrderByCreatedAtDesc();
        } else {
            List<Long> assignedIds = assignmentRepository.findByTeacherId(currentUser.getId())
                    .stream()
                    .map(a -> a.getSchoolClass().getId())
                    .distinct()
                    .collect(Collectors.toList());
            if (assignedIds.isEmpty()) {
                return Collections.emptyList();
            }
            list = normalizedStatus != null
                    ? leaveRepository.findBySchoolClassIdInAndStatusOrderByCreatedAtDesc(assignedIds, normalizedStatus)
                    : leaveRepository.findBySchoolClassIdInOrderByCreatedAtDesc(assignedIds);
        }

        return list.stream().map(this::toDto).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<LeaveApplicationDto> getLeavesForClassOnDate(Long classId, LocalDate date, User currentUser) {
        verifyClassAccess(currentUser, classId);
        LocalDate target = date != null ? date : LocalDate.now();
        return leaveRepository.findForClassOnDate(classId, target)
                .stream()
                .map(this::toDto)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getLeaveAttachment(Long leaveId, User currentUser) {
        LeaveApplication leave = leaveRepository.findById(leaveId)
                .orElseThrow(() -> new ResourceNotFoundException("Leave application not found with id: " + leaveId));
        verifyClassAccess(currentUser, leave.getSchoolClass().getId());

        if (leave.getAttachmentData() == null || leave.getAttachmentData().length == 0) {
            throw new ResourceNotFoundException("No attachment uploaded for this leave application");
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("fileName", leave.getAttachmentName() != null ? leave.getAttachmentName() : "leave-application");
        result.put("mimeType", leave.getAttachmentMimeType() != null ? leave.getAttachmentMimeType() : "application/octet-stream");
        result.put("base64Data", Base64.getEncoder().encodeToString(leave.getAttachmentData()));
        return result;
    }

    @Transactional
    public LeaveApplicationDto reviewLeaveApplication(Long leaveId, LeaveReviewRequest request, User principal) {
        if (principal == null || !"ROLE_ADMIN".equals(principal.getRole())) {
            throw new AccessDeniedException("Only the Principal / Administrator can approve or reject leave applications");
        }

        LeaveApplication leave = leaveRepository.findById(leaveId)
                .orElseThrow(() -> new ResourceNotFoundException("Leave application not found with id: " + leaveId));

        boolean approved = Boolean.TRUE.equals(request.getApproved());
        leave.setStatus(approved ? "APPROVED" : "REJECTED");
        leave.setReviewedBy(principal);
        leave.setReviewRemarks(StringUtils.hasText(request.getReviewRemarks()) ? request.getReviewRemarks().trim() : null);
        leave.setReviewedAt(LocalDateTime.now());

        LeaveApplication saved = leaveRepository.save(leave);

        List<AttendanceSession> sessions = sessionRepository.findBySchoolClassIdAndAttendanceDateBetween(
                saved.getSchoolClass().getId(),
                saved.getStartDate(),
                saved.getEndDate()
        );

        String targetStatus = approved ? "LEAVE" : "ABSENT";
        String auditReason = approved
                ? "Principal approved leave application #" + saved.getId()
                : "Leave application #" + saved.getId() + " rejected (marked ABSENT by default)";

        for (AttendanceSession session : sessions) {
            Optional<AttendanceRecord> existingOpt = recordRepository
                    .findByStudentIdAndAttendanceDate(saved.getStudent().getId(), session.getAttendanceDate())
                    .or(() -> recordRepository.findBySessionIdAndStudentId(session.getId(), saved.getStudent().getId()));

            if (existingOpt.isPresent()) {
                AttendanceRecord rec = existingOpt.get();
                if (!targetStatus.equalsIgnoreCase(rec.getStatus())) {
                    String oldStatus = rec.getStatus();
                    rec.setAttendanceDate(session.getAttendanceDate());
                    rec.setStatus(targetStatus);
                    rec.setRemarks(auditReason);
                    recordRepository.save(rec);

                    AttendanceAuditLog log = new AttendanceAuditLog(
                            rec,
                            oldStatus,
                            targetStatus,
                            principal,
                            auditReason,
                            "LEAVE-REV-" + saved.getId() + "-" + session.getId()
                    );
                    auditLogRepository.save(log);
                }
            } else {
                AttendanceRecord rec = new AttendanceRecord();
                rec.setSession(session);
                rec.setStudent(saved.getStudent());
                rec.setAttendanceDate(session.getAttendanceDate());
                rec.setStatus(targetStatus);
                rec.setMarkingMethod("MANUAL");
                rec.setRecordedBy(principal);
                rec.setClientOperationId("LEAVE-REC-" + saved.getId() + "-" + session.getId() + "-" + UUID.randomUUID());
                rec.setRemarks(auditReason);
                rec.setSyncStatus("SYNCED");
                recordRepository.save(rec);
            }
        }

        return toDto(saved);
    }

    private void applyDefaultAbsentForUnapprovedLeave(LeaveApplication leave, User actor) {
        List<AttendanceSession> sessions = sessionRepository.findBySchoolClassIdAndAttendanceDateBetween(
                leave.getSchoolClass().getId(),
                leave.getStartDate(),
                leave.getEndDate()
        );
        for (AttendanceSession session : sessions) {
            Optional<AttendanceRecord> existingOpt = recordRepository
                    .findByStudentIdAndAttendanceDate(leave.getStudent().getId(), session.getAttendanceDate())
                    .or(() -> recordRepository.findBySessionIdAndStudentId(session.getId(), leave.getStudent().getId()));
            if (existingOpt.isEmpty()) {
                AttendanceRecord rec = new AttendanceRecord();
                rec.setSession(session);
                rec.setStudent(leave.getStudent());
                rec.setAttendanceDate(session.getAttendanceDate());
                rec.setStatus("ABSENT");
                rec.setMarkingMethod("MANUAL");
                rec.setRecordedBy(actor);
                rec.setClientOperationId("LEAVE-PEND-" + leave.getId() + "-" + session.getId() + "-" + UUID.randomUUID());
                rec.setRemarks("Leave application #" + leave.getId() + " pending Principal approval (default ABSENT)");
                rec.setSyncStatus("SYNCED");
                recordRepository.save(rec);
            }
        }
    }

    public LeaveApplicationDto toDto(LeaveApplication l) {
        LeaveApplicationDto dto = new LeaveApplicationDto();
        dto.setId(l.getId());
        dto.setStudentId(l.getStudent().getId());
        dto.setStudentName(l.getStudent().getFullName());
        dto.setAdmissionNumber(l.getStudent().getAdmissionNumber());
        dto.setClassId(l.getSchoolClass().getId());
        dto.setClassName(l.getSchoolClass().getClassName());
        dto.setSection(l.getSchoolClass().getSection());
        dto.setSubmittedById(l.getSubmittedBy().getId());
        dto.setSubmittedByName(l.getSubmittedBy().getName());
        dto.setStartDate(l.getStartDate());
        dto.setEndDate(l.getEndDate());
        dto.setTotalDays(ChronoUnit.DAYS.between(l.getStartDate(), l.getEndDate()) + 1);
        dto.setReason(l.getReason());
        dto.setAttachmentName(l.getAttachmentName());
        dto.setAttachmentMimeType(l.getAttachmentMimeType());
        dto.setHasAttachment(l.getAttachmentData() != null && l.getAttachmentData().length > 0);
        dto.setStatus(l.getStatus());
        if (l.getReviewedBy() != null) {
            dto.setReviewedById(l.getReviewedBy().getId());
            dto.setReviewedByName(l.getReviewedBy().getName());
        }
        dto.setReviewRemarks(l.getReviewRemarks());
        dto.setReviewedAt(l.getReviewedAt());
        dto.setCreatedAt(l.getCreatedAt());
        return dto;
    }
}
