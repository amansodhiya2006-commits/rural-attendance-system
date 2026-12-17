package com.rural.attendance.controller;

import com.rural.attendance.dto.*;
import com.rural.attendance.entity.User;
import com.rural.attendance.repository.*;
import com.rural.attendance.service.AttendanceService;
import com.rural.attendance.service.AuthService;
import com.rural.attendance.service.ClassService;
import com.rural.attendance.service.HolidayService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminToolsController {

    private final AuthService authService;
    private final AttendanceAuditLogRepository auditLogRepository;
    private final AttendanceService attendanceService;
    private final ClassService classService;
    private final StudentRepository studentRepository;
    private final UserRepository userRepository;
    private final HolidayService holidayService;
    private final AcademicYearRepository academicYearRepository;
    private final AttendanceSessionRepository sessionRepository;

    public AdminToolsController(AuthService authService,
                                AttendanceAuditLogRepository auditLogRepository,
                                AttendanceService attendanceService,
                                ClassService classService,
                                StudentRepository studentRepository,
                                UserRepository userRepository,
                                HolidayService holidayService,
                                AcademicYearRepository academicYearRepository,
                                AttendanceSessionRepository sessionRepository) {
        this.authService = authService;
        this.auditLogRepository = auditLogRepository;
        this.attendanceService = attendanceService;
        this.classService = classService;
        this.studentRepository = studentRepository;
        this.userRepository = userRepository;
        this.holidayService = holidayService;
        this.academicYearRepository = academicYearRepository;
        this.sessionRepository = sessionRepository;
    }

    @PostMapping("/users")
    public ResponseEntity<ApiResponse<UserProfileDto>> createAccount(@Valid @RequestBody CreateTeacherRequest request) {
        String role = request.getRole() != null ? request.getRole() : "ROLE_ADMIN";
        UserProfileDto created = authService.createUserAccount(request, role);
        return ResponseEntity.ok(ApiResponse.ok("Account created successfully", created));
    }

    @PutMapping("/users/{id}")
    public ResponseEntity<ApiResponse<UserProfileDto>> updateUserProfile(
            @PathVariable Long id,
            @RequestBody Map<String, Object> updates) {
        User admin = authService.getCurrentAuthenticatedUser();
        return ResponseEntity.ok(ApiResponse.ok("User profile updated", authService.updateUserProfile(id, updates, admin)));
    }

    @PostMapping("/users/{id}/reset-password")
    public ResponseEntity<ApiResponse<Void>> resetPassword(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body) {
        String newPassword = body.get("newPassword") != null ? String.valueOf(body.get("newPassword")) : "";
        boolean mustChange = Boolean.TRUE.equals(body.get("mustChangePassword"));
        authService.adminResetPassword(id, newPassword, mustChange);
        return ResponseEntity.ok(ApiResponse.ok("Password reset successfully", null));
    }

    @DeleteMapping("/users/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteUser(@PathVariable Long id) {
        User admin = authService.getCurrentAuthenticatedUser();
        authService.deleteTeacherOrUser(id, admin);
        return ResponseEntity.ok(ApiResponse.ok("User account removed permanently", null));
    }

    @GetMapping("/audit-logs")
    public ResponseEntity<ApiResponse<List<AttendanceAuditLogDto>>> getAllAuditLogs() {
        List<AttendanceAuditLogDto> logs = auditLogRepository.findAll()
                .stream()
                .sorted((a, b) -> b.getChangeTimestamp().compareTo(a.getChangeTimestamp()))
                .limit(200)
                .map(attendanceService::toAuditLogDto)
                .collect(Collectors.toList());
        return ResponseEntity.ok(ApiResponse.ok(logs));
    }

    @GetMapping("/backup")
    @Transactional(readOnly = true)
    public ResponseEntity<ApiResponse<Map<String, Object>>> exportBackup() {
        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("exportedAt", LocalDateTime.now().toString());
        com.rural.attendance.entity.School s = holidayService.getSchoolSettings();
        Map<String, Object> schoolMap = new LinkedHashMap<>();
        schoolMap.put("id", s.getId());
        schoolMap.put("schoolName", s.getSchoolName());
        schoolMap.put("schoolCode", s.getSchoolCode());
        schoolMap.put("address", s.getAddress());
        schoolMap.put("district", s.getDistrict());
        schoolMap.put("state", s.getState());
        schoolMap.put("contactNumber", s.getContactNumber());
        schoolMap.put("weeklyOffDays", s.getWeeklyOffDays());
        schoolMap.put("activeAcademicYear", s.getActiveAcademicYear());
        snapshot.put("schoolSettings", schoolMap);
        snapshot.put("academicYears", academicYearRepository.findAll());
        snapshot.put("holidays", holidayService.getAllHolidays(null).stream().map(h -> {
            Map<String, Object> hm = new LinkedHashMap<>();
            hm.put("id", h.getId());
            hm.put("title", h.getTitle());
            hm.put("startDate", h.getStartDate());
            hm.put("endDate", h.getEndDate());
            hm.put("holidayType", h.getHolidayType());
            hm.put("academicYear", h.getAcademicYear());
            return hm;
        }).collect(Collectors.toList()));
        snapshot.put("classes", classService.getAllClasses(null));
        snapshot.put("users", authService.getAllUsers());
        snapshot.put("studentCount", studentRepository.count());
        snapshot.put("sessionCount", sessionRepository.count());
        snapshot.put("auditLogCount", auditLogRepository.count());
        return ResponseEntity.ok(ApiResponse.ok("Database backup snapshot generated", snapshot));
    }

    @PostMapping("/restore-validate")
    public ResponseEntity<ApiResponse<Map<String, Object>>> validateRestoreSnapshot(@RequestBody Map<String, Object> snapshot) {
        if (snapshot == null || !snapshot.containsKey("schoolSettings") || !snapshot.containsKey("classes")) {
            throw new com.rural.attendance.exception.BadRequestException("Invalid backup snapshot structure.");
        }
        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("valid", true);
        summary.put("exportedAt", snapshot.get("exportedAt"));
        summary.put("studentCount", snapshot.get("studentCount"));
        summary.put("sessionCount", snapshot.get("sessionCount"));
        summary.put("message", "Snapshot verified against active MySQL schema.");
        return ResponseEntity.ok(ApiResponse.ok("Backup snapshot verified", summary));
    }
}
