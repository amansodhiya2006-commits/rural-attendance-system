package com.rural.attendance.controller;

import com.rural.attendance.dto.ApiResponse;
import com.rural.attendance.dto.CreateStudentRequest;
import com.rural.attendance.dto.StudentDto;
import com.rural.attendance.service.StudentService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/students")
public class StudentController {

    private final StudentService studentService;

    public StudentController(StudentService studentService) {
        this.studentService = studentService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<StudentDto>>> getStudents(
            @RequestParam(required = false) Long classId,
            @RequestParam(required = false) String query,
            @RequestParam(required = false) Boolean activeOnly) {
        List<StudentDto> students = studentService.searchStudents(classId, query, activeOnly);
        return ResponseEntity.ok(ApiResponse.ok(students));
    }

    @GetMapping("/class/{classId}")
    public ResponseEntity<ApiResponse<List<StudentDto>>> getStudentsByClass(
            @PathVariable Long classId,
            @RequestParam(required = false, defaultValue = "true") Boolean activeOnly) {
        List<StudentDto> students = studentService.getStudentsByClass(classId, activeOnly);
        return ResponseEntity.ok(ApiResponse.ok(students));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<StudentDto>> getStudentById(@PathVariable Long id) {
        StudentDto student = studentService.getStudentById(id);
        return ResponseEntity.ok(ApiResponse.ok(student));
    }

    @GetMapping("/qr/{qrCodeUuid}")
    public ResponseEntity<ApiResponse<StudentDto>> getStudentByQr(@PathVariable String qrCodeUuid) {
        StudentDto student = studentService.getStudentByQrUuid(qrCodeUuid);
        return ResponseEntity.ok(ApiResponse.ok(student));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<StudentDto>> createStudent(@Valid @RequestBody CreateStudentRequest request) {
        StudentDto created = studentService.createStudent(request);
        return ResponseEntity.ok(ApiResponse.ok("Student created successfully", created));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<StudentDto>> updateStudent(
            @PathVariable Long id, @Valid @RequestBody CreateStudentRequest request) {
        StudentDto updated = studentService.updateStudent(id, request);
        return ResponseEntity.ok(ApiResponse.ok("Student details updated", updated));
    }

    @PatchMapping("/{id}/toggle-active")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<StudentDto>> toggleStudentActive(@PathVariable Long id) {
        StudentDto updated = studentService.toggleStudentActive(id);
        return ResponseEntity.ok(ApiResponse.ok("Student status updated", updated));
    }

    @PostMapping("/{id}/regenerate-qr")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<StudentDto>> regenerateQrCode(@PathVariable Long id) {
        StudentDto updated = studentService.regenerateQrCode(id);
        return ResponseEntity.ok(ApiResponse.ok("Student QR code regenerated successfully", updated));
    }
}
