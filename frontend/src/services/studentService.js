import api from './api';
import { cacheStudents, getCachedStudentsByClass, findCachedStudentByQr } from '../offline/offlineStorage';

export const studentService = {
  async getStudents(classId = null, query = '', activeOnly = null) {
    if (navigator.onLine) {
      try {
        let url = '/students?';
        if (classId) url += `classId=${classId}&`;
        if (query) url += `query=${encodeURIComponent(query)}&`;
        if (activeOnly !== null) url += `activeOnly=${activeOnly}&`;
        const res = await api.get(url);
        if (res.data) {
          await cacheStudents(res.data);
          return res.data;
        }
      } catch (err) {
        console.warn('Network error loading students, using offline cache:', err);
      }
    }
    // Fallback to IndexedDB
    if (classId) {
      return getCachedStudentsByClass(classId);
    }
    return [];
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
        console.warn('Network error loading student:', err);
      }
    }
    return null;
  },

  async getStudentByQr(qrCodeUuid) {
    // 1. Check local IndexedDB first for fast instant offline lookup
    const local = await findCachedStudentByQr(qrCodeUuid);
    if (local) return local;

    // 2. If online and not found in local cache, query server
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
    return res.data;
  },

  async updateStudent(id, data) {
    const res = await api.put(`/students/${id}`, data);
    return res.data;
  },

  async toggleStudentActive(id) {
    const res = await api.patch(`/students/${id}/toggle-active`);
    return res.data;
  },

  async regenerateQrCode(id) {
    const res = await api.post(`/students/${id}/regenerate-qr`);
    return res.data;
  }
};
