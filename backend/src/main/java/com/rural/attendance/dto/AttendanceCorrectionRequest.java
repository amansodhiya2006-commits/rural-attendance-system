package com.rural.attendance.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public class AttendanceCorrectionRequest {
    @NotNull(message = "Attendance record ID is required")
    private Long recordId;

    @NotBlank(message = "New status is required (PRESENT, ABSENT, LEAVE, HALF_DAY)")
    @Pattern(regexp = "^(PRESENT|ABSENT|LEAVE|HALF_DAY)$", message = "Status must be PRESENT, ABSENT, LEAVE, or HALF_DAY")
    private String newStatus;

    @NotBlank(message = "Change reason is required")
    @Size(min = 3, max = 255, message = "Change reason must be between 3 and 255 characters")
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
