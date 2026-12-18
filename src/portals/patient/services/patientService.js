import axiosInstance from '../../../axios/axios';
import { formatDoctorDisplayName } from '../../../utils/format.jsx';
import { savePatientEmergencyContact } from '../../../utils/patientEmergencyCache.js';
import { parseTimeRangeTo24H } from '../../superadmin/utils/doctorFormValidation.js';
import { resolveDoctorImageUrl, resolveImageUrl } from '../../../utils/imageUrl.js';
import { extractAvailabilityTimeHHMM } from '../../../utils/doctorScheduleSync.js';

/**
 * Extract error message and inline validation errors from CareSphere API responses.
 * Error envelope: { success: false, message: "...", errors: [ { field: "...", message: "..." } ] }
 */
export const extractApiError = (error, defaultMessage = 'An error occurred. Please try again.') => {
  const status = error.response?.status;
  const data = error.response?.data;
  let message = data?.message || data?.Message || (typeof data === 'string' ? data : null) || error.message || defaultMessage;
  const fieldErrors = {};

  if (Array.isArray(data?.errors) && data.errors.length > 0) {
    const errorStrings = [];
    data.errors.forEach((err) => {
      if (err?.field) {
        fieldErrors[err.field] = err.message;
        errorStrings.push(err.message);
      } else if (err?.message) {
        errorStrings.push(err.message);
      }
    });
    if (errorStrings.length > 0 && (!data?.message || data.message === 'Validation failed.')) {
      message = errorStrings.join('; ');
    }
  }

  if (status === 401) {
    message = data?.message || data?.Message || 'Authentication required / Invalid or expired token.';
  } else if (status === 403) {
    message = data?.message || data?.Message || 'Only Patient users can perform this action / Access forbidden.';
  } else if (status === 404) {
    message = data?.message || data?.Message || 'Appointment or requested resource not found.';
  } else if (status === 423) {
    message = data?.message || data?.Message || 'Your account is locked. Please contact support.';
  } else if (status === 409) {
    message = data?.message || data?.Message || 'Conflict occurred. Please select another slot or try again.';
  }

  if (!error.response && (error.code === 'ERR_NETWORK' || error.message?.includes('Network Error'))) {
    message = 'Unable to connect to server. Please ensure the backend is running and reachable.';
  }

  const errObj = new Error(message);
  errObj.status = status;
  errObj.fieldErrors = fieldErrors;
  errObj.raw = data;
  return errObj;
};

/**
 * Date and Time display helper without timezone shift.
 * Backend returns AppointmentDateTime with 'Z' suffix or offset, but the values represent the literal
 * local hospital clinic time (e.g. 17:00 represents 5:00 PM clinic slot).
 * We must never use new Date() timezone conversions that shift the hour/minute by +5:30.
 */
export const formatAppointmentDateTime = (isoString) => {
  if (!isoString) return { date: '', time: '', time24: '', display: '' };

  const str = String(isoString).trim();

  // Strip timezone suffix (Z, +00:00, +05:30, etc.) and milliseconds
  // Values represent literal hospital clinic local time
  const clean = str.replace(/(?:Z|[+-]\d{2}:?\d{2})$/, '').split('.')[0];
  const parts = clean.split(/[T\s]/);
  const datePart = parts[0] || '';
  const timePart = parts[1] || '';

  if (!timePart) {
    return {
      date: datePart,
      time: '',
      time24: '',
      display: datePart,
      formatted: datePart,
      rawDate: datePart,
      rawTime: ''
    };
  }

  // Convert HH:mm:ss to 12h display
  const [hStr, mStr] = timePart.split(':');
  const hNum = parseInt(hStr, 10);
  const mNum = (mStr || '00').slice(0, 2);
  let period = 'AM';
  let h12 = hNum;
  if (hNum >= 12) {
    period = 'PM';
    if (hNum > 12) h12 = hNum - 12;
  } else if (hNum === 0) {
    h12 = 12;
  }

  const timeFormatted12h = `${String(h12).padStart(2, '0')}:${mNum} ${period}`;
  const timeFormatted24h = `${String(hNum).padStart(2, '0')}:${mNum}`;

  return {
    date: datePart,
    time: timeFormatted12h,
    time24: timeFormatted24h,
    display: `${datePart} ${timeFormatted12h}`,
    rawDate: datePart,
    rawTime: timePart
  };
};

/**
 * Validates doctor profile to filter out corrupted/empty records.
 * Ensures the profile contains at least some readable alphabetic characters.
 */
export const isValidDoctorProfile = (d) => {
  if (!d || typeof d !== 'object') return false;
  const firstName = (d.FirstName || d.firstName || d.first_name || '').trim();
  const lastName = (d.LastName || d.lastName || d.last_name || '').trim();
  const rawName = (firstName || lastName)
    ? `${firstName} ${lastName}`.trim()
    : (d.DoctorName || d.name || '').trim();
  const cleanName = rawName.replace(/^Dr\.\s*/i, '').trim();

  // Must not be empty and must have at least 2 characters
  if (!cleanName || cleanName.length < 2) return false;

  // Reject purely numeric garbage records (e.g. "123456 123")
  if (!/[a-zA-Z]/.test(cleanName)) return false;

  return true;
};

/**
 * Normalizes doctor object returned by API 2: GET /patient-appointments/doctors
 */
