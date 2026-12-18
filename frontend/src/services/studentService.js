import api from './api';
import {
  cacheStudents,
  replaceCachedStudents,
  getAllCachedStudents,
  getCachedStudentsByClass,
  getCachedStudentById,
  findCachedStudentByQr,
  removeCachedStudent
} from '../offline/offlineStorage';

export const studentService = {
  async getStudents(classId = null, query = '', activeOnly = null, threshold = 50.0) {
    if (navigator.onLine) {
      try {
        let url = '/students?';
        if (classId) url += `classId=${classId}&`;
        if (query) url += `query=${encodeURIComponent(query)}&`;
        if (activeOnly !== null) url += `activeOnly=${activeOnly}&`;
        if (threshold !== null && threshold !== undefined) url += `threshold=${threshold}&`;
        const res = await api.get(url);
        if (res.data) {
          if (!classId && !query && activeOnly === true) {
            await replaceCachedStudents(res.data);
          } else {
            await cacheStudents(res.data);
          }
          return res.data;
        }
      } catch (err) {
        console.warn('Network error loading students, using offline cache:', err);
      }
    }

    if (classId) {
      const classStudents = await getCachedStudentsByClass(classId);
      const q = (query || '').trim().toLowerCase();
      return q
        ? classStudents.filter(
            (s) =>
              (s.fullName || '').toLowerCase().includes(q) ||
              (s.admissionNumber || '').toLowerCase().includes(q)
          )
        : classStudents;
    }
    return getAllCachedStudents(query, activeOnly);
  },

  async getStudentsByClass(classId) {
    if (navigator.onLine) {
      try {
        const res = await api.get(`/students/class/${classId}`);
        if (res.data) {
          await cacheStudents(res.data);
          return res.data;
        }
      } catch (err) {
        console.warn('Network error loading class students, using offline cache:', err);
      }
    }
    return getCachedStudentsByClass(classId);
  },

  async getStudentById(id) {
    if (navigator.onLine) {
      try {
        const res = await api.get(`/students/${id}`);
        return res.data;
      } catch (err) {
        console.warn('Network error loading student, using offline cache:', err);
      }
    }
    return getCachedStudentById(id);
  },

  async getStudentByQr(qrCodeUuid) {
    const local = await findCachedStudentByQr(qrCodeUuid);
    if (local) return local;

    if (navigator.onLine) {
      try {
        const res = await api.get(`/students/qr/${encodeURIComponent(qrCodeUuid)}`);
        return res.data;
      } catch (err) {
        console.warn('Server lookup by QR failed:', err);
      }
    }
    return null;
  },

  async createStudent(data) {
    const res = await api.post('/students', data);
    if (res.data) {
      await cacheStudents([res.data]).catch(() => {});
    }
    return res.data;
  },

  async updateStudent(id, data) {
    const res = await api.put(`/students/${id}`, data);
    if (res.data) {
      await cacheStudents([res.data]).catch(() => {});
    }
    return res.data;
  },

  async toggleStudentActive(id) {
    const res = await api.patch(`/students/${id}/toggle-active`);
    if (res.data) {
      await cacheStudents([res.data]).catch(() => {});
    }
    return res.data;
  },

  async regenerateQrCode(id) {
    const res = await api.post(`/students/${id}/regenerate-qr`);
    return res.data;
  },

  async getNextScholarNumber() {
    const res = await api.get('/students/next-scholar-number');
    return res.data;
  },

  async getNextStudentCode() {
    const res = await api.get('/students/next-student-code');
    return res.data;
  },

  async getNextRollNumber(classId) {
    if (!classId) return '1';
    const res = await api.get(`/students/next-roll-number?classId=${classId}`);
    return res.data;
  },

  async deleteStudentPermanently(id) {
    const res = await api.delete(`/students/${id}`);
    await removeCachedStudent(id).catch(() => {});
    return res.data;
  },

  async importStudents(defaultClassId, rows) {
    const res = await api.post('/students/import', {
      defaultClassId: defaultClassId ? Number(defaultClassId) : null,
      rows,
    });
    return res.data;
  }
};
