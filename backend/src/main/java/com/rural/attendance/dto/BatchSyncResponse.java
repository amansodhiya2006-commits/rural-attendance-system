package com.rural.attendance.dto;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

public class BatchSyncResponse {
    private LocalDateTime serverTimestamp;
    private int totalProcessed;
    private int acknowledgedCount;
    private int conflictCount;
    private int failedCount;
    private List<SyncResultItem> results = new ArrayList<>();

    public BatchSyncResponse() {
        this.serverTimestamp = LocalDateTime.now();
    }

    public LocalDateTime getServerTimestamp() { return serverTimestamp; }
    public void setServerTimestamp(LocalDateTime serverTimestamp) { this.serverTimestamp = serverTimestamp; }

    public int getTotalProcessed() { return totalProcessed; }
    public void setTotalProcessed(int totalProcessed) { this.totalProcessed = totalProcessed; }

    public int getAcknowledgedCount() { return acknowledgedCount; }
    public void setAcknowledgedCount(int acknowledgedCount) { this.acknowledgedCount = acknowledgedCount; }

    public int getConflictCount() { return conflictCount; }
    public void setConflictCount(int conflictCount) { this.conflictCount = conflictCount; }

    public int getFailedCount() { return failedCount; }
    public void setFailedCount(int failedCount) { this.failedCount = failedCount; }

    public List<SyncResultItem> getResults() { return results; }
    public void setResults(List<SyncResultItem> results) { this.results = results; }

    public static class SyncResultItem {
        private String clientOperationId;
        private String entityType; // SESSION, RECORD, CORRECTION
        private String syncStatus; // ACKNOWLEDGED, CONFLICT, FAILED
        private Long serverId;
        private String message;
        private Object serverData;

        public SyncResultItem() {}

        public SyncResultItem(String clientOperationId, String entityType, String syncStatus, Long serverId, String message) {
            this.clientOperationId = clientOperationId;
            this.entityType = entityType;
            this.syncStatus = syncStatus;
            this.serverId = serverId;
            this.message = message;
        }

        public String getClientOperationId() { return clientOperationId; }
        public void setClientOperationId(String clientOperationId) { this.clientOperationId = clientOperationId; }

        public String getEntityType() { return entityType; }
        public void setEntityType(String entityType) { this.entityType = entityType; }

        public String getSyncStatus() { return syncStatus; }
        public void setSyncStatus(String syncStatus) { this.syncStatus = syncStatus; }

        public Long getServerId() { return serverId; }
        public void setServerId(Long serverId) { this.serverId = serverId; }

        public String getMessage() { return message; }
        public void setMessage(String message) { this.message = message; }

        public Object getServerData() { return serverData; }
        public void setServerData(Object serverData) { this.serverData = serverData; }
    }
}
