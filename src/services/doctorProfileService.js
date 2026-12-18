import axiosInstance from '../axios/axios.js';
import {
  mapDutyStatus,
  resolveDoctorProfileImage,
} from '../portals/superadmin/utils/doctorFormValidation.js';
import { MAX_UPLOADED_IMAGE_BYTES } from '../utils/profileImageCompression.js';

/**
 * Backend Doctor Profile Picture Support Status:
 * Supported via dedicated endpoint PUT /api/v1/doctor-profiles/:key/photo
 * using multipart/form-data with field name `photo` (max 2 MB), returning `ProfileImageUrl`.
 * Doctor registration (POST /doctor-auth/register) and profile edit (PUT /doctor-profiles/:key)
 * remain application/json requests.
 */
export const DOCTOR_PROFILE_IMAGE_API_SUPPORTED = true;
export const DOCTOR_PROFILE_IMAGE_FIELD = 'photo';

/**
 * Extracts raw un-normalized ProfileImageUrl string from a photo or doctor API response.
 */
const extractRawProfileImageUrl = (innerData, resData) => {
  const candidates = [
    innerData?.ProfileImageUrl,
    innerData?.profileImageUrl,
    innerData?.profile_image_url,
    resData?.ProfileImageUrl,
    resData?.profileImageUrl,
    resData?.profile_image_url,
    innerData?.ProfilePictureUrl,
    innerData?.profilePictureUrl,
    innerData?.photoUrl,
    resData?.ProfilePictureUrl,
    resData?.profilePictureUrl,
  ];
  for (const val of candidates) {
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (trimmed && trimmed !== 'null' && trimmed !== 'undefined') {
        return trimmed;
      }
    }
  }
  return null;
};

/**
 * Doctor Profile API Service
 * Integrates all documented endpoints from CareSphere HIMS: Doctor APIs:
 * Base URL: configured globally in src/axios/axios.js (via VITE_API_BASE_URL)
 *
 * Documented Endpoints:
 * 1. POST   /doctor-auth/register  (Super Admin creates doctor account and profile in one request)
 * 2. POST   /doctor-auth/login     (Doctor login using { usernameOrEmail, password })
 * 3. GET    /doctor-profile        (Fetch the authenticated doctor's own profile)
 * 4. PUT    /doctor-profile        (Update the authenticated doctor's complete profile)
 * 5. GET    /doctor-profiles       (Super Admin lists all doctors)
 * 6. GET    /doctor-profiles/:key  (Super Admin retrieves one doctor by DoctorId or username)
 * 7. PUT    /doctor-profiles/:key  (Super Admin updates a doctor's profile)
 * 8. DELETE /doctor-profiles/:key  (Super Admin deletes a doctor)
 *
 * NOTE: POST /doctor-profiles is REMOVED per documentation. Registration creates account and profile in one call.
 *
 * ID CONVENTIONS:
 * - DoctorId: Distinct clinical database identifier (used for availability slots, appointments, etc.)
 * - UserId: User account login identifier
 * NEVER substitute UserId for DoctorId or invent IDs!
 */

/**
 * Converts any time string (e.g. "09:00 AM", "2:00 PM", "14:00", "09:00") into HH:mm 24-hour format
 * @param {string} timeStr
 * @returns {string} HH:mm
 */
export const KNOWN_DEPARTMENTS = [
  { id: 1, name: 'Cardiology' },
  { id: 2, name: 'Neurology' },
  { id: 3, name: 'Orthopedics' },
  { id: 4, name: 'Dermatology' },
  { id: 5, name: 'Pediatrics' },
  { id: 6, name: 'Gynecology' },
  { id: 7, name: 'General Medicine' },
  { id: 8, name: 'ENT' },
  { id: 9, name: 'Oncology' },
  { id: 10, name: 'Emergency Medicine' },
];

export const DEPARTMENT_NAME_TO_ID = {
  'cardiology': 1,
  'neurology': 2,
  'orthopedics': 3,
  'dermatology': 4,
  'pediatrics': 5,
  'gynecology': 6,
  'general medicine': 7,
  'general internal medicine': 7,
  'internal medicine': 7,
  'medicine': 7,
  'ent': 8,
  'oncology': 9,
  'medical oncology': 9,
  'emergency medicine': 10,
  'trauma & emergency medicine': 10,
  'emergency': 10,
};

