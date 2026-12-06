package com.rural.attendance.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public class AttendanceCorrectionRequest {
    @NotNull(message = "Attendance record ID is required")
    private Long recordId;

    @NotBlank(message = "New status is required (PRESENT, ABSENT, LEAVE)")
    private String newStatus;

    @NotBlank(message = "Change reason is required")
    private String changeReason;

    private String clientOperationId;

    public AttendanceCorrectionRequest() {}

    public Long getRecordId() { return recordId; }
    public void setRecordId(Long recordId) { this.recordId = recordId; }

    public String getNewStatus() { return newStatus; }
    public void setNewStatus(String newStatus) { this.newStatus = newStatus; }

    public String getChangeReason() { return changeReason; }
    public void setChangeReason(String changeReason) { this.changeReason = changeReason; }

    public String getClientOperationId() { return clientOperationId; }
    public void setClientOperationId(String clientOperationId) { this.clientOperationId = clientOperationId; }
}
