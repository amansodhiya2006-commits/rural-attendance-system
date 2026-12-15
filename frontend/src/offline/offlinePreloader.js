import { classService } from '../services/classService';
import { studentService } from '../services/studentService';

let inFlightPreload = null;

/**
 * Preloads all authorized classes and active enrolled students into IndexedDB
 * so both Principal and Teachers can view rosters and mark attendance offline
 * immediately after logging in, without visiting every page manually first.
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
      const [classes, students] = await Promise.all([
        classService.getAssignedClasses(),
        studentService.getStudents(null, '', true),
      ]);

      const result = {
        classesCount: Array.isArray(classes) ? classes.length : 0,
        studentsCount: Array.isArray(students) ? students.length : 0,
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
