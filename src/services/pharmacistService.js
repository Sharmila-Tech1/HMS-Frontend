import axiosInstance from '../axios/axios.js';
import {
  parseStructuredApiError,
  PHARMACIST_FORM_FIELD_ALIASES,
} from '../portals/superadmin/utils/apiErrorParser.js';

/**
 * Service for CareSphere HIMS Pharmacist APIs
 * Base URL: configured globally in src/axios/axios.js (via VITE_API_BASE_URL)
 *
 * Implements:
 * 1. POST   /pharmacist-auth/register  (Super Admin: creates login account and profile in one call)
 * 2. POST   /pharmacist-auth/login     (Public: login -> returns { data: { token, user } })
 * 3. GET    /pharmacist-profile        (Pharmacist token: fetch own profile)
 * 4. PUT    /pharmacist-profile        (Pharmacist token: update own profile { firstName, lastName, phone, email })
 * 5. GET    /superadmin/pharmacists    (Super Admin: list all pharmacists)
 * 6. GET    /superadmin/pharmacists/:id (Super Admin: get one pharmacist by PharmacistId)
 * 7. PUT    /superadmin/pharmacists/:id (Super Admin: update name, phone, email by PharmacistId)
 * 8. PUT    /superadmin/pharmacists    (Super Admin: update name, phone, shifts using userId in body)
 *
 * NOTE: POST /superadmin/pharmacists has been REMOVED per specification.
 *
 * IMPORTANT ID CONVENTIONS:
 * - PharmacistId: Clinical database identifier for pharmacist profile
 * - UserId: Login account user identifier
 * NEVER confuse or substitute PharmacistId for UserId!
 */

/**
 * Helper to extract standardized API errors and field validation maps
 * Backend sends 422 validation errors with: errors: [{ field, message }]
 */
export const extractPharmacistApiError = (error, defaultMsg = 'An unexpected error occurred.') => {
  const status = error?.response?.status;
  const data = error?.response?.data;
  const parsed = parseStructuredApiError(error, defaultMsg, {
    aliasMap: PHARMACIST_FORM_FIELD_ALIASES,
  });
  const fieldErrors = { ...parsed.fieldErrors };
  let message = parsed.message || data?.message || data?.Message || error?.message || defaultMsg;

  if (!status) {
    if (error?.message === 'Network Error' || error?.code === 'ERR_NETWORK') {
      const backendOrigin = (axiosInstance.defaults.baseURL || '').replace(/\/api\/v1\/?$/, '');
      message = backendOrigin
        ? `Network Error: Unable to reach backend server at ${backendOrigin}. Verify the backend server is running and reachable.`
        : 'Network Error: Unable to reach backend server. Verify the backend server is running and reachable.';
    } else {
      message = error?.message || defaultMsg;
    }
  } else if (status === 401) {
    message = data?.message || 'Authentication required (HTTP 401). Please log in with authorized credentials.';
  } else if (status === 403) {
    message = data?.message || 'Access forbidden (HTTP 403): Insufficient permissions or inactive account.';
  } else if (status === 404) {
    message = data?.message || 'Pharmacist account or profile not found (HTTP 404).';
  } else if (status === 409) {
    const serverConflictMsg = data?.message || data?.Message;
    message = serverConflictMsg || 'Conflict (HTTP 409): A user with these details already exists.';
    const lower = (serverConflictMsg || '').toLowerCase();
    if (lower.includes('username') && !fieldErrors.username) {
      fieldErrors.username = serverConflictMsg || 'This username is already taken.';
    } else if (lower.includes('email') && !fieldErrors.email) {
      fieldErrors.email = serverConflictMsg || 'This email address is already registered.';
    } else if ((lower.includes('phone') || lower.includes('mobile')) && !fieldErrors.phone) {
      fieldErrors.phone = serverConflictMsg || 'This phone number is already registered.';
    }
  } else if (status === 400 || status === 422) {
    const details = Object.values(fieldErrors).filter(Boolean);
    message = details.length > 0
      ? details.join('; ')
      : (parsed.message || data?.message || 'Validation failed (HTTP 422). Please correct the highlighted form errors.');
  } else if (status === 423) {
    message = data?.message || 'This pharmacist account is currently locked (HTTP 423).';
  } else if (status >= 500) {
    message = data?.message || 'Internal server error (HTTP 500). Please try again later.';
  }

  return {
    status,
    message,
    fieldErrors,
    raw: data,
  };
};

/**
 * Validates that shift times follow HH:mm 24-hour format and that end time > start time
 */
