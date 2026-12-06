import { getDb, getMeta, setMeta } from './db';

// Classes Cache
export async function cacheClasses(classes) {
  const db = await getDb();
  const tx = db.transaction('cached_classes', 'readwrite');
  for (const c of classes) {
    await tx.store.put(c);
  }
  await tx.done;
  await setMeta('classes_cached_at', new Date().toISOString());
}

export async function getCachedClasses() {
  const db = await getDb();
  return db.getAll('cached_classes');
}

// Students Cache
export async function cacheStudents(students) {
  const db = await getDb();
  const tx = db.transaction('cached_students', 'readwrite');
  for (const s of students) {
    await tx.store.put(s);
  }
  await tx.done;
  await setMeta('students_cached_at', new Date().toISOString());
}

export async function getCachedStudentsByClass(classId) {
  const db = await getDb();
  const all = await db.getAll('cached_students');
  return all.filter((s) => Number(s.classId) === Number(classId) && s.active !== false);
}

export async function findCachedStudentByQr(qrCodeUuid) {
  const db = await getDb();
  const index = db.transaction('cached_students').store.index('qrCodeUuid');
  return index.get(qrCodeUuid);
}

// Attendance Sessions & Records
export async function saveLocalAttendanceSession(sessionData, recordsList) {
  const db = await getDb();
  const tx = db.transaction(['attendance_sessions', 'attendance_records', 'pending_sync_queue'], 'readwrite');

  const clientSessionId = sessionData.clientSessionId || `LOCAL-SESS-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const now = new Date().toISOString();

  const session = {
    ...sessionData,
    clientSessionId,
    status: 'SAVED_LOCAL',
    updatedAt: now,
  };
  await tx.objectStore('attendance_sessions').put(session);

  // Queue session creation for sync
  const sessionQueueItem = {
    operationType: 'SESSION',
    clientOperationId: clientSessionId,
    data: {
      clientSessionId,
      classId: sessionData.classId,
      attendanceDate: sessionData.attendanceDate,
      period: sessionData.period || 'DAILY',
      sessionName: sessionData.sessionName || `${sessionData.className || 'Class'} Attendance`,
    },
    syncStatus: 'WAITING',
    createdAt: now,
    attempts: 0,
  };
  await tx.objectStore('pending_sync_queue').put(sessionQueueItem);

  // Save records and queue them
  for (const rec of recordsList) {
    const clientOpId = rec.clientOperationId || `LOCAL-REC-${Date.now()}-${rec.studentId}-${Math.random().toString(36).substring(2, 6)}`;
    const record = {
      ...rec,
      clientSessionId,
      clientOperationId: clientOpId,
      syncStatus: 'WAITING',
      updatedAt: now,
    };
    await tx.objectStore('attendance_records').put(record);

    await tx.objectStore('pending_sync_queue').put({
      operationType: 'RECORD',
      clientOperationId: clientOpId,
      data: {
        clientOperationId: clientOpId,
        clientSessionId,
        studentId: rec.studentId,
        status: rec.status,
        markingMethod: rec.markingMethod || 'MANUAL',
        remarks: rec.remarks || '',
      },
      syncStatus: 'WAITING',
      createdAt: now,
      attempts: 0,
    });
  }

  await tx.done;
  return { clientSessionId, count: recordsList.length };
}

export async function getLocalSessionRecords(clientSessionId) {
  const db = await getDb();
  const all = await db.getAll('attendance_records');
  return all.filter((r) => r.clientSessionId === clientSessionId);
}

// Local Correction
export async function saveLocalCorrection(record, newStatus, changeReason, currentUser) {
  const db = await getDb();
  const tx = db.transaction(['attendance_records', 'attendance_audit_logs', 'pending_sync_queue'], 'readwrite');

  const now = new Date().toISOString();
  const clientCorrId = `LOCAL-CORR-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

  const oldStatus = record.status;
  record.status = newStatus;
  record.syncStatus = 'WAITING';
  record.updatedAt = now;
  await tx.objectStore('attendance_records').put(record);

  // Save local audit log
  const auditLog = {
    recordId: record.id,
    clientOperationId: clientCorrId,
    previousStatus: oldStatus,
    newStatus,
    changedById: currentUser?.id,
    changedByName: currentUser?.name || 'Local Teacher',
    changeReason,
    changeTimestamp: now,
  };
  await tx.objectStore('attendance_audit_logs').put(auditLog);

  // Queue correction for sync
  await tx.objectStore('pending_sync_queue').put({
    operationType: 'CORRECTION',
    clientOperationId: clientCorrId,
    data: {
      clientOperationId: clientCorrId,
      recordId: record.id || null,
      clientRecordOperationId: record.clientOperationId,
      newStatus,
      changeReason,
    },
    syncStatus: 'WAITING',
    createdAt: now,
    attempts: 0,
  });

  await tx.done;
  return clientCorrId;
}

// Pending Sync Queue Helpers
export async function getPendingSyncCount() {
  try {
    const db = await getDb();
    const items = await db.getAll('pending_sync_queue');
    return items.filter((i) => i.syncStatus !== 'SYNCED').length;
  } catch (e) {
    return 0;
  }
}

export async function getAllPendingQueueItems() {
  const db = await getDb();
  return db.getAll('pending_sync_queue');
}

export async function removeQueueItem(id) {
  const db = await getDb();
  await db.delete('pending_sync_queue', id);
}

export async function updateQueueItemStatus(clientOpId, status, error = null) {
  const db = await getDb();
  const tx = db.transaction('pending_sync_queue', 'readwrite');
  const all = await tx.store.getAll();
  const item = all.find((i) => i.clientOperationId === clientOpId);
  if (item) {
    item.syncStatus = status;
    item.lastAttemptAt = new Date().toISOString();
    item.attempts = (item.attempts || 0) + 1;
    if (error) item.error = error;
    await tx.store.put(item);
  }
  await tx.done;
}

// Clear all offline cache (with safeguards)
export async function clearOfflineStores() {
  const db = await getDb();
  await db.clear('cached_classes');
  await db.clear('cached_students');
  await db.clear('attendance_sessions');
  await db.clear('attendance_records');
  await db.clear('pending_sync_queue');
  await db.clear('attendance_audit_logs');
}
