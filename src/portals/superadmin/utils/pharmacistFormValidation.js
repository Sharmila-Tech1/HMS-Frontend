import { convertTo24Hour } from './doctorFormValidation.js';

/**
 * Converts a backend/ISO/24h/12h time string (e.g. "09:00:00", "1970-01-01T09:00:00.000Z")
 * into "HH:mm" 24-hour notation required by <input type="time"> and pharmacist APIs.
 */
export const toHHMM = (value) => {
  if (!value) return '';
  const str = String(value).trim();
  const timePart = str.includes('T') ? str.split('T')[1].slice(0, 8) : str;
  const converted = convertTo24Hour(timePart);
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(converted) ? converted : timePart.slice(0, 5);
};

/**
 * Extracts normalized display and form fields from mixed PascalCase/camelCase pharmacist records
 * while keeping PharmacistId and UserId distinct.
 */
export const resolvePharmacistFields = (phm = {}, fallbackIdx) => {
  const safePhm = phm && typeof phm === 'object' ? phm : {};
  const pharmacistId =
    safePhm.PharmacistId ??
    safePhm.pharmacistId ??
    safePhm.id ??
    (fallbackIdx !== undefined ? fallbackIdx + 1 : null);
  const userId = safePhm.UserId ?? safePhm.userId ?? null;

  const rawName = String(safePhm.name || '').trim();
  const nameParts = rawName ? rawName.split(/\s+/) : [];
  const firstName = String(
    safePhm.FirstName ?? safePhm.firstName ?? nameParts[0] ?? ''
  ).trim();
  const lastName = String(
    safePhm.LastName !== undefined && safePhm.LastName !== null
      ? safePhm.LastName
      : safePhm.lastName !== undefined && safePhm.lastName !== null
      ? safePhm.lastName
      : nameParts.slice(1).join(' ')
  ).trim();

  const fullName = `${firstName} ${lastName}`.trim() || rawName || 'Pharmacist';
  const username = String(safePhm.Username || safePhm.username || '').trim();
  const email = String(safePhm.Email || safePhm.email || '').trim();
  const phone = String(safePhm.Phone || safePhm.phone || '').trim();
  const phoneDigits = phone.replace(/^\+91\s*/, '').replace(/\D/g, '').slice(-10);

  const shiftStartTime = toHHMM(safePhm.ShiftStartTime ?? safePhm.shiftStartTime);
  const shiftEndTime = toHHMM(safePhm.ShiftEndTime ?? safePhm.shiftEndTime);
  const shiftLabel =
    shiftStartTime && shiftEndTime
      ? `${shiftStartTime} – ${shiftEndTime}`
      : safePhm.shiftTimings || 'Not set';

  const activeFlag = safePhm.IsActive ?? safePhm.isActive;
  const isActive = activeFlag !== false && activeFlag !== 0;

  const pharmacistCode =
    safePhm.pharmacistCode || (pharmacistId !== null && pharmacistId !== undefined ? `LH-PHM-${pharmacistId}` : 'LH-PHM');

  return {
    pharmacistId,
    userId,
    firstName,
    lastName,
    fullName,
    username,
    email,
    phone,
    phoneDigits,
    shiftStartTime,
    shiftEndTime,
    shiftLabel,
    isActive,
    pharmacistCode,
  };
};

/**
 * Normalizes pharmacist editable values for dirty-state detection in Edit mode.
 */
export const normalizePharmacistValues = (data = {}) => ({
  firstName: String(data.firstName || '').trim(),
  lastName: String(data.lastName || '').trim(),
  phone: String(data.phone || '').replace(/^\+91\s*/, '').replace(/\D/g, '').slice(-10),
  email: String(data.email || '').trim().toLowerCase(),
  shiftStartTime: toHHMM(data.shiftStartTime),
  shiftEndTime: toHHMM(data.shiftEndTime),
});
