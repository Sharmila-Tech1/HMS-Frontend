import axiosInstance from '../axios/axios.js';
import { buildQueryParams, extractApiError } from './apiHelper.js';
import { formatPersonName, formatDoctorDisplayName } from '../utils/format.jsx';

/**
 * Normalizes patient record from backend live API response into standard UI model.
 * Maps all documented backend fields:
 * PatientId, UserId, Username, PatientMRN, FirstName, LastName, FullName, DateOfBirth,
 * Gender, Phone, Email, Address, BloodGroup, Height, Weight, Allergies, RelativeName,
 * RelativeRelationship, RelativePhone, IsGuest, IsActive, CreatedAt.
 */
export const normalizePatientRecord = (p, idx = 0) => {
  if (!p) return null;

  const patientId = p.PatientId ?? p.patientId ?? p.id ?? null;
  const userId = p.UserId ?? p.userId ?? null;
  const mrn = p.PatientMRN ?? p.patientMRN ?? p.mrn ?? (patientId ? `MRN-2026-${String(patientId).padStart(4, '0')}` : 'MRN-PENDING');

  const firstName = formatPersonName(p.FirstName ?? p.firstName ?? '');
  const lastName = p.LastName !== undefined ? formatPersonName(p.LastName || '') : (p.lastName !== undefined ? formatPersonName(p.lastName || '') : '');
  let rawFullName = p.FullName ?? p.fullName ?? p.name ?? '';
  if (!rawFullName && (firstName || lastName)) {
    rawFullName = `${firstName}${lastName ? ' ' + lastName : ''}`.trim();
  }
  if (!rawFullName) {
    rawFullName = p.Username ?? p.username ?? 'Unnamed Patient';
  }
  const fullName = formatPersonName(rawFullName);

  const dob = p.DateOfBirth ?? p.dateOfBirth ?? p.dob ?? '';
  let age = p.Age ?? p.age;
  if (!age && dob) {
    const birth = new Date(dob);
    if (!isNaN(birth.getTime())) {
      const now = new Date();
      age = now.getFullYear() - birth.getFullYear();
      const m = now.getMonth() - birth.getMonth();
      if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) {
        age--;
      }
    }
  }

  const rawRelativeName = p.RelativeName ?? p.relativeName ?? p.relative?.name ?? p.emergencyContact?.name ?? '';
  const relativeName = rawRelativeName ? formatPersonName(rawRelativeName) : '';
  const relativeRelationship = p.RelativeRelationship ?? p.relativeRelationship ?? p.relativeRelation ?? p.relative?.relationship ?? 'Attendant';
  const relativePhone = p.RelativePhone ?? p.relativePhone ?? p.relative?.phone ?? p.emergencyContact?.phone ?? '';

  const bloodGroup = p.BloodGroup ?? p.bloodGroup ?? '';
  const rawCreatedAt = p.CreatedAt ?? p.createdAt ?? p.rawCreatedAt ?? p.created_at ?? null;

  let registeredAt = rawCreatedAt;
  if (registeredAt) {
    const d = new Date(registeredAt);
    if (!isNaN(d.getTime())) {
      registeredAt = d.toLocaleString('en-IN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
  }

  return {
    ...p,
    backendIndex: typeof idx === 'number' ? idx : 0,
    rawCreatedAt,
    registeredAt,
    id: patientId ? String(patientId) : `pat-${idx + 1}`,
    patientId: patientId ? String(patientId) : null,
    PatientId: patientId ? String(patientId) : null,
    userId: userId ? String(userId) : null,
    UserId: userId ? String(userId) : null,
    username: p.Username ?? p.username ?? '',
    Username: p.Username ?? p.username ?? '',
    patientMRN: mrn,
    PatientMRN: mrn,
    mrn,
    firstName,
    FirstName: firstName,
    lastName,
    LastName: lastName,
    fullName,
    FullName: fullName,
    name: fullName,
    gender: p.Gender ?? p.gender ?? 'Unspecified',
    Gender: p.Gender ?? p.gender ?? 'Unspecified',
    dob,
    dateOfBirth: dob,
    DateOfBirth: dob,
    age: Number(age) || 0,
    phone: p.Phone ?? p.phone ?? '',
    Phone: p.Phone ?? p.phone ?? '',
    email: p.Email ?? p.email ?? '',
    Email: p.Email ?? p.email ?? '',
    address: p.Address ?? p.address ?? '',
    Address: p.Address ?? p.address ?? '',
    bloodGroup,
    BloodGroup: bloodGroup,
    height: p.Height ?? p.height ?? null,
    Height: p.Height ?? p.height ?? null,
    weight: p.Weight ?? p.weight ?? null,
    Weight: p.Weight ?? p.weight ?? null,
    allergies: p.Allergies ?? p.allergies ?? '',
    Allergies: p.Allergies ?? p.allergies ?? '',
    relativeName,
    RelativeName: relativeName,
    relativeRelationship,
    RelativeRelationship: relativeRelationship,
    relativePhone,
    RelativePhone: relativePhone,
    relative: {
      name: relativeName,
      relationship: relativeRelationship,
      phone: relativePhone,
    },
    emergencyContact: {
      name: relativeName,
      phone: relativePhone,
    },
    isGuest: Boolean(p.IsGuest ?? p.isGuest),
    IsGuest: Boolean(p.IsGuest ?? p.isGuest),
    isActive: p.IsActive !== undefined ? Boolean(p.IsActive) : (p.isActive !== undefined ? Boolean(p.isActive) : true),
    IsActive: p.IsActive !== undefined ? Boolean(p.IsActive) : (p.isActive !== undefined ? Boolean(p.isActive) : true),
    status: p.Status || p.status || (p.IsActive === false ? 'Inactive' : 'Active OPD'),
    department: p.Department || p.department || 'General Internal Medicine',
    assignedDoctorId: p.DoctorId || p.doctorId || p.assignedDoctorId || '',
    assignedDoctorName: (p.DoctorName || p.doctorName || p.assignedDoctorName) ? formatDoctorDisplayName(p.DoctorName || p.doctorName || p.assignedDoctorName) : '',
    admissionType: p.AdmissionType || p.admissionType || 'Outpatient (OPD)',
  };
};

export const superAdminPatientService = {
  /**
   * 1. List patients with search, dynamic filters & pagination
   * GET /superadmin/patients
   *
   * @param {Object} options
   * @param {string} [options.search]
   * @param {number} [options.page]
   * @param {number} [options.pageSize]
   * @param {Object} [options.filters] - e.g. { BloodGroup: 'B+', Gender: 'Female' }
   * @returns {Promise<{ patients: Array, meta: Object, message: string, raw: any }>}
   */
  getPatients: async (options = {}, axiosConfig = {}) => {
    const { search = '', page = 1, pageSize = 10, filters = {}, forceRefresh, ...otherFilters } = options;
    const combinedFilters = { ...filters, ...otherFilters };

    const queryParams = new URLSearchParams();
    queryParams.set('page', String(Math.max(1, Number(page) || 1)));
    queryParams.set('pageSize', String(Math.min(100, Math.max(1, Number(pageSize) || 10))));

    if (search && String(search).trim()) {
      queryParams.set('search', String(search).trim());
    }

    const clientSideFilters = {};
    for (const [key, value] of Object.entries(combinedFilters)) {
      if (value !== undefined && value !== null && value !== '' && value !== 'All') {
        const cleanKey = key.replace(/^filter\[/, '').replace(/\]$/, '');
        if (cleanKey.toLowerCase() === 'status' || cleanKey.toLowerCase() === 'department') {
          clientSideFilters[cleanKey.toLowerCase()] = String(value).trim().toLowerCase();
        } else {
          const filterKey = key.startsWith('filter[') ? key : `filter[${key}]`;
          queryParams.set(filterKey, String(value).trim());
        }
      }
    }

    const requestConfig = forceRefresh ? { forceRefresh: true, ...axiosConfig } : axiosConfig;
    const response = await axiosInstance.get(`/superadmin/patients?${queryParams.toString()}`, requestConfig);
    const data = response.data;
    const rawList = Array.isArray(data?.data) ? data.data : (Array.isArray(data) ? data : []);
    let patients = rawList.map((p, idx) => normalizePatientRecord(p, idx));

    if (clientSideFilters.status) {
      patients = patients.filter((p) => {
        const s = String(p.status || '').toLowerCase();
        return s.includes(clientSideFilters.status) || clientSideFilters.status.includes(s);
      });
    }

    if (clientSideFilters.department) {
      patients = patients.filter((p) => {
        const d = String(p.department || '').toLowerCase();
        return d.includes(clientSideFilters.department) || clientSideFilters.department.includes(d);
      });
    }

    const meta = data?.meta ? {
      ...data.meta,
      total: (clientSideFilters.status || clientSideFilters.department) ? patients.length : (data.meta.total ?? patients.length),
    } : {
      total: patients.length,
      page: Number(page) || 1,
      pageSize: Number(pageSize) || 10,
      totalPages: Math.max(1, Math.ceil(patients.length / (Number(pageSize) || 10))),
      overallTotal: patients.length,
    };

    return {
      patients,
      meta,
      message: data?.message || `${patients.length} patient(s) found.`,
      raw: data,
    };
  },

  /**
   * 2. Get one patient's complete profile by numeric PatientId or username
   * GET /superadmin/patients/:key
   *
   * @param {string|number} key - numeric PatientId or username
   * @returns {Promise<Object>} normalized patient profile
   */
  getPatientByIdOrUsername: async (key) => {
    if (!key) {
      throw new Error('Patient ID or username is required to fetch patient record.');
    }
    const response = await axiosInstance.get(`/superadmin/patients/${encodeURIComponent(key)}`);
    const data = response.data?.data || response.data;
    return normalizePatientRecord(data);
  },
};

export default superAdminPatientService;

