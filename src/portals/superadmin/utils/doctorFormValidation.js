import { resolveDoctorImageUrl } from '../../../utils/imageUrl.js';

/**
 * Utility functions for Doctor Management Profile Form Validation & Change Detection
 */

/**
 * Resolves a doctor's saved ProfileImageUrl (or compatible URL alias),
 * normalizing relative server paths (e.g. "/uploads/doctors/7-xxx.png") against the backend origin without /api/v1.
 * Returns empty string if no uploaded image is present so callers render the default avatar.
 * @param {Object|string} doctor
 * @returns {string}
 */
export const resolveDoctorProfileImage = (doctor) => resolveDoctorImageUrl(doctor, '');

export const HOURS = Array.from({ length: 12 }, (_, i) => i + 1);
export const MINUTES = ['00', '15', '30', '45'];
export const MERIDIEMS = ['AM', 'PM'];

/**
 * Converts any time string (e.g. "09:00 AM", "2:00 PM", "14:00", "09:00") into HH:mm 24-hour format
 * @param {string} timeStr
 * @returns {string} HH:mm
 */
export const convertTo24Hour = (timeStr) => {
  if (!timeStr) return '';
  const trimmed = String(timeStr).trim();
  // If already in 24-hour HH:mm format
  if (/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(trimmed)) {
    return trimmed.slice(0, 5);
  }
  const match = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i);
  if (!match) return trimmed;
  let [_, hours, minutes, modifier] = match;
  let h = parseInt(hours, 10);
  const m = minutes.padStart(2, '0');
  if (modifier) {
    const mod = modifier.toUpperCase();
    if (mod === 'PM' && h < 12) h += 12;
    if (mod === 'AM' && h === 12) h = 0;
  }
  return `${String(h).padStart(2, '0')}:${m}`;
};

/**
 * Parses a time string (12-hour or 24-hour) into { hour, minute, meridiem }
 */
export const parseTime = (value) => {
  const str = (value || '').trim();
  // 12-hour format with AM/PM (e.g. "09:00 AM", "2:00 PM", "09:00:00 AM")
  const match12 = /^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)$/i.exec(str);
  if (match12) {
    let hour = Number(match12[1]);
    if (hour === 0) hour = 12;
    return { hour, minute: match12[2], meridiem: match12[3].toUpperCase() };
  }
  // 24-hour format (e.g. "14:00", "09:30", "14:00:00")
  const match24 = /^(\d{1,2}):(\d{2})(?::\d{2})?$/i.exec(str);
  if (match24) {
    const rawHour = Number(match24[1]);
    const minute = match24[2];
    const meridiem = rawHour >= 12 ? 'PM' : 'AM';
    let hour = rawHour % 12;
    if (hour === 0) hour = 12;
    return { hour, minute, meridiem };
  }
  return { hour: 9, minute: '00', meridiem: 'AM' };
};

/**
 * Formats { hour, minute, meridiem } to "HH:mm AM/PM"
 */
export const formatTime = ({ hour, minute, meridiem }) =>
  `${String(hour).padStart(2, '0')}:${minute} ${meridiem}`;

/**
 * Parses a range string like "09:00 AM - 02:00 PM", "09:00-14:00", or "09:00 – 14:00" into { opdStartTime, opdEndTime } in HH:mm
 * @param {string} rangeStr
 * @returns {{ opdStartTime: string, opdEndTime: string }}
 */
export const parseTimeRangeTo24H = (rangeStr) => {
  if (!rangeStr) return { opdStartTime: '09:00', opdEndTime: '14:00' };
  const parts = String(rangeStr).split(/\s*[-–—]\s*/);
  if (parts.length >= 2) {
    return {
      opdStartTime: convertTo24Hour(parts[0]) || '09:00',
      opdEndTime: convertTo24Hour(parts[1]) || '14:00',
    };
  }
  return { opdStartTime: '09:00', opdEndTime: '14:00' };
};

/**
 * Converts a time representation to minutes from midnight (0 to 1439)
 */
export const timeToMinutes = (timeVal) => {
  const { hour, minute, meridiem } =
    typeof timeVal === 'object' && timeVal !== null && 'meridiem' in timeVal
      ? timeVal
      : parseTime(timeVal);
  let h = Number(hour);
  const m = Number(minute) || 0;
  const isPM = meridiem === 'PM';
  if (isPM && h < 12) h += 12;
  if (!isPM && h === 12) h = 0;
  return h * 60 + m;
};

