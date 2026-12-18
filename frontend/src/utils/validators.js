export const PERSON_NAME_REGEX = /^[A-Za-z ]+$/;
export const DIGITS_ONLY_REGEX = /^[0-9]+$/;
export const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;
export const PASSWORD_POLICY_REGEX = /^(?=.*[A-Z])(?=.*[^A-Za-z0-9\s])\S{8,100}$/;
export const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
export const SCHOLAR_NO_REGEX = /^[A-Za-z0-9-]+$/;
export const ADMISSION_NO_REGEX = SCHOLAR_NO_REGEX;
export const DATE_OR_YEAR_IN_CODE_REGEX = /(19|20|21)\d{2}|\d{6,}/;
export const SCHOOL_CLASS_NAMES = Array.from({ length: 12 }, (_, i) => `Class ${i + 1}`);
export const SCHOOL_SECTIONS = ['A', 'B', 'C'];
export const CLASS_NAME_REGEX = /^Class\s+([1-9]|1[0-2])$/;
export const SECTION_REGEX = /^[A-Ca-c]$/;
export const ACADEMIC_YEAR_REGEX = /^\d{4}-\d{4}$/;
export const USERNAME_REGEX = /^[A-Za-z0-9._-]+$/;

export const RECOGNIZED_DEGREES = [
  'B.Ed.', 'D.El.Ed.', 'M.Ed.', 'B.El.Ed.', 'BTC', 'JBT', 'NTT', 'B.P.Ed.', 'M.P.Ed.', 'D.Ed.',
  'B.A.', 'M.A.', 'B.Sc.', 'M.Sc.', 'B.Com.', 'M.Com.', 'B.Tech.', 'M.Tech.', 'B.E.', 'M.E.',
  'BCA', 'MCA', 'BBA', 'MBA', 'Ph.D.', 'M.Phil.', 'LLB', 'LLM', 'MBBS', 'B.Pharm', 'M.Pharm',
  'B.Lib.', 'M.Lib.', 'B.SW.', 'M.SW.', 'PGDCA', 'DCA', 'CTET', 'STET', 'UPTET', 'MPTET', 'TET',
  'UGC NET', 'NET', 'SET', 'SLET', 'Diploma'
];

const RECOGNIZED_DEGREE_SET = new Set([
  'B.ED', 'BED', 'D.EL.ED', 'DELED', 'M.ED', 'MED', 'B.EL.ED', 'BELED', 'BTC', 'JBT', 'NTT',
  'B.P.ED', 'BPED', 'M.P.ED', 'MPED', 'D.ED', 'DED', 'B.A', 'BA', 'B.A.', 'M.A', 'MA', 'M.A.',
  'B.SC', 'BSC', 'B.SC.', 'M.SC', 'MSC', 'M.SC.', 'B.COM', 'BCOM', 'M.COM', 'MCOM',
  'B.TECH', 'BTECH', 'M.TECH', 'MTECH', 'B.E', 'BE', 'M.E', 'ME', 'BCA', 'MCA', 'BBA', 'MBA',
  'BBM', 'MBM', 'B.FA', 'BFA', 'M.FA', 'MFA', 'B.PHARM', 'BPHARM', 'M.PHARM', 'MPHARM',
  'MBBS', 'BDS', 'LLB', 'LL.B', 'LLM', 'LL.M', 'B.LIB', 'BLIB', 'M.LIB', 'MLIB',
  'B.SW', 'BSW', 'M.SW', 'MSW', 'PH.D', 'PHD', 'M.PHIL', 'MPHIL', 'PGDM', 'PGDCA', 'DCA',
  'CTET', 'STET', 'UPTET', 'MPTET', 'REET', 'HTET', 'TET', 'UGC NET', 'CSIR NET', 'NET',
  'SET', 'SLET', 'JRF', 'DIPLOMA'
]);

export function validatePersonName(value, label = 'Name', required = true) {
  const trimmed = (value || '').trim();
  if (!trimmed) return required ? `${label} is required.` : '';
  if (trimmed.length < 2 || trimmed.length > 50) return `${label} must be between 2 and 50 characters.`;
  if (!PERSON_NAME_REGEX.test(trimmed)) {
    return `${label} must contain only letters and spaces (no numbers or symbols).`;
  }
  return '';
}

export function validateQualification(value, required = true) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return required ? 'Qualification is required (e.g. B.Sc., B.Ed.).' : '';
  const parts = trimmed.split(/[,/+&]/).map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return 'Please select or enter at least one valid academic degree.';
  for (const part of parts) {
    const upper = part.toUpperCase().replace(/\s+/g, ' ');
    const compact = upper.replace(/\./g, '').trim();
    if (!RECOGNIZED_DEGREE_SET.has(upper) && !RECOGNIZED_DEGREE_SET.has(compact)) {
      return `Invalid or unrecognized degree "${part}". Use valid degrees like B.Ed., D.El.Ed., B.Sc., M.Sc., B.A., M.A., B.Tech., MCA, Ph.D., CTET.`;
    }
  }
  return '';
}

export function validateAadhaar(value, required = false) {
  const raw = String(value || '').replace(/[\s-]/g, '').trim();
  if (!raw) return required ? 'Aadhaar number is required.' : '';
  if (!/^\d{12}$/.test(raw)) return 'Aadhaar number must be exactly 12 numeric digits.';
  if (/^(\d)\1{11}$/.test(raw) || raw.startsWith('0') || raw.startsWith('1')) {
    return 'Enter a valid 12-digit Aadhaar number (cannot start with 0/1 or repeat all identical digits).';
  }
  return '';
}

