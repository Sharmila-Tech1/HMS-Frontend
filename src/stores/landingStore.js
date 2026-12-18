import { create } from 'zustand';
import axiosInstance from '../axios/axios';
import { initialDoctors, HOSPITAL_DEPARTMENTS } from '../portals/superadmin/data/mockData';
import { DOCTORS_DATA } from '../features/doctors/data/doctors';
import { DEFAULT_DOCTOR_IMAGE, resolveDoctorImageUrl } from '../utils/imageUrl.js';

const LANDING_DOCTORS_CACHE_KEY = 'hms_db_doctors_cache_v3';

export const parseConsultationFee = (doc) => {
  if (!doc || typeof doc !== 'object') return null;
  const raw =
    doc.ConsultationFee !== undefined
      ? doc.ConsultationFee
      : doc.consultationFee !== undefined
        ? doc.consultationFee
        : doc.consultation_fee;
  if (raw === null || raw === undefined || String(raw).trim() === '') return null;
  const num = Number(raw);
  return Number.isFinite(num) && num >= 0 ? num : null;
};

/**
 * Normalizes a raw doctor record from /patient-appointments/landing-doctors
 * into standard UI shape compatible with AppointmentWizard, PatientRegisterModal, and DoctorsPreview.
 * Returns: { DoctorId, DoctorName, DepartmentId, DepartmentName, ConsultationFee }
 */
export const normalizeLandingDoctor = (doc, idx = 0) => {
  const rawId = doc.DoctorId ?? doc.doctorId ?? doc.id ?? idx + 1;
  const numId = Number(rawId) || rawId;
  const strId = String(rawId);

  const rawDeptId = doc.DepartmentId ?? doc.departmentId ?? null;
  const deptId =
    rawDeptId !== null && rawDeptId !== undefined && String(rawDeptId).trim() !== ''
      ? String(rawDeptId).trim()
      : null;
  const deptName =
    doc.DepartmentName ||
    doc.departmentName ||
    doc.Department ||
    doc.department ||
    doc.Specialization ||
    doc.specialization ||
    doc.specialty ||
    'General Medicine';

  const firstName = doc.first_name || doc.FirstName || doc.firstName || '';
  const lastName = doc.last_name || doc.LastName || doc.lastName || '';
  let name = doc.DoctorName || doc.doctorName || doc.name || doc.fullName || doc.FullName || '';

  if (!name && (firstName || lastName)) {
    name = `Dr. ${[firstName, lastName].filter(Boolean).join(' ')}`.trim();
  } else if (name && !name.startsWith('Dr.')) {
    name = `Dr. ${name}`;
  } else if (!name) {
    name = `Dr. Specialist ${rawId}`;
  }

  const fee = parseConsultationFee(doc);

  const rawDays = doc.AvailableDays || doc.availableDays || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  const availableDays = Array.isArray(rawDays)
    ? rawDays.map((d) => String(d).trim().slice(0, 3)).filter(Boolean)
    : String(rawDays).split(',').map((d) => d.trim().slice(0, 3)).filter(Boolean);

  const timings =
    doc.ShiftTime || doc.shiftTime || doc.OpdTimings || doc.opdTimings || '09:00 AM - 02:00 PM';
  const room = doc.OpdCabin || doc.roomNumber || doc.opdCabin || 'OPD Suite 201';
  const qual = doc.qualificationDegree || doc.qualification || doc.QualificationDegree || doc.Qualification || 'MBBS, MD';
  const exp = Number(doc.yearsOfExperience ?? doc.years_of_experience ?? doc.experience ?? 8);
  const rating = Number(doc.rating ?? 4.9);
  const duty = doc.DutyStatus || doc.dutyStatus || doc.status || 'On Duty';
  const isActive = doc.isActive !== false && doc.status !== 'Inactive' && duty !== 'Inactive';

  // Resolve ProfileImageUrl from backend (<server without /api/v1> + ProfileImageUrl); fallback if null
  const fallbackStatic = DOCTORS_DATA[idx % DOCTORS_DATA.length] || DOCTORS_DATA[0];
  const resolvedRemoteImage = resolveDoctorImageUrl(doc);
  const image = resolvedRemoteImage || fallbackStatic?.image || DEFAULT_DOCTOR_IMAGE;

  return {
    ...doc,
    id: numId,
    strId,
    doctorId: strId,
    DoctorId: numId,
    name,
    first_name: firstName,
    last_name: lastName,
    firstName,
    lastName,
    DepartmentId: deptId,
    departmentId: deptId,
    DepartmentName: deptName,
    departmentName: deptName,
    department: deptName,
    specialty: deptName,
    specialization: deptName,
    ConsultationFee: fee,
    consultationFee: fee,
    fee,
    availableDays: availableDays.length > 0 ? availableDays : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    opdTimings: timings,
    shiftTime: timings,
    roomNumber: room,
    opdCabin: room,
    qualification: qual,
    qualifications: Array.isArray(qual) ? qual : String(qual).split(',').map((q) => q.trim()).filter(Boolean),
    experience: exp,
    yearsOfExperience: exp,
    rating,
    dutyStatus: duty,
    status: duty,
    ProfileImageUrl: doc.ProfileImageUrl ?? doc.profileImageUrl ?? null,
    profileImageUrl: resolvedRemoteImage,
    profilePictureUrl: resolvedRemoteImage,
    image,
    avatar: image,
    isActive,
    _isLive: Boolean(doc._isLive ?? (doc.DoctorId !== undefined || doc.DepartmentId !== undefined)),
  };
};

