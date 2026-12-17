package com.rural.attendance.controller;

import com.rural.attendance.dto.ApiResponse;
import com.rural.attendance.entity.AcademicYear;
import com.rural.attendance.service.AcademicYearService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/academic-years")
public class AcademicYearController {

    private final AcademicYearService academicYearService;

    public AcademicYearController(AcademicYearService academicYearService) {
        this.academicYearService = academicYearService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<AcademicYear>>> getAllAcademicYears() {
        return ResponseEntity.ok(ApiResponse.ok(academicYearService.getAllAcademicYears()));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<AcademicYear>> createAcademicYear(@RequestBody AcademicYear request) {
        return ResponseEntity.ok(ApiResponse.ok("Academic year created", academicYearService.createAcademicYear(request)));
    }

    @PatchMapping("/{id}/activate")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<AcademicYear>> activateAcademicYear(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok("Active academic year updated", academicYearService.setActiveAcademicYear(id)));
    }

    @GetMapping("/enrollments")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> getEnrollments(
            @RequestParam(required = false) String academicYear,
            @RequestParam(required = false) Long classId) {
        return ResponseEntity.ok(ApiResponse.ok(academicYearService.getEnrollments(academicYear, classId)));
    }

    @SuppressWarnings("unchecked")
    @PostMapping("/promote")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> promoteStudents(@RequestBody Map<String, Object> body) {
        Long sourceClassId = body.get("sourceClassId") != null ? Long.valueOf(String.valueOf(body.get("sourceClassId"))) : null;
        Long targetClassId = body.get("targetClassId") != null ? Long.valueOf(String.valueOf(body.get("targetClassId"))) : null;
        String targetAcademicYear = body.get("targetAcademicYear") != null ? String.valueOf(body.get("targetAcademicYear")) : null;
        List<Long> studentIds = null;
        if (body.get("studentIds") instanceof List<?> rawList) {
            studentIds = rawList.stream().map(v -> Long.valueOf(String.valueOf(v))).toList();
        }
        return ResponseEntity.ok(ApiResponse.ok(
                "Student promotion completed",
                academicYearService.promoteStudents(sourceClassId, targetClassId, targetAcademicYear, studentIds)
        ));
    }
}
