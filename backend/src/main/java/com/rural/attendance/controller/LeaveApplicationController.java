package com.rural.attendance.controller;

import com.rural.attendance.dto.ApiResponse;
import com.rural.attendance.dto.LeaveApplicationCreateRequest;
import com.rural.attendance.dto.LeaveApplicationDto;
import com.rural.attendance.dto.LeaveReviewRequest;
import com.rural.attendance.entity.User;
import com.rural.attendance.service.AuthService;
import com.rural.attendance.service.LeaveApplicationService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/leaves")
public class LeaveApplicationController {

    private final LeaveApplicationService leaveService;
    private final AuthService authService;

    public LeaveApplicationController(LeaveApplicationService leaveService, AuthService authService) {
        this.leaveService = leaveService;
        this.authService = authService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<LeaveApplicationDto>>> getLeaves(
            @RequestParam(required = false) String status) {
        User currentUser = authService.getCurrentAuthenticatedUser();
        List<LeaveApplicationDto> list = leaveService.getLeaveApplications(status, currentUser);
        return ResponseEntity.ok(ApiResponse.ok(list));
    }

    @GetMapping("/class/{classId}")
    public ResponseEntity<ApiResponse<List<LeaveApplicationDto>>> getLeavesForClassOnDate(
            @PathVariable Long classId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        User currentUser = authService.getCurrentAuthenticatedUser();
        List<LeaveApplicationDto> list = leaveService.getLeavesForClassOnDate(classId, date, currentUser);
        return ResponseEntity.ok(ApiResponse.ok(list));
    }

    @GetMapping("/{id}/attachment")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getAttachment(@PathVariable Long id) {
        User currentUser = authService.getCurrentAuthenticatedUser();
        Map<String, Object> attachment = leaveService.getLeaveAttachment(id, currentUser);
        return ResponseEntity.ok(ApiResponse.ok(attachment));
    }

    @PostMapping
    @PreAuthorize("hasRole('TEACHER')")
    public ResponseEntity<ApiResponse<LeaveApplicationDto>> submitLeave(
            @Valid @RequestBody LeaveApplicationCreateRequest request) {
        User currentUser = authService.getCurrentAuthenticatedUser();
        LeaveApplicationDto created = leaveService.submitLeaveApplication(request, currentUser);
        return ResponseEntity.ok(ApiResponse.ok("Leave application submitted for Principal approval", created));
    }

    @PostMapping("/{id}/review")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<LeaveApplicationDto>> reviewLeave(
            @PathVariable Long id,
            @Valid @RequestBody LeaveReviewRequest request) {
        User principal = authService.getCurrentAuthenticatedUser();
        LeaveApplicationDto reviewed = leaveService.reviewLeaveApplication(id, request, principal);
        String msg = "APPROVED".equals(reviewed.getStatus())
                ? "Leave approved and matching attendance records updated to LEAVE"
                : "Leave rejected and matching attendance records set to ABSENT by default";
        return ResponseEntity.ok(ApiResponse.ok(msg, reviewed));
    }
}
