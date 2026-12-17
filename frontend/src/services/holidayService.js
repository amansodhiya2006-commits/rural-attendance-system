import api from './api';

export const holidayService = {
  getHolidays: async (academicYear = null) => {
    const params = academicYear ? { academicYear } : {};
    const res = await api.get('/holidays', { params });
    return res.data;
  },

  checkDateStatus: async (date = null) => {
    if (!navigator.onLine) {
      const target = date ? new Date(`${date}T00:00:00`) : new Date();
      const isSunday = target.getDay() === 0;
      return {
        date: date || new Date().toLocaleDateString('en-CA'),
        isWeeklyOff: isSunday,
        isHoliday: false,
        isNonWorkingDay: isSunday,
        title: isSunday ? 'SUNDAY Weekly Off' : null,
        holidayType: isSunday ? 'WEEKLY_OFF' : 'WORKING_DAY',
        reason: isSunday ? 'Weekly Off (SUNDAY)' : null,
      };
    }
    const params = date ? { date } : {};
    const res = await api.get('/holidays/check', { params });
    return res.data;
  },

  createHoliday: async (payload) => {
    const res = await api.post('/holidays', payload);
    return res.data;
  },

  updateHoliday: async (id, payload) => {
    const res = await api.put(`/holidays/${id}`, payload);
    return res.data;
  },

  deleteHoliday: async (id) => {
    const res = await api.delete(`/holidays/${id}`);
    return res.data;
  },

  getSchoolSettings: async () => {
    const res = await api.get('/holidays/settings');
    return res.data;
  },

  updateSchoolSettings: async (payload) => {
    const res = await api.put('/holidays/settings', payload);
    return res.data;
  },
};
