import api from './api';
import {
  getCachedClasses,
  getCachedStudentsByClass,
  getAllLocalSessions,
  getLocalSessionRecords
} from '../offline/offlineStorage';

export const reportService = {
  async getDailyReport(classId, date = '', period = '') {
    const targetDate = date || new Date().toISOString().split('T')[0];
    if (navigator.onLine) {
      try {
        let url = `/reports/daily?classId=${classId}&date=${targetDate}`;
        if (period) url += `&period=${encodeURIComponent(period)}`;
        const res = await api.get(url);
        return res.data;
      } catch (err) {
        if (err?.status && err.status !== 503 && err.status < 500) {
          throw err;
        }
        console.warn('Network error loading daily report, using local IndexedDB fallback:', err);
      }
    }

    // Offline fallback built from locally cached classes, students, and local attendance sessions
    const [classes, students, localSessions] = await Promise.all([
      getCachedClasses(),
      getCachedStudentsByClass(classId),
      getAllLocalSessions(),
    ]);
    const cls = classes.find((c) => Number(c.id) === Number(classId));
    const daySessions = localSessions.filter(
      (s) => Number(s.classId) === Number(classId) && s.attendanceDate === targetDate
    );
    const normalizedPeriod = period ? period.trim().toUpperCase() : null;
    const matchedSession = normalizedPeriod
      ? daySessions.find((s) => (s.period || 'DAILY').toUpperCase() === normalizedPeriod)
      : daySessions[0] || null;

    const localRecs = matchedSession
      ? await getLocalSessionRecords(matchedSession.clientSessionId)
      : [];
    const recByStudent = {};
    localRecs.forEach((r) => {
      recByStudent[Number(r.studentId)] = r;
    });

    let presentCount = 0;
    let absentCount = 0;
    let leaveCount = 0;
    const rows = students.map((s) => {
      const rec = recByStudent[Number(s.id)];
      const status = rec ? rec.status : 'NOT_RECORDED';
      if (status === 'PRESENT') presentCount++;
      else if (status === 'LEAVE') leaveCount++;
      else absentCount++;

      return {
        recordId: rec?.recordId || null,
        sessionId: matchedSession?.sessionId || null,
        clientOperationId: rec?.clientOperationId || null,
        studentId: s.id,
        admissionNumber: s.admissionNumber,
        fullName: s.fullName,
        rollNumber: s.rollNumber,
        status,
        markingMethod: rec?.markingMethod || 'MANUAL',
        remarks: rec?.remarks || '',
      };
    });

    const totalEnrolled = students.length;
    const pct = totalEnrolled > 0 ? Math.round((presentCount / totalEnrolled) * 1000) / 10 : 0;

    return {
      reportDate: targetDate,
      sessionId: matchedSession?.sessionId || null,
      period: matchedSession?.period || normalizedPeriod,
      sessionName: matchedSession?.sessionName || null,
      classId: Number(classId),
      className: cls?.className || `Class #${classId}`,
      section: cls?.section || '',
      totalEnrolled,
      presentCount,
      absentCount,
      leaveCount,
      attendancePercentage: pct,
      availableSessions: daySessions.map((s) => ({
        sessionId: s.sessionId || s.clientSessionId,
        period: s.period || 'DAILY',
        sessionName: s.sessionName,
        status: s.status || 'SAVED_LOCAL',
      })),
      records: rows,
      isLocalFallback: true,
    };
  },

  async getMonthlyReport(classId, year, month, threshold = 50.0, minPct = null, maxPct = null) {
    const params = new URLSearchParams({
      classId,
      year,
      month,
      threshold,
    });
    if (minPct !== null && minPct !== '' && minPct !== undefined) params.append('minPct', minPct);
    if (maxPct !== null && maxPct !== '' && maxPct !== undefined) params.append('maxPct', maxPct);
    const res = await api.get(`/reports/monthly?${params.toString()}`);
    return res.data;
  },

  async getSessionReport(classId, academicYear, threshold = 50.0, minPct = null, maxPct = null) {
    const params = new URLSearchParams({
      classId,
      academicYear,
      threshold,
    });
    if (minPct !== null && minPct !== '' && minPct !== undefined) params.append('minPct', minPct);
    if (maxPct !== null && maxPct !== '' && maxPct !== undefined) params.append('maxPct', maxPct);
    const res = await api.get(`/reports/session?${params.toString()}`);
    return res.data;
  },

  async getDashboardStats() {
    const res = await api.get('/dashboard/stats');
    return res.data;
  },

  async getSyncLogs() {
    const res = await api.get('/sync/logs');
    return res.data;
  }
};