/**
 * Converts any time range string into standard "HH:mm AM/PM - HH:mm AM/PM"
 */
export const formatOpdTimings12H = (val) => {
  if (!val) return '09:00 AM - 02:00 PM';
  const parts = String(val).split(/\s*[-–—]\s*/);
  if (parts.length >= 2) {
    const s = parseTime(parts[0]);
    const e = parseTime(parts[1]);
    return `${formatTime(s)} - ${formatTime(e)}`;
  }
  return String(val).trim();
};

/**
 * Validates OPD start and end times:
 * - Ensures both times are provided
 * - Checks that start and end time are not identical
 * - Checks that end time is later than start time (using 24-hr minutes including AM/PM)
 */
export const validateOpdTimings = (rangeStr) => {
  if (!rangeStr || !String(rangeStr).trim()) {
    return 'OPD timings are required';
  }
  const parts = String(rangeStr).split(/\s*[-–—]\s*/);
  if (parts.length < 2 || !parts[0] || !parts[1]) {
    return 'OPD start and end times are required';
  }
  const startObj = parseTime(parts[0]);
  const endObj = parseTime(parts[1]);
  const startMinutes = timeToMinutes(startObj);
  const endMinutes = timeToMinutes(endObj);

  if (startMinutes === endMinutes) {
    return 'OPD start time and end time cannot be the same.';
  }
  if (endMinutes < startMinutes) {
    return 'OPD end time must be later than start time.';
  }
  return null;
};

/**
 * Checks whether a string contains any numeric/digit characters (ASCII or Unicode).
 */
export const hasNumericChars = (value) => /[\d\p{N}]/u.test(String(value ?? ''));

/**
 * Removes all numeric/digit characters from a string.
 */
export const stripDigits = (value) => String(value ?? '').replace(/[\d\p{N}]/gu, '');

/**
 * Validates a human name string:
 * - Rejects numbers/digits
 * - Accepts only letters, spaces, hyphens, and apostrophes
 * - Must contain at least one letter
 */
export const isValidHumanName = (name) => {
  if (!name || typeof name !== 'string') return false;
  const trimmed = name.trim();
  if (!trimmed) return false;
  if (hasNumericChars(trimmed)) return false;
  if (!/\p{L}/u.test(trimmed)) return false;
  return /^[\p{L}\p{M} '-]+$/u.test(trimmed);
};

/**
 * Returns a clear validation message for First Name / Last Name fields, or null when valid.
 * @param {string} value
 * @param {string} label - Field label (e.g. "First name" or "Last name")
 * @param {{ required?: boolean, maxLength?: number }} [options]
 * @returns {string | null}
 */
export const validateHumanName = (value, label, { required = false, maxLength } = {}) => {
  const raw = typeof value === 'string' ? value : '';
  const trimmed = raw.trim();

  if (!trimmed) {
    return required ? `${label} is required` : null;
  }

  if (hasNumericChars(trimmed)) {
    return `${label} cannot contain numbers. Use only letters, spaces, hyphens, and apostrophes.`;
  }

  if (!isValidHumanName(trimmed)) {
    return `${label} must contain only letters, spaces, hyphens, and apostrophes.`;
  }

  if (maxLength && trimmed.length > maxLength) {
    return `${label} cannot exceed ${maxLength} characters`;
  }

  return null;
};

/**
 * Creates onKeyDown, onPaste, and onChange handlers for First Name / Last Name inputs.
 * Prevents numeric characters from being typed or pasted and reports a clear validation message.
 */
export const createNameFieldHandlers = ({
  field,
  label,
  value,
  setValue,
  setBlockedError,
  onClearServerError,
  onDirty,
}) => {
  const numericMsg = `${label} cannot contain numbers. Use only letters, spaces, hyphens, and apostrophes.`;

  const setFieldBlockedError = (msg) => {
    setBlockedError((prev) => (prev[field] === msg ? prev : { ...prev, [field]: msg }));
  };

  const onKeyDown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key && e.key.length === 1 && hasNumericChars(e.key)) {
      e.preventDefault();
      setFieldBlockedError(numericMsg);
    }
  };

  const onPaste = (e) => {
    const pasted = e.clipboardData?.getData('text') ?? '';
    if (!pasted || !hasNumericChars(pasted)) return;

    e.preventDefault();
    const input = e.target;
    const current = String(value ?? '');
    const start = typeof input?.selectionStart === 'number' ? input.selectionStart : current.length;
    const end = typeof input?.selectionEnd === 'number' ? input.selectionEnd : current.length;
    const sanitizedPaste = stripDigits(pasted);
    const maxLen = input?.maxLength > 0 ? input.maxLength : Infinity;
    const nextValue = (current.slice(0, start) + sanitizedPaste + current.slice(end)).slice(0, maxLen);

    if (nextValue !== current) {
      setValue(nextValue);
      onDirty?.();
    }
    setFieldBlockedError(numericMsg);
    onClearServerError?.();
  };

  const onChange = (e) => {
    const raw = e.target.value;
    if (hasNumericChars(raw)) {
      setValue(stripDigits(raw));
      setFieldBlockedError(numericMsg);
    } else {
      setValue(raw);
      setFieldBlockedError('');
    }
    onClearServerError?.();
  };

  return { onKeyDown, onPaste, onChange };
};

