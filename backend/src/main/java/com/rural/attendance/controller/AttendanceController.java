package com.rural.attendance.controller;

import com.rural.attendance.dto.*;
import com.rural.attendance.entity.User;
import com.rural.attendance.service.AttendanceService;
import com.rural.attendance.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/attendance")
public class AttendanceController {

    private final AttendanceService attendanceService;
    private final AuthService authService;

    public AttendanceController(AttendanceService attendanceService, AuthService authService) {
        this.attendanceService = attendanceService;
        this.authService = authService;
    }

    @PostMapping("/sessions")
    public ResponseEntity<ApiResponse<SessionDto>> createSession(@Valid @RequestBody SessionCreateRequest request) {
        User currentUser = authService.getCurrentAuthenticatedUser();
        SessionDto session = attendanceService.createSession(request, currentUser);
        return ResponseEntity.ok(ApiResponse.ok("Attendance session initialized", session));
    }

    @GetMapping("/sessions/{id}")
    public ResponseEntity<ApiResponse<SessionDto>> getSession(@PathVariable Long id) {
        User currentUser = authService.getCurrentAuthenticatedUser();
        SessionDto session = attendanceService.getSessionById(id, currentUser);
        return ResponseEntity.ok(ApiResponse.ok(session));
    }

    @PostMapping("/submit")
    public ResponseEntity<ApiResponse<SessionDto>> submitAttendance(@Valid @RequestBody AttendanceSubmitRequest request) {
        User currentUser = authService.getCurrentAuthenticatedUser();
        SessionDto session = attendanceService.submitAttendance(request, currentUser);
        return ResponseEntity.ok(ApiResponse.ok("Attendance submitted successfully", session));
    }

    @GetMapping("/sessions/{sessionId}/records")
    public ResponseEntity<ApiResponse<List<AttendanceRecordDto>>> getSessionRecords(@PathVariable Long sessionId) {
        User currentUser = authService.getCurrentAuthenticatedUser();
        List<AttendanceRecordDto> records = attendanceService.getSessionRecords(sessionId, currentUser);
        return ResponseEntity.ok(ApiResponse.ok(records));
    }

    @PostMapping("/correct")
    public ResponseEntity<ApiResponse<AttendanceRecordDto>> correctAttendance(
            @Valid @RequestBody AttendanceCorrectionRequest request) {
        User currentUser = authService.getCurrentAuthenticatedUser();
        AttendanceRecordDto updated = attendanceService.correctAttendance(request, currentUser);
        return ResponseEntity.ok(ApiResponse.ok("Attendance corrected and audit log recorded", updated));
    }

    @GetMapping("/sessions/{sessionId}/audit-logs")
    public ResponseEntity<ApiResponse<List<AttendanceAuditLogDto>>> getSessionAuditLogs(@PathVariable Long sessionId) {
        User currentUser = authService.getCurrentAuthenticatedUser();
        List<AttendanceAuditLogDto> logs = attendanceService.getSessionAuditLogs(sessionId, currentUser);
        return ResponseEntity.ok(ApiResponse.ok(logs));
    }

    @GetMapping("/student/{studentId}/history")
    public ResponseEntity<ApiResponse<StudentHistoryDto>> getStudentHistory(@PathVariable Long studentId) {
        User currentUser = authService.getCurrentAuthenticatedUser();
        StudentHistoryDto history = attendanceService.getStudentHistory(studentId, currentUser);
        return ResponseEntity.ok(ApiResponse.ok(history));
    }

    @GetMapping("/correction-requests")
    public ResponseEntity<ApiResponse<List<java.util.Map<String, Object>>>> getCorrectionRequests(
            @RequestParam(required = false) String status) {
        User currentUser = authService.getCurrentAuthenticatedUser();
        return ResponseEntity.ok(ApiResponse.ok(attendanceService.getCorrectionRequests(status, currentUser)));
    }

    @PostMapping("/correction-requests")
    public ResponseEntity<ApiResponse<java.util.Map<String, Object>>> submitCorrectionRequest(
            @Valid @RequestBody AttendanceCorrectionRequest request) {
        User currentUser = authService.getCurrentAuthenticatedUser();
        return ResponseEntity.ok(ApiResponse.ok(
                "Past-date correction request submitted to Principal for approval",
                attendanceService.submitPastDateCorrectionRequest(request, currentUser)
        ));
    }

    @PostMapping("/correction-requests/{id}/review")
    @org.springframework.security.access.prepost.PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<java.util.Map<String, Object>>> reviewCorrectionRequest(
            @PathVariable Long id,
            @RequestBody java.util.Map<String, Object> body) {
        User admin = authService.getCurrentAuthenticatedUser();
        boolean approved = Boolean.TRUE.equals(body.get("approved"));
        String remarks = body.get("reviewRemarks") != null ? String.valueOf(body.get("reviewRemarks")) : null;
        return ResponseEntity.ok(ApiResponse.ok(
                approved ? "Correction request approved and applied" : "Correction request rejected",
                attendanceService.reviewCorrectionRequest(id, approved, remarks, admin)
        ));
    }
}
