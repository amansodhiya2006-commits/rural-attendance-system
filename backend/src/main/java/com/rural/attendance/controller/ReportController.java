package com.rural.attendance.controller;

import com.rural.attendance.dto.ApiResponse;
import com.rural.attendance.dto.DailyReportDto;
import com.rural.attendance.dto.MonthlyReportDto;
import com.rural.attendance.service.ReportService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
@RequestMapping("/reports")
public class ReportController {

    private final ReportService reportService;

    public ReportController(ReportService reportService) {
        this.reportService = reportService;
    }

    @GetMapping("/daily")
    public ResponseEntity<ApiResponse<DailyReportDto>> getDailyReport(
            @RequestParam Long classId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        LocalDate reportDate = (date != null) ? date : LocalDate.now();
        DailyReportDto report = reportService.getDailyReport(classId, reportDate);
        return ResponseEntity.ok(ApiResponse.ok(report));
    }

    @GetMapping("/monthly")
    public ResponseEntity<ApiResponse<MonthlyReportDto>> getMonthlyReport(
            @RequestParam Long classId,
            @RequestParam int year,
            @RequestParam int month,
            @RequestParam(required = false, defaultValue = "75.0") Double threshold) {
        MonthlyReportDto report = reportService.getMonthlyReport(classId, year, month, threshold);
        return ResponseEntity.ok(ApiResponse.ok(report));
    }
}
