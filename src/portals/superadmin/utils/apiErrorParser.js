/**
 * Shared API error extraction & field normalization utilities for Super Admin forms.
 * Handles varied backend validation envelopes without throwing or hiding detailed causes.
 */

export const PATIENT_FORM_FIELD_ALIASES = {
  fullname: 'firstName',
  firstname: 'firstName',
  lastname: 'lastName',
  gender: 'gender',
  dateofbirth: 'dob',
  dob: 'dob',
  phone: 'phone',
  mobilenumber: 'phone',
  email: 'email',
  address: 'address',
  relativename: 'relativeName',
  relativerelationship: 'relationship',
  relativerelation: 'relationship',
  relationship: 'relationship',
  relativephone: 'relativePhone',
  bloodgroup: 'bloodGroup',
  department: 'department',
  doctorid: 'assignedDoctorId',
  assigneddoctorid: 'assignedDoctorId',
  admissiontype: 'admissionType',
  chiefcomplaint: 'chiefComplaint',
  allergies: 'allergies',
  username: 'username',
  password: 'password',
  confirmpassword: 'confirmPassword',
};

export const PHARMACIST_FORM_FIELD_ALIASES = {
  firstname: 'firstName',
  lastname: 'lastName',
  phone: 'phone',
  mobilenumber: 'phone',
  email: 'email',
  shiftstarttime: 'shiftStartTime',
  shiftendtime: 'shiftEndTime',
  username: 'username',
  password: 'password',
  confirmpassword: 'confirmPassword',
};

const GENERIC_VALIDATION_MESSAGES = new Set([
  'validation failed',
  'validation failed.',
  'validation error',
  'validation error.',
  'validation error. please verify the form.',
  'validation failed (http 422). please correct the highlighted form errors.',
  'one or more validation errors occurred.',
  'bad request',
  'request failed with status code 400',
  'request failed with status code 422',
]);

const normalizeErrorText = (value) => {
  if (Array.isArray(value)) {
    return value.map((item) => normalizeErrorText(item)).filter(Boolean).join(', ');
  }
  if (value && typeof value === 'object') {
    return String(value.message || value.msg || value.error || '').trim();
  }
  return value == null ? '' : String(value).trim();
};

const lowerFirst = (key) => {
  const s = String(key || '').trim();
  if (!s) return '';
  return s.charAt(0).toLowerCase() + s.slice(1);
};

/**
 * Maps backend field keys onto UI control `name` keys using an alias dictionary.
 * Preserves unknown keys in camelCase so unmapped field errors still summarize cleanly.
 *
 * @param {Object<string, string>} fieldErrors
 * @param {Object<string, string>} [aliasMap]
 * @returns {Object<string, string>}
 */
export function mapBackendErrorFields(fieldErrors = {}, aliasMap = {}) {
  const mapped = {};
  if (!fieldErrors || typeof fieldErrors !== 'object') return mapped;

  for (const [rawKey, rawMsg] of Object.entries(fieldErrors)) {
    const msg = normalizeErrorText(rawMsg);
    if (!msg) continue;
    const cleanKey = String(rawKey || '').trim().replace(/^body\./i, '');
    const lookupKey = cleanKey.toLowerCase().replace(/[^a-z0-9]/g, '');
    const targetKey = aliasMap[lookupKey] || lowerFirst(cleanKey) || 'general';
    if (!mapped[targetKey]) {
      mapped[targetKey] = msg;
    } else if (!mapped[targetKey].includes(msg)) {
      mapped[targetKey] = `${mapped[targetKey]}; ${msg}`;
    }
  }

  return mapped;
}

/**
 * Extracts normalized `{ status, message, fieldErrors, raw }` from Axios / backend errors.
 *
 * @param {any} error
 * @param {string} fallbackMessage
 * @param {{ aliasMap?: Object<string, string> }} [options]
 * @returns {{ status: number|undefined, message: string, fieldErrors: Object<string, string>, raw: any }}
 */
export function parseStructuredApiError(error, fallbackMessage = 'An unexpected error occurred.', options = {}) {
  const { aliasMap } = options;
  const status = error?.status ?? error?.response?.status;
  const data = error?.response?.data;
  const rawFieldErrors = {};
  const extraMessages = [];

  const recordFieldError = (fieldKey, msgVal) => {
    const msg = normalizeErrorText(msgVal);
    if (!msg) return;
    if (fieldKey) {
      const k = String(fieldKey).trim();
      if (!rawFieldErrors[k]) rawFieldErrors[k] = msg;
    } else {
      extraMessages.push(msg);
    }
  };

  const rawErrors = data?.errors ?? data?.Errors;
  if (Array.isArray(rawErrors)) {
    rawErrors.forEach((item) => {
      if (typeof item === 'string') {
        extraMessages.push(item.trim());
        return;
      }
      if (!item || typeof item !== 'object') return;
      const locKey = Array.isArray(item.loc) ? item.loc[item.loc.length - 1] : item.loc;
      const key = item.field || item.Field || item.path || item.param || item.name || locKey || '';
      recordFieldError(key, item.message || item.Message || item.msg || item.error);
    });
  } else if (rawErrors && typeof rawErrors === 'object') {
    Object.entries(rawErrors).forEach(([key, val]) => recordFieldError(key, val));
  }

  if (data?.fieldErrors && typeof data.fieldErrors === 'object') {
    Object.entries(data.fieldErrors).forEach(([key, val]) => recordFieldError(key, val));
  }

  if (Array.isArray(data?.detail)) {
    data.detail.forEach((item) => {
      const locKey = Array.isArray(item?.loc) ? item.loc[item.loc.length - 1] : item?.loc;
      recordFieldError(locKey || '', item?.msg || item?.message || item);
    });
  } else if (typeof data?.detail === 'string' && data.detail.trim()) {
    extraMessages.push(data.detail.trim());
  }

  if (error?.fieldErrors && typeof error.fieldErrors === 'object') {
    Object.entries(error.fieldErrors).forEach(([key, val]) => recordFieldError(key, val));
  }

  const fieldErrors = aliasMap ? mapBackendErrorFields(rawFieldErrors, aliasMap) : { ...rawFieldErrors };
  const serverBaseMessage = normalizeErrorText(data?.message || data?.Message || data?.error || error?.message || '');
  const baseMessage = serverBaseMessage || fallbackMessage;

  const detailMessages = [
    ...Object.values(fieldErrors),
    ...extraMessages,
  ].filter(Boolean);

  const uniqueDetails = [...new Set(detailMessages)];
  const isGenericBase = GENERIC_VALIDATION_MESSAGES.has(baseMessage.toLowerCase());

  let finalMessage = baseMessage;
  if (uniqueDetails.length > 0) {
    const joinedDetails = uniqueDetails.join('; ');
    if (isGenericBase || status === 400 || status === 422) {
      finalMessage = baseMessage && !isGenericBase && !joinedDetails.toLowerCase().includes(baseMessage.toLowerCase())
        ? `${baseMessage}: ${joinedDetails}`
        : joinedDetails;
    }
  }

  return {
    status,
    message: finalMessage || fallbackMessage,
    fieldErrors,
    raw: data,
  };
}
