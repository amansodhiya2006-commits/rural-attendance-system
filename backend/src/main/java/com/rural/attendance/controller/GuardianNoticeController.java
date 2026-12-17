package com.rural.attendance.controller;

import com.rural.attendance.dto.ApiResponse;
import com.rural.attendance.dto.GuardianNoticeDto;
import com.rural.attendance.dto.GuardianNoticeRequest;
import com.rural.attendance.entity.User;
import com.rural.attendance.service.AuthService;
import com.rural.attendance.service.GuardianNoticeService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/notices")
public class GuardianNoticeController {

    private final GuardianNoticeService noticeService;
    private final AuthService authService;

    public GuardianNoticeController(GuardianNoticeService noticeService, AuthService authService) {
        this.noticeService = noticeService;
        this.authService = authService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<GuardianNoticeDto>>> getNotices(
            @RequestParam(required = false) Long studentId,
            @RequestParam(required = false) Long classId) {
        User currentUser = authService.getCurrentAuthenticatedUser();
        return ResponseEntity.ok(ApiResponse.ok(noticeService.getNotices(studentId, classId, currentUser)));
    }

    @PostMapping("/send")
    public ResponseEntity<ApiResponse<GuardianNoticeDto>> sendNotice(
            @Valid @RequestBody GuardianNoticeRequest request) {
        User currentUser = authService.getCurrentAuthenticatedUser();
        GuardianNoticeDto created = noticeService.sendNotice(request, currentUser);
        return ResponseEntity.ok(ApiResponse.ok("Guardian alert notice processed", created));
    }
}