/**
 * Validates 10-digit Indian mobile number format (starts with 6-9)
 */
export const validateIndianMobile = (phone) => {
  let digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return 'Phone number is required';
  // If it starts with 91 and has 12 digits (country code + 10 digits)
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  }
  if (digits.length !== 10) return 'Enter a valid 10-digit mobile number';
  if (!/^[6-9]\d{9}$/.test(digits)) return 'Enter a valid Indian mobile number starting with 6, 7, 8, or 9';
  return null;
};

/**
 * Converts a date string or Date object into "YYYY-MM-DD" for HTML date inputs
 */
export const formatDateInput = (val) => {
  if (!val) return '';
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (trimmed.includes('T')) return trimmed.split('T')[0];
    const match = trimmed.match(/^\d{4}-\d{2}-\d{2}/);
    if (match) return match[0];
  }
  const d = new Date(val);
  if (!isNaN(d.getTime())) {
    return d.toISOString().split('T')[0];
  }
  return '';
};

/**
 * Validates doctor employment dates:
 * - Date of Joining is mandatory
 * - If not currently working, relieving date is mandatory
 * - Relieving date cannot be earlier than Date of Joining
 */
export const validateEmploymentDates = ({ dateOfJoining, currentlyWorking, lastWorkingDate }) => {
  const errors = {};
  const cleanDoj = String(dateOfJoining || '').trim();
  const isWorking = Boolean(currentlyWorking);
  const cleanLwd = String(lastWorkingDate || '').trim();

  if (!cleanDoj) {
    errors.dateOfJoining = 'Date of Joining is required';
  }

  if (!isWorking) {
    if (!cleanLwd) {
      errors.lastWorkingDate = 'Last Working Day / Date of Relieving is required';
    } else if (cleanDoj && cleanLwd < cleanDoj) {
      errors.lastWorkingDate = 'Relieving date cannot be earlier than Date of Joining';
    }
  }

  return errors;
};

/**
 * Strict duty status mapping:
 * Backend strictly accepts 'On Duty' | 'Available' | 'In Surgery' | 'Off Duty'
 */
export const mapDutyStatus = (val) => {
  if (!val) return 'On Duty';
  const clean = String(val).trim().toLowerCase();
  if (clean === 'on duty' || clean === 'onduty') return 'On Duty';
  if (clean === 'available') return 'Available';
  if (clean === 'in surgery' || clean === 'insurgery' || clean === 'surgery') return 'In Surgery';
  if (
    clean === 'off duty' ||
    clean === 'offduty' ||
    clean === 'on leave' ||
    clean === 'leave' ||
    clean === 'inactive'
  ) {
    return 'Off Duty';
  }
  return 'On Duty';
};

/**
 * Resolves the primary Doctor identifier (:key) for API requests:
 * Prioritizes DoctorId / doctorId (numeric) or username over synthetic "doc-" IDs.
 */