export function validateDobForClass(dobStr, className) {
  if (!dobStr) return '';
  const dob = new Date(`${dobStr}T00:00:00`);
  if (Number.isNaN(dob.getTime())) return 'Invalid Date of Birth.';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (dob > today) return 'Date of birth cannot be a future date.';
  let age = today.getFullYear() - dob.getFullYear();
  const mDiff = today.getMonth() - dob.getMonth();
  if (mDiff < 0 || (mDiff === 0 && today.getDate() < dob.getDate())) age -= 1;
  const clsNum = parseInt(String(className || '1').replace(/\D/g, ''), 10) || 1;
  const minAge = Math.max(3, clsNum + 2);
  const maxAge = clsNum + 13;
  if (age < minAge || age > maxAge) {
    return `Student age (${age} yrs) should be between ${minAge} and ${maxAge} years for ${className || 'selected class'}.`;
  }
  return '';
}

export function validateDigitsOnly(value, label = 'Number', { required = false, minLength = 1, maxLength = 10 } = {}) {
  const trimmed = (value || '').trim();
  if (!trimmed) return required ? `${label} is required.` : '';
  if (!DIGITS_ONLY_REGEX.test(trimmed)) {
    return `${label} must contain numeric digits only.`;
  }
  if (trimmed.length < minLength || trimmed.length > maxLength) {
    return `${label} must be ${minLength === maxLength ? `${minLength}` : `${minLength}-${maxLength}`} digits.`;
  }
  return '';
}

export function sanitize10DigitPhoneInput(rawValue) {
  return String(rawValue || '').replace(/\D/g, '').slice(0, 10);
}

export function formatIndianPhone(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  const ten = digits.length > 10 && digits.startsWith('91') ? digits.slice(-10) : digits;
  if (ten.length === 10) return `+91 ${ten}`;
  return rawPhone || '-';
}

export function validateIndianMobile(value, label = 'Mobile number', required = true) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return required ? `${label} is required.` : '';
  if (!INDIAN_MOBILE_REGEX.test(trimmed)) {
    return `${label} must be exactly 10 numeric digits starting with 6, 7, 8, or 9 (no spaces or +91 in box).`;
  }
  return '';
}

export function validatePasswordPolicy(password, label = 'Password') {
  const val = String(password || '');
  if (!val) return `${label} is required.`;
  if (/\s/.test(val)) return `${label} must not contain spaces.`;
  if (val.length < 8) return `${label} must be at least 8 characters long.`;
  if (!/[A-Z]/.test(val)) return `${label} must include at least 1 uppercase letter (A-Z).`;
  if (!/[^A-Za-z0-9\s]/.test(val)) return `${label} must include at least 1 special character (@, #, $, %, &, !, *).`;
  return '';
}

export function getPasswordStrength(password) {
  const val = String(password || '');
  const checks = {
    minLength: val.length >= 8,
    hasUpper: /[A-Z]/.test(val),
    hasSpecial: /[^A-Za-z0-9\s]/.test(val),
    hasDigitOrLower: /[a-z0-9]/.test(val),
    noSpaces: val.length > 0 && !/\s/.test(val),
  };
  const passed = Object.values(checks).filter(Boolean).length;
  const label = passed <= 2 ? 'Weak' : passed <= 4 ? 'Fair' : 'Strong';
  return { checks, passed, label };
}

export function validateEmailWithDomain(value, allowedDomains = ['ruraledu.in', 'gmail.com', 'edu.in', 'gov.in']) {
  const trimmed = (value || '').trim().toLowerCase();
  if (!trimmed) return 'Email address is required.';
  if (!EMAIL_REGEX.test(trimmed)) return 'Please enter a valid email address.';

  if (allowedDomains && allowedDomains.length > 0 && !allowedDomains.includes('*')) {
    const domain = trimmed.substring(trimmed.indexOf('@') + 1);
    const normalizedAllowed = allowedDomains.map((d) => d.trim().toLowerCase());
    if (!normalizedAllowed.includes(domain)) {
      return `Email domain '@${domain}' is not allowed. Permitted domains: ${normalizedAllowed.join(', ')}`;
    }
  }
  return '';
}

export function validateScholarNumber(value) {
  const trimmed = (value || '').trim();
  if (!trimmed) return 'Scholar number is required.';
  if (trimmed.length < 3) return 'Scholar number must be at least 3 characters.';
  if (!SCHOLAR_NO_REGEX.test(trimmed)) {
    return 'Scholar number may contain only letters, numbers, and hyphens.';
  }
  if (DATE_OR_YEAR_IN_CODE_REGEX.test(trimmed)) {
    return 'Scholar number must not contain any year or date value (use series format like SCH-001).';
  }
  return '';
}

export const validateAdmissionNumber = validateScholarNumber;

export function validateClassFields({ className, section, academicYear }) {
  if (!className || !CLASS_NAME_REGEX.test(className.trim())) {
    return 'Class must be between Class 1 and Class 12.';
  }
  if (!section || !SECTION_REGEX.test(section.trim())) {
    return 'Section must be A, B, or C.';
  }
  if (!academicYear || !ACADEMIC_YEAR_REGEX.test(academicYear.trim())) {
    return 'Academic year must follow YYYY-YYYY format (e.g., 2026-2027).';
  }
  return '';
}
