package com.rural.attendance.controller;

import com.rural.attendance.dto.ApiResponse;
import com.rural.attendance.dto.AuthResponse;
import com.rural.attendance.dto.LoginRequest;
import com.rural.attendance.dto.UserProfileDto;
import com.rural.attendance.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/login")
    public ResponseEntity<ApiResponse<AuthResponse>> login(@Valid @RequestBody LoginRequest request) {
        AuthResponse response = authService.login(request);
        return ResponseEntity.ok(ApiResponse.ok("Login successful", response));
    }

    @GetMapping("/me")
    public ResponseEntity<ApiResponse<UserProfileDto>> getCurrentUser() {
        UserProfileDto profile = authService.getCurrentUserProfile();
        return ResponseEntity.ok(ApiResponse.ok(profile));
    }

    @GetMapping("/teachers")
    public ResponseEntity<ApiResponse<List<UserProfileDto>>> getTeachers() {
        List<UserProfileDto> teachers = authService.getTeachers();
        return ResponseEntity.ok(ApiResponse.ok(teachers));
    }

    @GetMapping("/users")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<List<UserProfileDto>>> getAllUsers() {
        List<UserProfileDto> users = authService.getAllUsers();
        return ResponseEntity.ok(ApiResponse.ok(users));
    }

    @PostMapping("/teachers")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<UserProfileDto>> createTeacher(@RequestBody Map<String, String> body) {
        String name = body.get("name");
        String username = body.get("username");
        String email = body.get("email");
        String password = body.get("password");
        String phone = body.get("phoneNumber");

        UserProfileDto created = authService.createTeacher(name, username, email, password, phone);
        return ResponseEntity.ok(ApiResponse.ok("Teacher account created successfully", created));
    }

    @PatchMapping("/users/{id}/toggle-active")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<UserProfileDto>> toggleUserActive(@PathVariable Long id) {
        UserProfileDto updated = authService.toggleUserActive(id);
        return ResponseEntity.ok(ApiResponse.ok("User status updated", updated));
    }
}
