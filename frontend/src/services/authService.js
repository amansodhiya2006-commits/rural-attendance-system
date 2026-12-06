import api from './api';

export const authService = {
  async login(username, password) {
    const res = await api.post('/auth/login', { username, password });
    if (res.success && res.data) {
      localStorage.setItem('rural_auth_token', res.data.token);
      localStorage.setItem('rural_auth_user', JSON.stringify(res.data));
    }
    return res.data;
  },

  getCurrentUser() {
    const saved = localStorage.getItem('rural_auth_user');
    return saved ? JSON.parse(saved) : null;
  },

  logout() {
    localStorage.removeItem('rural_auth_token');
    localStorage.removeItem('rural_auth_user');
  },

  async getProfile() {
    const res = await api.get('/auth/me');
    return res.data;
  },

  async getTeachers() {
    const res = await api.get('/auth/teachers');
    return res.data;
  },

  async getAllUsers() {
    const res = await api.get('/auth/users');
    return res.data;
  },

  async createTeacher(data) {
    const res = await api.post('/auth/teachers', data);
    return res.data;
  },

  async toggleUserActive(id) {
    const res = await api.patch(`/auth/users/${id}/toggle-active`);
    return res.data;
  }
};
