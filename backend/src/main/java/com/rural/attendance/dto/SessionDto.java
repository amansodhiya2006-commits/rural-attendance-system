package com.rural.attendance.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;

public class SessionDto {
    private Long id;
    private Long classId;
    private String className;
    private String section;
    private LocalDate attendanceDate;
    private String period;
    private String sessionName;
    private String status;
    private Long createdById;
    private String createdByName;
    private String clientSessionId;
    private LocalDateTime submissionTimestamp;
    private long totalStudents;
    private long presentCount;
    private long absentCount;
    private long leaveCount;
    private double attendancePercentage;

    public SessionDto() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getClassId() { return classId; }
    public void setClassId(Long classId) { this.classId = classId; }

    public String getClassName() { return className; }
    public void setClassName(String className) { this.className = className; }

    public String getSection() { return section; }
    public void setSection(String section) { this.section = section; }

    public LocalDate getAttendanceDate() { return attendanceDate; }
    public void setAttendanceDate(LocalDate attendanceDate) { this.attendanceDate = attendanceDate; }

    public String getPeriod() { return period; }
    public void setPeriod(String period) { this.period = period; }

    public String getSessionName() { return sessionName; }
    public void setSessionName(String sessionName) { this.sessionName = sessionName; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public Long getCreatedById() { return createdById; }
    public void setCreatedById(Long createdById) { this.createdById = createdById; }

    public String getCreatedByName() { return createdByName; }
    public void setCreatedByName(String createdByName) { this.createdByName = createdByName; }

    public String getClientSessionId() { return clientSessionId; }
    public void setClientSessionId(String clientSessionId) { this.clientSessionId = clientSessionId; }

    public LocalDateTime getSubmissionTimestamp() { return submissionTimestamp; }
    public void setSubmissionTimestamp(LocalDateTime submissionTimestamp) { this.submissionTimestamp = submissionTimestamp; }

    public long getTotalStudents() { return totalStudents; }
    public void setTotalStudents(long totalStudents) { this.totalStudents = totalStudents; }

    public long getPresentCount() { return presentCount; }
    public void setPresentCount(long presentCount) { this.presentCount = presentCount; }

    public long getAbsentCount() { return absentCount; }
    public void setAbsentCount(long absentCount) { this.absentCount = absentCount; }

    public long getLeaveCount() { return leaveCount; }
    public void setLeaveCount(long leaveCount) { this.leaveCount = leaveCount; }

    public double getAttendancePercentage() { return attendancePercentage; }
    public void setAttendancePercentage(double attendancePercentage) { this.attendancePercentage = attendancePercentage; }
}