export const useLandingStore = create((set, get) => ({
  // Data Collections
  doctors: (() => {
    try {
      sessionStorage.removeItem('hms_db_doctors_cache');
      sessionStorage.removeItem('hms_db_doctors_cache_v2');
      const cached = sessionStorage.getItem(LANDING_DOCTORS_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        // Only use cache if it has DepartmentId / live structure
        if (Array.isArray(parsed) && parsed.length > 0 && parsed[0]?.DepartmentId !== undefined) {
          return parsed.map((d, i) => normalizeLandingDoctor(d, i));
        }
      }
    } catch (_) { }
    return [];
  })(),
  departments: (() => {
    const deptMap = new Map();
    (initialDoctors || []).forEach((d, i) => {
      const name = d.specialty || d.department || 'Cardiology';
      const key = name.toLowerCase();
      if (!deptMap.has(key)) {
        deptMap.set(key, {
          id: String(d.id || i + 1),
          departmentId: Number(d.id || i + 1),
          DepartmentId: Number(d.id || i + 1),
          name,
          departmentName: name,
          DepartmentName: name,
          tagline: `${name} Care & Specialist Consultation`,
        });
      }
    });
    return Array.from(deptMap.values());
  })(),
  specialities: HOSPITAL_DEPARTMENTS || [],

  // Loading & Error States
  isLoadingDoctors: false,
  isLoadingSpecialities: false,
  doctorsError: null,
  specialitiesError: null,
  hasFetchedDoctors: false,
  hasFetchedSpecialities: false,
  inFlightDoctorPromise: null,
  inFlightSpecPromise: null,

  /**
   * 1. Fetch Doctors Catalog ONCE with in-flight deduplication & session caching.
   * Public API: GET /patient-appointments/landing-doctors
   * Query: ?departmentId=<number> (optional; non-number returns 422)
   */
  fetchDoctors: async (departmentId = null, force = false) => {
    const state = get();
    const hasDeptFilter =
      departmentId !== null &&
      departmentId !== undefined &&
      departmentId !== 'All' &&
      String(departmentId).trim() !== '';

    if (!force && !hasDeptFilter && state.hasFetchedDoctors && state.doctors.length > 0 && state.doctors[0]?._isLive) {
      return state.doctors;
    }

    if (!hasDeptFilter && state.inFlightDoctorPromise) {
      return state.inFlightDoctorPromise;
    }

    const promise = (async () => {
      set({ isLoadingDoctors: true, doctorsError: null });
      try {
        const queryParams = {};
        if (hasDeptFilter) {
          const num = Number(departmentId);
          if (!isNaN(num) && num > 0) {
            queryParams.departmentId = num;
          }
        }

        // Public Landing Page Doctors API (no login, no token, public safe)
        const res = await axiosInstance.get('/patient-appointments/landing-doctors', {
          params: Object.keys(queryParams).length > 0 ? queryParams : undefined,
          skipAuth: true,
          forceRefresh: Boolean(force),
          headers: { Authorization: '' },
          timeout: 15000,
        });

        const rawDocs = res.data?.data || res.data || [];

        if (Array.isArray(rawDocs) && rawDocs.length > 0) {
          const formatted = rawDocs.map((doc, idx) => normalizeLandingDoctor(doc, idx));
          const activeDocs = formatted.filter((d) => d.isActive !== false);
          const finalDocs = activeDocs.length > 0 ? activeDocs : formatted;

          // Dynamically extract unique active Departments from real live doctors
          const deptMap = new Map();
          finalDocs.forEach((d) => {
            const deptName = d.DepartmentName || d.department;
            if (deptName) {
              const key = deptName.toLowerCase();
              if (!deptMap.has(key)) {
                deptMap.set(key, {
                  id: String(d.DepartmentId || d.departmentId || key),
                  departmentId: d.DepartmentId || d.departmentId || null,
                  DepartmentId: d.DepartmentId || d.departmentId || null,
                  name: deptName,
                  departmentName: deptName,
                  DepartmentName: deptName,
                  tagline: `${deptName} Specialist Consultation`,
                });
              }
            }
          });

          const dynamicDepts = Array.from(deptMap.values()).sort((a, b) => a.name.localeCompare(b.name));
          const dynamicSpecs = dynamicDepts.map((d) => d.name);

          set((prev) => ({
            doctors: hasDeptFilter ? prev.doctors : finalDocs,
            departments: dynamicDepts.length > 0 ? dynamicDepts : prev.departments,
            specialities: dynamicSpecs.length > 0 ? dynamicSpecs : prev.specialities,
            isLoadingDoctors: false,
            hasFetchedDoctors: !hasDeptFilter ? true : prev.hasFetchedDoctors,
            inFlightDoctorPromise: null,
          }));

          if (!hasDeptFilter) {
            try {
              sessionStorage.setItem(LANDING_DOCTORS_CACHE_KEY, JSON.stringify(finalDocs));
            } catch (_) { }
          }

          return finalDocs;
        } else {
          set({ isLoadingDoctors: false, hasFetchedDoctors: true, inFlightDoctorPromise: null });
          return get().doctors;
        }
      } catch (err) {
        console.warn('LandingStore: GET /patient-appointments/landing-doctors note:', err.message);
        const currentDocs = get().doctors;
        const deptMap = new Map();
        currentDocs.forEach((d) => {
          const name = d.DepartmentName || d.department || d.specialty;
          if (name) {
            const key = name.toLowerCase();
            if (!deptMap.has(key)) {
              deptMap.set(key, {
                id: String(d.DepartmentId || d.departmentId || key),
                departmentId: d.DepartmentId || d.departmentId || null,
                DepartmentId: d.DepartmentId || d.departmentId || null,
                name,
                departmentName: name,
                DepartmentName: name,
                tagline: `${name} Care & Specialist Consultation`,
              });
            }
          }
        });
        const fallbackDepts = Array.from(deptMap.values());

        set({
          doctorsError: err.response?.data?.message || err.message || 'Unable to connect to hospital database.',
          departments: fallbackDepts.length > 0 ? fallbackDepts : get().departments,
          isLoadingDoctors: false,
          hasFetchedDoctors: true,
          inFlightDoctorPromise: null,
        });
        return get().doctors;
      }
    })();

    if (!hasDeptFilter) {
      set({ inFlightDoctorPromise: promise });
    }
    return promise;
  },

  /**
   * 2. Build Department list dynamically from Landing Doctors (Per 17 Nov Spec).
   * Note: GET /doctors/departments requires a token and is NOT public.
   * For the public landing page, the department filter is built from landing-doctors.
   */
  fetchSpecialities: async (force = false) => {
    const state = get();
    if (!force && state.hasFetchedSpecialities && state.specialities.length > 0 && state.departments.length > 0) {
      return state.specialities;
    }

    if (state.inFlightSpecPromise) {
      return state.inFlightSpecPromise;
    }

    const promise = (async () => {
      set({ isLoadingSpecialities: true, specialitiesError: null });
      try {
        // Ensure doctors are loaded first
        let docs = state.doctors;
        if (!state.hasFetchedDoctors || docs.length === 0 || force) {
          docs = await get().fetchDoctors(null, force);
        }

        if (Array.isArray(docs) && docs.length > 0) {
          const deptMap = new Map();
          docs.forEach((d) => {
            const name = d.DepartmentName || d.department || d.specialization;
            if (name) {
              const key = name.toLowerCase();
              if (!deptMap.has(key)) {
                deptMap.set(key, {
                  id: String(d.DepartmentId || d.departmentId || key),
                  departmentId: d.DepartmentId || d.departmentId || null,
                  DepartmentId: d.DepartmentId || d.departmentId || null,
                  name,
                  departmentName: name,
                  DepartmentName: name,
                  tagline: `${name} Specialist Consultation`,
                });
              }
            }
          });

          const uniqueDepts = Array.from(deptMap.values()).sort((a, b) => a.name.localeCompare(b.name));
          const uniqueSpecs = uniqueDepts.map((d) => d.name);

          if (uniqueSpecs.length > 0) {
            set({
              departments: uniqueDepts,
              specialities: uniqueSpecs,
              isLoadingSpecialities: false,
              hasFetchedSpecialities: true,
              inFlightSpecPromise: null,
            });
            return uniqueSpecs;
          }
        }

        set({ isLoadingSpecialities: false, hasFetchedSpecialities: true, inFlightSpecPromise: null });
        return get().specialities;
      } catch (err) {
        console.warn('LandingStore: fetchSpecialities note:', err.message);
        set({
          specialitiesError: err.message,
          isLoadingSpecialities: false,
          inFlightSpecPromise: null,
        });
        return get().specialities;
      }
    })();

    set({ inFlightSpecPromise: promise });
    return promise;
  },

  /**
   * 3. ZERO-NETWORK client-side filtering by DepartmentId or Name.
   * Completely eliminates unneeded HTTP calls when user toggles dropdowns.
   */
  getDoctorsBySpeciality: (deptOrId) => {
    const all = get().doctors;
    if (!deptOrId || deptOrId === 'All') return all;

    const targetStr = String(deptOrId).trim();
    const numId = targetStr !== '' ? Number(targetStr) : NaN;
    const byId = all.filter((d) => {
      const docDeptId = d.DepartmentId ?? d.departmentId;
      if (docDeptId === null || docDeptId === undefined) return false;
      const docDeptStr = String(docDeptId).trim();
      if (docDeptStr === '') return false;
      if (docDeptStr === targetStr) return true;
      return !Number.isNaN(numId) && numId > 0 && Number(docDeptStr) === numId;
    });
    if (byId.length > 0) return byId;

    const clean = targetStr.toLowerCase();
    const filtered = all.filter((d) => {
      const s = String(
        d.DepartmentName || d.departmentName || d.department || d.specialty || d.specialization || ''
      ).toLowerCase().trim();
      return s === clean || s.includes(clean) || clean.includes(s);
    });

    return filtered.length > 0 ? filtered : all;
  },
}));

export default useLandingStore;

if (typeof window !== 'undefined') {
  window.addEventListener('hms_doctors_updated', () => {
    try {
      sessionStorage.removeItem(LANDING_DOCTORS_CACHE_KEY);
    } catch (_) { }
    useLandingStore.setState({ hasFetchedDoctors: false });
  });
}


