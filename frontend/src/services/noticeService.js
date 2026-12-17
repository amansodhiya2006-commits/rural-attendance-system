import api from './api';

export const noticeService = {
  getNotices: async (studentId = null, classId = null) => {
    const params = {};
    if (studentId) params.studentId = studentId;
    if (classId) params.classId = classId;
    const res = await api.get('/notices', { params });
    return res.data;
  },

  sendNotice: async (payload) => {
    const res = await api.post('/notices/send', payload);
    return res.data;
  },
};
