import api from './api';
import { cacheClasses, getCachedClasses } from '../offline/offlineStorage';

export const classService = {
  async getAllClasses(activeOnly = false) {
    if (navigator.onLine) {
      try {
        const res = await api.get(`/classes?activeOnly=${activeOnly}`);
        if (res.data) {
          await cacheClasses(res.data);
          return res.data;
        }
      } catch (err) {
        console.warn('Network error loading classes, using offline cache:', err);
      }
    }
    // Fallback to IndexedDB
    return getCachedClasses();
  },

  async getAssignedClasses() {
    if (navigator.onLine) {
      try {
        const res = await api.get('/classes/assigned');
        if (res.data) {
          await cacheClasses(res.data);
          return res.data;
        }
      } catch (err) {
        console.warn('Network error loading assigned classes, using offline cache:', err);
      }
    }
    return getCachedClasses();
  },

  async getClassById(id) {
    if (navigator.onLine) {
      try {
        const res = await api.get(`/classes/${id}`);
        return res.data;
      } catch (err) {
        console.warn('Network error loading class by id:', err);
      }
    }
    const cached = await getCachedClasses();
    return cached.find((c) => Number(c.id) === Number(id));
  },

  async createClass(data) {
    const res = await api.post('/classes', data);
    return res.data;
  },

  async updateClass(id, data) {
    const res = await api.put(`/classes/${id}`, data);
    return res.data;
  },

  async toggleClassActive(id) {
    const res = await api.patch(`/classes/${id}/toggle-active`);
    return res.data;
  },

  async assignTeacher(data) {
    const res = await api.post('/classes/assign-teacher', data);
    return res.data;
  },

  async removeTeacherAssignment(classId, teacherId) {
    const res = await api.delete(`/classes/${classId}/teachers/${teacherId}`);
    return res.data;
  }
};