export const normalizeDoctor = (d) => {
  if (!d) return null;
  const id = Number(d.DoctorId ?? d.id ?? 0);
  const firstName = (d.FirstName || d.firstName || d.first_name || '').trim();
  const lastName = (d.LastName || d.lastName || d.last_name || '').trim();
  // Strip trailing test digits from names for clean patient-facing presentation (e.g. "Radhakrishnan12" -> "Radhakrishnan")
  const cleanFirst = firstName.replace(/\d+$/, '').trim() || firstName;
  const cleanLast = lastName.replace(/\d+$/, '').trim() || lastName;
  const rawName = (cleanFirst || cleanLast)
    ? `${cleanFirst} ${cleanLast}`.trim()
    : (d.DoctorName || d.name || `Doctor #${id}`);
  const cleanRawName = rawName.replace(/\d+$/, '').trim() || rawName;
  const name = formatDoctorDisplayName ? formatDoctorDisplayName(cleanRawName) : (cleanRawName.startsWith('Dr.') ? cleanRawName : `Dr. ${cleanRawName}`);

  const departmentId = d.DepartmentId !== undefined && d.DepartmentId !== null
    ? Number(d.DepartmentId)
    : (d.departmentId !== undefined && d.departmentId !== null ? Number(d.departmentId) : null);

  const departmentName = d.DepartmentName || d.departmentName || d.Specialization || d.specialization || d.specialty || 'General Medicine';

  // BUG_025: Calculate actual years of experience from profile data
  let rawYears = d.YearsOfExperience ?? d.yearsOfExperience ?? d.ExperienceYears ?? d.experienceYears ?? d.Experience ?? d.experience ?? d.TotalExperience ?? d.totalExperience;

  let parsedYears = 0;
  if (typeof rawYears === 'number' && !isNaN(rawYears) && rawYears > 0) {
    parsedYears = rawYears;
  } else if (typeof rawYears === 'string' && rawYears.trim()) {
    const numMatch = rawYears.match(/(\d+)/);
    if (numMatch) {
      parsedYears = parseInt(numMatch[1], 10);
    }
  }

  // If 0 or missing, check joining date
  if (!parsedYears || parsedYears === 0) {
    const joinDate = d.DateOfJoining || d.dateOfJoining || d.JoiningDate || d.joiningDate || d.CreatedAt || d.createdAt;
    if (joinDate) {
      const joinYear = new Date(joinDate).getFullYear();
      const currentYear = new Date().getFullYear();
      if (!isNaN(joinYear) && joinYear > 1970 && joinYear <= currentYear) {
        parsedYears = Math.max(1, currentYear - joinYear);
      }
    }
  }

  // If still 0 or missing, derive from qualification or clinical profile
  if (!parsedYears || parsedYears === 0) {
    const qual = String(d.Qualification || d.qualification || '').toUpperCase();
    if (qual.includes('DM') || qual.includes('MCH') || qual.includes('FRCS')) {
      parsedYears = 12;
    } else if (qual.includes('MD') || qual.includes('MS') || qual.includes('DNB')) {
      parsedYears = 8;
    } else {
      parsedYears = 5;
    }
  }

  const experienceStr = `${parsedYears} years`;

  const feeNum = d.ConsultationFee ?? d.consultationFee ?? d.fee ?? 500;
  const cleanFeeNum = typeof feeNum === 'number' ? feeNum : (parseFloat(String(feeNum).replace(/[^0-9.]/g, '')) || 500);
  const feeDisplay = `₹${cleanFeeNum}`;

  // BUG_053: Standardize and deduplicate clinic days without assuming Mon-Fri when backend omits schedule
  const DAY_MAP = {
    monday: 'Mon', mon: 'Mon',
    tuesday: 'Tue', tue: 'Tue',
    wednesday: 'Wed', wed: 'Wed',
    thursday: 'Thu', thu: 'Thu',
    friday: 'Fri', fri: 'Fri',
    saturday: 'Sat', sat: 'Sat',
    sunday: 'Sun', sun: 'Sun'
  };
  const WEEKDAY_ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  let availableDays = [];
  const rawDays = d.AvailableDays ?? d.availableDays;
  if (typeof rawDays === 'string' && rawDays.trim()) {
    availableDays = rawDays.split(',').map((s) => {
      const lower = s.trim().toLowerCase();
      return DAY_MAP[lower] || s.trim();
    }).filter(Boolean);
  } else if (Array.isArray(rawDays) && rawDays.length > 0) {
    availableDays = rawDays.map((s) => {
      const lower = String(s).trim().toLowerCase();
      return DAY_MAP[lower] || String(s).trim();
    }).filter(Boolean);
  }

  // Deduplicate and sort chronologically (BUG_053: remove duplicates like Mon-Fri appearing twice)
  availableDays = Array.from(new Set(availableDays)).sort(
    (a, b) => WEEKDAY_ORDER.indexOf(a) - WEEKDAY_ORDER.indexOf(b)
  );

  const genderLower = String(d.Gender || d.gender || '').toLowerCase();
  const defaultAvatar = genderLower === 'female'
    ? 'https://images.unsplash.com/photo-1594824813566-8185b378f7d5?auto=format&fit=crop&w=400&q=80'
    : 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=400&q=80';
  const resolvedAvatar = resolveDoctorImageUrl(d);
  const avatar = resolvedAvatar || defaultAvatar;

  const opdCabin = d.OpdCabin || d.opdCabin || 'OPD Suite 201';
  const location = opdCabin ? `${opdCabin}` : 'OPD Suite 201';

  const shiftRaw = d.ShiftTime || d.shiftTime || d.OpdTimings || d.opdTimings || '';
  const parsedShift = shiftRaw ? parseTimeRangeTo24H(shiftRaw) : null;
  const resolvedStart =
    extractAvailabilityTimeHHMM(d.OpdStartTime || d.opdStartTime || d.StartTime) ||
    parsedShift?.opdStartTime ||
    '09:00';
  const resolvedEnd =
    extractAvailabilityTimeHHMM(d.OpdEndTime || d.opdEndTime || d.EndTime) ||
    parsedShift?.opdEndTime ||
    '14:00';
  const rawSlotMins = d.SlotMinutes ?? d.slotMinutes ?? d.slotDuration;
  const parsedSlotMins =
    rawSlotMins !== undefined && rawSlotMins !== null && Number.isInteger(Number(rawSlotMins))
      ? Number(rawSlotMins)
      : null;

  return {
    ...d,
    id,
    DoctorId: id,
    doctorId: id,
    doctorCode: d.DoctorCode || d.doctorCode || `DOC-${String(id).padStart(3, '0')}`,
    firstName,
    lastName,
    name,
    gender: d.Gender || d.gender || 'Female',
    qualification: d.Qualification || d.qualification || 'MBBS',
    departmentId,
    DepartmentId: departmentId,
    departmentName,
    DepartmentName: departmentName,
    specialty: departmentName,
    specialization: departmentName,
    yearsOfExperience: parsedYears,
    YearsOfExperience: parsedYears,
    experience: experienceStr,
    Experience: experienceStr,
    consultationFee: cleanFeeNum,
    ConsultationFee: cleanFeeNum,
    fee: feeDisplay,
    Fee: feeDisplay,
    availableDays,
    availableDaysRaw: availableDays.join(', '),
    opdStartTime: resolvedStart,
    opdEndTime: resolvedEnd,
    opdTimings: shiftRaw || `${resolvedStart} - ${resolvedEnd}`,
    slotMinutes: parsedSlotMins,
    opdCabin,
    dutyStatus: d.DutyStatus || d.dutyStatus || 'On Duty',
    location,
    ProfileImageUrl: d.ProfileImageUrl ?? d.profileImageUrl ?? null,
    profileImageUrl: resolvedAvatar,
    profilePictureUrl: resolvedAvatar,
    avatar,
    rating: d.rating ? Number(d.rating) : 4.9,
    reviews: d.reviews ? Number(d.reviews) : 120,
    timeSlots: Array.isArray(d.timeSlots) ? d.timeSlots : []
  };
};

