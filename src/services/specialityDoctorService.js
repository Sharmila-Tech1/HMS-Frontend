import axiosInstance from '../axios/axios.js';

/**
 * HMIS – Speciality & Attending Doctor APIs
 * Frontend integration service for:
 * 1. GET /doctors/specializations
 * 2. GET /doctors?specialization=<selected speciality>
 *
 * Allowed roles: SuperAdmin, Admin (requires Bearer token via existing Axios instance).
 */

/**
 * Standard error formatter for Speciality & Doctor APIs
 * @param {Error} error
 * @param {string} fallbackMsg
 * @returns {Error}
 */
export const formatSpecialityDoctorError = (error, fallbackMsg) => {
  const status = error?.response?.status;
  const serverMsg = error?.response?.data?.message || error?.response?.data?.Message;
  let message = serverMsg || error?.message || fallbackMsg;

  if (status === 401) {
    message = 'Authentication required / Invalid or expired token. Please log in again.';
  } else if (status === 403) {
    message = 'Only SuperAdmin / Admin users can perform this action.';
  } else if (error?.message === 'Network Error' || !error?.response) {
    message = error?.networkDiagnostic || 'Network error: Backend server is unreachable. Please check your connection.';
  }

  const err = new Error(message);
  err.status = status;
  err.fieldErrors = error?.response?.data?.errors || {};
  err.originalError = error;
  return err;
};

/**
 * API 1 – Get Specialities / Departments
 * Public: Built from landing-doctors response (DepartmentId + DepartmentName).
 * SuperAdmin / Admin token: GET /doctors/departments
 *
 * Returns each department once, sorted A-Z.
 *
 * @returns {Promise<string[]>} List of departments
 */
export const fetchSpecializations = async () => {
  const token = typeof window !== 'undefined' ? sessionStorage.getItem('authToken') : null;

  try {
    let rawData = [];
    if (token) {
      try {
        const response = await axiosInstance.get('/doctors/departments');
        rawData = response.data?.data || [];
      } catch (_) {
        // Fallback to public landing-doctors if 403 or unavailable
        rawData = await fetchLandingDoctors();
      }
    } else {
      rawData = await fetchLandingDoctors();
    }

    if (!Array.isArray(rawData)) {
      return [];
    }

    const seen = new Set();
    const uniqueDepartments = [];

    for (const item of rawData) {
      const name =
        typeof item === 'string'
          ? item.trim()
          : String(item?.DepartmentName || item?.departmentName || item?.specialization || item?.name || '').trim();
      if (name && !seen.has(name)) {
        seen.add(name);
        uniqueDepartments.push(name);
      }
    }

    if (uniqueDepartments.length > 0) {
      return uniqueDepartments.sort((a, b) => a.localeCompare(b));
    }
    return [
      'Cardiology',
      'Dermatology',
      'Emergency Medicine',
      'General Internal Medicine',
      'Gynecology & Obstetrics',
      'Neurology',
      'Oncology',
      'Orthopedics',
      'Pediatrics'
    ];
  } catch (error) {
    console.warn('fetchSpecializations: failed, returning default departments', error?.message);
    return [
      'Cardiology',
      'Dermatology',
      'Emergency Medicine',
      'General Internal Medicine',
      'Gynecology & Obstetrics',
      'Neurology',
      'Oncology',
      'Orthopedics',
      'Pediatrics'
    ];
  }
};

/**
 * GET /doctors/departments (SuperAdmin / Admin token)
 * -> [{ DepartmentId, DepartmentName }]. Doctor create/edit send departmentId, not the name.
 * Robust multi-tier fallback ensures specialties dropdown never breaks.
 * @returns {Promise<Array<{id: number, name: string}>>}
 */
