package com.rural.attendance.dto;

import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;

public class SessionCreateRequest {
    @NotNull(message = "Class ID is required")
    private Long classId;

    @NotNull(message = "Attendance date is required")
    private LocalDate attendanceDate;

    private String period = "DAILY";
    private String sessionName;
    private String clientSessionId;

    public SessionCreateRequest() {}

    public Long getClassId() { return classId; }
    public void setClassId(Long classId) { this.classId = classId; }

    public LocalDate getAttendanceDate() { return attendanceDate; }
    public void setAttendanceDate(LocalDate attendanceDate) { this.attendanceDate = attendanceDate; }

    public String getPeriod() { return period; }
    public void setPeriod(String period) { this.period = period; }

    public String getSessionName() { return sessionName; }
    public void setSessionName(String sessionName) { this.sessionName = sessionName; }

    public String getClientSessionId() { return clientSessionId; }
    public void setClientSessionId(String clientSessionId) { this.clientSessionId = clientSessionId; }
}
