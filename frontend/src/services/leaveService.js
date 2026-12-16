import api from './api';

export const leaveService = {
  getLeaves: async (status = null) => {
    const params = status ? { status } : {};
    const response = await api.get('/leaves', { params });
    return response.data;
  },

  getLeavesForClassOnDate: async (classId, date) => {
    const response = await api.get(`/leaves/class/${classId}`, {
      params: date ? { date } : {},
    });
    return response.data;
  },

  getLeaveAttachment: async (leaveId) => {
    const response = await api.get(`/leaves/${leaveId}/attachment`);
    return response.data;
  },

  submitLeave: async (payload) => {
    const response = await api.post('/leaves', payload);
    return response.data;
  },

  reviewLeave: async (leaveId, approved, reviewRemarks = '') => {
    const response = await api.post(`/leaves/${leaveId}/review`, {
      approved,
      reviewRemarks,
    });
    return response.data;
  },
};