export const fetchDepartments = async () => {
  try {
    const response = await axiosInstance.get('/doctors/departments');
    const rawData = response.data?.data ?? response.data;
    if (Array.isArray(rawData) && rawData.length > 0) {
      const parsed = rawData
        .map((d) => ({ id: d.DepartmentId ?? d.departmentId, name: String(d.DepartmentName ?? d.departmentName ?? '').trim() }))
        .filter((d) => d.id != null && d.name);
      if (parsed.length > 0) return parsed;
    }
  } catch (error) {
    console.warn('fetchDepartments: /doctors/departments failed, attempting landing-doctors fallback', error?.message);
  }

  // Fallback 1: Extract from public landing-doctors endpoint
  try {
    const landing = await fetchLandingDoctors();
    if (Array.isArray(landing) && landing.length > 0) {
      const seen = new Map();
      landing.forEach((doc) => {
        const id = doc.DepartmentId ?? doc.departmentId;
        const name = String(doc.DepartmentName ?? doc.departmentName ?? doc.specialization ?? doc.specialty ?? '').trim();
        if (id && name && !seen.has(id)) {
          seen.set(id, { id: Number(id), name });
        }
      });
      if (seen.size > 0) {
        return Array.from(seen.values()).sort((a, b) => a.name.localeCompare(b.name));
      }
    }
  } catch (landingErr) {
    console.warn('fetchDepartments: landing-doctors fallback also failed', landingErr?.message);
  }

  // Fallback 2: Standard hospital departments
  return [
    { id: 1, name: 'Cardiology' },
    { id: 2, name: 'Neurology' },
    { id: 3, name: 'Orthopedics' },
    { id: 4, name: 'Pediatrics' },
    { id: 5, name: 'Oncology' },
    { id: 6, name: 'General Internal Medicine' },
    { id: 7, name: 'Dermatology' },
    { id: 8, name: 'Gynecology & Obstetrics' },
    { id: 9, name: 'Emergency Medicine' },
  ];
};

/**
 * API 2 – Get Doctors by Speciality
 * GET /doctors?specialization=<selected speciality>
 *
 * @param {number|string|null} [departmentId] - Optional numeric department filter
 * @returns {Promise<Array<{DoctorId: number, DoctorName: string, DepartmentId: number, DepartmentName: string}>>}
 */
export const fetchLandingDoctors = async (departmentId = null) => {
  const params = {};
  if (departmentId !== null && departmentId !== undefined && departmentId !== 'All') {
    const num = Number(departmentId);
    if (!isNaN(num) && num > 0) {
      params.departmentId = num;
    }
  }

  try {
    const response = await axiosInstance.get('/patient-appointments/landing-doctors', {
      params: Object.keys(params).length > 0 ? params : undefined,
      skipAuth: true,
      headers: { Authorization: '' },
      timeout: 8000,
    });
    return response.data?.data || [];
  } catch (error) {
    throw formatSpecialityDoctorError(error, 'Failed to load landing doctors.');
  }
};

export const fetchDoctorsBySpecialization = async (specialization) => {
  if (!specialization || !String(specialization).trim()) {
    return [];
  }

  const token = typeof window !== 'undefined' ? sessionStorage.getItem('authToken') : null;

  try {
    let rawList = [];

    // If unauthenticated (landing page visitor), directly use public landing-doctors endpoint
    if (!token) {
      rawList = await fetchLandingDoctors(specialization);
    } else {
      try {
        const response = await axiosInstance.get('/doctors', {
          params: {
            specialization: String(specialization).trim(),
          },
          timeout: 8000,
        });
        rawList = response.data?.data || [];
      } catch (err) {
        if (err.response?.status === 403 || err.response?.status === 401) {
          rawList = await fetchLandingDoctors(specialization);
        } else {
          throw err;
        }
      }
    }

    if (!Array.isArray(rawList)) {
      return [];
    }

    // Filter only active doctors if isActive/status flag is present
    const activeDoctors = rawList
      .filter((doc) => {
        if (!doc) return false;
        if (doc.isActive === false || doc.IsActive === false) return false;
        if (doc.status === 'Inactive' || doc.DutyStatus === 'Inactive' || doc.dutyStatus === 'Inactive') return false;
        return true;
      })
      .map((doc) => {
        const doctorId = doc.DoctorId ?? doc.doctorId ?? doc.id;
        const doctorName = doc.DoctorName || doc.doctorName || doc.name || `Dr. ${doc.FirstName || doc.firstName || ''} ${doc.LastName || doc.lastName || ''}`.trim();
        const spec = doc.departmentName || doc.DepartmentName || doc.Specialization || doc.specialization || doc.specialty || specialization;
        const fee = doc.ConsultationFee ?? doc.consultationFee ?? doc.fee;
        const days = doc.AvailableDays ?? doc.availableDays;
        const shift = doc.ShiftTime ?? doc.shiftTime;

        return {
          DoctorId: doctorId,
          DoctorName: doctorName,
          Specialization: spec,
          ConsultationFee: fee,
          AvailableDays: days,
          ShiftTime: shift,
          ProfileImageUrl: doc.ProfileImageUrl ?? doc.profileImageUrl ?? null,
          raw: doc,
        };
      });

    return activeDoctors;
  } catch (error) {
    throw formatSpecialityDoctorError(error, `Failed to load doctors for "${specialization}".`);
  }
};

export default {
  fetchSpecializations,
  fetchDepartments,
  fetchDoctorsBySpecialization,
  fetchLandingDoctors,
  formatSpecialityDoctorError,
};

