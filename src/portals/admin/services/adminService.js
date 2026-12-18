import axiosInstance from '../../../axios/axios';
import { normalizeAppointment } from '../../../services/superAdminAppointmentService.js';
import { fetchDepartments } from '../../../services/specialityDoctorService.js';
import { savePatientEmergencyContact } from '../../../utils/patientEmergencyCache.js';
import { resolveDoctorProfileImage } from '../../superadmin/utils/doctorFormValidation.js';

// The appointments API takes dates as DD/MM/YYYY; <input type="date"> gives YYYY-MM-DD
const toDDMMYYYY = (ymd) => {
  const [y, m, d] = String(ymd).split('-');
  return d && m && y ? `${d}/${m}/${y}` : ymd;
};

/**
 * Service for handling Admin portal API requests, per the backend's "CareSphere HIMS: Admin GET APIs" guide (4 Nov 2026).
 *
 * List responses: { success, message, data: [...], meta: { total, page, pageSize, totalPages, overallTotal } }
 * /admin-profile/patients returns page 1 (10 rows) when no page is sent; /doctor-profiles without paging returns every doctor.
 */


// Whole list in one call (no page/pageSize). Only for endpoints that return every row without paging (/doctor-profiles).
const getAll = async (path, normalize) => {
  const res = await axiosInstance.get(path);
  return (res.data?.data || []).map(camelKeys).map(normalize);
};

// One page of a [search] list: the server searches and filters every row, then pages the matches.
// filters = { Column: value }, sent as filter[Column]=value; empty values mean "All".
const getPage = async (path, { page, pageSize, search, filters = {}, forceRefresh = false }, normalize) => {
  const params = { page, pageSize };
  if (search) params.search = search;
  Object.entries(filters).forEach(([col, value]) => {
    if (value) params[`filter[${col}]`] = value;
  });
  const res = await axiosInstance.get(path, { params, forceRefresh: Boolean(forceRefresh) });
  const meta = res.data?.meta || {};
  return {
    items: (res.data?.data || []).map(camelKeys).map(normalize),
    total: meta.total ?? 0, // rows matching search / filters
    totalPages: meta.totalPages ?? 1,
    overallTotal: meta.overallTotal ?? meta.total ?? 0, // rows before search, for "N total" badges
  };
};

// Every row matching optional search/filters, page by page at the default size. Used by Export CSV.
const getEveryPage = async (path, normalize, { search = '', filters = {}, forceRefresh = true } = {}) => {
  const items = [];
  for (let page = 1; ; page++) {
    const res = await getPage(path, { page, pageSize: 10, search, filters, forceRefresh }, normalize);
    items.push(...res.items);
    if (page >= res.totalPages || res.items.length === 0) return items;
  }
};

// The server sends PascalCase (PatientId) and snake_case (first_name) keys; the normalizers read camelCase.
const camelKeys = (o) =>
  Object.fromEntries(
    Object.entries(o).map(([k, v]) => [
      k.replace(/_(\w)/g, (_, c) => c.toUpperCase()).replace(/^[A-Z]/, (c) => c.toLowerCase()),
      v,
    ])
  );

const ageFromDob = (dob) => {
  const birth = new Date(dob);
  if (!dob || isNaN(birth.getTime())) return 0;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  if (now < new Date(now.getFullYear(), birth.getMonth(), birth.getDate())) age--;
  return age;
};

// Maps an /admin-profile/patients record into the table shape, keeping the PascalCase keys the
// admin detail modal and dashboard read.
export const normalizePatientRecord = (p) => {
  const patientId = String(p.patientId);
  const name = p.fullName || `${p.firstName || ''} ${p.lastName || ''}`.trim() || p.username || 'Unnamed Patient';
  const gender = p.gender || 'Unspecified';
  const bloodGroup = p.bloodGroup || '';

  return {
    ...p,
    id: patientId,
    PatientId: patientId,
    UserId: p.userId ? String(p.userId) : null,
    isGuest: Boolean(p.isGuest) || !p.userId, // guest bookings have no login and can't be edited
    mrn: p.patientMRN || `MRN-${patientId.padStart(4, '0')}`,
    name,
    FullName: name,
    FirstName: p.firstName || '',
    LastName: p.lastName || '',
    gender,
    Gender: gender,
    age: Number(p.age) || ageFromDob(p.dateOfBirth),
    DateOfBirth: p.dateOfBirth || '',
    phone: p.phone || '',
    Phone: p.phone || '',
    email: p.email || '',
    Email: p.email || '',
    address: p.address || '',
    Address: p.address || '',
    username: p.username || '',
    Username: p.username || '',
    bloodGroup,
    BloodGroup: bloodGroup,
    relative: {
      name: p.relativeName || '',
      relationship: p.relativeRelationship || 'Attendant',
      phone: p.relativePhone || '',
    },
    assignedDoctorName: p.doctorName || '',
    department: p.department || 'General Internal Medicine',
    status: p.status || (p.admissionType === 'Inpatient' ? 'Admitted' : 'Active OPD'),
    wardBed: p.wardBed || '',
  };
};

