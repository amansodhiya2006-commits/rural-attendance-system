package com.rural.attendance.dto;

import java.util.List;

public class StudentHistoryDto {
    private Long studentId;
    private String admissionNumber;
    private String fullName;
    private String className;
    private String section;
    private String qrCodeUuid;
    private long totalSessions;
    private long presentCount;
    private long absentCount;
    private long leaveCount;
    private double overallPercentage;
    private List<AttendanceRecordDto> historyRecords;

    public StudentHistoryDto() {}

    public Long getStudentId() { return studentId; }
    public void setStudentId(Long studentId) { this.studentId = studentId; }

    public String getAdmissionNumber() { return admissionNumber; }
    public void setAdmissionNumber(String admissionNumber) { this.admissionNumber = admissionNumber; }

    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }

    public String getClassName() { return className; }
    public void setClassName(String className) { this.className = className; }

    public String getSection() { return section; }
    public void setSection(String section) { this.section = section; }

    public String getQrCodeUuid() { return qrCodeUuid; }
    public void setQrCodeUuid(String qrCodeUuid) { this.qrCodeUuid = qrCodeUuid; }

    public long getTotalSessions() { return totalSessions; }
    public void setTotalSessions(long totalSessions) { this.totalSessions = totalSessions; }

    public long getPresentCount() { return presentCount; }
    public void setPresentCount(long presentCount) { this.presentCount = presentCount; }

    public long getAbsentCount() { return absentCount; }
    public void setAbsentCount(long absentCount) { this.absentCount = absentCount; }

    public long getLeaveCount() { return leaveCount; }
    public void setLeaveCount(long leaveCount) { this.leaveCount = leaveCount; }

    public double getOverallPercentage() { return overallPercentage; }
    public void setOverallPercentage(double overallPercentage) { this.overallPercentage = overallPercentage; }

    public List<AttendanceRecordDto> getHistoryRecords() { return historyRecords; }
    public void setHistoryRecords(List<AttendanceRecordDto> historyRecords) { this.historyRecords = historyRecords; }
}