export const validateShiftTimes = (startTime, endTime) => {
  const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;
  if (!timeRegex.test(startTime)) {
    return { valid: false, error: 'Start time must be in HH:mm 24-hour format (e.g., 09:00)' };
  }
  if (!timeRegex.test(endTime)) {
    return { valid: false, error: 'End time must be in HH:mm 24-hour format (e.g., 17:00)' };
  }

  const [startH, startM] = startTime.split(':').map(Number);
  const [endH, endM] = endTime.split(':').map(Number);
  const startTotalMinutes = startH * 60 + startM;
  const endTotalMinutes = endH * 60 + endM;

  if (endTotalMinutes <= startTotalMinutes) {
    return { valid: false, error: 'Shift end time must be later than start time.' };
  }

  return { valid: true };
};

export const pharmacistService = {
  /**
   * 1. Register a pharmacist (Super Admin)
   * Single call: creates login account + pharmacist profile in one request
   * POST /pharmacist-auth/register
   * Auth: SuperAdmin token
   *
   * Documented fields:
   * - firstName (text, max 75, required)
   * - lastName (text, max 75, optional)
   * - phone (text, max 20, required)
   * - email (valid email, max 150, required)
   * - shiftStartTime (HH:mm 24-hour, required)
   * - shiftEndTime (HH:mm 24-hour, after start, required)
   * - username (text, 3-50, required)
   * - password (text, 6-128, required)
   *
   * Returns: 201 with PharmacistId, UserId, Username, Email, Message.
   */
  registerPharmacist: async ({
    firstName,
    lastName,
    phone,
    email,
    shiftStartTime,
    shiftEndTime,
    username,
    password,
  }) => {
    // Validate shift times before dispatch
    const timeCheck = validateShiftTimes(shiftStartTime, shiftEndTime);
    if (!timeCheck.valid) {
      const err = new Error(timeCheck.error);
      err.fieldErrors = { shiftEndTime: timeCheck.error };
      err.status = 422;
      throw err;
    }

    const cleanPhone = String(phone || '').replace(/^\+91\s*/, '').trim();

    const payload = {
      firstName: String(firstName || '').trim(),
      lastName: lastName ? String(lastName).trim() : null,
      phone: cleanPhone,
      email: String(email || '').trim(),
      shiftStartTime: String(shiftStartTime || '09:00').trim(),
      shiftEndTime: String(shiftEndTime || '17:00').trim(),
      username: String(username || '').trim(),
      password,
    };

    const response = await axiosInstance.post('/pharmacist-auth/register', payload);
    const data = response.data;
    const innerData = data?.data || data;

    // Capture PharmacistId and UserId (distinct)
    const pharmacistId =
      innerData?.PharmacistId ??
      innerData?.pharmacistId ??
      data?.PharmacistId ??
      data?.pharmacistId ??
      null;

    const userId =
      innerData?.UserId ??
      innerData?.userId ??
      data?.UserId ??
      data?.userId ??
      null;

    return {
      pharmacistId: pharmacistId ? String(pharmacistId) : null,
      userId: userId ? String(userId) : null,
      username: innerData?.Username || innerData?.username || payload.username,
      email: innerData?.Email || innerData?.email || payload.email,
      message: data?.message || innerData?.Message || 'Pharmacist registered successfully.',
      raw: data,
    };
  },

  /**
   * 2. Pharmacist login
   * POST /pharmacist-auth/login
   * Auth: none
   * Body: { usernameOrEmail, password }
   * Returns: data: { token, user }
   */
  loginPharmacist: async ({ usernameOrEmail, password }) => {
    const response = await axiosInstance.post(
      '/pharmacist-auth/login',
      {
        usernameOrEmail: String(usernameOrEmail).trim(),
        password,
      },
      { skipAuth: true }
    );
    return response.data;
  },

  /**
   * 3. Pharmacist view own profile
   * GET /pharmacist-profile
   * Auth: Pharmacist token
   * Returns: PharmacistId, UserId, FirstName, LastName, Phone, Email, ShiftStartTime, ShiftEndTime (times as HH:mm)
   */
  getMyProfile: async () => {
    const response = await axiosInstance.get('/pharmacist-profile');
    const data = response.data;
    const profile = data?.data || data;
    return {
      profile,
      message: data?.message || 'Profile loaded.',
      raw: data,
    };
  },

  /**
   * 4. Pharmacist update own profile
   * PUT /pharmacist-profile
   * Auth: Pharmacist token
   * Body: { firstName, lastName, phone, email }
   * Rules: Required: firstName, phone, email. lastName optional. Send all four: a field left out is saved as empty.
   * Shift times cannot be changed here (assigned by Super Admin).
   */
  updateMyProfile: async ({ firstName, lastName, phone, email }) => {
    const cleanPhone = String(phone || '').replace(/^\+91\s*/, '').trim();
    const payload = {
      firstName: String(firstName || '').trim(),
      lastName: lastName ? String(lastName).trim() : '',
      phone: cleanPhone,
      email: String(email || '').trim(),
    };

    const response = await axiosInstance.put('/pharmacist-profile', payload);
    return response.data;
  },

  /**
   * 5. Super Admin: List all pharmacists
   * GET /superadmin/pharmacists
   * Auth: SuperAdmin token
   * Returns: Array of pharmacists with PharmacistId, UserId, name, phone, email, ShiftStartTime, ShiftEndTime
   */
  getPharmacists: async (options = {}, axiosConfig = {}) => {
    const { search = '', page = 1, pageSize = 10, forceRefresh, ...filters } = options;
    const queryParams = new URLSearchParams();
    const p = Math.max(1, Number(page) || 1);
    const ps = Math.min(100, Math.max(1, Number(pageSize) || 10));
    queryParams.set('page', String(p));
    queryParams.set('pageSize', String(ps));

    if (search && String(search).trim()) {
      queryParams.set('search', String(search).trim());
    }

    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== null && value !== '' && value !== 'All') {
        queryParams.set(key, String(value).trim());
      }
    }

    const requestConfig = forceRefresh ? { forceRefresh: true, ...axiosConfig } : axiosConfig;
    const response = await axiosInstance.get(`/superadmin/pharmacists?${queryParams.toString()}`, requestConfig);
    const data = response.data;
    const rawList = Array.isArray(data?.data) ? data.data : (Array.isArray(data) ? data : []);

    const meta = data?.meta || {
      total: rawList.length,
      page: p,
      pageSize: ps,
      totalPages: Math.max(1, Math.ceil(rawList.length / ps)),
      overallTotal: rawList.length,
    };

    return {
      pharmacists: rawList,
      meta,
      message: data?.message || `${rawList.length} pharmacist(s) found.`,
      raw: data,
    };
  },

  /**
   * 6. Super Admin: View one pharmacist
   * GET /superadmin/pharmacists/:id
   * Auth: SuperAdmin token
   * :id = PharmacistId (e.g. 4)
   */
  getPharmacistById: async (pharmacistId) => {
    if (!pharmacistId) {
      throw new Error('PharmacistId is required to fetch pharmacist details.');
    }
    const response = await axiosInstance.get(`/superadmin/pharmacists/${encodeURIComponent(pharmacistId)}`);
    const data = response.data;
    const pharmacist = data?.data || data;
    return {
      pharmacist,
      message: data?.message,
      raw: data,
    };
  },

  /**
   * 7. Super Admin: Update name, phone, email by PharmacistId
   * PUT /superadmin/pharmacists/:id
   * Auth: SuperAdmin token
   * :id = PharmacistId
   * Body: { firstName, lastName, phone, email }
   * Rules: :id = PharmacistId. Required: firstName, phone. lastName and email optional.
   */
  updatePharmacistByPharmacistId: async (pharmacistId, { firstName, lastName, phone, email }) => {
    if (!pharmacistId) {
      throw new Error('PharmacistId is required in URL to update pharmacist.');
    }
    const cleanPhone = String(phone || '').replace(/^\+91\s*/, '').trim();
    const payload = {
      firstName: String(firstName || '').trim(),
      lastName: lastName !== undefined && lastName !== null ? String(lastName).trim() : null,
      phone: cleanPhone,
      email: email ? String(email).trim() : null,
    };

    const response = await axiosInstance.put(
      `/superadmin/pharmacists/${encodeURIComponent(pharmacistId)}`,
      payload
    );
    return response.data;
  },

  /**
   * 8. Super Admin: Update name, phone, shift times
   * PUT /superadmin/pharmacists
   * Auth: SuperAdmin token
   * Body: { userId, firstName, lastName, phone, shiftStartTime, shiftEndTime }
   * Rules: No id in URL. userId in body is the pharmacist's UserId, not the PharmacistId.
   * All fields required except lastName.
   */
  updatePharmacistProfileByUserId: async ({
    userId,
    firstName,
    lastName,
    phone,
    shiftStartTime,
    shiftEndTime,
  }) => {
    const numUserId = Number(userId);
    if (!Number.isFinite(numUserId) || numUserId <= 0) {
      throw new Error(`Invalid userId (${userId}). Shift times update requires pharmacist's UserId in the request body.`);
    }

    const timeCheck = validateShiftTimes(shiftStartTime, shiftEndTime);
    if (!timeCheck.valid) {
      const err = new Error(timeCheck.error);
      err.fieldErrors = { shiftEndTime: timeCheck.error };
      err.status = 422;
      throw err;
    }

    const cleanPhone = String(phone || '').replace(/^\+91\s*/, '').trim();
    const payload = {
      userId: numUserId,
      firstName: String(firstName || '').trim(),
      lastName: lastName !== undefined && lastName !== null ? String(lastName).trim() : null,
      phone: cleanPhone,
      shiftStartTime: String(shiftStartTime).trim(),
      shiftEndTime: String(shiftEndTime).trim(),
    };

    const response = await axiosInstance.put('/superadmin/pharmacists', payload);
    return response.data;
  },
};

export default pharmacistService;