export const resolveDoctorKey = (doctor, fallbackKey) => {
  if (!doctor && !fallbackKey) return '';
  if (typeof doctor === 'string' || typeof doctor === 'number') {
    const val = String(doctor).trim();
    if (val && !val.startsWith('doc-')) return val;
  }
  const candidate = typeof doctor === 'object' && doctor !== null ? doctor : {};

  // 1. Numeric DoctorId / doctorId
  if (candidate.DoctorId !== undefined && candidate.DoctorId !== null && String(candidate.DoctorId).trim()) {
    const val = String(candidate.DoctorId).trim();
    if (!val.startsWith('doc-')) return val;
  }
  if (candidate.doctorId !== undefined && candidate.doctorId !== null && String(candidate.doctorId).trim()) {
    const val = String(candidate.doctorId).trim();
    if (!val.startsWith('doc-')) return val;
  }

  // 2. Doctor ID in id property if not synthetic
  if (candidate.id !== undefined && candidate.id !== null && String(candidate.id).trim()) {
    const val = String(candidate.id).trim();
    if (!val.startsWith('doc-')) return val;
  }

  // 3. Username
  if (candidate.username && String(candidate.username).trim()) {
    return String(candidate.username).trim();
  }
  if (candidate.Username && String(candidate.Username).trim()) {
    return String(candidate.Username).trim();
  }

  // 4. Fallback key if provided
  if (fallbackKey) {
    return String(fallbackKey).trim();
  }

  return candidate.DoctorId || candidate.doctorId || candidate.id || '';
};

/**
 * Builds the complete, validated payload for PUT /api/v1/doctor-profiles/:key
 * Ensures every single field required by the backend schema is included,
 * preventing stale form states or partial updates.
 */
