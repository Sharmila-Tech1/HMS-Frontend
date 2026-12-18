import axiosInstance from '../axios/axios.js';
import { formatPersonName, formatDoctorDisplayName } from '../utils/format.jsx';

/**
 * Super Admin Appointment Management API Service
 * Integrates all 5 documented endpoints under /superadmin/appointments
 * Base URL: configured globally in src/axios/axios.js (via VITE_API_BASE_URL)
 * Strict Role Requirement: SuperAdmin Bearer token
 */

/**
 * Standardizes API error responses across the application.
 * Handles HTTP 401, 403, 404, 409, 422 with field-level error mapping.
 *
 * @param {Error} error - Axios error object
 * @param {string} [defaultMsg] - Fallback message
 * @returns {{ status: number|undefined, message: string, fieldErrors: Object, raw: any }}
 */
export const extractApiError = (error, defaultMsg = 'An unexpected error occurred.') => {
  const status = error?.response?.status;
  const data = error?.response?.data;
  let message = data?.message || data?.Message || error?.message || defaultMsg;

  if (status === 401) {
    message = data?.message || 'Authentication required or session expired. Please log in again.';
  } else if (status === 403) {
    message = data?.message || 'Access denied: Super Admin permissions required.';
  } else if (status === 404) {
    message = data?.message || 'The requested appointment record was not found.';
  } else if (status === 409) {
    message = data?.message || 'Conflict: Slot unavailable or conflicting appointment already exists.';
  } else if (status === 422) {
    message = data?.message || 'Validation error: Please review the highlighted fields.';
  }

  const fieldErrors = {};
  if (Array.isArray(data?.errors)) {
    data.errors.forEach((err) => {
      if (err?.field) {
        fieldErrors[err.field] = err.message;
      }
    });
  }

  return { status, message, fieldErrors, raw: data };
};

/**
 * Formats a Date/string to YYYY-MM-DD
 * @param {Date|string} d
 * @returns {string}
 */
