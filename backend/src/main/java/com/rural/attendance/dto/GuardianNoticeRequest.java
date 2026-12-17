package com.rural.attendance.dto;

import jakarta.validation.constraints.NotNull;

public class GuardianNoticeRequest {
    @NotNull(message = "Student ID is required")
    private Long studentId;

    private Double thresholdPercentage = 50.0;
    private String periodLabel;
    private String channel = "ALL"; // PRINT_PASS, EMAIL, SMS, ALL
    private String guardianEmail;
    private String guardianPhone;
    private String customMessage;

    public GuardianNoticeRequest() {}

    public Long getStudentId() { return studentId; }
    public void setStudentId(Long studentId) { this.studentId = studentId; }

    public Double getThresholdPercentage() { return thresholdPercentage; }
    public void setThresholdPercentage(Double thresholdPercentage) { this.thresholdPercentage = thresholdPercentage; }

    public String getPeriodLabel() { return periodLabel; }
    public void setPeriodLabel(String periodLabel) { this.periodLabel = periodLabel; }

    public String getChannel() { return channel; }
    public void setChannel(String channel) { this.channel = channel; }

    public String getGuardianEmail() { return guardianEmail; }
    public void setGuardianEmail(String guardianEmail) { this.guardianEmail = guardianEmail; }

    public String getGuardianPhone() { return guardianPhone; }
    public void setGuardianPhone(String guardianPhone) { this.guardianPhone = guardianPhone; }

    public String getCustomMessage() { return customMessage; }
    public void setCustomMessage(String customMessage) { this.customMessage = customMessage; }
}
