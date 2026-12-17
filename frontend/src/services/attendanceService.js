import api from './api';
import {
  saveLocalAttendanceSession,
  saveLocalDraftSession,
  saveLocalCorrection
} from '../offline/offlineStorage';
import { syncManager } from '../sync/syncManager';

function isClientRejectionError(err) {
  const status = err?.status;
  return status === 400 || status === 401 || status === 403 || status === 404 || status === 409;
}

export const attendanceService = {
  async createSession(data) {
    if (navigator.onLine) {
      try {
        const res = await api.post('/attendance/sessions', data);
        return res.data;
      } catch (err) {
        if (isClientRejectionError(err)) throw err;
        console.warn('Network error creating session, creating offline draft session:', err);
      }
    }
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

  async saveLocalDraft(submitData) {
    const sessionMeta = {
      clientSessionId: submitData.clientSessionId || `LOCAL-SESS-${Date.now()}`,
      classId: submitData.classId,
      attendanceDate: submitData.attendanceDate,
      period: submitData.period || 'DAILY',
      sessionName: submitData.sessionName,
    };
    const saved = await saveLocalDraftSession(sessionMeta, submitData.items || []);
    return {
      clientSessionId: saved.clientSessionId,
      totalStudents: saved.count,
      status: 'DRAFT_LOCAL',
      isDraft: true,
      isOffline: true,
      synced: false,
      message: 'Draft saved locally on this device. Submit when ready to finalize.',
    };
  },

  async submitAttendance(submitData) {
    if (navigator.onLine) {
      try {
        const res = await api.post('/attendance/submit', submitData);
        return {
          ...res.data,
          isOffline: false,
          synced: true,
        };
      } catch (err) {
        if (isClientRejectionError(err)) throw err;
        console.warn('Server unreachable, saving locally to IndexedDB:', err);
      }
    }

    const sessionMeta = {
      clientSessionId: submitData.clientSessionId || `LOCAL-SESS-${Date.now()}`,
      classId: submitData.classId,
      attendanceDate: submitData.attendanceDate,
      period: submitData.period || 'DAILY',
      sessionName: submitData.sessionName,
    };

    const saved = await saveLocalAttendanceSession(sessionMeta, submitData.items);
    await syncManager.updatePendingCount();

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
    if (navigator.onLine && sessionId) {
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
    const resolvedRecordId = localRecord?.recordId || recordId;
    if (navigator.onLine && resolvedRecordId) {
      try {
        const res = await api.post('/attendance/correct', {
          recordId: resolvedRecordId,
          newStatus,
          changeReason,
          clientOperationId: clientOpId || `CORR-${Date.now()}`,
        });
        return { ...res.data, isOffline: false };
      } catch (err) {
        if (isClientRejectionError(err)) throw err;
        console.warn('Network correction failed, saving locally:', err);
      }
    }

    if (localRecord) {
      const opId = await saveLocalCorrection(localRecord, newStatus, changeReason, currentUser);
      await syncManager.updatePendingCount();
      return {
        id: resolvedRecordId,
        status: newStatus,
        isOffline: true,
        clientOperationId: opId,
        message: 'Correction saved locally. Queued for synchronization.',
      };
    }

    throw new Error('Unable to record correction offline without local record cache');
  },

  async getSessionAuditLogs(sessionId) {
    if (navigator.onLine && sessionId) {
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
  },

  async getCorrectionRequests(status = null) {
    const params = status ? { status } : {};
    const res = await api.get('/attendance/correction-requests', { params });
    return res.data;
  },

  async submitCorrectionRequest(recordId, newStatus, changeReason) {
    const res = await api.post('/attendance/correction-requests', {
      recordId,
      newStatus,
      changeReason,
    });
    return res.data;
  },

  async reviewCorrectionRequest(id, approved, reviewRemarks = '') {
    const res = await api.post(`/attendance/correction-requests/${id}/review`, {
      approved,
      reviewRemarks,
    });
    return res.data;
  }
};
