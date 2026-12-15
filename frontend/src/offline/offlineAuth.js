import { getDb, getMeta, setMeta } from './db';
import { cacheClasses, replaceCachedStudents } from './offlineStorage';

const OFFLINE_USERS_META_KEY = 'offline_users_map';
const SNAPSHOT_META_PREFIX = 'offline_snapshot_';

function toHex(buffer) {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateSaltHex() {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return toHex(bytes);
  }
  return `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`;
}

function normalizePhone10(raw) {
  if (!raw) return '';
  let digits = String(raw).replace(/[^0-9]/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.substring(2);
  }
  return digits.length === 10 ? digits : '';
}

export async function derivePasswordVerifier(password, saltHex) {
  const secretInput = `${saltHex}:${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const enc = new TextEncoder();
    const baseKey = await crypto.subtle.importKey(
      'raw',
      enc.encode(password),
      { name: 'PBKDF2' },
      false,
      ['deriveBits']
    );
    const derived = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: enc.encode(saltHex),
        iterations: 15000,
        hash: 'SHA-256',
      },
      baseKey,
      256
    );
    return `pbkdf2:${toHex(derived)}`;
  }

  // Fallback for non-secure contexts without crypto.subtle
  let hash = 2166136261;
  for (let i = 0; i < secretInput.length; i++) {
    hash ^= secretInput.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv:${(hash >>> 0).toString(16)}`;
}

export async function saveOfflineUserCredentials(authData, plainPassword = null) {
  if (!authData || !authData.id) return;
  const usersMap = (await getMeta(OFFLINE_USERS_META_KEY, {})) || {};
  const existing = usersMap[String(authData.id)] || {};

  let salt = existing.salt || null;
  let verifierHash = existing.verifierHash || null;

  if (typeof plainPassword === 'string' && plainPassword.length > 0) {
    salt = generateSaltHex();
    verifierHash = await derivePasswordVerifier(plainPassword, salt);
  }

  usersMap[String(authData.id)] = {
    id: authData.id,
    name: authData.name,
    username: authData.username,
    email: (authData.email || '').toLowerCase(),
    phoneNumber: authData.phoneNumber || '',
    normalizedPhone: normalizePhone10(authData.phoneNumber),
    role: authData.role,
    salt,
    verifierHash,
    lastToken: authData.token || existing.lastToken || 'OFFLINE_CACHED_SESSION',
    lastOnlineLoginAt: new Date().toISOString(),
  };

  await setMeta(OFFLINE_USERS_META_KEY, usersMap);
}

export async function verifyOfflineLogin(identifier, password) {
  const trimmed = (identifier || '').trim();
  const lowered = trimmed.toLowerCase();
  const phone10 = normalizePhone10(trimmed);

  const usersMap = (await getMeta(OFFLINE_USERS_META_KEY, {})) || {};
  const entries = Object.values(usersMap);

  const match = entries.find((u) => {
    if (!u) return false;
    if ((u.username || '').toLowerCase() === lowered) return true;
    if ((u.email || '').toLowerCase() === lowered) return true;
    if (phone10 && u.normalizedPhone === phone10) return true;
    return false;
  });

  if (!match) {
    throw new Error(
      'This account has not logged in online on this browser yet. Connect to the internet for your first login so your assigned classes and students can be cached offline.'
    );
  }

  if (!match.verifierHash || !match.salt) {
    throw new Error(
      'Offline sign-in requires a password previously verified while online on this device.'
    );
  }

  const candidateHash = await derivePasswordVerifier(password, match.salt);
  if (candidateHash !== match.verifierHash) {
    throw new Error('Invalid offline username or password.');
  }

  return {
    token: match.lastToken || 'OFFLINE_CACHED_SESSION',
    id: match.id,
    name: match.name,
    username: match.username,
    email: match.email,
    phoneNumber: match.phoneNumber,
    role: match.role,
    expiresAt: Date.now() + 24 * 60 * 60 * 1000,
    isOfflineSession: true,
  };
}

export async function saveUserOfflineSnapshot(userId, classes = [], students = []) {
  if (!userId) return;
  await setMeta(`${SNAPSHOT_META_PREFIX}${userId}`, {
    classes: Array.isArray(classes) ? classes : [],
    students: Array.isArray(students) ? students : [],
    cachedAt: new Date().toISOString(),
  });
}

export async function restoreUserOfflineSnapshot(userId) {
  if (!userId) return { classesCount: 0, studentsCount: 0 };
  const snapshot = await getMeta(`${SNAPSHOT_META_PREFIX}${userId}`, null);
  if (!snapshot) {
    await cacheClasses([]);
    await replaceCachedStudents([]);
    return { classesCount: 0, studentsCount: 0 };
  }

  const classes = Array.isArray(snapshot.classes) ? snapshot.classes : [];
  const students = Array.isArray(snapshot.students) ? snapshot.students : [];
  await cacheClasses(classes);
  await replaceCachedStudents(students);
  return {
    classesCount: classes.length,
    studentsCount: students.length,
    cachedAt: snapshot.cachedAt || null,
  };
}

export async function ensureActiveOfflineCacheLoaded(userId) {
  if (!userId) return null;
  const db = await getDb();
  const [classesCount, studentsCount] = await Promise.all([
    db.count('cached_classes'),
    db.count('cached_students'),
  ]);
  if (classesCount > 0 || studentsCount > 0) {
    return { classesCount, studentsCount };
  }
  return restoreUserOfflineSnapshot(userId);
}

export async function getCachedOfflineUsersSummary() {
  const usersMap = (await getMeta(OFFLINE_USERS_META_KEY, {})) || {};
  const results = [];
  for (const u of Object.values(usersMap)) {
    if (!u || !u.id) continue;
    const snap = await getMeta(`${SNAPSHOT_META_PREFIX}${u.id}`, null);
    results.push({
      id: u.id,
      name: u.name,
      username: u.username,
      role: u.role,
      canOfflineLogin: Boolean(u.verifierHash && u.salt),
      classesCount: Array.isArray(snap?.classes) ? snap.classes.length : 0,
      studentsCount: Array.isArray(snap?.students) ? snap.students.length : 0,
    });
  }
  return results;
}
