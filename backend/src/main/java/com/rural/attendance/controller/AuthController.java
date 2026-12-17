package com.rural.attendance.controller;

import com.rural.attendance.dto.*;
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

    @GetMapping("/health")
    public ResponseEntity<ApiResponse<Map<String, String>>> health() {
        return ResponseEntity.ok(ApiResponse.ok("Service healthy", Map.of("status", "UP")));
    }

    @GetMapping("/config")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getAuthConfig() {
        return ResponseEntity.ok(ApiResponse.ok(authService.getPublicAuthConfig()));
    }

    @PostMapping("/login")
    public ResponseEntity<ApiResponse<AuthResponse>> login(@Valid @RequestBody LoginRequest request) {
        AuthResponse response = authService.login(request);
        return ResponseEntity.ok(ApiResponse.ok("Login successful", response));
    }

    @PostMapping("/google")
    public ResponseEntity<ApiResponse<AuthResponse>> loginWithGoogle(@Valid @RequestBody GoogleLoginRequest request) {
        AuthResponse response = authService.loginWithGoogle(request);
        return ResponseEntity.ok(ApiResponse.ok("Google sign-in successful", response));
    }

    @PostMapping("/mobile/request-otp")
    public ResponseEntity<ApiResponse<Map<String, Object>>> requestMobileOtp(@Valid @RequestBody MobileOtpRequest request) {
        Map<String, Object> result = authService.requestMobileOtp(request);
        return ResponseEntity.ok(ApiResponse.ok("OTP generated successfully", result));
    }

    @PostMapping("/mobile/verify-otp")
    public ResponseEntity<ApiResponse<AuthResponse>> verifyMobileOtp(@Valid @RequestBody MobileOtpVerifyRequest request) {
        AuthResponse response = authService.verifyMobileOtp(request);
        return ResponseEntity.ok(ApiResponse.ok("Mobile OTP login successful", response));
    }

    @PostMapping("/email/request-otp")
    public ResponseEntity<ApiResponse<Map<String, Object>>> requestEmailOtp(@Valid @RequestBody EmailOtpRequest request) {
        Map<String, Object> result = authService.requestEmailOtp(request);
        return ResponseEntity.ok(ApiResponse.ok("Email OTP processed", result));
    }

    @PostMapping("/email/verify-otp")
    public ResponseEntity<ApiResponse<AuthResponse>> verifyEmailOtp(@Valid @RequestBody EmailOtpVerifyRequest request) {
        AuthResponse response = authService.verifyEmailOtp(request);
        return ResponseEntity.ok(ApiResponse.ok("Email OTP login successful", response));
    }

    @PostMapping("/refresh")
    public ResponseEntity<ApiResponse<AuthResponse>> refreshSession() {
        AuthResponse response = authService.refreshSession();
        return ResponseEntity.ok(ApiResponse.ok("Session refreshed", response));
    }

    @GetMapping("/me")
    public ResponseEntity<ApiResponse<UserProfileDto>> getCurrentUser() {
        UserProfileDto profile = authService.getCurrentUserProfile();
        return ResponseEntity.ok(ApiResponse.ok(profile));
    }

    @PutMapping("/me")
    public ResponseEntity<ApiResponse<UserProfileDto>> updateCurrentUser(@RequestBody Map<String, Object> updates) {
        com.rural.attendance.entity.User currentUser = authService.getCurrentAuthenticatedUser();
        return ResponseEntity.ok(ApiResponse.ok("Profile updated", authService.updateUserProfile(currentUser.getId(), updates, currentUser)));
    }

    @PostMapping("/change-password")
    public ResponseEntity<ApiResponse<Void>> changePassword(@RequestBody Map<String, String> body) {
        authService.changeOwnPassword(body.get("currentPassword"), body.get("newPassword"));
        return ResponseEntity.ok(ApiResponse.ok("Password changed successfully", null));
    }

    @GetMapping("/next-teacher-id")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<String>> getNextTeacherId(
            @RequestParam(required = false, defaultValue = "ROLE_TEACHER") String role) {
        return ResponseEntity.ok(ApiResponse.ok("Next ID generated", authService.generateNextTeacherCode(role)));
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
    public ResponseEntity<ApiResponse<UserProfileDto>> createTeacher(@Valid @RequestBody CreateTeacherRequest request) {
        UserProfileDto created = authService.createTeacher(request);
        return ResponseEntity.ok(ApiResponse.ok("Teacher account created successfully", created));
    }

    @PatchMapping("/users/{id}/toggle-active")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<UserProfileDto>> toggleUserActive(@PathVariable Long id) {
        UserProfileDto updated = authService.toggleUserActive(id);
        return ResponseEntity.ok(ApiResponse.ok("User status updated", updated));
    }
}