// /doctor-profiles sends times as "1970-01-01T09:00:00.000Z"; other endpoints send "09:00".
const hhmm = (t) => (t && t.includes('T') ? t.slice(11, 16) : t);

// Maps a /doctor-profiles record into the roster shape the admin views and detail modal read.
export const normalizeDoctorRecord = (d) => {
  const doctorId = String(d.doctorId ?? d.id);
  const fullName = d.fullName || d.doctorName || `${d.firstName || ''} ${d.lastName || ''}`.trim();
  const name = fullName.startsWith('Dr.') ? fullName : `Dr. ${fullName || 'Medical Specialist'}`;
  // availableDays: array, or "Mon,Tue,Wed" text from the 4 Nov build; older builds send a single dayOfWeek
  const availableDays = Array.isArray(d.availableDays)
    ? d.availableDays
    : typeof d.availableDays === 'string' && d.availableDays.trim()
      ? d.availableDays.split(',').map((s) => s.trim())
      : d.dayOfWeek
        ? [d.dayOfWeek.slice(0, 3)]
        : [];
  const opdStart = hhmm(d.opdStartTime || d.startTime);
  const opdEnd = hhmm(d.opdEndTime || d.endTime);
  const opdTimings = d.shiftTime || (opdStart && opdEnd ? `${opdStart} - ${opdEnd}` : '');
  // The DB renamed the doctor's Specialization column to Department (Nov 2026); read either until the API settles
  const specialty = d.departmentName || d.specialization || d.department || 'General Medicine';
  const experience = Number(d.yearsOfExperience) || 0;

  const resolvedImage = resolveDoctorProfileImage(d);
  const rawPrimaryProfileImageUrl =
    typeof d.profileImageUrl === 'string' && d.profileImageUrl.trim() && d.profileImageUrl.trim() !== 'null'
      ? d.profileImageUrl.trim()
      : typeof d.ProfileImageUrl === 'string' && d.ProfileImageUrl.trim() && d.ProfileImageUrl.trim() !== 'null'
        ? d.ProfileImageUrl.trim()
        : null;

  return {
    ...d,
    id: doctorId,
    DoctorId: doctorId,
    doctorId,
    userId: d.userId ? String(d.userId) : null,
    UserId: d.userId ? String(d.userId) : null,
    name,
    DoctorName: name,
    firstName: d.firstName || '',
    FirstName: d.firstName || '',
    lastName: d.lastName || '',
    LastName: d.lastName || '',
    gender: d.gender || '',
    specialty,
    specialization: specialty,
    experience,
    yearsOfExperience: experience,
    qualification: d.qualification || d.qualificationDegree || '',
    phone: d.phone || '',
    email: d.email || '',
    consultationFee: Number(d.consultationFee) || 0,
    availableDays,
    opdTimings,
    roomNumber: d.opdCabin || '',
    opdCabin: d.opdCabin || '',
    status: d.dutyStatus || (d.isActive === false ? 'Off Duty' : 'On Duty'),
    registrationNumber: d.registrationNumber || '',
    licenseNumber: d.registrationNumber || '',
    doctorCode: d.doctorCode || `LH-DOC-${doctorId}`,
    WorkingDays: availableDays.join(', '),
    ShiftTiming: opdTimings,
    ProfileImageUrl: rawPrimaryProfileImageUrl,
    profilePictureUrl: resolvedImage,
    profileImageUrl: resolvedImage,
    avatar: resolvedImage,
  };
};

