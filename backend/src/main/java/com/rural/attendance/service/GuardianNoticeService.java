package com.rural.attendance.service;

import com.rural.attendance.dto.GuardianNoticeDto;
import com.rural.attendance.dto.GuardianNoticeRequest;
import com.rural.attendance.entity.AttendanceRecord;
import com.rural.attendance.entity.GuardianNotice;
import com.rural.attendance.entity.Student;
import com.rural.attendance.entity.User;
import com.rural.attendance.exception.BadRequestException;
import com.rural.attendance.exception.ResourceNotFoundException;
import com.rural.attendance.repository.AttendanceRecordRepository;
import com.rural.attendance.repository.GuardianNoticeRepository;
import com.rural.attendance.repository.StudentRepository;
import com.rural.attendance.repository.TeacherClassAssignmentRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class GuardianNoticeService {

    private final GuardianNoticeRepository noticeRepository;
    private final StudentRepository studentRepository;
    private final AttendanceRecordRepository recordRepository;
    private final TeacherClassAssignmentRepository assignmentRepository;
    private final EmailOtpService emailOtpService;
    private final SmsOtpService smsOtpService;

    public GuardianNoticeService(GuardianNoticeRepository noticeRepository,
                               StudentRepository studentRepository,
                               AttendanceRecordRepository recordRepository,
                               TeacherClassAssignmentRepository assignmentRepository,
                               EmailOtpService emailOtpService,
                               SmsOtpService smsOtpService) {
        this.noticeRepository = noticeRepository;
        this.studentRepository = studentRepository;
        this.recordRepository = recordRepository;
        this.assignmentRepository = assignmentRepository;
        this.emailOtpService = emailOtpService;
        this.smsOtpService = smsOtpService;
    }

    private void verifyStudentAccess(User currentUser, Long classId) {
        if (currentUser == null || "ROLE_ADMIN".equals(currentUser.getRole())) {
            return;
        }
        if (!assignmentRepository.existsByTeacherIdAndSchoolClassId(currentUser.getId(), classId)) {
            throw new AccessDeniedException("You are not assigned to send notices for this class");
        }
    }

    @Transactional
    public GuardianNoticeDto sendNotice(GuardianNoticeRequest request, User currentUser) {
        Student student = studentRepository.findById(request.getStudentId())
                .orElseThrow(() -> new ResourceNotFoundException("Student not found with id: " + request.getStudentId()));

        verifyStudentAccess(currentUser, student.getSchoolClass().getId());

        double threshold = request.getThresholdPercentage() != null ? request.getThresholdPercentage() : 50.0;
        if (threshold < 0 || threshold > 100) {
            throw new BadRequestException("Threshold percentage must be between 0 and 100.");
        }

        // Compute student's actual overall attendance rate from recorded sessions
        List<AttendanceRecord> history = recordRepository.findHistoryByStudentId(student.getId());
        int totalSessions = history.size();
        int presentCount = (int) history.stream().filter(r -> "PRESENT".equalsIgnoreCase(r.getStatus())).count();
        double currentPct = totalSessions > 0
                ? Math.round(((double) presentCount / totalSessions) * 1000.0) / 10.0
                : 0.0;

        String channel = request.getChannel() != null ? request.getChannel().trim().toUpperCase() : "ALL";
        String periodLabel = (request.getPeriodLabel() != null && !request.getPeriodLabel().isBlank())
                ? request.getPeriodLabel().trim()
                : "Academic Session " + student.getSchoolClass().getAcademicYear();

        String targetEmail = (request.getGuardianEmail() != null && !request.getGuardianEmail().isBlank())
                ? request.getGuardianEmail().trim()
                : student.getGuardianEmail();
        String targetPhone = (request.getGuardianPhone() != null && !request.getGuardianPhone().isBlank())
                ? request.getGuardianPhone().trim()
                : student.getGuardianPhone();

        // Persist updated guardian email/phone on student record if provided for future alerts
        boolean updatedStudent = false;
        if (targetEmail != null && !targetEmail.isBlank() && !targetEmail.equalsIgnoreCase(student.getGuardianEmail())) {
            student.setGuardianEmail(targetEmail);
            updatedStudent = true;
        }
        if (targetPhone != null && !targetPhone.isBlank() && !targetPhone.equals(student.getGuardianPhone())) {
            student.setGuardianPhone(targetPhone);
            updatedStudent = true;
        }
        if (updatedStudent) {
            studentRepository.save(student);
        }

        String noticeRef = "NTC-" + LocalDate.now().toString().replace("-", "").substring(2)
                + "-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();

        String classLabel = student.getSchoolClass().getClassName() + " - Sec " + student.getSchoolClass().getSection();
        String messageText = (request.getCustomMessage() != null && !request.getCustomMessage().isBlank())
                ? request.getCustomMessage().trim()
                : String.format(
                        "Dear %s, your ward %s (Scholar No: %s, %s) currently has %.1f%% attendance (%d/%d sessions), which is below the required %.1f%% threshold. Please meet the Class Teacher / Principal at school immediately.",
                        student.getGuardianName() != null ? student.getGuardianName() : "Parent/Guardian",
                        student.getFullName(),
                        student.getAdmissionNumber(),
                        classLabel,
                        currentPct,
                        presentCount,
                        totalSessions,
                        threshold
                );

        List<String> deliveryDetails = new ArrayList<>();
        boolean anyElectronicDelivered = false;
        boolean electronicAttempted = false;

        if ("EMAIL".equals(channel) || "ALL".equals(channel)) {
            if (targetEmail != null && !targetEmail.isBlank()) {
                electronicAttempted = true;
                Map<String, Object> mailBody = new LinkedHashMap<>();
                mailBody.put("to", targetEmail);
                mailBody.put("studentName", student.getFullName());
                mailBody.put("scholarNumber", student.getAdmissionNumber());
                mailBody.put("className", classLabel);
                mailBody.put("attendancePct", currentPct);
                mailBody.put("thresholdPct", threshold);
                mailBody.put("guardianName", student.getGuardianName());
                mailBody.put("messageText", messageText);
                mailBody.put("noticeRef", noticeRef);
                EmailOtpService.EmailDeliveryResult emailRes = emailOtpService.sendNoticeEmail(mailBody);
                if (emailRes.delivered()) {
                    anyElectronicDelivered = true;
                    deliveryDetails.add("Email sent to " + targetEmail);
                } else {
                    deliveryDetails.add("Email failed (" + emailRes.detail() + ")");
                }
            } else if ("EMAIL".equals(channel)) {
                deliveryDetails.add("No guardian email provided");
            }
        }

        if ("SMS".equals(channel) || "ALL".equals(channel)) {
            if (targetPhone != null && !targetPhone.isBlank()) {
                electronicAttempted = true;
                SmsOtpService.SmsDeliveryResult smsRes = smsOtpService.sendCustomSms(
                        targetPhone,
                        "[" + noticeRef + "] " + messageText
                );
                if (smsRes.delivered()) {
                    anyElectronicDelivered = true;
                    deliveryDetails.add("SMS sent to " + targetPhone);
                } else {
                    deliveryDetails.add("SMS queued/not sent (" + smsRes.detail() + ")");
                }
            } else if ("SMS".equals(channel)) {
                deliveryDetails.add("No guardian mobile provided");
            }
        }

        String deliveryStatus;
        if (anyElectronicDelivered) {
            deliveryStatus = "SENT";
        } else if (!electronicAttempted || "PRINT_PASS".equals(channel)) {
            deliveryStatus = "PASS_ISSUED";
            if (deliveryDetails.isEmpty()) {
                deliveryDetails.add("Printable Guardian Alert Pass generated (" + noticeRef + ")");
            }
        } else {
            deliveryStatus = "PASS_ISSUED_FALLBACK";
        }

        GuardianNotice notice = new GuardianNotice();
        notice.setStudent(student);
        notice.setSchoolClass(student.getSchoolClass());
        notice.setSentBy(currentUser);
        notice.setNoticeRef(noticeRef);
        notice.setAttendancePercentage(currentPct);
        notice.setThresholdPercentage(threshold);
        notice.setPeriodLabel(periodLabel);
        notice.setChannel(channel);
        notice.setGuardianName(student.getGuardianName());
        notice.setGuardianPhone(targetPhone);
        notice.setGuardianEmail(targetEmail);
        notice.setMessageText(messageText);
        notice.setDeliveryStatus(deliveryStatus);
        notice.setDeliveryDetail(String.join(" | ", deliveryDetails));

        return toDto(noticeRepository.save(notice));
    }

    @Transactional(readOnly = true)
    public List<GuardianNoticeDto> getNotices(Long studentId, Long classId, User currentUser) {
        List<GuardianNotice> list;
        if (studentId != null) {
            Student student = studentRepository.findById(studentId)
                    .orElseThrow(() -> new ResourceNotFoundException("Student not found with id: " + studentId));
            verifyStudentAccess(currentUser, student.getSchoolClass().getId());
            list = noticeRepository.findByStudentIdOrderByCreatedAtDesc(studentId);
        } else if (classId != null) {
            verifyStudentAccess(currentUser, classId);
            list = noticeRepository.findBySchoolClassIdOrderByCreatedAtDesc(classId);
        } else if (currentUser != null && !"ROLE_ADMIN".equals(currentUser.getRole())) {
            Set<Long> allowedClassIds = assignmentRepository.findByTeacherId(currentUser.getId())
                    .stream()
                    .map(a -> a.getSchoolClass().getId())
                    .collect(Collectors.toSet());
            list = noticeRepository.findAllByOrderByCreatedAtDesc().stream()
                    .filter(n -> allowedClassIds.contains(n.getSchoolClass().getId()))
                    .collect(Collectors.toList());
        } else {
            list = noticeRepository.findAllByOrderByCreatedAtDesc();
        }
        return list.stream().map(this::toDto).collect(Collectors.toList());
    }

    private GuardianNoticeDto toDto(GuardianNotice n) {
        GuardianNoticeDto dto = new GuardianNoticeDto();
        dto.setId(n.getId());
        dto.setNoticeRef(n.getNoticeRef());
        dto.setStudentId(n.getStudent().getId());
        dto.setStudentName(n.getStudent().getFullName());
        dto.setScholarNumber(n.getStudent().getAdmissionNumber());
        dto.setClassId(n.getSchoolClass().getId());
        dto.setClassName(n.getSchoolClass().getClassName());
        dto.setSection(n.getSchoolClass().getSection());
        dto.setAttendancePercentage(n.getAttendancePercentage());
        dto.setThresholdPercentage(n.getThresholdPercentage());
        dto.setPeriodLabel(n.getPeriodLabel());
        dto.setChannel(n.getChannel());
        dto.setGuardianName(n.getGuardianName());
        dto.setGuardianPhone(n.getGuardianPhone());
        dto.setGuardianEmail(n.getGuardianEmail());
        dto.setMessageText(n.getMessageText());
        dto.setDeliveryStatus(n.getDeliveryStatus());
        dto.setDeliveryDetail(n.getDeliveryDetail());
        dto.setSentByName(n.getSentBy() != null ? n.getSentBy().getName() : "School Staff");
        dto.setCreatedAt(n.getCreatedAt());
        return dto;
    }
}