export const buildDoctorUpdatePayload = (editedForm = {}, existingDoctor = {}) => {
  // First and Last Name
  let firstName = String(editedForm.firstName || '').trim();
  let lastName = editedForm.lastName !== undefined && editedForm.lastName !== null
    ? String(editedForm.lastName).trim()
    : null;

  if (!firstName && editedForm.name) {
    const cleanName = String(editedForm.name).replace(/^Dr\.?\s*/i, '').trim();
    const parts = cleanName.split(' ');
    firstName = parts[0] || '';
    if (lastName === null && parts.length > 1) {
      lastName = parts.slice(1).join(' ');
    }
  }

  if (!firstName) {
    firstName = existingDoctor.firstName || (existingDoctor.name ? String(existingDoctor.name).replace(/^Dr\.?\s*/i, '').split(' ')[0] : 'Doctor');
  }

  // Gender
  const gender = editedForm.gender || existingDoctor.gender || 'Male';

  // Clean phone: 10 digits without +91 or formatting
  const rawPhone = editedForm.phone || existingDoctor.phone || '';
  const cleanPhone = String(rawPhone).replace(/\D/g, '').slice(-10);

  // Email: lowercase and trimmed
  const email = String(editedForm.email || existingDoctor.email || '').trim().toLowerCase();

  // Specialization: string (backend property name: specialization)
  const specialization = String(
    editedForm.specialization ||
    editedForm.specialty ||
    existingDoctor.specialization ||
    existingDoctor.specialty ||
    'General Medicine'
  ).trim();

  // Experience: number (backend property name: yearsOfExperience)
  const rawExp =
    editedForm.yearsOfExperience !== undefined && editedForm.yearsOfExperience !== null
      ? editedForm.yearsOfExperience
      : editedForm.experience !== undefined && editedForm.experience !== null
        ? editedForm.experience
        : existingDoctor.yearsOfExperience !== undefined && existingDoctor.yearsOfExperience !== null
          ? existingDoctor.yearsOfExperience
          : existingDoctor.experience ?? 0;
  const yearsOfExperience = Math.max(0, Math.min(70, Number(rawExp) || 0));

  // Qualification Degree: string (backend property name: qualificationDegree)
  const qualificationDegree = String(
    editedForm.qualificationDegree ||
    editedForm.qualification ||
    existingDoctor.qualificationDegree ||
    existingDoctor.qualification ||
    'MBBS'
  ).trim();

  // Consultation Fee: number >= 0
  const rawFee = editedForm.consultationFee ?? existingDoctor.consultationFee ?? 0;
  const consultationFee = Math.max(0, Number(rawFee) || 0);

  // Available Days: array of day abbreviations
  let availableDays = editedForm.availableDays || editedForm.selectedDays || existingDoctor.availableDays;
  if (typeof availableDays === 'string') {
    availableDays = availableDays.split(',').map((d) => d.trim()).filter(Boolean);
  }
  if (!Array.isArray(availableDays) || availableDays.length === 0) {
    availableDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  }

  // OPD Start and End times in 24-hr HH:mm format
  // Prioritize newly edited OPD times over stale existingDoctor values!
  let opdStartTime = editedForm.opdStartTime ? convertTo24Hour(editedForm.opdStartTime) : '';
  let opdEndTime = editedForm.opdEndTime ? convertTo24Hour(editedForm.opdEndTime) : '';
  if (!opdStartTime || !opdEndTime) {
    const range = editedForm.opdTimings;
    if (range) {
      const parsed = parseTimeRangeTo24H(range);
      opdStartTime = opdStartTime || parsed.opdStartTime;
      opdEndTime = opdEndTime || parsed.opdEndTime;
    }
  }
  if (!opdStartTime) {
    opdStartTime = existingDoctor.opdStartTime
      ? convertTo24Hour(existingDoctor.opdStartTime)
      : (existingDoctor.opdTimings ? parseTimeRangeTo24H(existingDoctor.opdTimings).opdStartTime : '09:00');
  }
  if (!opdEndTime) {
    opdEndTime = existingDoctor.opdEndTime
      ? convertTo24Hour(existingDoctor.opdEndTime)
      : (existingDoctor.opdTimings ? parseTimeRangeTo24H(existingDoctor.opdTimings).opdEndTime : '14:00');
  }

  // OPD Cabin: string or null
  const opdCabin = editedForm.opdCabin !== undefined
    ? (editedForm.opdCabin ? String(editedForm.opdCabin).trim() : null)
    : editedForm.roomNumber !== undefined
      ? (editedForm.roomNumber ? String(editedForm.roomNumber).trim() : null)
      : (existingDoctor.opdCabin || existingDoctor.roomNumber || null);

  // Duty Status: strictly 'On Duty' | 'Available' | 'In Surgery' | 'Off Duty'
  const dutyStatus = mapDutyStatus(
    editedForm.dutyStatus || editedForm.status || existingDoctor.dutyStatus || existingDoctor.status
  );

  // Registration Number: string or null
  const registrationNumber = editedForm.registrationNumber !== undefined
    ? (editedForm.registrationNumber ? String(editedForm.registrationNumber).trim() : null)
    : editedForm.licenseNumber !== undefined
      ? (editedForm.licenseNumber ? String(editedForm.licenseNumber).trim() : null)
      : (existingDoctor.registrationNumber || existingDoctor.licenseNumber || null);

  // Doctor Code: from existing doctor record or null
  const doctorCode = existingDoctor.doctorCode || editedForm.doctorCode || null;

  // Employment Details
  const rawDoj =
    editedForm.dateOfJoining ||
    editedForm.joiningDate ||
    existingDoctor.dateOfJoining ||
    existingDoctor.joiningDate ||
    null;
  const dateOfJoining = rawDoj ? formatDateInput(rawDoj) : null;

  const currentlyWorking =
    editedForm.currentlyWorking !== undefined
      ? Boolean(editedForm.currentlyWorking)
      : existingDoctor.currentlyWorking !== undefined
        ? Boolean(existingDoctor.currentlyWorking)
        : true;

  const rawLwd = currentlyWorking
    ? null
    : (
      editedForm.lastWorkingDate ||
      editedForm.relievingDate ||
      existingDoctor.lastWorkingDate ||
      existingDoctor.relievingDate ||
      null
    );
  const lastWorkingDate = rawLwd ? formatDateInput(rawLwd) : null;

  return {
    firstName: firstName || 'Doctor',
    lastName: lastName && lastName.length > 0 ? lastName : null,
    gender,
    phone: cleanPhone,
    email,
    specialization,
    departmentId: editedForm.departmentId ?? existingDoctor.departmentId ?? null,
    yearsOfExperience,
    qualificationDegree,
    consultationFee,
    availableDays,
    opdStartTime,
    opdEndTime,
    opdCabin,
    dutyStatus,
    registrationNumber,
    doctorCode,
    dateOfJoining, // required by PUT /doctor-profiles/:key
    currentlyWorking,
    lastWorkingDate,
  };
};