export const DEPARTMENT_ID_TO_NAME = {
  1: 'Cardiology',
  2: 'Neurology',
  3: 'Orthopedics',
  4: 'Dermatology',
  5: 'Pediatrics',
  6: 'Gynecology',
  7: 'General Medicine',
  8: 'ENT',
  9: 'Oncology',
  10: 'Emergency Medicine',
};

export const resolveDepartmentId = (departmentOrSpecialty, fallbackId = 7) => {
  if (!departmentOrSpecialty) return fallbackId;
  const num = Number(departmentOrSpecialty);
  if (!isNaN(num) && num > 0) return num;
  const clean = String(departmentOrSpecialty).trim().toLowerCase();
  if (DEPARTMENT_NAME_TO_ID[clean]) return DEPARTMENT_NAME_TO_ID[clean];
  const found = Object.entries(DEPARTMENT_NAME_TO_ID).find(([key]) => clean === key || clean.includes(key) || key.includes(clean));
  return found ? found[1] : fallbackId;
};

export const convertTo24Hour = (timeStr) => {
  if (!timeStr) return '';
  const trimmed = String(timeStr).trim();
  // If already in 24-hour HH:mm format
  if (/^([01]\d|2[0-3]):[0-5]\d$/.test(trimmed)) {
    return trimmed;
  }
  const match = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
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
 * Extracts error details and field validation mappings (HTTP 422: errors: [{ field, message }])
 */
export const extractDoctorApiError = (error, defaultMsg = 'An unexpected error occurred.') => {
  const status = error?.response?.status;
  const data = error?.response?.data;
  let message = data?.message || data?.Message || error?.message || defaultMsg;

  const fieldErrors = {};
  if (Array.isArray(data?.errors)) {
    data.errors.forEach((err) => {
      if (err?.field) {
        fieldErrors[err.field] = err.message;
      }
    });
  }

  if (!status) {
    if (error?.message === 'Network Error' || error?.code === 'ERR_NETWORK') {
      message =
        'Network Error: Unable to reach backend server';
    } else {
      message = error?.message || defaultMsg;
    }
  } else if (status === 400) {
    message = data?.message || data?.Message || 'Bad request (HTTP 400). Please verify the submitted inputs.';
  } else if (status === 401) {
    message = data?.message || data?.Message || 'Authentication session missing or expired (HTTP 401). Please log in again.';
  } else if (status === 403) {
    message = data?.message || data?.Message || 'Access denied (HTTP 403): Wrong role or insufficient permissions for this route.';
  } else if (status === 404) {
    message = data?.message || data?.Message || 'Doctor not found or route does not exist (HTTP 404). Check ID and base URL (/api/v1).';
  } else if (status === 409) {
    message = data?.message || data?.Message || 'A doctor with this username, email, or phone number already exists (HTTP 409 Conflict).';
  } else if (status === 413) {
    message = data?.message || data?.Message || 'Uploaded file is too large (HTTP 413). Maximum allowed size is 2 MB.';
  } else if (status === 422) {
    const errorDetails = Object.values(fieldErrors).join(', ');
    message = errorDetails ? `Validation failed (HTTP 422): ${errorDetails}` : (data?.message || data?.Message || 'Validation failed (HTTP 422). Please correct highlighted form fields.');
  } else if (status === 423) {
    message = data?.message || data?.Message || 'This doctor account is locked (HTTP 423). Please contact the administrator.';
  } else if (status >= 500) {
    message = 'Internal server error (HTTP 500). Please try again later.';
  }

  return { status, message, fieldErrors, raw: data };
};

/**
 * Extracts tailored user-facing errors for PUT /api/v1/doctor-profiles/:key/photo
 * handling 400, 401, 403, 404, 413, and 5xx cleanly.
 */
export const extractDoctorPhotoError = (error) => {
  const base = extractDoctorApiError(error, 'Failed to upload doctor profile picture.');
  const status = base.status;
  const serverMsg = error?.response?.data?.message || error?.response?.data?.Message;

  if (status === 400) {
    return {
      ...base,
      message: serverMsg || 'Invalid or missing image file (HTTP 400). Upload a valid JPG, JPEG, PNG, or WEBP image up to 2 MB.',
    };
  }
  if (status === 401) {
    return {
      ...base,
      message: serverMsg || 'Missing or expired authentication token (HTTP 401). Please log in again.',
    };
  }
  if (status === 403) {
    return {
      ...base,
      message: serverMsg || 'Insufficient permission (HTTP 403): You are not authorized to upload a photo for this doctor profile.',
    };
  }
  if (status === 404) {
    return {
      ...base,
      message: serverMsg || 'Doctor not found (HTTP 404). Please verify the doctor profile exists.',
    };
  }
  if (status === 413) {
    return {
      ...base,
      message: serverMsg || 'Image exceeds the 2 MB maximum upload limit (HTTP 413).',
    };
  }

  return base;
};

export const doctorProfileService = {
  /**
   * 1. Register a doctor (Super Admin)
   * Single call: creates login account + profile in one request
   * POST /doctor-auth/register
   * Auth: SuperAdmin Bearer token
   *
   * Documented fields:
   * - firstName (text, max 50, required)
   * - lastName (text, max 50, optional)
   * - gender (Male | Female | Other, required)
   * - specialization (text, max 100, required)
   * - yearsOfExperience (whole number 0-70, required)
   * - qualificationDegree (text, max 255, required)
   * - phone (text, max 20, required)
   * - email (valid email, max 150, required)
   * - consultationFee (number >= 0, 2 decimals, required)
   * - availableDays (array of Mon Tue Wed Thu Fri Sat Sun, optional)
   * - opdStartTime (HH:mm 24-hour, optional)
   * - opdEndTime (HH:mm 24-hour, after start, optional)
   * - opdCabin (text, max 50, optional)
   * - dutyStatus (text, max 30, e.g. On Duty, optional)
   * - registrationNumber (text, max 50, optional)
   * - username (text, 3-50, required)
   * - password (text, 6-128, required)
   *
   * Returns: 201 with DoctorId, UserId, Username, Message.
   */
  registerDoctor: async (payload) => {
    // Normalize time to HH:mm
    const opdStartTime = payload.opdStartTime ? convertTo24Hour(payload.opdStartTime) : undefined;
    const opdEndTime = payload.opdEndTime ? convertTo24Hour(payload.opdEndTime) : undefined;

    // Normalize availableDays to Array
    let availableDays = payload.availableDays;
    if (typeof availableDays === 'string') {
      availableDays = availableDays.split(',').map((d) => d.trim()).filter((d) => Boolean(d) && !['Sun', 'Sunday'].includes(d));
    }
    if (!Array.isArray(availableDays)) {
      availableDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
    }

    const cleanPhone = String(payload.phone || '').replace(/^\+91\s*/, '').trim();

    const doj = payload.dateOfJoining || payload.joiningDate || null;
    const isCurrentlyWorking = payload.currentlyWorking !== undefined ? Boolean(payload.currentlyWorking) : true;
    const lwd = isCurrentlyWorking ? null : (payload.lastWorkingDate || payload.relievingDate || null);

    const requestBody = {
      firstName: String(payload.firstName || '').trim(),
      lastName: payload.lastName ? String(payload.lastName).trim() : null,
      gender: String(payload.gender || '').trim(),
      departmentId: Number(payload.departmentId) || null,
      yearsOfExperience: Number(payload.yearsOfExperience ?? payload.experience ?? 0),
      qualificationDegree: String(payload.qualificationDegree || payload.qualification || '').trim(),
      phone: cleanPhone,
      email: String(payload.email || '').trim(),
      consultationFee: Number(payload.consultationFee || 0),
      availableDays,
      opdStartTime: opdStartTime || '09:00',
      opdEndTime: opdEndTime || '14:00',
      opdCabin: payload.opdCabin || payload.roomNumber || 'OPD Suite 201',
      dutyStatus: payload.dutyStatus || payload.status || 'On Duty',
      registrationNumber: payload.registrationNumber || payload.licenseNumber || null,
      dateOfJoining: doj,
      joiningDate: doj,
      currentlyWorking: isCurrentlyWorking,
      lastWorkingDate: lwd,
      relievingDate: lwd,
      endOfWorkingDate: lwd,
      username: String(payload.username || '').trim(),
      password: payload.password,
    };

    const response = await axiosInstance.post('/doctor-auth/register', requestBody);
    const resData = response.data;
    const innerData = resData?.data || resData;

    // Capture backend DoctorId and UserId
    const doctorId =
      innerData?.DoctorId ??
      innerData?.doctorId ??
      resData?.DoctorId ??
      resData?.doctorId ??
      null;

    const userId =
      innerData?.UserId ??
      innerData?.userId ??
      resData?.UserId ??
      resData?.userId ??
      null;

    const rawProfileImageUrl = extractRawProfileImageUrl(innerData, resData);
    const profilePictureUrl =
      resolveDoctorProfileImage(innerData) ||
      resolveDoctorProfileImage(resData) ||
      '';

    return {
      doctorId: doctorId ? String(doctorId) : null,
      DoctorId: doctorId ? String(doctorId) : null,
      userId: userId ? String(userId) : null,
      UserId: userId ? String(userId) : null,
      username: innerData?.Username || innerData?.username || resData?.Username || requestBody.username,
      Username: innerData?.Username || innerData?.username || resData?.Username || requestBody.username,
      email: innerData?.Email || innerData?.email || requestBody.email,
      ProfileImageUrl: rawProfileImageUrl,
      profilePictureUrl,
      message: resData?.message || innerData?.Message || resData?.Message || 'Doctor registered successfully.',
      raw: resData,
      payload: requestBody,
    };
  },

  /**
   * 2. Doctor Login
   * POST /doctor-auth/login
   * Auth: none
   * Body: { usernameOrEmail, password }
   * Returns: data: { token, user }
   */
  loginDoctor: async ({ usernameOrEmail, password }) => {
    const response = await axiosInstance.post(
      '/doctor-auth/login',
      {
        usernameOrEmail: String(usernameOrEmail).trim(),
        password,
      },
      { skipAuth: true }
    );
    return response.data;
  },

  /**
   * 3. Fetch authenticated doctor's own profile
   * GET /doctor-profile
   * Auth: Doctor token
   * Returns: DoctorId, name, gender, phone, email, qualification, specialization, experience,
   * ConsultationFee, AvailableDays ("Mon,Tue,Wed"), ShiftTime ("09:00-14:00"), OpdCabin, DutyStatus, RegistrationNumber.
   */
  getMyDoctorProfile: async () => {
    const response = await axiosInstance.get('/doctor-profile');
    const resData = response.data;
    const profile = resData?.data || resData;
    return profile;
  },

  /**
   * 4. Update authenticated doctor's complete profile
   * PUT /doctor-profile
   * Auth: Doctor token
   * Body: whole form without username/password
   */
  updateMyDoctorProfile: async (payload) => {
    const cleanPhone = String(payload.phone || '').replace(/^\+91\s*/, '').replace(/\D/g, '').slice(-10);

    let availableDays = payload.availableDays;
    if (typeof availableDays === 'string') {
      availableDays = availableDays.split(',').map((d) => d.trim()).filter((d) => Boolean(d) && !['Sun', 'Sunday'].includes(d));
    }

    const opdStartTime = payload.opdStartTime ? convertTo24Hour(payload.opdStartTime) : undefined;
    const opdEndTime = payload.opdEndTime ? convertTo24Hour(payload.opdEndTime) : undefined;

    const doj = payload.dateOfJoining || payload.joiningDate || null;
    const isCurrentlyWorking = payload.currentlyWorking !== undefined ? Boolean(payload.currentlyWorking) : true;
    const lwd = isCurrentlyWorking ? null : (payload.lastWorkingDate || payload.relievingDate || null);

    const rawDeptId = payload.departmentId ?? payload.DepartmentId ?? payload.departmentID ?? null;
    const resolvedDeptId =
      rawDeptId !== null && rawDeptId !== undefined && !isNaN(Number(rawDeptId))
        ? Number(rawDeptId)
        : resolveDepartmentId(payload.specialization || payload.specialty || payload.department);

    const requestBody = {
      firstName: String(payload.firstName || '').trim(),
      lastName: payload.lastName && String(payload.lastName).trim() ? String(payload.lastName).trim() : null,
      gender: String(payload.gender || '').trim(),
      departmentId: Number(resolvedDeptId) || 7,
      specialization: String(payload.specialization || payload.specialty || DEPARTMENT_ID_TO_NAME[resolvedDeptId] || 'General Medicine').trim(),
      yearsOfExperience: Number(payload.yearsOfExperience ?? payload.experience ?? 0),
      qualificationDegree: String(payload.qualificationDegree || payload.qualification || '').trim(),
      phone: cleanPhone,
      email: String(payload.email || '').trim().toLowerCase(),
      consultationFee: Number(payload.consultationFee || 0),
      availableDays: (Array.isArray(availableDays) ? availableDays : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']).filter((d) => !['Sun', 'Sunday'].includes(d)),
      opdStartTime: opdStartTime || '09:00',
      opdEndTime: opdEndTime || '14:00',
      opdCabin: payload.opdCabin || payload.roomNumber || 'OPD Suite 201',
      dutyStatus: payload.dutyStatus || payload.status || 'On Duty',
      registrationNumber: payload.registrationNumber || payload.licenseNumber || null,
      dateOfJoining: doj,
      joiningDate: doj,
      currentlyWorking: isCurrentlyWorking,
      lastWorkingDate: lwd,
      relievingDate: lwd,
    };

    const response = await axiosInstance.put('/doctor-profile', requestBody);
    return response.data;
  },

  /**
   * 5. Super Admin lists all doctor profiles
   * GET /doctor-profiles
   * Auth: SuperAdmin token
   * Returns: Array of doctors
   */
  getDoctorProfiles: async (options = {}) => {
    const {
      search = '',
      page = 1,
      pageSize = 10,
      filters = {},
      forceRefresh = false,
      ...otherFilters
    } = options;
    const combinedFilters = { ...filters, ...otherFilters };

    const queryParams = new URLSearchParams();
    const p = Math.max(1, Number(page) || 1);
    const ps = Math.min(100, Math.max(1, Number(pageSize) || 10));
    queryParams.set('page', String(p));
    queryParams.set('pageSize', String(ps));

    if (search && String(search).trim()) {
      queryParams.set('search', String(search).trim());
    }

    for (const [key, value] of Object.entries(combinedFilters)) {
      if (value !== undefined && value !== null && value !== '' && value !== 'All') {
        const filterKey = key.startsWith('filter[') ? key : `filter[${key}]`;
        queryParams.set(filterKey, String(value).trim());
      }
    }

    const response = await axiosInstance.get(`/doctor-profiles?${queryParams.toString()}`, {
      forceRefresh: Boolean(forceRefresh),
    });
    const resData = response.data;
    const list =
      resData?.data?.doctors ||
      resData?.doctors ||
      (Array.isArray(resData?.data) ? resData.data : null) ||
      (Array.isArray(resData) ? resData : []);

    const meta = resData?.meta || {
      total: list.length,
      page: p,
      pageSize: ps,
      totalPages: Math.max(1, Math.ceil(list.length / ps)),
      overallTotal: list.length,
    };

    return {
      doctors: Array.isArray(list) ? list : [],
      meta,
      message: resData?.message || `${list.length} doctor(s) found.`,
      raw: resData,
    };
  },

  /**
   * 6. Super Admin retrieves a doctor by DoctorId or username
   * GET /doctor-profiles/:key
   * Auth: SuperAdmin token
   * :key = DoctorId (e.g. 12) or username
   */
  getDoctorProfileByKey: async (key) => {
    if (!key) {
      throw new Error('DoctorId or username is required to fetch doctor profile.');
    }
    const response = await axiosInstance.get(`/doctor-profiles/${encodeURIComponent(key)}`);
    return response.data?.data || response.data;
  },

  /**
   * 7. Super Admin updates a doctor's profile
   * PUT /doctor-profiles/:key
   * Auth: SuperAdmin token
   * :key = DoctorId (e.g. 12) or username
   * Body: same complete form as PUT /doctor-profile
   */
  updateDoctorProfileByKey: async (key, payload) => {
    if (!key) {
      throw new Error('DoctorId or username is required to update doctor profile.');
    }

    const cleanPhone = String(payload.phone || '').replace(/^\+91\s*/, '').replace(/\D/g, '').slice(-10);

    let availableDays = payload.availableDays;
    if (typeof availableDays === 'string') {
      availableDays = availableDays.split(',').map((d) => d.trim()).filter(Boolean);
    }

    const opdStartTime = payload.opdStartTime ? convertTo24Hour(payload.opdStartTime) : undefined;
    const opdEndTime = payload.opdEndTime ? convertTo24Hour(payload.opdEndTime) : undefined;

    const doj = payload.dateOfJoining || payload.joiningDate || null;
    const isCurrentlyWorking = payload.currentlyWorking !== undefined ? Boolean(payload.currentlyWorking) : true;
    const lwd = isCurrentlyWorking ? null : (payload.lastWorkingDate || payload.relievingDate || null);

    const requestBody = {
      firstName: String(payload.firstName || '').trim(),
      lastName: payload.lastName && String(payload.lastName).trim() ? String(payload.lastName).trim() : null,
      gender: String(payload.gender || '').trim(),
      phone: cleanPhone,
      email: String(payload.email || '').trim().toLowerCase(),
      departmentId: Number(payload.departmentId) || null,
      yearsOfExperience: Number(payload.yearsOfExperience ?? payload.experience ?? 0),
      qualificationDegree: String(payload.qualificationDegree || payload.qualification || '').trim(),
      consultationFee: Number(payload.consultationFee || 0),
      availableDays: Array.isArray(availableDays) && availableDays.length > 0 ? availableDays : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      opdStartTime: opdStartTime || '09:00',
      opdEndTime: opdEndTime || '14:00',
      opdCabin: payload.opdCabin !== undefined ? (payload.opdCabin ? String(payload.opdCabin).trim() : null) : (payload.roomNumber || null),
      dutyStatus: mapDutyStatus(payload.dutyStatus || payload.status),
      registrationNumber: payload.registrationNumber !== undefined ? (payload.registrationNumber ? String(payload.registrationNumber).trim() : null) : (payload.licenseNumber || null),
      dateOfJoining: doj,
      endOfWorkingDate: lwd,
      doctorCode: payload.doctorCode !== undefined ? payload.doctorCode : null,
    };

    if (process.env.NODE_ENV !== 'production' || import.meta.env?.DEV) {
      console.log(`[Doctor Profile API] PUT /doctor-profiles/${key}`);
      console.log(`[Doctor Profile API] Key:`, key);
      console.log(`[Doctor Profile API] Complete payload JSON:`, JSON.stringify(requestBody, null, 2));
    }

    const response = await axiosInstance.put(`/doctor-profiles/${encodeURIComponent(key)}`, requestBody);
    return response.data;
  },

  /**
   * 7b. Upload / replace doctor profile picture
   * PUT /api/v1/doctor-profiles/:key/photo
   * Auth: Bearer token (SuperAdmin / authorized role)
   * :key = DoctorId or username
   * Body: multipart/form-data with field name `photo` (do NOT manually set Content-Type)
   * Returns: { ProfileImageUrl, profileImageUrl, rawProfileImageUrl, message, raw }
   */
  uploadDoctorPhoto: async (key, file) => {
    const cleanKey = key !== undefined && key !== null ? String(key).trim() : '';
    if (!cleanKey) {
      throw new Error('DoctorId or username is required to upload profile picture.');
    }
    if (!(file instanceof Blob)) {
      throw new Error('A valid image file is required for upload.');
    }
    if (file.size <= 0) {
      throw new Error('The selected image file is empty or unreadable.');
    }
    if (file.size > MAX_UPLOADED_IMAGE_BYTES) {
      throw new Error('Image exceeds the 2 MB maximum upload limit.');
    }

    const formData = new FormData();
    const fallbackExt =
      file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
    const fileName = file.name || `doctor-profile.${fallbackExt}`;
    formData.append(DOCTOR_PROFILE_IMAGE_FIELD, file, fileName);

    // Leave Content-Type unset so Axios / axiosInstance removes JSON default and lets browser generate multipart boundary
    const response = await axiosInstance.put(
      `/doctor-profiles/${encodeURIComponent(cleanKey)}/photo`,
      formData
    );
    const resData = response.data;
    const innerData = resData?.data || resData;

    const returnedDoctorId =
      innerData?.DoctorId ??
      innerData?.doctorId ??
      resData?.DoctorId ??
      resData?.doctorId ??
      null;

    const rawProfileImageUrl = extractRawProfileImageUrl(innerData, resData);
    const profileImageUrl =
      resolveDoctorProfileImage(innerData) ||
      resolveDoctorProfileImage(resData) ||
      (rawProfileImageUrl ? resolveDoctorProfileImage({ ProfileImageUrl: rawProfileImageUrl }) : '') ||
      '';

    return {
      DoctorId: returnedDoctorId != null ? String(returnedDoctorId) : cleanKey,
      doctorId: returnedDoctorId != null ? String(returnedDoctorId) : cleanKey,
      rawProfileImageUrl,
      ProfileImageUrl: rawProfileImageUrl,
      resolvedProfileImageUrl: profileImageUrl,
      profileImageUrl,
      profilePictureUrl: profileImageUrl,
      message: resData?.message || innerData?.message || resData?.Message || 'Doctor profile picture saved.',
      raw: resData,
    };
  },

  /**
   * 8. Super Admin deletes a doctor
   * DELETE /doctor-profiles/:key
   * Auth: SuperAdmin token
   * :key = DoctorId or username
   * Returns: 200 with Message
   */
  deleteDoctorProfileByKey: async (key) => {
    if (!key) {
      throw new Error('DoctorId or username is required to delete doctor.');
    }
    const response = await axiosInstance.delete(`/doctor-profiles/${encodeURIComponent(key)}`);
    return response.data;
  },
};

export default doctorProfileService;
