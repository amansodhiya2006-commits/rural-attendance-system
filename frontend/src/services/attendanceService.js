import api from './api';
import { saveLocalAttendanceSession, saveLocalCorrection, getLocalSessionRecords } from '../offline/offlineStorage';

export const attendanceService = {
  async createSession(data) {
    if (navigator.onLine) {
      try {
        const res = await api.post('/attendance/sessions', data);
        return res.data;
      } catch (err) {
        console.warn('Network error creating session, creating offline draft session:', err);
      }
    }
    // Fallback offline draft
    return {
      id: null,
      clientSessionId: data.clientSessionId || `LOCAL-SESS-${Date.now()}`,
      classId: data.classId,
      attendanceDate: data.attendanceDate,
      period: data.period || 'DAILY',
      sessionName: data.sessionName || 'Offline Attendance Session',
      status: 'DRAFT_LOCAL',
      isOffline: true,
    };
  },

  async submitAttendance(submitData) {
    // If online, try server submission
    if (navigator.onLine) {
      try {
        const res = await api.post('/attendance/submit', submitData);
        return {
          ...res.data,
          isOffline: false,
          synced: true,
        };
      } catch (err) {
        console.warn('Server submission failed, saving locally to IndexedDB:', err);
      }
    }

    // Save to IndexedDB when offline or server unreachable
    const sessionMeta = {
      clientSessionId: submitData.clientSessionId || `LOCAL-SESS-${Date.now()}`,
      classId: submitData.classId,
      attendanceDate: submitData.attendanceDate,
      period: submitData.period || 'DAILY',
      sessionName: submitData.sessionName,
    };

    const saved = await saveLocalAttendanceSession(sessionMeta, submitData.items);
    return {
      clientSessionId: saved.clientSessionId,
      totalStudents: saved.count,
      status: 'SAVED_LOCAL',
      isOffline: true,
      synced: false,
      message: 'Saved locally on this device. Queued for automatic sync when internet returns.',
    };
  },

  async getSessionRecords(sessionId) {
    if (navigator.onLine) {
      try {
        const res = await api.get(`/attendance/sessions/${sessionId}/records`);
        return res.data;
      } catch (err) {
        console.warn('Network error fetching session records:', err);
      }
    }
    return [];
  },

  async correctAttendance(recordId, newStatus, changeReason, clientOpId = null, currentUser = null, localRecord = null) {
    if (navigator.onLine && recordId) {
      try {
        const res = await api.post('/attendance/correct', {
          recordId,
          newStatus,
          changeReason,
          clientOperationId: clientOpId || `CORR-${Date.now()}`,
        });
        return { ...res.data, isOffline: false };
      } catch (err) {
        console.warn('Network correction failed, saving locally:', err);
      }
    }

    // Offline correction
    if (localRecord) {
      const opId = await saveLocalCorrection(localRecord, newStatus, changeReason, currentUser);
      return {
        id: recordId,
        status: newStatus,
        isOffline: true,
        clientOperationId: opId,
        message: 'Correction saved locally. Queued for synchronization.',
      };
    }

    throw new Error('Unable to record correction offline without local record cache');
  },

  async getSessionAuditLogs(sessionId) {
    if (navigator.onLine) {
      try {
        const res = await api.get(`/attendance/sessions/${sessionId}/audit-logs`);
        return res.data;
      } catch (err) {
        console.warn('Network error fetching audit logs:', err);
      }
    }
    return [];
  },

  async getStudentHistory(studentId) {
    if (navigator.onLine) {
      try {
        const res = await api.get(`/attendance/student/${studentId}/history`);
        return res.data;
      } catch (err) {
        console.warn('Network error fetching student history:', err);
      }
    }
    return null;
  }
};