/**
 * Normalizes doctor values to ignore insignificant differences such as
 * leading/trailing whitespace, casing where appropriate, and formatting variations.
 */
export const normalizeDoctorValues = (data = {}) => {
  const cleanPhone = String(data.phone || '')
    .replace('+91', '')
    .replace(/\D/g, '')
    .slice(-10);

  // Normalize OPD timings to standard "HH:mm AM/PM - HH:mm AM/PM"
  let normTimings = '';
  if (data.opdTimings) {
    const parts = String(data.opdTimings).split(/\s*[-–—]\s*/);
    if (parts.length >= 2) {
      const s = parseTime(parts[0]);
      const e = parseTime(parts[1]);
      normTimings = `${formatTime(s)} - ${formatTime(e)}`;
    } else {
      normTimings = String(data.opdTimings).trim();
    }
  } else if (data.opdStartTime && data.opdEndTime) {
    const s = parseTime(data.opdStartTime);
    const e = parseTime(data.opdEndTime);
    normTimings = `${formatTime(s)} - ${formatTime(e)}`;
  } else if (data.ShiftTime || data.shiftTime) {
    normTimings = formatOpdTimings12H(data.ShiftTime || data.shiftTime);
  }

  // Normalize days: sort alphabetically so selection order doesn't cause false positives
  let normDays = '';
  const rawDays = data.selectedDays ?? data.availableDays ?? data.AvailableDays;
  if (Array.isArray(rawDays)) {
    normDays = [...rawDays].map((s) => String(s || '').trim()).filter(Boolean).sort().join(',');
  } else if (typeof rawDays === 'string') {
    normDays = rawDays.split(',').map((s) => s.trim()).filter(Boolean).sort().join(',');
  }

  const { opdStartTime: normStartTime, opdEndTime: normEndTime } = parseTimeRangeTo24H(normTimings);

  const currentlyWorking =
    data.currentlyWorking !== undefined && data.currentlyWorking !== null
      ? Boolean(data.currentlyWorking)
      : data.isCurrentlyWorking !== undefined && data.isCurrentlyWorking !== null
        ? Boolean(data.isCurrentlyWorking)
        : !(data.lastWorkingDate || data.relievingDate || data.dateOfRelieving);

  const lastWorkingDate = currentlyWorking
    ? ''
    : formatDateInput(data.lastWorkingDate || data.relievingDate || data.dateOfRelieving || '');

  const specialty = String(data.departmentName || data.specialty || data.specialization || '').trim();
  const rawExp = data.experience ?? data.yearsOfExperience ?? 0;
  const experience = Number(rawExp) || 0;
  const qualification = String(data.qualification || data.qualificationDegree || '').trim();
  const roomNumber = String(data.roomNumber || data.opdCabin || '').trim();
  const licenseNumber = String(data.licenseNumber || data.registrationNumber || '').trim();
  const status = mapDutyStatus(data.status || data.dutyStatus);
  const rawSlot = data.slotMinutes ?? data.SlotMinutes ?? data.slotDuration;
  const parsedSlot = Number(rawSlot);
  const slotMinutes =
    rawSlot !== undefined && rawSlot !== null && rawSlot !== '' && Number.isFinite(parsedSlot)
      ? Math.round(parsedSlot)
      : 15;

  return {
    firstName: String(data.firstName || '').trim(),
    lastName: String(data.lastName || '').trim(),
    gender: String(data.gender || '').trim(),
    specialty,
    experience,
    qualification,
    phone: cleanPhone,
    email: String(data.email || '').trim().toLowerCase(),
    consultationFee: Number(data.consultationFee ?? 0),
    roomNumber,
    licenseNumber,
    status,
    selectedDays: normDays,
    opdTimings: normTimings,
    opdStartTime: normStartTime,
    opdEndTime: normEndTime,
    slotMinutes,
    dateOfJoining: formatDateInput(data.dateOfJoining || data.joiningDate || data.joinedDate || ''),
    currentlyWorking,
    lastWorkingDate,
  };
};