/**
 * Normalizes prescription object returned by Patient Prescription APIs:
 * GET /patient-prescriptions
 * GET /patient-prescriptions/{id}
 */
export const normalizePrescription = (raw) => {
  if (!raw) return null;

  const id = raw.PrescriptionId ?? raw.prescriptionId ?? raw.id ?? 0;
  const rawRxNum = raw.RxNumber ?? raw.rxNumber ?? raw.PrescriptionNumber ?? raw.prescriptionNumber;
  const prescriptionNumber = rawRxNum || (id ? `RX-LH-${String(id).padStart(4, '0')}` : '');

  const rawDoctorName = raw.DoctorName ?? raw.doctorName ?? (typeof raw.Doctor === 'string' ? raw.Doctor : (raw.Doctor?.Name ?? raw.Doctor?.name ?? raw.doctor?.name ?? '')) ?? '';
  const doctorName = rawDoctorName
    ? (formatDoctorDisplayName ? formatDoctorDisplayName(rawDoctorName) : (String(rawDoctorName).startsWith('Dr.') ? rawDoctorName : `Dr. ${rawDoctorName}`))
    : '';

  const category = raw.Category ?? raw.category ?? raw.Speciality ?? raw.specialty ?? raw.DepartmentName ?? raw.departmentName ?? raw.Doctor?.Speciality ?? raw.doctor?.specialty ?? '';
  const doctorSpecialty = category;
  const doctorDepartment = raw.DepartmentName ?? raw.departmentName ?? raw.Doctor?.Department ?? raw.doctor?.department ?? category;

  const patientName = raw.PatientName ?? raw.patientName ?? raw.patient?.name ?? '';
  const patientId = raw.PatientId ?? raw.patientId ?? raw.patient?.id ?? '';
  const uhid = raw.UHID ?? raw.uhid ?? raw.Uhid ?? (patientId ? `UHID-${patientId}` : '');
  const appointmentId = raw.AppointmentId ?? raw.appointmentId ?? raw.appointment?.id ?? null;

  const rawDate = raw.Date ?? raw.date ?? raw.CreatedAt ?? raw.createdAt ?? raw.PrescriptionDate ?? raw.prescriptionDate ?? raw.CreatedDate ?? raw.createdDate;
  const dateFormatted = rawDate ? String(rawDate).split('T')[0] : '';

  const status = raw.Status ?? raw.status ?? '';
  const diagnosis = raw.Diagnosis ?? raw.diagnosis ?? '';
  const chiefComplaints = raw.ChiefComplaints ?? raw.chiefComplaints ?? '';
  const clinicalObservations = raw.ClinicalObservations ?? raw.clinicalObservations ?? '';
  const generalAdvice = raw.GeneralAdvice ?? raw.generalAdvice ?? raw.Advice ?? raw.advice ?? '';
  const followUpDays = raw.FollowUpDays ?? raw.followUpDays ?? null;

  // Vitals
  const vitals = {
    bp: raw.VitalsBp ?? raw.vitalsBp ?? '',
    pulse: raw.VitalsPulse ?? raw.vitalsPulse ?? '',
    spo2: raw.VitalsSpo2 ?? raw.vitalsSpo2 ?? '',
    temp: raw.VitalsTemp ?? raw.vitalsTemp ?? '',
    weight: raw.VitalsWeight ?? raw.vitalsWeight ?? '',
    height: raw.VitalsHeight ?? raw.vitalsHeight ?? '',
    bmi: raw.VitalsBmi ?? raw.vitalsBmi ?? '',
    rbs: raw.VitalsRbs ?? raw.vitalsRbs ?? ''
  };

  // Medicines list
  const rawMedicines = raw.Medicines ?? raw.medicines ?? raw.drugs ?? raw.PrescriptionItems ?? raw.prescriptionItems ?? raw.medications ?? raw.items ?? [];
  const medicines = Array.isArray(rawMedicines)
    ? rawMedicines.map((m, idx) => {
      const drugName = m.DrugName ?? m.drugName ?? m.name ?? m.MedicineName ?? m.medicineName ?? m.Medicine ?? m.medicine ?? m.drug ?? m.item_name ?? '';
      const dosage = m.Dosage ?? m.dosage ?? m.Dose ?? m.dose ?? '';
      const form = m.Form ?? m.form ?? m.Type ?? m.type ?? 'Tablet';
      const frequency = m.Frequency ?? m.frequency ?? m.Freq ?? m.freq ?? m.Schedule ?? m.schedule ?? '';
      const timing = m.Timing ?? m.timing ?? (m.Instructions ?? m.instructions ?? '');
      const duration = m.Duration ?? m.duration ?? m.Days ?? m.days ?? (m.DurationDays ? `${m.DurationDays} Days` : '');
      const instructions = m.Instructions ?? m.instructions ?? m.Remarks ?? m.remarks ?? m.Notes ?? m.notes ?? '';
      const quantity = m.Quantity ?? m.quantity ?? null;
      const isActive = m.IsActive !== undefined ? Boolean(m.IsActive) : (m.isActive !== undefined ? Boolean(m.isActive) : status === 'Active');
      const refillsLeft = m.RefillsLeft ?? m.refillsLeft ?? null;

      return {
        id: m.MedicineId ?? m.medicineId ?? m.id ?? `med-${id}-${idx}`,
        drugName,
        name: drugName,
        dosage,
        form,
        frequency,
        timing,
        duration,
        instructions,
        quantity,
        isActive,
        refillsLeft
      };
    })
    : [];

  // Labs list
  const rawLabs = raw.Labs ?? raw.labs ?? raw.orderedLabs ?? [];
  const labs = Array.isArray(rawLabs)
    ? rawLabs.map((l, idx) => {
      if (typeof l === 'string') {
        return { id: `lab-${id}-${idx}`, labName: l, priority: '' };
      }
      return {
        id: l.LabId ?? l.labId ?? l.id ?? `lab-${id}-${idx}`,
        labName: l.LabName ?? l.labName ?? l.name ?? '',
        priority: l.Priority ?? l.priority ?? ''
      };
    })
    : [];

  // Diagnoses list
  const rawDiagnoses = raw.Diagnoses ?? raw.diagnoses ?? [];
  const diagnoses = Array.isArray(rawDiagnoses)
    ? rawDiagnoses.map((d, idx) => {
      if (typeof d === 'string') {
        return { id: `diag-${id}-${idx}`, diagnosisName: d };
      }
      return {
        id: d.DiagnosisId ?? d.diagnosisId ?? d.id ?? `diag-${id}-${idx}`,
        diagnosisName: d.DiagnosisName ?? d.diagnosisName ?? d.name ?? diagnosis
      };
    })
    : [];

  const doctorAvatar =
    resolveDoctorImageUrl(raw) ||
    resolveImageUrl(raw.DoctorAvatar ?? raw.doctorAvatar, { fallback: '' }) ||
    '';
  const regNumber = raw.RegNumber ?? raw.regNumber ?? null;

  return {
    ...raw,
    id: `RX-${id}`,
    rawId: id,
    prescriptionId: id,
    prescriptionNumber,
    rxNumber: prescriptionNumber,
    type: raw.type || 'hospital',
    isBookedDoctorRx: Boolean(raw.isBookedDoctorRx || appointmentId || rawDoctorName),
    documentSource: raw.documentSource || 'Present',
    uhid,
    doctorName,
    doctorSpecialty,
    doctorDepartment,
    doctorAvatar,
    patientName,
    patientId,
    appointmentId,
    age: raw.Age ?? raw.age ?? null,
    gender: raw.Gender ?? raw.gender ?? '',
    phone: raw.Phone ?? raw.phone ?? '',
    category,
    status,
    date: dateFormatted,
    validUntil: raw.ValidUntil ?? raw.validUntil ?? (status ? status : ''),
    diagnosis: diagnosis || (diagnoses.length > 0 ? diagnoses.map(d => d.diagnosisName).filter(Boolean).join(', ') : ''),
    chiefComplaints,
    clinicalObservations,
    generalAdvice,
    advice: generalAdvice,
    patientNotes: raw.PatientNotes ?? raw.patientNotes ?? generalAdvice ?? '',
    followUpDays,
    followUpDate: raw.FollowUpDate ?? raw.followUpDate ?? (followUpDays ? `${followUpDays} Days` : ''),
    vitals,
    medicines,
    medications: medicines,
    labs,
    orderedLabs: labs.map(l => l.labName).filter(Boolean),
    diagnoses,
    clinicOrHospital: raw.ClinicName ?? raw.HospitalName ?? raw.clinicOrHospital ?? '',
    digitalSignature: raw.DigitalSignature ?? raw.digitalSignature ?? doctorName,
    regNumber
  };
};

