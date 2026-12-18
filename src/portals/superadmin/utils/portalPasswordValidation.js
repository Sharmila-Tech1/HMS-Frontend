/**
 * Shared password policy & guidance constants for Super Admin account registration modals.
 * Matches backend length requirements (6-128 characters) across Doctor, Pharmacist,
 * and Super Admin Patient registration without weakening existing validation rules.
 */

export const PORTAL_PASSWORD_MIN_LENGTH = 6;
export const PORTAL_PASSWORD_MAX_LENGTH = 128;
export const PORTAL_PASSWORD_PLACEHOLDER = '6–128 characters';
export const PORTAL_PASSWORD_CONFIRM_PLACEHOLDER = 'Re-enter password';
export const PORTAL_PASSWORD_HELPER_TEXT = 'Must be 6–128 characters.';
export const PORTAL_PASSWORD_LENGTH_ERROR = 'Password must be 6–128 characters';

/**
 * Validates portal registration password & confirmation inputs consistently.
 *
 * @param {string} password
 * @param {string} confirmPassword
 * @returns {{ password?: string, confirmPassword?: string }}
 */
export function validatePortalPasswordFields(password = '', confirmPassword = '') {
  const errors = {};
  const pwd = typeof password === 'string' ? password : '';
  const confirmPwd = typeof confirmPassword === 'string' ? confirmPassword : '';

  if (!pwd) {
    errors.password = 'Password is required';
  } else if (pwd.length < PORTAL_PASSWORD_MIN_LENGTH || pwd.length > PORTAL_PASSWORD_MAX_LENGTH) {
    errors.password = PORTAL_PASSWORD_LENGTH_ERROR;
  }

  if (!confirmPwd) {
    errors.confirmPassword = 'Please confirm the password';
  } else if (confirmPwd !== pwd) {
    errors.confirmPassword = 'Passwords do not match';
  }

  return errors;
}