export const adminService = {
  /**
   * The logged-in Admin's own profile (user id comes from the token). Resolves null when no profile exists yet.
   * GET /api/v1/admin-profile
   */
  getMyProfile: async () => {
    try {
      const res = await axiosInstance.get('/admin-profile');
      return res.data?.data || null;
    } catch (err) {
      // 404 "Admin profile not found." = no profile yet. A "Route not found" 404 means the API isn't deployed, so surface it.
      const message = err.response?.data?.message || '';
      if (err.response?.status === 404 && !/route not found/i.test(message)) return null;
      throw err;
    }
  },

  /**
   * Create my profile (first save only)
   * POST /api/v1/admin-profile
   */
  createMyProfile: async (payload) => {
    const res = await axiosInstance.post('/admin-profile', payload);
    return res.data;
  },

  /**
   * Update my profile (send the complete form; a field left out is saved as null)
   * PUT /api/v1/admin-profile
   */
  updateMyProfile: async (payload) => {
    const res = await axiosInstance.put('/admin-profile', payload);
    return res.data;
  },

  /**
   * Every registered patient matching optional search/filters, page by page (Export CSV)
   * GET /api/v1/admin-profile/patients?page=1..N
   */
  getAllPatients: (opts = {}) => getEveryPage('/admin-profile/patients', normalizePatientRecord, opts),

  /**
   * One page of patients, searched and filtered on the server
   * GET /api/v1/admin-profile/patients?page=&pageSize=&search=&filter[BloodGroup]=
   */
  getPatientsPage: (opts) => getPage('/admin-profile/patients', opts, normalizePatientRecord),

  /**
   * Register a new patient (same endpoint as the Super Admin portal; the Admin token is attached)
   * POST /api/v1/patient-auth/register
   */
  registerPatient: async (payload) => {
    const res = await axiosInstance.post('/patient-auth/register', payload);
    const respData = res.data?.data || res.data || {};
    savePatientEmergencyContact({
      userId: respData.UserId || respData.userId,
      patientId: respData.PatientId || respData.patientId,
      patientMRN: respData.PatientMRN || respData.patientMRN || respData.mrn,
      username: payload.username,
      email: payload.email,
      phone: payload.phone,
      fullName: payload.fullName || payload.FullName,
      relativeName: payload.relativeName,
      relativeRelationship: payload.relativeRelationship,
      relativePhone: payload.relativePhone,
    });
    return res.data;
  },

  /**
   * Update a patient's demographics and attendant details
   * PUT /api/v1/admin-profile/patients/:patientId
   */
  updatePatient: async (patientId, payload) => {
    const res = await axiosInstance.put(`/admin-profile/patients/${encodeURIComponent(patientId)}`, payload);
    return res.data;
  },

  /**
   * Fetch all registered doctors
   * GET /api/v1/doctor-profiles
   */
  getDoctors: () => getAll('/doctor-profiles', normalizeDoctorRecord),

  /**
   * One page of doctors, searched and filtered on the server
   * GET /api/v1/doctor-profiles?page=&pageSize=&search=&filter[departmentName]=
   */
  getDoctorsPage: (opts) => getPage('/doctor-profiles', opts, normalizeDoctorRecord),

  /**
   * Department names for the doctor filter (same names filter[departmentName] matches)
   * GET /api/v1/doctors/departments
   */
  getSpecializations: async () => (await fetchDepartments()).map((d) => d.name),

  /**
   * Active doctors of one speciality (no paging, so the full list comes back)
   * GET /api/v1/doctor-profiles?filter[departmentName]=
   */
  getDoctorsBySpecialization: async (specialization) => {
    const res = await axiosInstance.get('/doctor-profiles', { params: { 'filter[departmentName]': specialization } });
    return (res.data?.data || []).map(camelKeys).map(normalizeDoctorRecord);
  },

  /**
   * One page of every appointment, searched and filtered on the server (Admin token)
   * GET /api/v1/admin/appointments?page=&pageSize=&search=&status=&doctorId=&patientId=&fromDate=&toDate=
   * fromDate / toDate are whole days, sent as DD/MM/YYYY (callers pass YYYY-MM-DD from the date inputs).
   */
  getAppointmentsPage: async ({
    page,
    pageSize,
    search,
    status,
    doctorId,
    patientId,
    fromDate,
    toDate,
    sortBy = 'appointmentDateTime',
    sortOrder = 'desc',
    forceRefresh = false,
  }) => {
    const params = { sortBy, sortOrder, page, pageSize };
    if (search) params.search = search;
    if (status) params.status = status;
    if (doctorId) params.doctorId = doctorId;
    if (patientId) params.patientId = patientId;
    if (fromDate) params.fromDate = toDDMMYYYY(fromDate);
    if (toDate) params.toDate = toDDMMYYYY(toDate);
    const res = await axiosInstance.get('/admin/appointments', { params, forceRefresh: Boolean(forceRefresh) });
    const body = res.data || {};
    const rows = Array.isArray(body.data) ? body.data : body.data?.rows || [];
    const meta = body.meta || {};
    const total = meta.total ?? rows.length;
    const size = Number(pageSize) || 10;
    return {
      items: rows.map(normalizeAppointment),
      total, // rows matching search / filters
      totalPages: meta.totalPages ?? Math.max(1, Math.ceil(total / size)),
      overallTotal: meta.overallTotal ?? total, // before search, for the count badge
    };
  },

  /**
   * Fetches all matching appointments across server pages (in chunks of 100) so global chronological
   * sorting and latest-booking ordering stay accurate across every pagination page.
   */
  getAllMatchingAppointments: async ({ search, status, doctorId, patientId, fromDate, toDate, forceRefresh = true } = {}) => {
    const pageSize = 100;
    const maxPages = 20;
    const items = [];
    const seen = new Set();
    let total = 0;
    let overallTotal = 0;

    for (let page = 1; page <= maxPages; page++) {
      const res = await adminService.getAppointmentsPage({
        page,
        pageSize,
        search,
        status,
        doctorId,
        patientId,
        fromDate,
        toDate,
        forceRefresh,
      });
      if (page === 1) {
        total = res.total;
        overallTotal = res.overallTotal;
      }
      for (const item of res.items) {
        const key = String(item.appointmentId ?? item.id ?? '');
        if (key && seen.has(key)) continue;
        if (key) seen.add(key);
        items.push(item);
      }
      if (page >= res.totalPages || res.items.length === 0 || (total > 0 && items.length >= total)) {
        break;
      }
    }

    return { items, total: Math.max(total, items.length), overallTotal };
  },

  /**
   * One appointment (Admin token)
   * GET /api/v1/admin/appointments/:id
   */
  getAppointmentById: async (appointmentId) => {
    const res = await axiosInstance.get(`/admin/appointments/${encodeURIComponent(appointmentId)}`);
    const data = res.data?.data ?? res.data;
    return normalizeAppointment(Array.isArray(data) ? data[0] : data);
  },

  /**
   * Move an appointment to a new time (Admin token); status becomes Rescheduled
   * PATCH /api/v1/admin/appointments/:id/reschedule  body: newAppointmentDateTime (YYYY-MM-DDTHH:mm)
   * Mirrors the Super Admin route; 400 if Completed / Cancelled / NoShow.
   */
  rescheduleAppointment: async (appointmentId, newAppointmentDateTime) => {
    const res = await axiosInstance.patch(`/admin/appointments/${encodeURIComponent(appointmentId)}/reschedule`, {
      newAppointmentDateTime,
    });
    return res.data;
  },

  /**
   * Set an appointment's status (Admin token)
   * PATCH /api/v1/admin/appointments/:id/status  body: { status } (Cancelled, Completed; also Scheduled, Rescheduled, NoShow)
   * 200 { AppointmentId, Status, Message }; 409 if already Completed / Cancelled / NoShow; 404 if it doesn't exist.
   */
  updateAppointmentStatus: async (appointmentId, status) => {
    const res = await axiosInstance.patch(`/admin/appointments/${encodeURIComponent(appointmentId)}/status`, { status });
    return res.data;
  },

  /**
   * Book for a registered patient (guest patients from the landing page, with no login, get 400)
   * POST /api/v1/admin/appointments  body: doctorId, patientId, appointmentDateTime (YYYY-MM-DDTHH:mm), appointmentType, reason
   * 409 = the time is no longer an Available slot. Response data: AppointmentId, Message (HTTP 201)
   */
  bookAppointment: async ({ doctorId, departmentId, patientId, appointmentDateTime, appointmentType, reason }) => {
    const res = await axiosInstance.post('/admin/appointments', {
      doctorId: Number(doctorId),
      departmentId: Number(departmentId) || departmentId,
      patientId: Number(patientId),
      appointmentDateTime,
      appointmentType: appointmentType || 'OPD',
      reason: reason?.trim() || null,
    });
    return res.data?.data || res.data;
  },

  /**
   * Fetch all registered pharmacists
   * GET /api/v1/admin-profile/pharmacists
   */
  // GET /admin/pharmacists?page=&pageSize=&search= : newest first, rows in the Super Admin list's format (view only)
  getPharmacistsPage: async ({ page = 1, pageSize = 10, search = '' } = {}) => {
    const params = { page, pageSize };
    if (search && String(search).trim()) params.search = String(search).trim();
    const res = await axiosInstance.get('/admin/pharmacists', { params });
    const body = res.data || {};
    const rows = Array.isArray(body.data) ? body.data : Array.isArray(body) ? body : [];
    const meta = body.meta || {};
    return {
      items: rows,
      total: meta.total ?? rows.length, // rows matching the search
      totalPages: meta.totalPages ?? Math.max(1, Math.ceil((meta.total ?? rows.length) / pageSize)),
      overallTotal: meta.overallTotal ?? meta.total ?? rows.length, // before search, for count badges
    };
  },

  // GET /admin/pharmacists/:id : one pharmacist ({ pharmacist } like pharmacistService.getPharmacistById)
  getPharmacistById: async (pharmacistId) => {
    const res = await axiosInstance.get(`/admin/pharmacists/${encodeURIComponent(pharmacistId)}`);
    return { pharmacist: res.data?.data ?? res.data };
  },
};

export default adminService;
