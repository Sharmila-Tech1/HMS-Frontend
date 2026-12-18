/**
 * patientValidation.js
 * Centralized, shared validation rules and utilities for Patient Registration and Profile.
 * Ensures consistent validation across all patient forms (BUG_034, BUG_035).
 */

export const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
export const NAME_REGEX = /^[a-zA-Z\s'-]+$/;
export const PHONE_REGEX = /^\d{10}$/;
export const USERNAME_REGEX = /^[a-zA-Z0-9._-]+$/;

/**
 * Validates a person's name (first name, last name, full name, relative name).
 * Rejects numbers and special characters (BUG_020, BUG_032).
 */
export const validatePersonName = (val, fieldLabel = 'Name', minLen = 2, maxLen = 80, isRequired = true) => {
  const trimmed = String(val || '').trim();
  if (!trimmed) {
    return isRequired ? `${fieldLabel} is required.` : '';
  }
  if (/\d/.test(trimmed)) {
    return `${fieldLabel} cannot contain numbers.`;
  }
  if (!NAME_REGEX.test(trimmed)) {
    return `${fieldLabel} must contain only alphabetic characters, spaces, hyphens, or apostrophes.`;
  }
  if (trimmed.length < minLen) {
    return `${fieldLabel} must be at least ${minLen} characters.`;
  }
  if (trimmed.length > maxLen) {
    return `${fieldLabel} must not exceed ${maxLen} characters.`;
  }
  return '';
};

/**
 * Validates standard RFC-compliant email address with user-friendly error messages (BUG_021, BUG_033).
 */
export const validateEmailAddress = (val, isRequired = true) => {
  const trimmed = String(val || '').trim();
  if (!trimmed) {
    return isRequired ? 'Email address is required.' : '';
  }
  if (!EMAIL_REGEX.test(trimmed)) {
    return 'Please enter a valid email address (e.g. name@example.com).';
  }
  return '';
};

/**
 * Validates 10-digit mobile phone number (BUG_032).
 */
export const validatePhoneNumber = (val, fieldLabel = 'Phone number', isRequired = true) => {
  const digitsOnly = String(val || '').replace(/\D/g, '');
  if (!digitsOnly) {
    return isRequired ? `${fieldLabel} is required.` : '';
  }
  if (digitsOnly.length !== 10) {
    return `${fieldLabel} must be exactly 10 digits.`;
  }
  return '';
};

/**
 * Validates date of birth (cannot be in the future, realistic year).
 */
export const validateDateOfBirth = (val, isRequired = true) => {
  const trimmed = String(val || '').trim();
  if (!trimmed) {
    return isRequired ? 'Date of birth is required.' : '';
  }
  const birthDate = new Date(trimmed);
  if (isNaN(birthDate.getTime())) {
    return 'Please enter a valid date of birth.';
  }
  const todayStr = new Date().toISOString().split('T')[0];
  if (trimmed > todayStr) {
    return 'Date of birth cannot be in the future.';
  }
  if (birthDate.getFullYear() < 1900) {
    return 'Please enter a realistic date of birth.';
  }
  return '';
};

/**
 * Validates residential address (BUG_024).
 * Must be at least 5 characters, cannot be purely numbers/symbols.
 */
export const validateResidentialAddress = (val, isRequired = true) => {
  const trimmed = String(val || '').trim();
  if (!trimmed) {
    return isRequired ? 'Residential address is required.' : '';
  }
  if (trimmed.length < 5) {
    return 'Please enter a complete address (minimum 5 characters).';
  }
  if (trimmed.length > 250) {
    return 'Address must not exceed 250 characters.';
  }
  if (!/[a-zA-Z]/.test(trimmed)) {
    return 'Address must contain street or location names, not just numbers or symbols.';
  }
  return '';
};

/**
 * Validates password strength (BUG_032).
 * Minimum 8 characters.
 */
export const validatePasswordStrength = (val, isRequired = true) => {
  if (!val) {
    return isRequired ? 'Password is required.' : '';
  }
  if (val.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (val.length > 128) {
    return 'Password cannot exceed 128 characters.';
  }
  return '';
};

/**
 * Validates username format.
 */
export const validateUsernameFormat = (val, isRequired = true) => {
  const trimmed = String(val || '').trim();
  if (!trimmed) {
    return isRequired ? 'Username is required.' : '';
  }
  if (trimmed.length < 3 || trimmed.length > 50) {
    return 'Username must be between 3 and 50 characters.';
  }
  if (!USERNAME_REGEX.test(trimmed)) {
    return 'Username can only contain letters, numbers, dots, hyphens, and underscores.';
  }
  return '';
};

/**
 * Validates blood group.
 */
export const validateBloodGroupValue = (val, isRequired = true) => {
  const trimmed = String(val || '').trim();
  if (!trimmed || trimmed === 'Not Tested') {
    return isRequired ? 'Blood group is required.' : '';
  }
  return '';
};

/**
 * Generates a clean suggested username from first and last names (BUG_045).
 */
export const generateSuggestedUsername = (firstName = '', lastName = '') => {
  const cleanFirst = String(firstName || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  const cleanLast = String(lastName || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!cleanFirst && !cleanLast) return '';
  if (!cleanLast) return cleanFirst;
  return `${cleanFirst}.${cleanLast}`;
};
