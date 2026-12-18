package com.rural.attendance.dto;

import java.util.List;
import java.util.Map;

public class StudentHistoryDto {
    private Long studentId;
    private String studentCode;
    private String admissionNumber;
    private String fullName;
    private String className;
    private String section;
    private String rollNumber;
    private String qrCodeUuid;
    private long totalWorkingDays;
    private long totalSessions;
    private long presentCount;
    private long absentCount;
    private long leaveCount;
    private long halfDayCount;
    private long lateCount;
    private double overallPercentage;
    private List<AttendanceRecordDto> historyRecords;
    private List<Map<String, Object>> monthlySummaries;
    private List<Map<String, Object>> yearlySummaries;

    public StudentHistoryDto() {}

    public Long getStudentId() { return studentId; }
    public void setStudentId(Long studentId) { this.studentId = studentId; }

    public String getStudentCode() { return studentCode; }
    public void setStudentCode(String studentCode) { this.studentCode = studentCode; }

    public String getAdmissionNumber() { return admissionNumber; }
    public void setAdmissionNumber(String admissionNumber) { this.admissionNumber = admissionNumber; }

    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }

    public String getClassName() { return className; }
    public void setClassName(String className) { this.className = className; }

    public String getSection() { return section; }
    public void setSection(String section) { this.section = section; }

    public String getRollNumber() { return rollNumber; }
    public void setRollNumber(String rollNumber) { this.rollNumber = rollNumber; }

    public String getQrCodeUuid() { return qrCodeUuid; }
    public void setQrCodeUuid(String qrCodeUuid) { this.qrCodeUuid = qrCodeUuid; }

    public long getTotalWorkingDays() { return totalWorkingDays; }
    public void setTotalWorkingDays(long totalWorkingDays) { this.totalWorkingDays = totalWorkingDays; }

    public long getTotalSessions() { return totalSessions; }
    public void setTotalSessions(long totalSessions) { this.totalSessions = totalSessions; }

    public long getPresentCount() { return presentCount; }
    public void setPresentCount(long presentCount) { this.presentCount = presentCount; }

    public long getAbsentCount() { return absentCount; }
    public void setAbsentCount(long absentCount) { this.absentCount = absentCount; }

    public long getLeaveCount() { return leaveCount; }
    public void setLeaveCount(long leaveCount) { this.leaveCount = leaveCount; }

    public long getHalfDayCount() { return halfDayCount; }
    public void setHalfDayCount(long halfDayCount) { this.halfDayCount = halfDayCount; }

    public long getLateCount() { return lateCount; }
    public void setLateCount(long lateCount) { this.lateCount = lateCount; }

    public double getOverallPercentage() { return overallPercentage; }
    public void setOverallPercentage(double overallPercentage) { this.overallPercentage = overallPercentage; }

    public List<AttendanceRecordDto> getHistoryRecords() { return historyRecords; }
    public void setHistoryRecords(List<AttendanceRecordDto> historyRecords) { this.historyRecords = historyRecords; }

    public List<Map<String, Object>> getMonthlySummaries() { return monthlySummaries; }
    public void setMonthlySummaries(List<Map<String, Object>> monthlySummaries) { this.monthlySummaries = monthlySummaries; }

    public List<Map<String, Object>> getYearlySummaries() { return yearlySummaries; }
    public void setYearlySummaries(List<Map<String, Object>> yearlySummaries) { this.yearlySummaries = yearlySummaries; }
}
