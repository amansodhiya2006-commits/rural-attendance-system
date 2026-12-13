package com.rural.attendance.controller;

import com.rural.attendance.dto.ApiResponse;
import com.rural.attendance.dto.AssignTeacherRequest;
import com.rural.attendance.dto.ClassDto;
import com.rural.attendance.dto.CreateClassRequest;
import com.rural.attendance.entity.User;
import com.rural.attendance.service.AuthService;
import com.rural.attendance.service.ClassService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/classes")
public class ClassController {

    private final ClassService classService;
    private final AuthService authService;

    public ClassController(ClassService classService, AuthService authService) {
        this.classService = classService;
        this.authService = authService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<ClassDto>>> getAllClasses(
            @RequestParam(required = false, defaultValue = "false") Boolean activeOnly) {
        User user = authService.getCurrentAuthenticatedUser();
        List<ClassDto> classes;
        if ("ROLE_ADMIN".equals(user.getRole())) {
            classes = classService.getAllClasses(activeOnly);
        } else {
            classes = classService.getClassesForTeacher(user.getId());
        }
        return ResponseEntity.ok(ApiResponse.ok(classes));
    }

    @GetMapping("/assigned")
    public ResponseEntity<ApiResponse<List<ClassDto>>> getMyAssignedClasses() {
        User user = authService.getCurrentAuthenticatedUser();
        List<ClassDto> classes;
        if ("ROLE_ADMIN".equals(user.getRole())) {
            classes = classService.getAllClasses(true);
        } else {
            classes = classService.getClassesForTeacher(user.getId());
        }
        return ResponseEntity.ok(ApiResponse.ok(classes));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<ClassDto>> getClassById(@PathVariable Long id) {
        User user = authService.getCurrentAuthenticatedUser();
        ClassDto classDto = classService.getClassById(id, user);
        return ResponseEntity.ok(ApiResponse.ok(classDto));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<ClassDto>> createClass(@Valid @RequestBody CreateClassRequest request) {
        ClassDto created = classService.createClass(request);
        return ResponseEntity.ok(ApiResponse.ok("Class created successfully", created));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<ClassDto>> updateClass(@PathVariable Long id, @Valid @RequestBody CreateClassRequest request) {
        ClassDto updated = classService.updateClass(id, request);
        return ResponseEntity.ok(ApiResponse.ok("Class updated successfully", updated));
    }

    @PatchMapping("/{id}/toggle-active")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<ClassDto>> toggleClassActive(@PathVariable Long id) {
        ClassDto updated = classService.toggleClassActive(id);
        return ResponseEntity.ok(ApiResponse.ok("Class active state updated", updated));
    }

    @PostMapping("/assign-teacher")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Void>> assignTeacher(@Valid @RequestBody AssignTeacherRequest request) {
        classService.assignTeacher(request);
        return ResponseEntity.ok(ApiResponse.ok("Teacher assigned to class successfully", null));
    }

    @DeleteMapping("/{classId}/teachers/{teacherId}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Void>> removeTeacherAssignment(
            @PathVariable Long classId, @PathVariable Long teacherId) {
        classService.removeTeacherAssignment(classId, teacherId);
        return ResponseEntity.ok(ApiResponse.ok("Teacher removed from class successfully", null));
    }
}