export const formatDateOnly = (d) => {
  if (!d) return '';
  const date = d instanceof Date ? d : new Date(d);
  if (isNaN(date.getTime())) {
    // If it's already an ISO or date string, extract first 10 characters
    return String(d).slice(0, 10);
  }
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

/**
 * Formats a Date/string to YYYY-MM-DDTHH:mm (local time)
 * @param {Date|string} d
 * @returns {string}
 */
export const formatLocalDateTime = (d) => {
  if (!d) return '';
  const date = d instanceof Date ? d : new Date(d);
  if (isNaN(date.getTime())) {
    return String(d).slice(0, 16);
  }
  const pad = (n) => String(n).padStart(2, '0');
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
};

/**
 * Normalizes backend appointment records (whether PascalCase or camelCase)
 * to consistent Lunar HMS shape while preserving raw fields.
 *
 * @param {Object} apt
 * @returns {Object}
 */
export const normalizeAppointment = (apt) => {
  if (!apt || typeof apt !== 'object') return apt;

  const id = apt.AppointmentId ?? apt.appointmentId ?? apt.id;
  const doctorId = apt.DoctorId ?? apt.doctorId;
  const patientId = apt.PatientId ?? apt.patientId;
  const appointmentDateTime = apt.AppointmentDateTime ?? apt.appointmentDateTime ?? apt.dateTime ?? apt.date;
  const status = apt.Status ?? apt.status ?? 'Scheduled';
  const reason = apt.Reason ?? apt.reason ?? '';

  const rawDoctorName =
    apt.DoctorName ??
    apt.doctorName ??
    (apt.DoctorFirstName ? `${apt.DoctorFirstName} ${apt.DoctorLastName || ''}`.trim() : (doctorId ? `Dr. #${doctorId}` : 'Physician Assigned'));
  const doctorName = formatDoctorDisplayName(rawDoctorName);

  const rawPatientName =
    apt.PatientName ??
    apt.patientName ??
    (apt.PatientFirstName ? `${apt.PatientFirstName} ${apt.PatientLastName || ''}`.trim() : (patientId ? `Patient #${patientId}` : 'Patient'));
  const patientName = formatPersonName(rawPatientName);

  const department =
    apt.DepartmentName ??
    apt.departmentName ??
    apt.Department ??
    apt.department ??
    apt.Specialization ??
    apt.specialization ??
    apt.specialty ??
    'General Outpatient';

  const tokenNumber = apt.TokenNumber ?? apt.tokenNumber ?? apt.token ?? id ?? '—';
  const appointmentNumber = apt.AppointmentNumber ?? apt.appointmentNumber ?? (id ? `LH-APT-${id}` : 'LH-APT');

  return {
    ...apt,
    id,
    appointmentId: id,
    doctorId,
    patientId,
    appointmentDateTime,
    status,
    reason,
    doctorName,
    patientName,
    department,
    tokenNumber,
    appointmentNumber,
  };
};

// Map to track active in-flight appointment requests by serialized query parameters to prevent duplicate concurrent network calls
const inFlightAppointmentRequests = new Map();

export const superAdminAppointmentService = {
  /**
   * 1. List and filter appointments (sp_SuperAdmin_GetAppointments)
   * GET /superadmin/appointments
   *
   * Query params (all optional):
   * ?fromDate=2026-10-01&toDate=2026-10-31&doctorId=1&patientId=2&status=Scheduled
   * Rules: toDate can't be before fromDate. status is checked by the database.
   *
   * @param {Object} [filters]
   * @param {string} [filters.fromDate] - YYYY-MM-DD
   * @param {string} [filters.toDate] - YYYY-MM-DD
   * @param {number|string} [filters.doctorId]
   * @param {number|string} [filters.patientId]
   * @param {string} [filters.status]
   * @param {Object} [options] - Additional Axios options or { force: boolean }
   * @returns {Promise<{ appointments: Array, message: string, raw: any }>}
   */
  getAppointments: async (filters = {}, options = {}) => {
    const queryParams = new URLSearchParams();

    const page = filters.page != null ? Math.max(1, Number(filters.page) || 1) : 1;
    const pageSize = filters.pageSize != null ? Math.min(100, Math.max(1, Number(filters.pageSize) || 10)) : 10;
    queryParams.set('page', String(page));
    queryParams.set('pageSize', String(pageSize));

    if (filters.search && String(filters.search).trim()) {
      queryParams.set('search', String(filters.search).trim());
    }
    if (filters.fromDate && String(filters.fromDate).trim()) {
      queryParams.set('fromDate', String(filters.fromDate).trim());
    }
    if (filters.toDate && String(filters.toDate).trim()) {
      queryParams.set('toDate', String(filters.toDate).trim());
    }
    if (filters.doctorId !== undefined && filters.doctorId !== null && filters.doctorId !== '' && filters.doctorId !== 'All') {
      queryParams.set('doctorId', String(filters.doctorId).trim());
    }
    if (filters.patientId !== undefined && filters.patientId !== null && filters.patientId !== '' && filters.patientId !== 'All') {
      queryParams.set('patientId', String(filters.patientId).trim());
    }
    if (filters.status && filters.status !== 'All' && filters.status !== 'All Statuses') {
      queryParams.set('status', String(filters.status).trim());
    }

    const requestKey = queryParams.toString().replace(/\+/g, '%20');

    // Prevent duplicate concurrent requests with identical filter parameters
    if (inFlightAppointmentRequests.has(requestKey) && !options?.force) {
      return inFlightAppointmentRequests.get(requestKey);
    }

    const requestPromise = (async () => {
      try {
        const { force, ...axiosOpts } = options;
        const response = await axiosInstance.get(`/superadmin/appointments?${requestKey}`, axiosOpts);
        const data = response.data;
        const rawList = Array.isArray(data?.data) ? data.data : (Array.isArray(data) ? data : []);
        const appointments = rawList.map(normalizeAppointment);

        const meta = data?.meta || {
          total: appointments.length,
          page,
          pageSize,
          totalPages: Math.max(1, Math.ceil(appointments.length / pageSize)),
          overallTotal: appointments.length,
        };

        return {
          appointments,
          meta,
          message: data?.message || `${appointments.length} appointment(s) found.`,
          raw: data,
        };
      } finally {
        inFlightAppointmentRequests.delete(requestKey);
      }
    })();

    inFlightAppointmentRequests.set(requestKey, requestPromise);
    return requestPromise;
  },

  /**
   * 2. Get appointment details (sp_SuperAdmin_GetAppointmentById)
   * GET /superadmin/appointments/:id
   *
   * @param {string|number} id - AppointmentId
   * @returns {Promise<Object>} normalized appointment object
   */
  getAppointmentById: async (id) => {
    const response = await axiosInstance.get(`/superadmin/appointments/${encodeURIComponent(id)}`);
    const raw = response.data?.data || response.data;
    return normalizeAppointment(raw);
  },

  /**
   * 3. Book an appointment for a patient (sp_SuperAdmin_BookAppointment)
   * POST /superadmin/appointments
   *
   * Body (JSON):
   * {
   *   "doctorId": 1,
   *   "patientId": 2,
   *   "appointmentDateTime": "2026-10-20T10:30",
   *   "reason": "Follow-up"
   * }
   * Rules: doctorId, patientId, appointmentDateTime required.
   *
   * @param {Object} payload
   * @param {number|string} payload.doctorId
   * @param {number|string} payload.patientId
   * @param {string} payload.appointmentDateTime - YYYY-MM-DDTHH:mm
   * @param {string} [payload.reason]
   * @returns {Promise<Object>} API response { success, message, data }
   */
  bookAppointment: async ({ doctorId, departmentId, patientId, appointmentDateTime, appointmentType, reason }) => {
    const payload = {
      doctorId: Number(doctorId) || doctorId,
      departmentId: Number(departmentId) || departmentId,
      patientId: Number(patientId) || patientId,
      appointmentDateTime: String(appointmentDateTime).trim(),
    };
    // OPD (default), Follow Up, Video Consultation, Emergency (Booking APIs PDF, 16 Nov)
    if (appointmentType) payload.appointmentType = appointmentType;

    if (reason !== undefined && reason !== null && String(reason).trim() !== '') {
      payload.reason = String(reason).trim();
    }

    const response = await axiosInstance.post('/superadmin/appointments', payload);
    return response.data;
  },

  /**
   * 4. Reschedule an appointment (sp_RescheduleAppointment)
   * PATCH /superadmin/appointments/:id/reschedule
   *
   * Body (JSON):
   * {
   *   "newAppointmentDateTime": "2026-10-21T11:00"
   * }
   *
   * @param {string|number} id - AppointmentId
   * @param {string} newAppointmentDateTime - YYYY-MM-DDTHH:mm
   * @returns {Promise<Object>} API response { success, message, data }
   */
  rescheduleAppointment: async (id, newAppointmentDateTime) => {
    const payload = {
      newAppointmentDateTime: String(newAppointmentDateTime).trim(),
    };

    const response = await axiosInstance.patch(
      `/superadmin/appointments/${encodeURIComponent(id)}/reschedule`,
      payload
    );
    return response.data;
  },

  /**
   * 5. Change appointment status (sp_UpdateAppointmentStatus)
   * PATCH /superadmin/appointments/:id/status
   *
   * Body (JSON):
   * {
   *   "status": "Completed"
   * }
   *
   * @param {string|number} id - AppointmentId
   * @param {string} status - New status string (Scheduled, Booked, In Consultation, Completed, Cancelled, NoShow, Rescheduled)
   * @returns {Promise<Object>} API response { success, message, data }
   */
  updateAppointmentStatus: async (id, status) => {
    const payload = {
      status: String(status).trim(),
    };

    const response = await axiosInstance.patch(
      `/superadmin/appointments/${encodeURIComponent(id)}/status`,
      payload
    );
    return response.data;
  },
};

export default superAdminAppointmentService;
