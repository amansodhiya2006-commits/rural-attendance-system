package com.rural.attendance.dto;

import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;
import java.util.List;

public class AttendanceSubmitRequest {
    private Long sessionId; // Optional if session already exists, or pass classId + date
    private Long classId;
    private LocalDate attendanceDate;
    private String period = "DAILY";
    private String sessionName;
    private String clientSessionId;

    @NotNull(message = "Attendance items list cannot be null")
    private List<AttendanceItemDto> items;

    public AttendanceSubmitRequest() {}

    public Long getSessionId() { return sessionId; }
    public void setSessionId(Long sessionId) { this.sessionId = sessionId; }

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

    public List<AttendanceItemDto> getItems() { return items; }
    public void setItems(List<AttendanceItemDto> items) { this.items = items; }
}
