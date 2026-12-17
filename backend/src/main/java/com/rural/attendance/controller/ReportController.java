package com.rural.attendance.controller;

import com.rural.attendance.dto.ApiResponse;
import com.rural.attendance.dto.DailyReportDto;
import com.rural.attendance.dto.MonthlyReportDto;
import com.rural.attendance.entity.User;
import com.rural.attendance.service.AuthService;
import com.rural.attendance.service.ReportService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
@RequestMapping("/reports")
public class ReportController {

    private final ReportService reportService;
    private final AuthService authService;

    public ReportController(ReportService reportService, AuthService authService) {
        this.reportService = reportService;
        this.authService = authService;
    }

    @GetMapping("/daily")
    public ResponseEntity<ApiResponse<DailyReportDto>> getDailyReport(
            @RequestParam Long classId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) String period) {
        LocalDate reportDate = (date != null) ? date : LocalDate.now();
        User currentUser = authService.getCurrentAuthenticatedUser();
        DailyReportDto report = reportService.getDailyReport(classId, reportDate, period, currentUser);
        return ResponseEntity.ok(ApiResponse.ok(report));
    }

    @GetMapping("/monthly")
    public ResponseEntity<ApiResponse<MonthlyReportDto>> getMonthlyReport(
            @RequestParam Long classId,
            @RequestParam int year,
            @RequestParam int month,
            @RequestParam(required = false, defaultValue = "50.0") Double threshold,
            @RequestParam(required = false) Double minPct,
            @RequestParam(required = false) Double maxPct) {
        User currentUser = authService.getCurrentAuthenticatedUser();
        MonthlyReportDto report = reportService.getMonthlyReport(classId, year, month, threshold, minPct, maxPct, currentUser);
        return ResponseEntity.ok(ApiResponse.ok(report));
    }

    @GetMapping("/session")
    public ResponseEntity<ApiResponse<MonthlyReportDto>> getSessionReport(
            @RequestParam Long classId,
            @RequestParam(required = false) String academicYear,
            @RequestParam(required = false, defaultValue = "50.0") Double threshold,
            @RequestParam(required = false) Double minPct,
            @RequestParam(required = false) Double maxPct) {
        User currentUser = authService.getCurrentAuthenticatedUser();
        MonthlyReportDto report = reportService.getSessionReport(classId, academicYear, threshold, minPct, maxPct, currentUser);
        return ResponseEntity.ok(ApiResponse.ok(report));
    }

    @GetMapping("/range")
    public ResponseEntity<ApiResponse<MonthlyReportDto>> getCustomDateRangeReport(
            @RequestParam Long classId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false, defaultValue = "50.0") Double threshold,
            @RequestParam(required = false) Double minPct,
            @RequestParam(required = false) Double maxPct) {
        User currentUser = authService.getCurrentAuthenticatedUser();
        return ResponseEntity.ok(ApiResponse.ok(
                reportService.getCustomDateRangeReport(classId, startDate, endDate, threshold, minPct, maxPct, currentUser)
        ));
    }

    @GetMapping("/class-wise")
    public ResponseEntity<ApiResponse<java.util.List<java.util.Map<String, Object>>>> getClassWiseReport(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false) String academicYear) {
        User currentUser = authService.getCurrentAuthenticatedUser();
        return ResponseEntity.ok(ApiResponse.ok(reportService.getClassWiseReport(startDate, endDate, academicYear, currentUser)));
    }

    @GetMapping("/teacher-activity")
    public ResponseEntity<ApiResponse<java.util.List<java.util.Map<String, Object>>>> getTeacherActivityReport(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate) {
        User currentUser = authService.getCurrentAuthenticatedUser();
        return ResponseEntity.ok(ApiResponse.ok(reportService.getTeacherActivityReport(startDate, endDate, currentUser)));
    }

    @GetMapping("/low-attendance")
    public ResponseEntity<ApiResponse<java.util.List<java.util.Map<String, Object>>>> getLowAttendanceReport(
            @RequestParam(required = false) Long classId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false, defaultValue = "50.0") Double threshold) {
        User currentUser = authService.getCurrentAuthenticatedUser();
        return ResponseEntity.ok(ApiResponse.ok(reportService.getLowAttendanceReport(classId, startDate, endDate, threshold, currentUser)));
    }
}
