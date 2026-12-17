import api from './api';

export const adminService = {
  createAccount: async (payload) => {
    const res = await api.post('/admin/users', payload);
    return res.data;
  },

  updateUserProfile: async (id, payload) => {
    const res = await api.put(`/admin/users/${id}`, payload);
    return res.data;
  },

  resetPassword: async (id, newPassword, mustChangePassword = false) => {
    const res = await api.post(`/admin/users/${id}/reset-password`, {
      newPassword,
      mustChangePassword,
    });
    return res.data;
  },

  deleteUser: async (id) => {
    const res = await api.delete(`/admin/users/${id}`);
    return res.data;
  },

  getAuditLogs: async () => {
    const res = await api.get('/admin/audit-logs');
    return res.data;
  },

  exportBackup: async () => {
    const res = await api.get('/admin/backup');
    return res.data;
  },

  validateRestoreSnapshot: async (snapshot) => {
    const res = await api.post('/admin/restore-validate', snapshot);
    return res.data;
  },
};
