import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 60000,
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('rural_auth_token');
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    if (error.response && error.response.status === 401 && navigator.onLine) {
      localStorage.removeItem('rural_auth_token');
      localStorage.removeItem('rural_auth_user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login?expired=true';
      }
    }

    const status = error.response?.status;
    const fieldErrors = error.response?.data?.data;
    if (fieldErrors && typeof fieldErrors === 'object' && !Array.isArray(fieldErrors)) {
      const details = Object.values(fieldErrors).join(' ');
      if (details) {
        const err = new Error(details);
        err.status = status;
        return Promise.reject(err);
      }
    }

    const message = error.response?.data?.message || error.message || 'Network communication error';
    const err = new Error(message);
    err.status = status;
    return Promise.reject(err);
  }
);

export default api;
