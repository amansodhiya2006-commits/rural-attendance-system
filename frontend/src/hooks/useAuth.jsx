import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext(null);
const REFRESH_THRESHOLD_MS = 15 * 60 * 1000; // Refresh token automatically if within 15 min of expiry

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = authService.getCurrentUser();
    if (saved && navigator.onLine && authService.isSessionExpired(saved)) {
      authService.logout();
      return null;
    }
    return saved;
  });
  const [loading, setLoading] = useState(false);

  const logout = useCallback(() => {
    authService.logout();
    setUser(null);
  }, []);

  const refreshSession = useCallback(async () => {
    if (!navigator.onLine) return null;
    try {
      const updated = await authService.refreshSession();
      if (updated) setUser(updated);
      return updated;
    } catch (err) {
      return null;
    }
  }, []);

  // Monitor JWT session lifecycle while online; preserve offline session when disconnected
  useEffect(() => {
    const checkSession = async () => {
      const current = authService.getCurrentUser();
      if (!current) return;

      if (navigator.onLine) {
        if (authService.isSessionExpired(current)) {
          logout();
          if (window.location.pathname !== '/login') {
            window.location.href = '/login?expired=true';
          }
          return;
        }
        if (current.expiresAt && current.expiresAt - Date.now() < REFRESH_THRESHOLD_MS) {
          await refreshSession();
        }
      }
    };

    checkSession();
    const intervalId = setInterval(checkSession, 60000);
    window.addEventListener('online', checkSession);
    return () => {
      clearInterval(intervalId);
      window.removeEventListener('online', checkSession);
    };
  }, [logout, refreshSession]);

  const login = async (username, password) => {
    setLoading(true);
    try {
      const data = await authService.login(username, password);
      setUser(data);
      return { success: true, data };
    } catch (err) {
      return { success: false, error: err.message || 'Login failed' };
    } finally {
      setLoading(false);
    }
  };

  const loginWithMobileOtp = async (phoneNumber, otp) => {
    setLoading(true);
    try {
      const data = await authService.verifyMobileOtp(phoneNumber, otp);
      setUser(data);
      return { success: true, data };
    } catch (err) {
      return { success: false, error: err.message || 'OTP verification failed' };
    } finally {
      setLoading(false);
    }
  };

  const loginWithEmailOtp = async (email, otp) => {
    setLoading(true);
    try {
      const data = await authService.verifyEmailOtp(email, otp);
      setUser(data);
      return { success: true, data };
    } catch (err) {
      return { success: false, error: err.message || 'Email OTP verification failed' };
    } finally {
      setLoading(false);
    }
  };

  const loginWithGoogle = async (idToken) => {
    setLoading(true);
    try {
      const data = await authService.loginWithGoogle(idToken);
      setUser(data);
      return { success: true, data };
    } catch (err) {
      return { success: false, error: err.message || 'Google Sign-In failed' };
    } finally {
      setLoading(false);
    }
  };

  const isAdmin = user?.role === 'ROLE_ADMIN';
  const isTeacher = user?.role === 'ROLE_TEACHER' || isAdmin;
  const isAuthenticated = !!user;
  const isOfflineSession = isAuthenticated && !navigator.onLine;

  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        loginWithMobileOtp,
        loginWithEmailOtp,
        loginWithGoogle,
        logout,
        refreshSession,
        isAdmin,
        isTeacher,
        isAuthenticated,
        isOfflineSession,
        loading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
