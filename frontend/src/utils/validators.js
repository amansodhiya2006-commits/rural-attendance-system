export const PERSON_NAME_REGEX = /^[A-Za-z .'-]+$/;
export const DIGITS_ONLY_REGEX = /^[0-9]+$/;
export const INDIAN_MOBILE_REGEX = /^(\+91[-\s]?)?[6-9]\d{9}$/;
export const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
export const SCHOLAR_NO_REGEX = /^[A-Za-z0-9-]+$/;
export const ADMISSION_NO_REGEX = SCHOLAR_NO_REGEX;
export const DATE_OR_YEAR_IN_CODE_REGEX = /(19|20|21)\d{2}|\d{6,}/;
export const CLASS_NAME_REGEX = /^[A-Za-z0-9 -]+$/;
export const SECTION_REGEX = /^[A-Za-z0-9]{1,5}$/;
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

export function validateIndianMobile(value, label = 'Mobile number', required = true) {
  const trimmed = (value || '').trim();
  if (!trimmed) return required ? `${label} is required.` : '';
  if (!INDIAN_MOBILE_REGEX.test(trimmed)) {
    return `${label} must be a valid 10-digit mobile number starting with 6-9.`;
  }
  return '';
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
  if (!className || className.trim().length < 2 || !CLASS_NAME_REGEX.test(className.trim())) {
    return 'Class name must be at least 2 characters (letters, numbers, spaces, or hyphens only).';
  }
  if (!section || !SECTION_REGEX.test(section.trim())) {
    return 'Section must be 1 to 5 alphanumeric characters (e.g., A).';
  }
  if (!academicYear || !ACADEMIC_YEAR_REGEX.test(academicYear.trim())) {
    return 'Academic year must follow YYYY-YYYY format (e.g., 2026-2027).';
  }
  return '';
}
