import api from './api';
import { clearAuthorizedCaches } from '../offline/offlineStorage';
import {
  saveOfflineUserCredentials,
  verifyOfflineLogin,
  restoreUserOfflineSnapshot
} from '../offline/offlineAuth';

const TOKEN_KEY = 'rural_auth_token';
const USER_KEY = 'rural_auth_user';

function isNetworkOrOfflineError(err) {
  const status = err?.status;
  return !navigator.onLine || !status || status === 503 || status === 502 || status === 504;
}

async function persistSession(authData) {
  if (authData && authData.token) {
    const previous = authService.getCurrentUser();
    if (!previous || Number(previous.id) !== Number(authData.id)) {
      await clearAuthorizedCaches().catch(() => {});
      await restoreUserOfflineSnapshot(authData.id).catch(() => {});
    }
    localStorage.setItem(TOKEN_KEY, authData.token);
    localStorage.setItem(USER_KEY, JSON.stringify(authData));
  }
}

export const authService = {
  async getAuthConfig() {
    const res = await api.get('/auth/config');
    return res.data;
  },

  async login(username, password) {
    if (navigator.onLine) {
      try {
        const res = await api.post('/auth/login', { username, password });
        if (res.success && res.data) {
          await saveOfflineUserCredentials(res.data, password).catch(() => {});
          await persistSession(res.data);
          return res.data;
        }
      } catch (err) {
        if (!isNetworkOrOfflineError(err)) {
          throw err;
        }
        console.warn('Server unreachable during login, checking offline credential cache:', err?.message);
      }
    }

    const offlineSession = await verifyOfflineLogin(username, password);
    await persistSession(offlineSession);
    await restoreUserOfflineSnapshot(offlineSession.id);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('rural-offline-cache-updated'));
    }
    return offlineSession;
  },

  async requestMobileOtp(phoneNumber) {
    const res = await api.post('/auth/mobile/request-otp', { phoneNumber });
    return res.data;
  },

  async verifyMobileOtp(phoneNumber, otp) {
    const res = await api.post('/auth/mobile/verify-otp', { phoneNumber, otp });
    if (res.success && res.data) {
      await saveOfflineUserCredentials(res.data, null).catch(() => {});
      await persistSession(res.data);
    }
    return res.data;
  },

  async requestEmailOtp(email) {
    const res = await api.post('/auth/email/request-otp', { email });
    return res.data;
  },

  async verifyEmailOtp(email, otp) {
    const res = await api.post('/auth/email/verify-otp', { email, otp });
    if (res.success && res.data) {
      await saveOfflineUserCredentials(res.data, null).catch(() => {});
      await persistSession(res.data);
    }
    return res.data;
  },

  async loginWithGoogle(idToken) {
    const res = await api.post('/auth/google', { idToken });
    if (res.success && res.data) {
      await saveOfflineUserCredentials(res.data, null).catch(() => {});
      await persistSession(res.data);
    }
    return res.data;
  },

  async refreshSession() {
    const res = await api.post('/auth/refresh');
    if (res.success && res.data) {
      await persistSession(res.data);
    }
    return res.data;
  },

  getCurrentUser() {
    const saved = localStorage.getItem(USER_KEY);
    if (!saved) return null;
    try {
      return JSON.parse(saved);
    } catch {
      return null;
    }
  },

  isSessionExpired(user = null) {
    const target = user || this.getCurrentUser();
    if (!target || !target.expiresAt) return false;
    return Date.now() >= Number(target.expiresAt);
  },

  logout() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    clearAuthorizedCaches().catch(() => {});
  },

  async getProfile() {
    const res = await api.get('/auth/me');
    return res.data;
  },

  async updateMyProfile(updates) {
    const res = await api.put('/auth/me', updates);
    if (res.data) {
      const curr = this.getCurrentUser() || {};
      localStorage.setItem(USER_KEY, JSON.stringify({ ...curr, ...res.data }));
    }
    return res.data;
  },

  async changePassword(currentPassword, newPassword) {
    const res = await api.post('/auth/change-password', { currentPassword, newPassword });
    return res.data;
  },

  async getNextTeacherId(role = 'ROLE_TEACHER') {
    const res = await api.get('/auth/next-teacher-id', { params: { role } });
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
