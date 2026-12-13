package com.rural.attendance.dto;

import jakarta.validation.constraints.NotNull;
import java.util.List;

public class BatchSyncRequest {
    private String deviceIdentifier;
    private List<SessionSyncItemDto> sessions;
    private List<RecordSyncItemDto> records;
    private List<CorrectionSyncItemDto> corrections;

    public BatchSyncRequest() {}

    public String getDeviceIdentifier() { return deviceIdentifier; }
    public void setDeviceIdentifier(String deviceIdentifier) { this.deviceIdentifier = deviceIdentifier; }

    public List<SessionSyncItemDto> getSessions() { return sessions; }
    public void setSessions(List<SessionSyncItemDto> sessions) { this.sessions = sessions; }

    public List<RecordSyncItemDto> getRecords() { return records; }
    public void setRecords(List<RecordSyncItemDto> records) { this.records = records; }

    public List<CorrectionSyncItemDto> getCorrections() { return corrections; }
    public void setCorrections(List<CorrectionSyncItemDto> corrections) { this.corrections = corrections; }

    public static class SessionSyncItemDto {
        private String clientSessionId;
        private Long classId;
        private String attendanceDate; // ISO yyyy-MM-dd
        private String period;
        private String sessionName;

        public SessionSyncItemDto() {}

        public String getClientSessionId() { return clientSessionId; }
        public void setClientSessionId(String clientSessionId) { this.clientSessionId = clientSessionId; }

        public Long getClassId() { return classId; }
        public void setClassId(Long classId) { this.classId = classId; }

        public String getAttendanceDate() { return attendanceDate; }
        public void setAttendanceDate(String attendanceDate) { this.attendanceDate = attendanceDate; }

        public String getPeriod() { return period; }
        public void setPeriod(String period) { this.period = period; }

        public String getSessionName() { return sessionName; }
        public void setSessionName(String sessionName) { this.sessionName = sessionName; }
    }

    public static class RecordSyncItemDto {
        private String clientOperationId;
        private String clientSessionId;
        private Long sessionId;
        private Long studentId;
        private String status;
        private String markingMethod;
        private String remarks;
        private Boolean forceOverride = false;

        public RecordSyncItemDto() {}

        public String getClientOperationId() { return clientOperationId; }
        public void setClientOperationId(String clientOperationId) { this.clientOperationId = clientOperationId; }

        public String getClientSessionId() { return clientSessionId; }
        public void setClientSessionId(String clientSessionId) { this.clientSessionId = clientSessionId; }

        public Long getSessionId() { return sessionId; }
        public void setSessionId(Long sessionId) { this.sessionId = sessionId; }

        public Long getStudentId() { return studentId; }
        public void setStudentId(Long studentId) { this.studentId = studentId; }

        public String getStatus() { return status; }
        public void setStatus(String status) { this.status = status; }

        public String getMarkingMethod() { return markingMethod; }
        public void setMarkingMethod(String markingMethod) { this.markingMethod = markingMethod; }

        public String getRemarks() { return remarks; }
        public void setRemarks(String remarks) { this.remarks = remarks; }

        public Boolean getForceOverride() { return forceOverride; }
        public void setForceOverride(Boolean forceOverride) { this.forceOverride = forceOverride; }
    }

    public static class CorrectionSyncItemDto {
        private String clientOperationId;
        private Long recordId;
        private String clientRecordOperationId;
        private String newStatus;
        private String changeReason;

        public CorrectionSyncItemDto() {}

        public String getClientOperationId() { return clientOperationId; }
        public void setClientOperationId(String clientOperationId) { this.clientOperationId = clientOperationId; }

        public Long getRecordId() { return recordId; }
        public void setRecordId(Long recordId) { this.recordId = recordId; }

        public String getClientRecordOperationId() { return clientRecordOperationId; }
        public void setClientRecordOperationId(String clientRecordOperationId) { this.clientRecordOperationId = clientRecordOperationId; }

        public String getNewStatus() { return newStatus; }
        public void setNewStatus(String newStatus) { this.newStatus = newStatus; }

        public String getChangeReason() { return changeReason; }
        public void setChangeReason(String changeReason) { this.changeReason = changeReason; }
    }
}
