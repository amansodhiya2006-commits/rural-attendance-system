export const PERSON_NAME_REGEX = /^[A-Za-z .'-]+$/;
export const DIGITS_ONLY_REGEX = /^[0-9]+$/;
export const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;
export const PASSWORD_POLICY_REGEX = /^(?=.*[A-Z])(?=.*[^A-Za-z0-9\s])\S{8,100}$/;
export const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
export const SCHOLAR_NO_REGEX = /^[A-Za-z0-9-]+$/;
export const ADMISSION_NO_REGEX = SCHOLAR_NO_REGEX;
export const DATE_OR_YEAR_IN_CODE_REGEX = /(19|20|21)\d{2}|\d{6,}/;
export const SCHOOL_CLASS_NAMES = Array.from({ length: 12 }, (_, i) => `Class ${i + 1}`);
export const SCHOOL_SECTIONS = ['A', 'B', 'C', 'D'];
export const CLASS_NAME_REGEX = /^Class\s+([1-9]|1[0-2])$/;
export const SECTION_REGEX = /^[A-Da-d]$/;
export const ACADEMIC_YEAR_REGEX = /^\d{4}-\d{4}$/;
export const USERNAME_REGEX = /^[A-Za-z0-9._-]+$/;

export function validatePersonName(value, label = 'Name', required = true) {
  const trimmed = (value || '').trim();
  if (!trimmed) return required ? `${label} is required.` : '';
  if (trimmed.length < 2) return `${label} must be at least 2 characters.`;
  if (!PERSON_NAME_REGEX.test(trimmed)) {
    return `${label} must contain only letters and spaces (no numbers or symbols).`;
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
    return 'Section must be A, B, C, or D.';
  }
  if (!academicYear || !ACADEMIC_YEAR_REGEX.test(academicYear.trim())) {
    return 'Academic year must follow YYYY-YYYY format (e.g., 2026-2027).';
  }
  return '';
}
