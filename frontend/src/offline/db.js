import { openDB } from 'idb';

const DB_NAME = 'RuralAttendanceDB';
const DB_VERSION = 1;

export async function getDb() {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db, oldVersion, newVersion, transaction) {
      // 1. Cached Classes Store
      if (!db.objectStoreNames.contains('cached_classes')) {
        const classStore = db.createObjectStore('cached_classes', { keyPath: 'id' });
        classStore.createIndex('active', 'active');
      }

      // 2. Cached Students Store
      if (!db.objectStoreNames.contains('cached_students')) {
        const studentStore = db.createObjectStore('cached_students', { keyPath: 'id' });
        studentStore.createIndex('classId', 'classId', { unique: false });
        studentStore.createIndex('qrCodeUuid', 'qrCodeUuid', { unique: true });
        studentStore.createIndex('admissionNumber', 'admissionNumber', { unique: true });
      }

      // 3. Local Attendance Sessions Store
      if (!db.objectStoreNames.contains('attendance_sessions')) {
        const sessionStore = db.createObjectStore('attendance_sessions', { keyPath: 'clientSessionId' });
        sessionStore.createIndex('classId', 'classId', { unique: false });
        sessionStore.createIndex('attendanceDate', 'attendanceDate', { unique: false });
        sessionStore.createIndex('status', 'status', { unique: false });
      }

      // 4. Local Attendance Records Store
      if (!db.objectStoreNames.contains('attendance_records')) {
        const recordStore = db.createObjectStore('attendance_records', { keyPath: 'clientOperationId' });
        recordStore.createIndex('clientSessionId', 'clientSessionId', { unique: false });
        recordStore.createIndex('studentId', 'studentId', { unique: false });
        recordStore.createIndex('syncStatus', 'syncStatus', { unique: false });
      }

      // 5. Pending Sync Queue Store
      if (!db.objectStoreNames.contains('pending_sync_queue')) {
        const queueStore = db.createObjectStore('pending_sync_queue', { keyPath: 'id', autoIncrement: true });
        queueStore.createIndex('operationType', 'operationType', { unique: false });
        queueStore.createIndex('clientOperationId', 'clientOperationId', { unique: true });
        queueStore.createIndex('syncStatus', 'syncStatus', { unique: false });
      }

      // 6. Local Attendance Audit Logs Store
      if (!db.objectStoreNames.contains('attendance_audit_logs')) {
        const auditStore = db.createObjectStore('attendance_audit_logs', { keyPath: 'id', autoIncrement: true });
        auditStore.createIndex('recordId', 'recordId', { unique: false });
      }

      // 7. App Metadata Store
      if (!db.objectStoreNames.contains('app_meta')) {
        db.createObjectStore('app_meta', { keyPath: 'key' });
      }
    },
  });
}

// Helper methods for App Meta
export async function getMeta(key, defaultValue = null) {
  try {
    const db = await getDb();
    const item = await db.get('app_meta', key);
    return item ? item.value : defaultValue;
  } catch (err) {
    console.warn('Error reading IndexedDB meta:', err);
    return defaultValue;
  }
}

export async function setMeta(key, value) {
  try {
    const db = await getDb();
    await db.put('app_meta', { key, value, updatedAt: new Date().toISOString() });
  } catch (err) {
    console.warn('Error saving IndexedDB meta:', err);
  }
}
