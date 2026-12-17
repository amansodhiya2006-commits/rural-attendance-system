package com.rural.attendance.dto;

import java.time.LocalDateTime;

public class GuardianNoticeDto {
    private Long id;
    private String noticeRef;
    private Long studentId;
    private String studentName;
    private String scholarNumber;
    private Long classId;
    private String className;
    private String section;
    private Double attendancePercentage;
    private Double thresholdPercentage;
    private String periodLabel;
    private String channel;
    private String guardianName;
    private String guardianPhone;
    private String guardianEmail;
    private String messageText;
    private String deliveryStatus;
    private String deliveryDetail;
    private String sentByName;
    private LocalDateTime createdAt;

    public GuardianNoticeDto() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getNoticeRef() { return noticeRef; }
    public void setNoticeRef(String noticeRef) { this.noticeRef = noticeRef; }

    public Long getStudentId() { return studentId; }
    public void setStudentId(Long studentId) { this.studentId = studentId; }

    public String getStudentName() { return studentName; }
    public void setStudentName(String studentName) { this.studentName = studentName; }

    public String getScholarNumber() { return scholarNumber; }
    public void setScholarNumber(String scholarNumber) { this.scholarNumber = scholarNumber; }

    public Long getClassId() { return classId; }
    public void setClassId(Long classId) { this.classId = classId; }

    public String getClassName() { return className; }
    public void setClassName(String className) { this.className = className; }

    public String getSection() { return section; }
    public void setSection(String section) { this.section = section; }

    public Double getAttendancePercentage() { return attendancePercentage; }
    public void setAttendancePercentage(Double attendancePercentage) { this.attendancePercentage = attendancePercentage; }

    public Double getThresholdPercentage() { return thresholdPercentage; }
    public void setThresholdPercentage(Double thresholdPercentage) { this.thresholdPercentage = thresholdPercentage; }

    public String getPeriodLabel() { return periodLabel; }
    public void setPeriodLabel(String periodLabel) { this.periodLabel = periodLabel; }

    public String getChannel() { return channel; }
    public void setChannel(String channel) { this.channel = channel; }

    public String getGuardianName() { return guardianName; }
    public void setGuardianName(String guardianName) { this.guardianName = guardianName; }

    public String getGuardianPhone() { return guardianPhone; }
    public void setGuardianPhone(String guardianPhone) { this.guardianPhone = guardianPhone; }

    public String getGuardianEmail() { return guardianEmail; }
    public void setGuardianEmail(String guardianEmail) { this.guardianEmail = guardianEmail; }

    public String getMessageText() { return messageText; }
    public void setMessageText(String messageText) { this.messageText = messageText; }

    public String getDeliveryStatus() { return deliveryStatus; }
    public void setDeliveryStatus(String deliveryStatus) { this.deliveryStatus = deliveryStatus; }

    public String getDeliveryDetail() { return deliveryDetail; }
    public void setDeliveryDetail(String deliveryDetail) { this.deliveryDetail = deliveryDetail; }

    public String getSentByName() { return sentByName; }
    public void setSentByName(String sentByName) { this.sentByName = sentByName; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
