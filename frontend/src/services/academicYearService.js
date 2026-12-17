import api from './api';

export const academicYearService = {
  getAll: async () => {
    const res = await api.get('/academic-years');
    return res.data;
  },

  create: async (payload) => {
    const res = await api.post('/academic-years', payload);
    return res.data;
  },

  activate: async (id) => {
    const res = await api.patch(`/academic-years/${id}/activate`);
    return res.data;
  },

  getEnrollments: async (academicYear = null, classId = null) => {
    const params = {};
    if (academicYear) params.academicYear = academicYear;
    if (classId) params.classId = classId;
    const res = await api.get('/academic-years/enrollments', { params });
    return res.data;
  },

  promoteStudents: async ({ sourceClassId, targetClassId, targetAcademicYear, studentIds = null }) => {
    const res = await api.post('/academic-years/promote', {
      sourceClassId,
      targetClassId,
      targetAcademicYear,
      studentIds,
    });
    return res.data;
  },
};
