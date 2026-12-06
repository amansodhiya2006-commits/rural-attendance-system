package com.rural.attendance.controller;

import com.rural.attendance.dto.ApiResponse;
import com.rural.attendance.dto.BatchSyncRequest;
import com.rural.attendance.dto.BatchSyncResponse;
import com.rural.attendance.entity.SyncLog;
import com.rural.attendance.entity.User;
import com.rural.attendance.service.AuthService;
import com.rural.attendance.service.SyncService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/sync")
public class SyncController {

    private final SyncService syncService;
    private final AuthService authService;

    public SyncController(SyncService syncService, AuthService authService) {
        this.syncService = syncService;
        this.authService = authService;
    }

    @PostMapping("/batch")
    public ResponseEntity<ApiResponse<BatchSyncResponse>> batchSync(@Valid @RequestBody BatchSyncRequest request) {
        User currentUser = authService.getCurrentAuthenticatedUser();
        BatchSyncResponse response = syncService.processBatchSync(request, currentUser);
        return ResponseEntity.ok(ApiResponse.ok("Batch synchronization completed", response));
    }

    @GetMapping("/logs")
    public ResponseEntity<ApiResponse<List<SyncLog>>> getSyncLogs() {
        List<SyncLog> logs = syncService.getRecentSyncLogs();
        return ResponseEntity.ok(ApiResponse.ok(logs));
    }
}
