package com.rural.attendance.controller;

import com.rural.attendance.dto.ApiResponse;
import com.rural.attendance.dto.CreateStudentRequest;
import com.rural.attendance.dto.StudentDto;
import com.rural.attendance.dto.StudentImportRequest;
import com.rural.attendance.dto.StudentImportResultDto;
import com.rural.attendance.entity.User;
import com.rural.attendance.service.AuthService;
import com.rural.attendance.service.StudentService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/students")
public class StudentController {

    private final StudentService studentService;
    private final AuthService authService;

    public StudentController(StudentService studentService, AuthService authService) {
        this.studentService = studentService;
        this.authService = authService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<StudentDto>>> getStudents(
            @RequestParam(required = false) Long classId,
            @RequestParam(required = false) String query,
            @RequestParam(required = false) Boolean activeOnly,
            @RequestParam(required = false, defaultValue = "50.0") Double threshold) {
        User currentUser = authService.getCurrentAuthenticatedUser();
        List<StudentDto> students = studentService.searchStudents(classId, query, activeOnly, threshold, currentUser);
        return ResponseEntity.ok(ApiResponse.ok(students));
    }

    @GetMapping("/class/{classId}")
    public ResponseEntity<ApiResponse<List<StudentDto>>> getStudentsByClass(
            @PathVariable Long classId,
            @RequestParam(required = false, defaultValue = "true") Boolean activeOnly) {
        User currentUser = authService.getCurrentAuthenticatedUser();
        List<StudentDto> students = studentService.getStudentsByClass(classId, activeOnly, currentUser);
        return ResponseEntity.ok(ApiResponse.ok(students));
    }

    @GetMapping("/next-scholar-number")
    public ResponseEntity<ApiResponse<String>> getNextScholarNumber() {
        return ResponseEntity.ok(ApiResponse.ok("Next scholar number generated", studentService.generateNextScholarNumber()));
    }

    @GetMapping("/next-student-code")
    public ResponseEntity<ApiResponse<String>> getNextStudentCode() {
        return ResponseEntity.ok(ApiResponse.ok("Next student ID generated", studentService.generateNextUniqueStudentCode()));
    }

    @GetMapping("/next-roll-number")
    public ResponseEntity<ApiResponse<String>> getNextRollNumber(@RequestParam Long classId) {
        return ResponseEntity.ok(ApiResponse.ok("Next roll number generated", studentService.generateNextRollNumber(classId)));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<StudentDto>> getStudentById(@PathVariable Long id) {
        User currentUser = authService.getCurrentAuthenticatedUser();
        StudentDto student = studentService.getStudentById(id, currentUser);
        return ResponseEntity.ok(ApiResponse.ok(student));
    }

    @GetMapping("/qr/{qrCodeUuid}")
    public ResponseEntity<ApiResponse<StudentDto>> getStudentByQr(@PathVariable String qrCodeUuid) {
        User currentUser = authService.getCurrentAuthenticatedUser();
        StudentDto student = studentService.getStudentByQrUuid(qrCodeUuid, currentUser);
        return ResponseEntity.ok(ApiResponse.ok(student));
    }

    @PostMapping("/import")
    @org.springframework.security.access.prepost.PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<StudentImportResultDto>> importStudents(
            @RequestBody StudentImportRequest request) {
        StudentImportResultDto result = studentService.importStudents(request);
        return ResponseEntity.ok(ApiResponse.ok(
                "Imported " + result.getImportedCount() + " student(s), skipped " + result.getSkippedCount(),
                result
        ));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<StudentDto>> createStudent(@Valid @RequestBody CreateStudentRequest request) {
        User currentUser = authService.getCurrentAuthenticatedUser();
        StudentDto created = studentService.createStudent(request, currentUser);
        return ResponseEntity.ok(ApiResponse.ok("Student created successfully", created));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<StudentDto>> updateStudent(
            @PathVariable Long id, @Valid @RequestBody CreateStudentRequest request) {
        User currentUser = authService.getCurrentAuthenticatedUser();
        StudentDto updated = studentService.updateStudent(id, request, currentUser);
        return ResponseEntity.ok(ApiResponse.ok("Student details updated", updated));
    }

    @PatchMapping("/{id}/toggle-active")
    public ResponseEntity<ApiResponse<StudentDto>> toggleStudentActive(@PathVariable Long id) {
        User currentUser = authService.getCurrentAuthenticatedUser();
        StudentDto updated = studentService.toggleStudentActive(id, currentUser);
        return ResponseEntity.ok(ApiResponse.ok("Student status updated", updated));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteStudentPermanently(@PathVariable Long id) {
        User currentUser = authService.getCurrentAuthenticatedUser();
        studentService.deleteStudentPermanently(id, currentUser);
        return ResponseEntity.ok(ApiResponse.ok("Student and associated records permanently removed", null));
    }

    @PostMapping("/{id}/regenerate-qr")
    public ResponseEntity<ApiResponse<StudentDto>> regenerateQrCode(@PathVariable Long id) {
        User currentUser = authService.getCurrentAuthenticatedUser();
        StudentDto updated = studentService.regenerateQrCode(id, currentUser);
        return ResponseEntity.ok(ApiResponse.ok("Student QR code regenerated successfully", updated));
    }
}
