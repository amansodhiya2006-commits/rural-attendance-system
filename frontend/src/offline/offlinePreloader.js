import { classService } from '../services/classService';
import { studentService } from '../services/studentService';
import { authService } from '../services/authService';
import {
  saveUserOfflineSnapshot,
  ensureActiveOfflineCacheLoaded,
} from './offlineAuth';

let inFlightPreload = null;

/**
 * Preloads all authorized classes and active enrolled students into IndexedDB
 * (both active stores and per-user snapshot) so both Principal and Teachers
 * can sign in offline and take attendance with their authorized rosters.
 */
export async function preloadAuthorizedOfflineData() {
  if (!navigator.onLine || !localStorage.getItem('rural_auth_token')) {
    return null;
  }

  if (inFlightPreload) {
    return inFlightPreload;
  }

  inFlightPreload = (async () => {
    try {
      const currentUser = authService.getCurrentUser();
      const [classes, students] = await Promise.all([
        classService.getAssignedClasses(),
        studentService.getStudents(null, '', true),
      ]);

      const safeClasses = Array.isArray(classes) ? classes : [];
      const safeStudents = Array.isArray(students) ? students : [];

      if (currentUser?.id) {
        await saveUserOfflineSnapshot(currentUser.id, safeClasses, safeStudents);
      }

      const result = {
        classesCount: safeClasses.length,
        studentsCount: safeStudents.length,
      };

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('rural-offline-cache-updated', { detail: result }));
      }
      return result;
    } catch (err) {
      console.warn('Offline data preload failed:', err?.message || err);
      return null;
    } finally {
      inFlightPreload = null;
    }
  })();

  return inFlightPreload;
}

/**
 * Ensures the active IndexedDB class/student cache is populated from the
 * signed-in user's saved offline snapshot when starting or refreshing offline.
 */
export async function ensureOfflineSnapshotLoaded(userId) {
  if (!userId) return null;
  const result = await ensureActiveOfflineCacheLoaded(userId);
  if (result && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('rural-offline-cache-updated', { detail: result }));
  }
  return result;
}
