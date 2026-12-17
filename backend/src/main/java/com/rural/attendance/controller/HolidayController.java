package com.rural.attendance.controller;

import com.rural.attendance.dto.ApiResponse;
import com.rural.attendance.entity.Holiday;
import com.rural.attendance.entity.School;
import com.rural.attendance.entity.User;
import com.rural.attendance.service.AuthService;
import com.rural.attendance.service.HolidayService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/holidays")
public class HolidayController {

    private final HolidayService holidayService;
    private final AuthService authService;

    public HolidayController(HolidayService holidayService, AuthService authService) {
        this.holidayService = holidayService;
        this.authService = authService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<Holiday>>> getHolidays(
            @RequestParam(required = false) String academicYear) {
        return ResponseEntity.ok(ApiResponse.ok(holidayService.getAllHolidays(academicYear)));
    }

    @GetMapping("/check")
    public ResponseEntity<ApiResponse<Map<String, Object>>> checkDate(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return ResponseEntity.ok(ApiResponse.ok(holidayService.checkDateStatus(date)));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Holiday>> createHoliday(@RequestBody Holiday request) {
        User admin = authService.getCurrentAuthenticatedUser();
        return ResponseEntity.ok(ApiResponse.ok("Holiday / non-working day saved", holidayService.createHoliday(request, admin)));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Holiday>> updateHoliday(@PathVariable Long id, @RequestBody Holiday request) {
        return ResponseEntity.ok(ApiResponse.ok("Holiday updated", holidayService.updateHoliday(id, request)));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Void>> deleteHoliday(@PathVariable Long id) {
        holidayService.deleteHoliday(id);
        return ResponseEntity.ok(ApiResponse.ok("Holiday deleted", null));
    }

    @GetMapping("/settings")
    public ResponseEntity<ApiResponse<School>> getSchoolSettings() {
        return ResponseEntity.ok(ApiResponse.ok(holidayService.getSchoolSettings()));
    }

    @PutMapping("/settings")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<School>> updateSchoolSettings(@RequestBody School updates) {
        return ResponseEntity.ok(ApiResponse.ok("School settings updated", holidayService.updateSchoolSettings(updates)));
    }
}