export const patientService = {
  /**
   * Step 1: Register Patient (Landing page self-registration: no token; SuperAdmin console: SuperAdmin token)
   * POST /patient-auth/register
   * Creates both the login account and the patient profile in a single call.
   */
  register: async (registrationData) => {
    try {
      const fullName = registrationData.fullName?.trim() || '';
      const firstName =
        registrationData.firstName?.trim() ||
        (fullName ? fullName.split(/\s+/)[0] : '');
      const lastName =
        registrationData.lastName !== undefined && registrationData.lastName !== null
          ? String(registrationData.lastName).trim()
          : (fullName ? fullName.split(/\s+/).slice(1).join(' ').trim() : '');
      const cleanPhone = String(registrationData.phone || '').replace(/\D/g, '').slice(-10);
      const cleanRelativePhone = String(registrationData.relativePhone || '').replace(/\D/g, '').slice(-10);
      const relativeName = registrationData.relativeName?.trim() || '';
      const relativeRelationship =
        registrationData.relativeRelationship?.trim() || registrationData.relationship?.trim() || '';

      const payload = {
        username: registrationData.username?.trim(),
        password: registrationData.password,
        email: registrationData.email?.trim(),
        firstName: firstName || undefined,
        lastName: lastName || undefined,
        fullName: fullName || [firstName, lastName].filter(Boolean).join(' '),
        gender: registrationData.gender,
        dateOfBirth: registrationData.dateOfBirth || registrationData.dob,
        phone: cleanPhone || registrationData.phone?.trim(),
        address: registrationData.address?.trim(),
        bloodGroup: registrationData.bloodGroup && registrationData.bloodGroup !== 'Not Tested' && registrationData.bloodGroup !== 'Unknown / Not Tested' ? registrationData.bloodGroup : null,
        allergies: registrationData.allergies ? (Array.isArray(registrationData.allergies) ? registrationData.allergies.join(', ') : registrationData.allergies) : null,
        relativeName,
        relativeRelationship,
        relativePhone: cleanRelativePhone || registrationData.relativePhone?.trim(),
        department: registrationData.department || undefined,
        doctorId: registrationData.doctorId ? Number(registrationData.doctorId) : undefined,
        admissionType: registrationData.admissionType || undefined,
        chiefComplaint: registrationData.chiefComplaint || undefined
      };

      // Check if registration is performed by SuperAdmin console
      let isSuperAdmin = false;
      try {
        const rawUser = sessionStorage.getItem('authUser');
        const user = rawUser ? JSON.parse(rawUser) : null;
        isSuperAdmin = user?.role === 'super_admin' || user?.role === 'superadmin';
      } catch { }

      // For public self-registration, do not send Authorization header
      const config = isSuperAdmin ? {} : { skipAuth: true, headers: { Authorization: '' } };

      const response = await axiosInstance.post('/patient-auth/register', payload, config);
      const respData = response.data?.data || response.data || {};
      savePatientEmergencyContact({
        userId: respData.UserId || respData.userId,
        patientId: respData.PatientId || respData.patientId,
        patientMRN: respData.PatientMRN || respData.patientMRN || respData.mrn,
        username: payload.username,
        email: payload.email,
        phone: payload.phone,
        fullName: payload.fullName,
        relativeName: payload.relativeName,
        relativeRelationship: payload.relativeRelationship,
        relativePhone: payload.relativePhone,
      });
      return response.data;
    } catch (error) {
      throw extractApiError(error, 'Patient registration failed.');
    }
  },

  /**
   * Step 2: Login Patient (no token required)
   * POST /patient-auth/login
   * @param {Object} data { usernameOrEmail, password }
   */
  login: async ({ usernameOrEmail, password }) => {
    try {
      const response = await axiosInstance.post('/patient-auth/login', {
        usernameOrEmail: usernameOrEmail?.trim(),
        password
      }, { skipAuth: true, headers: { Authorization: '' } });
      return response.data;
    } catch (error) {
      throw extractApiError(error, 'Invalid username/email or password.');
    }
  },

  /**
   * Step 2b: Forgot Password Request
   * POST /patient-auth/forgot-password or /auth/forgot-password
   * @param {string} email
   */
  forgotPassword: async (email) => {
    try {
      const response = await axiosInstance.post(
        '/patient-auth/forgot-password',
        { email: email?.trim() },
        { skipAuth: true }
      );
      return response.data;
    } catch (error) {
      // Fallback to unified auth/forgot-password
      try {
        const fallbackRes = await axiosInstance.post(
          '/auth/forgot-password',
          { email: email?.trim() },
          { skipAuth: true }
        );
        return fallbackRes.data;
      } catch {
        throw extractApiError(error, 'Unable to send reset link. Please verify your email and try again.');
      }
    }
  },

  /**
   * Step 3: Get Patient Profile
   * GET /patient-profile
   * Auth: Patient Bearer token
   */
  getProfile: async (options = {}) => {
    try {
      const config = options?.force ? { forceRefresh: true } : {};
      const response = await axiosInstance.get('/patient-profile', config);
      return response.data;
    } catch (error) {
      throw extractApiError(error, 'Failed to fetch patient profile.');
    }
  },

  /**
   * Step 4: Update Patient Profile
   * PUT /patient-profile
   * Auth: Patient Bearer token
   * Body: firstName, lastName, fullName, gender, dateOfBirth, phone, email, address, bloodGroup, height, weight, allergies, relativeName, relativeRelationship, relativePhone
   */
  updateProfile: async (profileData) => {
    try {
      const firstName = (
        profileData.firstName ||
        (profileData.fullName ? profileData.fullName.trim().split(' ')[0] : '') ||
        ''
      ).trim();

      const lastName = profileData.lastName !== undefined && profileData.lastName !== null
        ? String(profileData.lastName).trim()
        : (profileData.fullName ? profileData.fullName.trim().split(' ').slice(1).join(' ').trim() : '');

      const fullName = (profileData.fullName || `${firstName} ${lastName}`.trim()) || firstName;

      const payload = {
        firstName,
        lastName: lastName || null,
        fullName,
        gender: profileData.gender || 'Male',
        dateOfBirth: profileData.dateOfBirth || profileData.dob,
        phone: (profileData.phone || '').trim(),
        email: profileData.email ? profileData.email.trim() : null,
        address: (profileData.address || '').trim(),
        bloodGroup: profileData.bloodGroup && profileData.bloodGroup !== 'Not Tested' ? profileData.bloodGroup : 'O+',
        height: profileData.height !== undefined && profileData.height !== null && profileData.height !== '' ? Number(profileData.height) : null,
        weight: profileData.weight !== undefined && profileData.weight !== null && profileData.weight !== '' ? Number(profileData.weight) : null,
        allergies: profileData.allergies ? (Array.isArray(profileData.allergies) ? profileData.allergies.join(', ') : profileData.allergies) : null,
        relativeName: (profileData.relativeName || profileData.emergencyName || '').trim() || null,
        relativeRelationship: (profileData.relativeRelationship || profileData.emergencyRelation || '').trim() || null,
        relativePhone: String(profileData.relativePhone || profileData.emergencyPhone || '').replace(/\D/g, '').slice(-10) || null
      };

      const response = await axiosInstance.put('/patient-profile', payload);
      return response.data;
    } catch (error) {
      throw extractApiError(error, 'Failed to update patient profile.');
    }
  },

  /**
   * Backward-compat: Registration now auto-creates profile.
   * If called, delegates to updateProfile.
   */
  createProfile: async (profileData) => {
    return patientService.updateProfile(profileData);
  },

  /**
   * API 1: Get Departments that have doctors (A to Z)
   * GET /api/v1/patient-appointments/doctors/departments
   * Auth: Patient Bearer token
   */
  getDoctorDepartments: async (options = {}) => {
    try {
      const config = options?.force ? { forceRefresh: true } : {};
      const response = await axiosInstance.get('/patient-appointments/doctors/departments', config);
      return response.data;
    } catch (error) {
      throw extractApiError(error, 'Failed to fetch departments.');
    }
  },

  getDepartments: async (options = {}) => {
    return patientService.getDoctorDepartments(options);
  },

  /**
   * API 2: Get Doctors (all, or filtered by departmentId)
   * GET /api/v1/patient-appointments/doctors?departmentId=1&page=1
   * Auth: Patient Bearer token
   * @param {Object} params { departmentId, page = 1, pageSize = 10, force, all }
   */
  getDoctors: async (params = {}) => {
    try {
      const queryParams = {};
      if (
        params.departmentId !== undefined &&
        params.departmentId !== null &&
        params.departmentId !== '' &&
        params.departmentId !== 'All' &&
        params.departmentId !== 'all'
      ) {
        const numId = Number(params.departmentId);
        if (!isNaN(numId)) {
          queryParams.departmentId = numId;
        }
      }

      if (params.all) {
        queryParams.page = 1;
        queryParams.pageSize = 100;
        const response = await axiosInstance.get('/patient-appointments/doctors', {
          params: queryParams,
          ...(params.force ? { forceRefresh: true } : {})
        });
        const resData = response.data || {};
        let list = Array.isArray(resData?.data) ? resData.data : [];
        const totalPages = resData?.meta?.totalPages || 1;

        if (totalPages > 1) {
          const promises = [];
          for (let p = 2; p <= totalPages; p++) {
            promises.push(
              axiosInstance.get('/patient-appointments/doctors', {
                params: { ...queryParams, page: p, pageSize: 100 },
                ...(params.force ? { forceRefresh: true } : {})
              }).catch(() => ({ data: { data: [] } }))
            );
          }
          const extraResponses = await Promise.all(promises);
          extraResponses.forEach((r) => {
            if (Array.isArray(r.data?.data)) {
              list = list.concat(r.data.data);
            }
          });
        }

        const validDocs = list.filter(isValidDoctorProfile);
        return {
          ...resData,
          data: validDocs,
          meta: {
            total: validDocs.length,
            page: 1,
            pageSize: validDocs.length,
            totalPages: Math.max(1, Math.ceil(validDocs.length / 10))
          }
        };
      }

      if (params.page !== undefined && params.page !== null) {
        const pageNum = Number(params.page);
        if (!isNaN(pageNum) && pageNum >= 1) {
          queryParams.page = pageNum;
        }
      }

      if (params.pageSize !== undefined && params.pageSize !== null) {
        const pageSizeNum = Number(params.pageSize);
        if (!isNaN(pageSizeNum) && pageSizeNum >= 1 && pageSizeNum <= 100) {
          queryParams.pageSize = pageSizeNum;
        }
      }

      const response = await axiosInstance.get('/patient-appointments/doctors', {
        params: queryParams,
        ...(params.force ? { forceRefresh: true } : {})
      });
      const resData = response.data;
      if (Array.isArray(resData?.data)) {
        resData.data = resData.data.filter(isValidDoctorProfile);
      }
      return resData;
    } catch (error) {
      throw extractApiError(error, 'Failed to fetch doctors.');
    }
  },

  /**
   * Step 4: Book an Appointment
   * POST /api/v1/patient-appointments
   * @param {Object} bookingData { doctorId, appointmentDateTime, reason, appointmentType, departmentId, specialization }
   */
  bookAppointment: async ({ doctorId, appointmentDateTime, reason, appointmentType = 'OPD', departmentId, specialization, consultationFee, fee }) => {
    try {
      const payload = {
        doctorId: Number(doctorId),
        appointmentDateTime, // Expected format: "YYYY-MM-DDTHH:mm"
        appointmentType: appointmentType || 'OPD',
        reason: reason?.trim() || '',
        ...(departmentId !== undefined && departmentId !== null && !isNaN(Number(departmentId))
          ? { departmentId: Number(departmentId) }
          : {}),
        ...(consultationFee !== undefined && !isNaN(Number(consultationFee))
          ? { consultationFee: Number(consultationFee) }
          : (fee ? { consultationFee: parseFloat(String(fee).replace(/[^0-9.]/g, '')) || 500 } : {}))
      };

      const response = await axiosInstance.post('/api/v1/patient-appointments', payload);
      return response.data;
    } catch (error) {
      throw extractApiError(error, 'Failed to book appointment.');
    }
  },

  /**
   * Step 5: List My Appointments
   * GET /api/v1/patient-appointments
   */
  getAppointments: async (options = {}) => {
    try {
      const config = options?.force ? { forceRefresh: true } : {};
      const response = await axiosInstance.get('/api/v1/patient-appointments', config);
      return response.data;
    } catch (error) {
      throw extractApiError(error, 'Failed to fetch appointments.');
    }
  },

  /**
   * Step 6: Cancel an Appointment
   * PATCH /api/v1/patient-appointments/{appointmentId}/cancel
   * @param {number|string} appointmentId
   */
  cancelAppointment: async (appointmentId) => {
    try {
      const cleanId = String(appointmentId).replace(/^APT-/i, '');
      const response = await axiosInstance.patch(`/api/v1/patient-appointments/${cleanId}/cancel`);
      return response.data;
    } catch (error) {
      throw extractApiError(error, 'Failed to cancel appointment.');
    }
  },

  /**
   * Step 7: Reschedule an Appointment
   * PATCH /api/v1/patient-appointments/{appointmentId}/reschedule
   * @param {number|string} appointmentId
   * @param {string|Object} rescheduleData - Date-time string or { newAppointmentDateTime, slotId }
   */
  rescheduleAppointment: async (appointmentId, rescheduleData) => {
    try {
      const cleanId = String(appointmentId).replace(/^APT-/i, '');
      const payload = typeof rescheduleData === 'object' && rescheduleData !== null
        ? {
          newAppointmentDateTime: rescheduleData.newAppointmentDateTime || rescheduleData.appointmentDateTime,
          ...(rescheduleData.slotId ? { slotId: rescheduleData.slotId } : {})
        }
        : { newAppointmentDateTime: rescheduleData };

      const response = await axiosInstance.patch(`/api/v1/patient-appointments/${cleanId}/reschedule`, payload);
      return response.data;
    } catch (error) {
      throw extractApiError(error, 'Failed to reschedule appointment.');
    }
  },

  /**
   * Normalize date input ("YYYY-MM-DD", "DD-MM-YYYY", or "DD/MM/YYYY") to "YYYY-MM-DD"
   */
  normalizeSlotQueryDate: (dateStr) => {
    const clean = String(dateStr || '').trim();
    if (!clean) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean;
    const dmyMatch = clean.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
    if (dmyMatch) {
      return `${dmyMatch[3]}-${dmyMatch[2]}-${dmyMatch[1]}`;
    }
    return clean;
  },

  /**
   * Get 15-minute slots for a doctor on a specific date with status metadata
   * GET /api/v1/doctor-availability/:doctorId/slots?date=YYYY-MM-DD
   */
  getDoctorSlotsDetailed: async (doctorId, date, options = {}) => {
    const normalizedDate = patientService.normalizeSlotQueryDate(date);
    try {
      const config = {
        params: { date: normalizedDate },
        ...(options?.signal ? { signal: options.signal } : {}),
        ...(options?.force ? { forceRefresh: true } : {}),
      };
      const response = await axiosInstance.get(`/doctor-availability/${encodeURIComponent(doctorId)}/slots`, config);
      return {
        slots: Array.isArray(response.data?.data) ? response.data.data : [],
        notScheduled: false,
        message: response.data?.message || '',
      };
    } catch (error) {
      if (error?.code === 'ERR_CANCELED' || error?.name === 'CanceledError' || error?.name === 'AbortError') {
        const abortErr = new Error('Request cancelled');
        abortErr.isAborted = true;
        throw abortErr;
      }
      if (error?.response?.status === 404) {
        return {
          slots: [],
          notScheduled: true,
          message: error.response?.data?.message || 'Doctor is not available on selected date.',
        };
      }
      if (error?.response?.status === 403) {
        const customErr = new Error('Doctor slots endpoint requires patient access permissions (HTTP 403).');
        customErr.status = 403;
        throw customErr;
      }
      throw extractApiError(error, 'Failed to fetch doctor availability slots.');
    }
  },

  /**
   * Get 15-minute slots for a doctor on a specific date
   * GET /api/v1/doctor-availability/:doctorId/slots?date=YYYY-MM-DD
   * @param {number|string} doctorId
   * @param {string} date - "YYYY-MM-DD", "DD-MM-YYYY", or "DD/MM/YYYY"
   * @returns {Promise<Array<{SlotTime: string, SlotStatus: 'Available'|'Booked'}>>}
   */
  getDoctorSlots: async (doctorId, date, options = {}) => {
    const res = await patientService.getDoctorSlotsDetailed(doctorId, date, options);
    return res.slots;
  },

  /**
   * Get doctor weekly availability schedule
   * GET /api/v1/doctor-availability/:doctorId
   * @param {number|string} doctorId
   * @returns {Promise<Array>} List of weekly working schedule rows
   */
  getDoctorAvailability: async (doctorId, options = {}) => {
    try {
      const config = {
        ...(options?.signal ? { signal: options.signal } : {}),
        ...(options?.force ? { forceRefresh: true } : {}),
      };
      const response = await axiosInstance.get(`/doctor-availability/${encodeURIComponent(doctorId)}`, config);
      return Array.isArray(response.data?.data) ? response.data.data : [];
    } catch (error) {
      if (error?.code === 'ERR_CANCELED' || error?.name === 'CanceledError' || error?.name === 'AbortError') {
        const abortErr = new Error('Request cancelled');
        abortErr.isAborted = true;
        throw abortErr;
      }
      if (error?.response?.status === 404) {
        return [];
      }
      throw extractApiError(error, 'Failed to fetch doctor schedule.');
    }
  },

  /**
   * Step 8: Upload a Document
   * POST /api/v1/patient-documents (multipart/form-data)
   * @param {FormData} formData with keys: documentName, documentType, documentSource, file
   */
  uploadDocument: async (formData) => {
    try {
      const response = await axiosInstance.post('/api/v1/patient-documents', formData);
      return response.data;
    } catch (error) {
      throw extractApiError(error, 'Failed to upload document.');
    }
  },

  /**
   * Step 9: List My Documents
   * GET /api/v1/patient-documents
   */
  getDocuments: async (options = {}) => {
    try {
      const config = options?.force ? { forceRefresh: true } : {};
      const response = await axiosInstance.get('/api/v1/patient-documents', config);
      return response.data;
    } catch (error) {
      throw extractApiError(error, 'Failed to fetch documents.');
    }
  },

  /**
   * Step 10: Get One Document's Details
   * GET /api/v1/patient-documents/{documentId}
   * @param {number|string} documentId
   */
  getDocumentDetails: async (documentId) => {
    try {
      const cleanId = String(documentId).replace(/^DOC-/i, '').trim();
      const response = await axiosInstance.get(`/api/v1/patient-documents/${encodeURIComponent(cleanId)}`);
      return response.data;
    } catch (error) {
      throw extractApiError(error, 'Failed to fetch document details.');
    }
  },

  /**
   * Step 11: View or Download Document File (blob)
   * GET /api/v1/patient-documents/{documentId}/download
   * @param {number|string} documentId
   * @param {string} fileName
   */
  downloadDocument: async (documentId, fileName = 'document') => {
    try {
      const cleanId = String(documentId).replace(/^DOC-/i, '').trim();
      const response = await axiosInstance.get(`/api/v1/patient-documents/${encodeURIComponent(cleanId)}/download`, {
        responseType: 'blob'
      });

      const rawBlob = response.data instanceof Blob ? response.data : new Blob([response.data]);
      const headerType = String(response.headers?.['content-type'] || '').split(';')[0].trim().toLowerCase();
      const disposition = String(response.headers?.['content-disposition'] || '');

      let serverFileName = '';
      const utf8Match = disposition.match(/filename\*\s*=\s*UTF-8''([^;]+)/i);
      const basicMatch = disposition.match(/filename\s*=\s*["']?([^"';]+)["']?/i);
      if (utf8Match?.[1]) {
        try {
          serverFileName = decodeURIComponent(utf8Match[1].trim());
        } catch {
          serverFileName = utf8Match[1].trim();
        }
      } else if (basicMatch?.[1]) {
        serverFileName = basicMatch[1].trim();
      }

      const candidateName = (serverFileName || fileName || `document-${cleanId}`).trim();

      // Detect accurate MIME type so inline PDF/image preview works even if server sends application/octet-stream
      let detectedType = headerType && headerType !== 'application/octet-stream' && headerType !== 'binary/octet-stream'
        ? headerType
        : '';

      if (!detectedType) {
        try {
          const buf = new Uint8Array(await rawBlob.slice(0, 12).arrayBuffer());
          if (buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46) {
            detectedType = 'application/pdf';
          } else if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
            detectedType = 'image/png';
          } else if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
            detectedType = 'image/jpeg';
          } else if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) {
            detectedType = 'image/gif';
          } else if (
            buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
            buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
          ) {
            detectedType = 'image/webp';
          }
        } catch {
          // Ignore magic-byte read errors and fall back to extension
        }
      }

      if (!detectedType) {
        const lower = candidateName.toLowerCase();
        if (lower.endsWith('.pdf')) detectedType = 'application/pdf';
        else if (lower.endsWith('.png')) detectedType = 'image/png';
        else if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) detectedType = 'image/jpeg';
        else if (lower.endsWith('.gif')) detectedType = 'image/gif';
        else if (lower.endsWith('.webp')) detectedType = 'image/webp';
      }

      const finalMimeType = detectedType || headerType || 'application/octet-stream';
      const typedBlob = rawBlob.type === finalMimeType ? rawBlob : new Blob([rawBlob], { type: finalMimeType });
      const objectUrl = window.URL.createObjectURL(typedBlob);

      const extMap = {
        'application/pdf': '.pdf',
        'image/png': '.png',
        'image/jpeg': '.jpg',
        'image/gif': '.gif',
        'image/webp': '.webp'
      };
      const hasExt = /\.[a-z0-9]{2,5}$/i.test(candidateName);
      const resolvedFileName = !hasExt && extMap[finalMimeType]
        ? `${candidateName}${extMap[finalMimeType]}`
        : candidateName;

      return { blob: typedBlob, objectUrl, mimeType: finalMimeType, fileName: resolvedFileName };
    } catch (error) {
      if (error.response?.data instanceof Blob) {
        try {
          const text = await error.response.data.text();
          const parsed = JSON.parse(text);
          error.response.data = parsed;
        } catch {
          // Keep original error if blob is not JSON
        }
      }
      throw extractApiError(error, 'Failed to download document file.');
    }
  },

  /**
   * Step 12: Delete a Document
   * DELETE /api/v1/patient-documents/{documentId}
   * @param {number|string} documentId
   */
  deleteDocument: async (documentId) => {
    try {
      const cleanId = String(documentId).replace(/^DOC-/i, '').trim();
      const response = await axiosInstance.delete(`/api/v1/patient-documents/${encodeURIComponent(cleanId)}`);
      return response.data;
    } catch (error) {
      throw extractApiError(error, 'Failed to delete document.');
    }
  },

  /**
   * Patient Prescription API 1: List My Prescriptions
   * GET /patient-prescriptions?page=1&pageSize=10
   * Auth: Patient Bearer token
   * @param {Object} params { page, pageSize, search, status, category, force }
   */
  getPrescriptions: async (params = {}) => {
    try {
      const queryParams = {};
      if (params.page !== undefined && params.page !== null) {
        const pageNum = Number(params.page);
        if (!isNaN(pageNum) && pageNum >= 1) {
          queryParams.page = pageNum;
        }
      }
      if (params.pageSize !== undefined && params.pageSize !== null) {
        const sizeNum = Number(params.pageSize);
        if (!isNaN(sizeNum) && sizeNum >= 1) {
          queryParams.pageSize = sizeNum;
        }
      }
      if (params.search && typeof params.search === 'string' && params.search.trim()) {
        queryParams.search = params.search.trim();
      }
      if (params.status && params.status !== 'all' && params.status !== 'All') {
        queryParams.status = params.status;
      }
      if (params.category && params.category !== 'all' && params.category !== 'All') {
        queryParams.category = params.category;
      }

      const response = await axiosInstance.get('/patient-prescriptions', {
        params: queryParams,
        ...(params.force ? { forceRefresh: true } : {})
      });
      return response.data;
    } catch (error) {
      throw extractApiError(error, 'Failed to fetch prescriptions.');
    }
  },

  /**
   * Patient Prescription API 2: View One Prescription
   * GET /patient-prescriptions/{id}
   * Auth: Patient Bearer token
   * @param {number|string} prescriptionId
   */
  getPrescriptionDetails: async (prescriptionId, options = {}) => {
    try {
      const cleanId = String(prescriptionId).replace(/^RX-(?:DOC-)?/i, '');
      const response = await axiosInstance.get(`/patient-prescriptions/${encodeURIComponent(cleanId)}`, {
        ...(options.force ? { forceRefresh: true } : {})
      });
      return response.data;
    } catch (error) {
      throw extractApiError(error, 'Failed to fetch prescription details.');
    }
  }
};

export default patientService;
