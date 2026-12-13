import api from './api';

export const reportService = {
  async getDailyReport(classId, date = '', period = '') {
    let url = `/reports/daily?classId=${classId}`;
    if (date) url += `&date=${date}`;
    if (period) url += `&period=${encodeURIComponent(period)}`;
    const res = await api.get(url);
    return res.data;
  },

  async getMonthlyReport(classId, year, month, threshold = 75.0) {
    const res = await api.get(`/reports/monthly?classId=${classId}&year=${year}&month=${month}&threshold=${threshold}`);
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
