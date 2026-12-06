package com.rural.attendance.repository;

import com.rural.attendance.entity.SyncLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface SyncLogRepository extends JpaRepository<SyncLog, Long> {
    Optional<SyncLog> findByClientOperationId(String clientOperationId);
    List<SyncLog> findTop50ByOrderByCreatedAtDesc();
    long countBySyncStatus(String syncStatus);
}
