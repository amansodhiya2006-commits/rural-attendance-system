package com.rural.attendance.dto;

import java.time.LocalDate;
import java.util.List;

public class DailyReportDto {
    private LocalDate reportDate;
    private Long sessionId;
    private String period;
    private String sessionName;
    private Long classId;
    private String className;
    private String section;
    private long totalEnrolled;
    private long presentCount;
    private long absentCount;
    private long leaveCount;
    private long halfDayCount;
    private double attendancePercentage;
    private List<SessionOptionDto> availableSessions;
    private List<StudentDailyRecordDto> records;

    public DailyReportDto() {}

    public LocalDate getReportDate() { return reportDate; }
    public void setReportDate(LocalDate reportDate) { this.reportDate = reportDate; }

    public Long getSessionId() { return sessionId; }
    public void setSessionId(Long sessionId) { this.sessionId = sessionId; }

    public String getPeriod() { return period; }
    public void setPeriod(String period) { this.period = period; }

    public String getSessionName() { return sessionName; }
    public void setSessionName(String sessionName) { this.sessionName = sessionName; }

    public Long getClassId() { return classId; }
    public void setClassId(Long classId) { this.classId = classId; }

    public String getClassName() { return className; }
    public void setClassName(String className) { this.className = className; }

    public String getSection() { return section; }
    public void setSection(String section) { this.section = section; }

    public long getTotalEnrolled() { return totalEnrolled; }
    public void setTotalEnrolled(long totalEnrolled) { this.totalEnrolled = totalEnrolled; }

    public long getPresentCount() { return presentCount; }
    public void setPresentCount(long presentCount) { this.presentCount = presentCount; }

    public long getAbsentCount() { return absentCount; }
    public void setAbsentCount(long absentCount) { this.absentCount = absentCount; }

    public long getLeaveCount() { return leaveCount; }
    public void setLeaveCount(long leaveCount) { this.leaveCount = leaveCount; }

    public long getHalfDayCount() { return halfDayCount; }
    public void setHalfDayCount(long halfDayCount) { this.halfDayCount = halfDayCount; }

    public double getAttendancePercentage() { return attendancePercentage; }
    public void setAttendancePercentage(double attendancePercentage) { this.attendancePercentage = attendancePercentage; }

    public List<SessionOptionDto> getAvailableSessions() { return availableSessions; }
    public void setAvailableSessions(List<SessionOptionDto> availableSessions) { this.availableSessions = availableSessions; }

    public List<StudentDailyRecordDto> getRecords() { return records; }
    public void setRecords(List<StudentDailyRecordDto> records) { this.records = records; }

    public static class SessionOptionDto {
        private Long sessionId;
        private String period;
        private String sessionName;
        private String status;

        public SessionOptionDto() {}

        public SessionOptionDto(Long sessionId, String period, String sessionName, String status) {
            this.sessionId = sessionId;
            this.period = period;
            this.sessionName = sessionName;
            this.status = status;
        }

        public Long getSessionId() { return sessionId; }
        public void setSessionId(Long sessionId) { this.sessionId = sessionId; }

        public String getPeriod() { return period; }
        public void setPeriod(String period) { this.period = period; }

        public String getSessionName() { return sessionName; }
        public void setSessionName(String sessionName) { this.sessionName = sessionName; }

        public String getStatus() { return status; }
        public void setStatus(String status) { this.status = status; }
    }

    public static class StudentDailyRecordDto {
        private Long recordId;
        private Long sessionId;
        private String clientOperationId;
        private Long studentId;
        private String admissionNumber;
        private String fullName;
        private String rollNumber;
        private String status; // PRESENT, ABSENT, LEAVE, NOT_RECORDED
        private String markingMethod;
        private String remarks;

        public StudentDailyRecordDto() {}

        public Long getRecordId() { return recordId; }
        public void setRecordId(Long recordId) { this.recordId = recordId; }

        public Long getSessionId() { return sessionId; }
        public void setSessionId(Long sessionId) { this.sessionId = sessionId; }

        public String getClientOperationId() { return clientOperationId; }
        public void setClientOperationId(String clientOperationId) { this.clientOperationId = clientOperationId; }

        public Long getStudentId() { return studentId; }
        public void setStudentId(Long studentId) { this.studentId = studentId; }

        public String getAdmissionNumber() { return admissionNumber; }
        public void setAdmissionNumber(String admissionNumber) { this.admissionNumber = admissionNumber; }

        public String getFullName() { return fullName; }
        public void setFullName(String fullName) { this.fullName = fullName; }

        public String getRollNumber() { return rollNumber; }
        public void setRollNumber(String rollNumber) { this.rollNumber = rollNumber; }

        public String getStatus() { return status; }
        public void setStatus(String status) { this.status = status; }

        public String getMarkingMethod() { return markingMethod; }
        public void setMarkingMethod(String markingMethod) { this.markingMethod = markingMethod; }

        public String getRemarks() { return remarks; }
        public void setRemarks(String remarks) { this.remarks = remarks; }
    }
}
