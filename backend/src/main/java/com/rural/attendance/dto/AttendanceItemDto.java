package com.rural.attendance.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public class AttendanceItemDto {
    @NotNull(message = "Student ID is required")
    private Long studentId;

    @NotBlank(message = "Status is required (PRESENT, ABSENT, LEAVE)")
    private String status;

    private String markingMethod = "MANUAL"; // MANUAL, QR_SCAN
    private String clientOperationId;
    private String remarks;

    public AttendanceItemDto() {}

    public AttendanceItemDto(Long studentId, String status, String markingMethod, String clientOperationId, String remarks) {
        this.studentId = studentId;
        this.status = status;
        this.markingMethod = markingMethod;
        this.clientOperationId = clientOperationId;
        this.remarks = remarks;
    }

    public Long getStudentId() { return studentId; }
    public void setStudentId(Long studentId) { this.studentId = studentId; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getMarkingMethod() { return markingMethod; }
    public void setMarkingMethod(String markingMethod) { this.markingMethod = markingMethod; }

    public String getClientOperationId() { return clientOperationId; }
    public void setClientOperationId(String clientOperationId) { this.clientOperationId = clientOperationId; }

    public String getRemarks() { return remarks; }
    public void setRemarks(String remarks) { this.remarks = remarks; }
}
