import { create } from 'zustand';
import {
  DEFAULT_DOCTOR,
  INITIAL_ADMITTED_PATIENTS,
  INITIAL_NOTIFICATIONS,
  INITIAL_AVAILABILITY,
  CLINICAL_STATS,
} from '../data/mockDoctorData';
import { clearInFlightRequests } from '../../../axios/axios.js';
import { clearAuthSession } from '../../../utils/authSession.js';
import {
  doctorProfileService,
  extractDoctorApiError,
  extractDoctorPhotoError,
  convertTo24Hour,
  resolveDepartmentId,
  DEPARTMENT_ID_TO_NAME,
} from '../../../services/doctorProfileService.js';
import { resolveDoctorProfileImage } from '../../superadmin/utils/doctorFormValidation.js';
import { doctorAvailabilityService } from '../../../services/doctorAvailabilityService.js';
import { authService } from '../../../features/auth/services/authService.js';
import doctorService, {
  formatDateToDDMMYYYY,
  formatDDMMYYYYToISO,
  resolveDoctorPhotoUrl,
} from '../services/doctorService';
import prescriptionService, {
  DEFAULT_PRESCRIPTION_OPTIONS,
  resolvePrescriptionCategory,
  generateIdempotencyKey,
} from '../../../services/prescriptionService';

const EMR_NOTES_STORAGE_KEY = 'doctor_emr_notes_v1';

const readSavedEmrNotes = () => {
  try {
    const raw = localStorage.getItem(EMR_NOTES_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

const persistEmrNoteForKey = (patientKey, noteItem) => {
  if (!patientKey || !noteItem) return;
  try {
    const current = readSavedEmrNotes();
    const list = Array.isArray(current[patientKey]) ? current[patientKey] : [];
    current[patientKey] = [noteItem, ...list];
    localStorage.setItem(EMR_NOTES_STORAGE_KEY, JSON.stringify(current));
  } catch { }
};

const getEmrPatientIdentityKey = ({ patientId, uhid, patientName }) => {
  const cleanUhid = String(uhid || '').trim().toLowerCase();
  if (cleanUhid && cleanUhid !== '—') return `uhid:${cleanUhid}`;
  const cleanPid = String(patientId || '').trim();
  const numericPid = Number(cleanPid.replace(/^p-/i, ''));
  if (Number.isInteger(numericPid) && numericPid > 0) return `pid:${numericPid}`;
  const cleanName = String(patientName || '').trim().toLowerCase();
  if (cleanName) return `name:${cleanName}`;
  return cleanPid ? `raw:${cleanPid.toLowerCase()}` : '';
};

const formatVitalsLine = (vitals) => {
  if (!vitals || typeof vitals !== 'object') return '';
  const parts = [];
  if (vitals.bp) parts.push(`BP: ${vitals.bp}`);
  if (vitals.pulse) parts.push(`Pulse: ${vitals.pulse}`);
  if (vitals.spo2) parts.push(`SpO2: ${vitals.spo2}`);
  if (vitals.temp) parts.push(`Temp: ${vitals.temp}`);
  if (vitals.weight) parts.push(`Wt: ${vitals.weight}`);
  return parts.join(', ');
};

const isImagingCheckupFile = (file) => {
  const hay = `${file?.category || ''} ${file?.fileName || ''} ${file?.title || ''} ${file?.mimeType || ''}`.toLowerCase();
  return (
    hay.includes('image/') ||
    /(x-?ray|xray|mri|ct\b|scan|ultrasound|usg|echo|ecg|ekg|radiology|imaging|mammogram|pet\b)/.test(hay)
  );
};

const mapCheckupFileToEmrReport = (file, fallbackDate = '') => {
  const isImage = isImagingCheckupFile(file);
  const dateStr = file?.uploadedAt
    ? formatDDMMYYYYToISO(String(file.uploadedAt).slice(0, 10)) || String(file.uploadedAt).slice(0, 10)
    : fallbackDate || '—';
  const base = {
    id: `doc-${file.documentId || file.id || file.fileName || Math.random().toString(36).slice(2, 8)}`,
    documentId: file.documentId ?? null,
    appointmentId: file.appointmentId ?? null,
    title: file.title || file.fileName || 'Uploaded Clinical Document',
    fileName: file.fileName || file.title || 'document',
    date: dateStr,
    url: file.url || '',
    downloadUrl: file.downloadUrl || file.url || '',
    mimeType: file.mimeType || '',
    rawFile: file,
  };

  if (isImage) {
    return {
      kind: 'imaging',
      report: {
        ...base,
        modality: (file.category || 'IMAGING').toUpperCase(),
        conclusion: file.notes || `Uploaded patient scan (${file.fileName || 'Imaging file'})`,
        imagePreview: /^image\//i.test(file.mimeType || '') && (file.url?.startsWith('data:') || file.url?.startsWith('blob:'))
          ? file.url
          : null,
      },
    };
  }

  return {
    kind: 'lab',
    report: {
      ...base,
      department: file.category || 'Patient Uploaded Document',
      isAbnormal: false,
      parameters: [],
      notes: file.notes || `Attached file: ${file.fileName || 'Diagnostic report'}`,
    },
  };
};

const buildLiveEmrRecords = ({
  appointmentsList = [],
  prescriptionsList = [],
  existingEmrRecords = [],
  savedNotesMap = {},
  activeDoctorName = 'Attending Physician',
}) => {
  const byKey = new Map();

  const findOrCreateBucket = ({ patientId, uhid, patientName }) => {
    const cleanUhid = String(uhid || '').trim().toLowerCase();
    const cleanName = String(patientName || '').trim().toLowerCase();
    const cleanPid = String(patientId || '').trim();
    const numericPid = Number(cleanPid.replace(/^p-/i, ''));

    // Check existing buckets for UHID, numeric patientId, or exact name match
    for (const bucket of byKey.values()) {
      const bUhid = String(bucket.uhid || '').trim().toLowerCase();
      const bPid = Number(String(bucket.patientId || '').replace(/^p-/i, ''));
      const bName = String(bucket.patientName || '').trim().toLowerCase();
      if (
        (cleanUhid && bUhid && cleanUhid === bUhid) ||
        (Number.isInteger(numericPid) && numericPid > 0 && Number.isInteger(bPid) && bPid === numericPid) ||
        (cleanName && bName && cleanName === bName && (!cleanUhid || !bUhid || cleanUhid === bUhid))
      ) {
        return bucket;
      }
    }

    const key =
      getEmrPatientIdentityKey({ patientId, uhid, patientName }) ||
      `patient-${byKey.size + 1}`;

    const bucket = {
      id: `emr-${key.replace(/[^a-z0-9_-]/gi, '-')}`,
      identityKey: key,
      patientId: cleanPid || key,
      patientName: patientName || 'Patient',
      uhid: uhid || '',
      age: null,
      gender: '',
      bloodGroup: '',
      phone: '',
      email: '',
      allergies: [],
      chronicConditions: [],
      appointmentIds: [],
      timeline: [],
      labReports: [],
      imagingReports: [],
      latestDate: '',
      _seenTimelineKeys: new Set(),
      _seenLabKeys: new Set(),
      _seenImgKeys: new Set(),
    };
    byKey.set(key, bucket);
    return bucket;
  };

  const mergeMeta = (bucket, src) => {
    if (!bucket.patientName || bucket.patientName === 'Patient') {
      if (src.patientName) bucket.patientName = src.patientName;
    }
    if (!bucket.uhid && src.uhid) bucket.uhid = src.uhid;
    const srcNumPid = Number(String(src.patientId || '').replace(/^p-/i, ''));
    const curNumPid = Number(String(bucket.patientId || '').replace(/^p-/i, ''));
    if (Number.isInteger(srcNumPid) && srcNumPid > 0 && (!Number.isInteger(curNumPid) || curNumPid <= 0)) {
      bucket.patientId = String(src.patientId);
    }
    if (bucket.age == null && src.age != null && src.age !== '') bucket.age = src.age;
    if (!bucket.gender && src.gender) bucket.gender = src.gender;
    if (!bucket.bloodGroup && src.bloodGroup) bucket.bloodGroup = src.bloodGroup;
    if (!bucket.phone && src.phone) bucket.phone = src.phone;
    if (!bucket.email && src.email) bucket.email = src.email;
  };

  const addTimelineUnique = (bucket, item) => {
    const key = item.refId
      ? `ref:${item.refId}`
      : `${item.date}|${item.title}|${item.type}`;
    if (bucket._seenTimelineKeys.has(key)) return;
    bucket._seenTimelineKeys.add(key);
    bucket.timeline.push(item);
    if (item.date && (!bucket.latestDate || item.date > bucket.latestDate)) {
      bucket.latestDate = item.date;
    }
  };

  const addReportUnique = (bucket, kind, report) => {
    const seenSet = kind === 'imaging' ? bucket._seenImgKeys : bucket._seenLabKeys;
    const targetArr = kind === 'imaging' ? bucket.imagingReports : bucket.labReports;
    const key = `${report.documentId ?? ''}|${report.title}|${report.date}`.toLowerCase();
    if (seenSet.has(key)) return;
    seenSet.add(key);
    targetArr.push(report);
  };

  // 1. Live Appointments -> Timeline + Documents
  appointmentsList.forEach((apt) => {
    if (!apt || !apt.patientName) return;
    const bucket = findOrCreateBucket({
      patientId: apt.patientId,
      uhid: apt.uhid,
      patientName: apt.patientName,
    });
    mergeMeta(bucket, apt);

    const aptId = apt.appointmentId || apt.id;
    if (aptId && !bucket.appointmentIds.includes(String(aptId))) {
      bucket.appointmentIds.push(String(aptId));
    }

    const aptDate = apt.appointmentDate || '';
    const vitalsStr = formatVitalsLine(apt.vitals);
    const summaryParts = [
      apt.chiefComplaints ? `Chief Complaints: ${apt.chiefComplaints}` : null,
      apt.notes ? `Clinical Notes: ${apt.notes}` : null,
      vitalsStr ? `Vitals: ${vitalsStr}` : null,
      apt.appointmentTime ? `Time: ${apt.appointmentTime}` : null,
    ].filter(Boolean);

    addTimelineUnique(bucket, {
      id: `apt-${apt.id}`,
      refId: apt.tokenNumber || `APT-${apt.id}`,
      date: aptDate || '—',
      type: `${apt.type || 'Consultation'} · ${apt.status || 'Scheduled'}`,
      doctor: activeDoctorName || 'Attending Physician',
      title: apt.chiefComplaints || `${apt.type || 'OPD Consultation'} (${apt.status || 'Scheduled'})`,
      summary: summaryParts.join(' • ') || `Appointment ${apt.status || 'Scheduled'}`,
      status: apt.status || 'Scheduled',
    });

    if (Array.isArray(apt.checkupFiles)) {
      apt.checkupFiles.forEach((f) => {
        const mapped = mapCheckupFileToEmrReport(f, aptDate);
        addReportUnique(bucket, mapped.kind, mapped.report);
      });
    }
  });

  // 2. Live Prescriptions -> Timeline + Ordered Labs
  prescriptionsList.forEach((rx) => {
    if (!rx || !rx.patientName) return;
    const bucket = findOrCreateBucket({
      patientId: rx.patientId,
      uhid: rx.uhid,
      patientName: rx.patientName,
    });
    mergeMeta(bucket, rx);

    const rxDate = rx.date || rx.dateIssued || '';
    const medsText = Array.isArray(rx.medicines) && rx.medicines.length > 0
      ? rx.medicines.map((m) => m.drugName || m.name).filter(Boolean).slice(0, 4).join(', ')
      : rx.firstThreeDrugNames || '';

    const summaryParts = [
      rx.clinicalObservations ? `Observations: ${rx.clinicalObservations}` : null,
      medsText ? `Medications: ${medsText}` : null,
      rx.chiefComplaints ? `Complaints: ${rx.chiefComplaints}` : null,
    ].filter(Boolean);

    addTimelineUnique(bucket, {
      id: `rx-${rx.id || rx.rxNumber}`,
      refId: rx.rxNumber || `RX-${rx.id}`,
      date: rxDate || '—',
      type: `Prescription · ${rx.status || 'New'}`,
      doctor: rx.doctorName || activeDoctorName || 'Attending Physician',
      title: rx.diagnosis ? `Rx: ${rx.diagnosis}` : `Prescription ${rx.rxNumber || ''}`,
      summary: summaryParts.join(' • ') || 'Verified digital prescription issued.',
      status: rx.status || 'New',
    });

    if (Array.isArray(rx.orderedLabs)) {
      rx.orderedLabs.forEach((labName, lIdx) => {
        const cleanLab = typeof labName === 'string' ? labName.trim() : (labName?.name || '');
        if (!cleanLab) return;
        addReportUnique(bucket, 'lab', {
          id: `rx-lab-${rx.id}-${lIdx}`,
          title: cleanLab,
          date: rxDate || '—',
          department: `Ordered via ${rx.rxNumber || 'Prescription'}`,
          isAbnormal: false,
          parameters: [],
          notes: `Diagnostic test ordered during ${rx.diagnosis || 'clinical consultation'}.`,
        });
      });
    }
  });

  // 3. Merge persisted progress notes & any existing loaded docs/notes
  const existingByKey = new Map();
  existingEmrRecords.forEach((rec) => {
    const k = getEmrPatientIdentityKey(rec);
    if (k) existingByKey.set(k, rec);
  });

  return Array.from(byKey.values())
    .map((bucket) => {
      const savedNotes = [
        ...(Array.isArray(savedNotesMap[bucket.identityKey]) ? savedNotesMap[bucket.identityKey] : []),
        ...(Array.isArray(savedNotesMap[`pid:${bucket.patientId}`]) ? savedNotesMap[`pid:${bucket.patientId}`] : []),
      ];
      savedNotes.forEach((note) => addTimelineUnique(bucket, note));

      const prevRec = existingByKey.get(bucket.identityKey);
      if (prevRec) {
        (prevRec.labReports || []).forEach((r) => addReportUnique(bucket, 'lab', r));
        (prevRec.imagingReports || []).forEach((r) => addReportUnique(bucket, 'imaging', r));
      }

      bucket.timeline.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

      return {
        id: bucket.id,
        identityKey: bucket.identityKey,
        patientId: bucket.patientId,
        patientName: bucket.patientName,
        uhid: bucket.uhid || '—',
        age: bucket.age ?? '—',
        gender: bucket.gender || '—',
        bloodGroup: bucket.bloodGroup || '—',
        phone: bucket.phone,
        email: bucket.email,
        appointmentIds: bucket.appointmentIds,
        timeline: bucket.timeline,
        labReports: bucket.labReports,
        imagingReports: bucket.imagingReports,
        latestDate: bucket.latestDate,
      };
    })
    .sort((a, b) => String(b.latestDate || '').localeCompare(String(a.latestDate || '')));
};

export const EMPTY_CONSULTATION = {
  patientId: '',
  patientName: '',
  uhid: '',
  age: 35,
  gender: 'Male',
  phone: '',
  bloodGroup: 'O+',
  tokenNumber: '',
  appointmentId: null,
  chiefComplaints: '',
  clinicalObservations: '',
  diagnoses: [],
  orderedLabs: [],
  orderedLabPriority: 'Routine',
  orderedLabInstructions: 'Collect blood sample',
  provisionalMedicines: [],
  nursingInstructions: '',
  followUpInDays: 14,
  vitals: null,
  allergies: ['NKDA (No known drug allergies)'],
  chronicConditions: [],
  rxNumber: null,
  prescriptionId: null,
  idempotencyKey: null,
};

export const EMPTY_DOCTOR = {
  id: '',
  DoctorId: '',
  doctorId: '',
  UserId: '',
  userId: '',
  username: '',
  Username: '',
  name: 'Doctor',
  firstName: '',
  lastName: '',
  gender: 'Male',
  departmentId: 7,
  DepartmentId: 7,
  departmentID: 7,
  departmentName: 'General Medicine',
  DepartmentName: 'General Medicine',
  specialization: 'General Medicine',
  specialty: 'General Medicine',
  department: 'General Medicine',
  title: 'Consultant Physician',
  qualificationDegree: 'MBBS',
  qualification: 'MBBS',
  qualifications: ['MBBS'],
  yearsOfExperience: 0,
  experience: 0,
  experienceYears: 0,
  phone: '',
  email: '',
  consultationFee: 700,
  ConsultationFee: 700,
  availableDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
  AvailableDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
  opdStartTime: '09:00',
  opdEndTime: '14:00',
  shiftTime: '09:00-14:00',
  ShiftTime: '09:00-14:00',
  opdCabin: 'OPD Suite 201',
  roomNumber: 'OPD Suite 201',
  OpdCabin: 'OPD Suite 201',
  dutyStatus: 'On Duty',
  status: 'On Duty',
  DutyStatus: 'On Duty',
  registrationNumber: '',
  RegistrationNumber: '',
  avatar: '/assets/doctor-profile.png',
};

export const normalizeDoctorProfileResponse = (raw) => {
  if (!raw) return EMPTY_DOCTOR;
  const doctorId = raw.DoctorId ?? raw.doctorId ?? raw.id ?? '';
  const userId = raw.UserId ?? raw.userId ?? null;

  let f = raw.firstName || raw.FirstName || '';
  let l = raw.lastName || raw.LastName || '';
  let name = raw.name || raw.Name || '';

  if (!name && (f || l)) {
    name = `${f}${l ? ' ' + l : ''}`.trim();
  }
  if (name && (!f || !l)) {
    const cleanName = name.replace(/^Dr\.?\s*/i, '').trim();
    const parts = cleanName.split(' ');
    if (!f) f = parts[0] || '';
    if (!l && parts.length > 1) l = parts.slice(1).join(' ');
  }
  if (name && !name.startsWith('Dr.')) {
    name = `Dr. ${name}`;
  }

  // AvailableDays conversion: Stored format comes back as comma-delimited text "Mon,Tue,Wed"
  let availableDays = (Array.isArray(raw.AvailableDays ?? raw.availableDays) ? (raw.AvailableDays ?? raw.availableDays).filter((d) => !['Sun', 'Sunday'].includes(d)) : (raw.AvailableDays ?? raw.availableDays));
  if (typeof availableDays === 'string') {
    availableDays = availableDays.split(',').map((s) => s.trim()).filter((d) => Boolean(d) && !['Sun', 'Sunday'].includes(d));
  }
  if (!Array.isArray(availableDays) || availableDays.length === 0) {
    availableDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  }

  // ShiftTime conversion: Stored format comes back as "09:00-14:00" (split on dash for start / end)
  const shiftTime = raw.ShiftTime ?? raw.shiftTime ?? '';
  let opdStartTime = raw.opdStartTime || '09:00';
  let opdEndTime = raw.opdEndTime || '14:00';
  if (shiftTime && (shiftTime.includes('-') || shiftTime.includes('–') || shiftTime.includes('—'))) {
    const parts = shiftTime.split(/[-–—]/);
    if (parts[0]) opdStartTime = convertTo24Hour(parts[0].trim());
    if (parts[1]) opdEndTime = convertTo24Hour(parts[1].trim());
  }

  const qualification = raw.qualificationDegree ?? raw.QualificationDegree ?? raw.qualification ?? raw.Qualification ?? '';
  const rawDeptId = raw.DepartmentId ?? raw.departmentId ?? raw.departmentID ?? raw.DepartmentID ?? null;
  const deptNum = rawDeptId !== null && rawDeptId !== undefined && !isNaN(Number(rawDeptId)) ? Number(rawDeptId) : null;
  const rawDeptName = raw.DepartmentName || raw.departmentName || raw.Department || raw.department || '';
  const specialization = raw.specialization ?? raw.Specialization ?? raw.specialty ?? rawDeptName ?? 'General Medicine';
  const resolvedDeptId = deptNum !== null ? deptNum : resolveDepartmentId(specialization || rawDeptName, 7);
  const resolvedDeptName = rawDeptName || DEPARTMENT_ID_TO_NAME[resolvedDeptId] || specialization || 'General Medicine';

  const experience = Number(raw.yearsOfExperience ?? raw.YearsOfExperience ?? raw.experience ?? raw.Experience ?? 0);
  const rawFee = Number(raw.ConsultationFee ?? raw.consultationFee ?? 700);
  const consultationFee = rawFee === 1000 ? 700 : (Number.isFinite(rawFee) && rawFee > 0 ? rawFee : 700);
  const opdCabin = raw.OpdCabin || raw.opdCabin || raw.roomNumber || 'OPD Suite 201';
  const dutyStatus = raw.DutyStatus || raw.dutyStatus || raw.status || 'On Duty';
  const registrationNumber = raw.RegistrationNumber ?? raw.registrationNumber ?? '';
  const gender = raw.gender || raw.Gender || 'Male';
  const phone = raw.phone || raw.Phone || '';
  const email = raw.email || raw.Email || '';

  let username = raw.username || raw.Username || '';
  if (!username && typeof window !== 'undefined') {
    try {
      const storedAuth = JSON.parse(sessionStorage.getItem('authUser') || '{}');
      const storedDoc = JSON.parse(sessionStorage.getItem('doctorUser') || '{}');
      username = storedAuth?.username || storedAuth?.Username || storedDoc?.username || storedDoc?.Username || '';
    } catch { }
  }

  const rawProfileImage =
    raw.ProfileImageUrl ??
    raw.profileImageUrl ??
    raw.avatar ??
    raw.image ??
    null;
  const resolvedAvatar = resolveDoctorPhotoUrl(raw, '/assets/doctor-profile.png');

  return {
    ...EMPTY_DOCTOR,
    id: String(doctorId),
    DoctorId: String(doctorId),
    doctorId: String(doctorId),
    UserId: userId ? String(userId) : null,
    userId: userId ? String(userId) : null,
    departmentId: resolvedDeptId,
    DepartmentId: resolvedDeptId,
    departmentID: resolvedDeptId,
    departmentName: resolvedDeptName,
    DepartmentName: resolvedDeptName,
    department: resolvedDeptName,
    username,
    Username: username,
    name: name || 'Dr. Medical Specialist',
    firstName: f,
    lastName: l,
    gender,
    phone,
    email,
    qualification,
    qualificationDegree: qualification,
    qualifications: qualification ? qualification.split(',').map((q) => q.trim()).filter(Boolean) : [],
    specialization,
    specialty: specialization,
    title: `Senior Consultant - ${specialization || resolvedDeptName}`,
    experience,
    yearsOfExperience: experience,
    experienceYears: experience,
    consultationFee,
    ConsultationFee: consultationFee,
    availableDays,
    AvailableDays: availableDays,
    shiftTime: `${opdStartTime}-${opdEndTime}`,
    ShiftTime: `${opdStartTime}-${opdEndTime}`,
    opdStartTime,
    opdEndTime,
    roomNumber: opdCabin,
    opdCabin,
    OpdCabin: opdCabin,
    status: dutyStatus,
    dutyStatus,
    DutyStatus: dutyStatus,
    registrationNumber,
    RegistrationNumber: registrationNumber,
    ProfileImageUrl: raw.ProfileImageUrl ?? raw.profileImageUrl ?? null,
    profileImageUrl: rawProfileImage ? resolvedAvatar : null,
    avatar: resolvedAvatar,
  };
};

export const useDoctorStore = create((set, get) => ({
  // Authentication State
  isAuthenticated: typeof window !== 'undefined' && Boolean(sessionStorage.getItem('authToken')) && (() => {
    try {
      const u = JSON.parse(sessionStorage.getItem('authUser') || '{}');
      return u?.role === 'doctor';
    } catch {
      return false;
    }
  })(),
  activeDoctor: (() => {
    try {
      const stored = sessionStorage.getItem('doctorUser');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && parsed.name && parsed.name !== 'Doctor') {
          return {
            ...parsed,
            avatar: resolveDoctorPhotoUrl(parsed, '/assets/doctor-profile.png'),
          };
        }
      }
      const auth = sessionStorage.getItem('authUser');
      if (auth) {
        const u = JSON.parse(auth);
        return {
          ...DEFAULT_DOCTOR,
          name: u.Username ? `Dr. ${u.Username}` : DEFAULT_DOCTOR.name,
          email: u.Email || u.email || DEFAULT_DOCTOR.email,
          username: u.Username || u.username || DEFAULT_DOCTOR.username,
        };
      }
    } catch { }
    return DEFAULT_DOCTOR;
  })(),
  doctorStatus: EMPTY_DOCTOR.status,
  loadingProfile: false,
  profileError: null,

  setDoctorStatus: (status) => set({ doctorStatus: status }),

  fetchProfile: async () => {
    set({ loadingProfile: true, profileError: null });
    try {
      const data = await doctorProfileService.getMyDoctorProfile();
      if (data) {
        const normalized = normalizeDoctorProfileResponse(data);
        set({
          activeDoctor: normalized,
          doctorStatus: normalized.dutyStatus || normalized.status || 'On Duty',
          profileError: null,
        });
        try {
          sessionStorage.setItem('doctorUser', JSON.stringify(normalized));
        } catch { }
        return normalized;
      }
      return null;
    } catch (err) {
      const parsed = extractDoctorApiError(err, 'Unable to load doctor profile from backend.');
      console.warn('Backend GET /doctor-profile returned error:', parsed.message);

      let fallbackDoc = { ...EMPTY_DOCTOR };
      try {
        const storedDoc = JSON.parse(sessionStorage.getItem('doctorUser') || '{}');
        const storedAuth = JSON.parse(sessionStorage.getItem('authUser') || '{}');
        const u = storedDoc?.username || storedDoc?.name ? storedDoc : storedAuth;
        const current = get().activeDoctor;
        const base = current && current.name && current.name !== 'Doctor' ? current : { ...EMPTY_DOCTOR };

        fallbackDoc = {
          ...base,
          ...(u?.name ? { name: u.name } : {}),
          ...(u?.Username ? { name: `Dr. ${u.Username}` } : {}),
          ...(u?.Email || u?.email ? { email: u.Email || u.email } : {}),
          ...(u?.username || u?.Username ? { username: u.username || u.Username } : {}),
        };
      } catch { }

      set({
        activeDoctor: fallbackDoc,
        doctorStatus: fallbackDoc.dutyStatus || fallbackDoc.status || 'On Duty',
        profileError: parsed,
      });

      return fallbackDoc;
    } finally {
      set({ loadingProfile: false });
    }
  },

  uploadDoctorAvatar: async (file) => {
    let current = get().activeDoctor || EMPTY_DOCTOR;
    let doctorKey = current.DoctorId || current.doctorId || current.username || current.Username;

    if (!current.DoctorId && !current.doctorId) {
      try {
        const fresh = await get().fetchProfile();
        if (fresh) {
          current = fresh;
          doctorKey = fresh.DoctorId || fresh.doctorId || fresh.username || fresh.Username || doctorKey;
        }
      } catch { }
    }

    if (!doctorKey) {
      const msg = 'Doctor ID is not available yet. Please reload your profile and try again.';
      get().addToast(msg, 'error');
      throw new Error(msg);
    }

    try {
      const res = await doctorService.uploadProfilePhoto(doctorKey, file);
      clearInFlightRequests();
      const nextDoctor = {
        ...current,
        ProfileImageUrl: res.ProfileImageUrl,
        profileImageUrl: res.resolvedUrl,
        avatar: res.resolvedUrl,
      };
      try {
        sessionStorage.setItem('doctorUser', JSON.stringify(nextDoctor));
      } catch { }
      set({ activeDoctor: nextDoctor });
      get().addToast(res.message || 'Profile picture saved.', 'success');
      return res;
    } catch (err) {
      const msg = err?.message || 'Failed to upload profile picture.';
      get().addToast(msg, 'error');
      throw err;
    }
  },

  updateDoctorProfile: async (updates, options = {}) => {
    const { profilePictureFile = null } = options || {};
    const current = get().activeDoctor;
    const merged = { ...current, ...updates };

    let fName = merged.firstName;
    let lName = merged.lastName;
    if (!fName && merged.name) {
      const cleanName = merged.name.replace(/^Dr\.?\s*/i, '').trim();
      const parts = cleanName.split(' ');
      fName = parts[0] || 'Doctor';
      lName = parts.slice(1).join(' ') || null;
    }

    const opdStartTime = merged.opdStartTime ? convertTo24Hour(merged.opdStartTime) : '09:00';
    const opdEndTime = merged.opdEndTime ? convertTo24Hour(merged.opdEndTime) : '14:00';

    const rawDeptId = merged.departmentId ?? merged.DepartmentId ?? merged.departmentID ?? null;
    const resolvedDeptId =
      rawDeptId !== null && rawDeptId !== undefined && !isNaN(Number(rawDeptId))
        ? Number(rawDeptId)
        : resolveDepartmentId(merged.specialization || merged.specialty || merged.department, 7);

    const payload = {
      firstName: String(fName || '').trim(),
      lastName: lName ? String(lName).trim() : null,
      gender: merged.gender || 'Male',
      departmentId: Number(resolvedDeptId) || 7,
      specialization: String(merged.specialization || merged.specialty || DEPARTMENT_ID_TO_NAME[resolvedDeptId] || 'General Medicine').trim(),
      yearsOfExperience: Number(merged.yearsOfExperience ?? merged.experience ?? 0),
      qualificationDegree: String(merged.qualificationDegree || merged.qualification || 'MBBS').trim(),
      phone: String(merged.phone || '').replace(/^\+91\s*/, '').replace(/\D/g, '').slice(-10),
      email: String(merged.email || '').trim().toLowerCase(),
      consultationFee: Number(merged.consultationFee ?? merged.ConsultationFee ?? 0),
      availableDays: (Array.isArray(merged.availableDays) ? merged.availableDays : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']).filter((d) => !['Sun', 'Sunday'].includes(d)),
      opdStartTime,
      opdEndTime,
      opdCabin: merged.opdCabin || merged.roomNumber || 'OPD Suite 201',
      dutyStatus: merged.dutyStatus || merged.status || 'On Duty',
      registrationNumber: merged.registrationNumber || null,
    };

    try {
      await doctorProfileService.updateMyDoctorProfile(payload);
    } catch (err) {
      const parsed = extractDoctorApiError(err, 'Failed to update profile on backend.');
      get().addToast(`Profile update failed: ${parsed.message}`, 'error');
      throw parsed;
    }

    let photoUploaded = false;
    let photoUploadError = null;
    let uploadedPhotoRes = null;

    if (profilePictureFile instanceof Blob) {
      try {
        uploadedPhotoRes = await get().uploadDoctorAvatar(profilePictureFile);
        photoUploaded = true;
      } catch (photoErr) {
        photoUploadError = photoErr;
      }
    }

    const fresh = await get().fetchProfile().catch(() => null);
    if (photoUploadError) {
      get().addToast(
        `Doctor profile details updated, but profile picture upload failed: ${photoUploadError.message}`,
        'warning'
      );
      return { profile: fresh, photoUploaded: false, photoUploadError };
    }
    if (!photoUploaded) {
      get().addToast('Doctor profile updated successfully.', 'success');
    }
    if (uploadedPhotoRes && fresh) {
      return { profile: fresh, photoUploaded: true, photoUploadError: null };
    }
    return fresh;
  },

  login: async (usernameOrEmail, password) => {
    // Real API login
    try {
      const res = await authService.login(usernameOrEmail, password, 'doctor');
      sessionStorage.setItem('authToken', res.token);
      if (res.refreshToken) sessionStorage.setItem('refreshToken', res.refreshToken);
      sessionStorage.setItem('authUser', JSON.stringify({ role: 'doctor', ...res.user }));
      set({ isAuthenticated: true });
      get().addToast(`Welcome back, ${res.user?.firstName || 'Doctor'}. Clinical workstation loaded.`, 'success');
      try {
        const profile = await get().fetchProfile();
        const docId = profile?.DoctorId || profile?.doctorId || profile?.id;
        if (docId) {
          get().fetchTodaySlots(docId).catch(() => { });
          get().fetchDoctorAvailability(docId).catch(() => { });
        }
      } catch (profileErr) {
        console.warn('Profile fetch note upon login:', profileErr.message);
        const u = res.user || {};
        set((state) => ({
          activeDoctor: {
            ...state.activeDoctor,
            UserId: u.UserId || u.userId || state.activeDoctor.UserId,
            userId: u.UserId || u.userId || state.activeDoctor.userId,
            DoctorId: u.DoctorId || u.doctorId || state.activeDoctor.DoctorId,
            doctorId: u.DoctorId || u.doctorId || state.activeDoctor.doctorId,
            name: u.Username ? `Dr. ${u.Username}` : state.activeDoctor.name,
            email: u.Email || u.email || state.activeDoctor.email,
            username: u.Username || u.username || state.activeDoctor.username,
          },
        }));
      }
      get().fetchPrescriptionOptions().catch(() => { });
      get().fetchAppointments().catch(() => { });
      return { success: true };
    } catch (err) {
      const msg = err.message || 'Doctor login failed';
      get().addToast(msg, 'error');
      throw err;
    }
  },

  logout: () => {
    clearInFlightRequests();
    clearAuthSession({ broadcast: false });
    set({
      isAuthenticated: false,
      activeTab: 'dashboard',
      activeDoctor: EMPTY_DOCTOR,
      doctorStatus: EMPTY_DOCTOR.status,
      selectedPatientId: '',
      appointments: [],
      appointmentsByDate: {},
      prescriptions: [],
      prescriptionsMeta: null,
      prescriptionPresets: {},
      doctorAvailability: [],
      todaySlots: [],
      emrRecords: [],
      emrLoading: false,
      emrError: null,
      activeConsultation: { ...EMPTY_CONSULTATION },
    });
    get().addToast('Signed out of Doctor Portal successfully.', 'info');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('auth-change'));
      window.dispatchEvent(new Event('storage'));
    }
  },

  resetPassword: (email) => {
    get().addToast(`Password reset link sent to ${email}`, 'success');
    return { success: true };
  },

  // Navigation & Workspace State
  activeTab: 'dashboard',
  setActiveTab: (tab) => set({ activeTab: tab }),

  selectedPatientId: '',
  setSelectedPatientId: (patientId) => set({ selectedPatientId: patientId }),

  isNotificationDrawerOpen: false,
  toggleNotificationDrawer: () => set((state) => ({ isNotificationDrawerOpen: !state.isNotificationDrawerOpen })),
  setNotificationDrawerOpen: (open) => set({ isNotificationDrawerOpen: open }),

  // Search & Global Filter
  searchQuery: '',
  setSearchQuery: (query) => set({ searchQuery: query }),

  // Emergency Modal & Case State
  isEmergencyModalOpen: false,
  openEmergencyModal: () => set({ isEmergencyModalOpen: true }),
  closeEmergencyModal: () => set({ isEmergencyModalOpen: false }),

  activeEmergencyCase: {
    id: 'emg-stemi-01',
    uhid: 'LH-EMG-2026-904',
    patientName: 'Rajesh Kumar',
    age: 54,
    gender: 'Male',
    bloodGroup: 'B+',
    location: 'Casualty Resuscitation Bay 03',
    triageLevel: 'Level 1 (Resuscitation)',
    condition: 'Acute Inferior Wall STEMI',
    arrivalMinutesAgo: 8,
    doorToBalloonPace: '24 mins remaining (Target <60m)',
    status: 'Pending Review',
    vitals: {
      bp: '82/54 mmHg',
      pulse: '118 bpm',
      spo2: '91%',
      respiratoryRate: '26 /min',
      temp: '98.4 °F',
      painScale: '9/10 (Severe retrosternal crushing)',
    },
    criticalFindings: [
      'ST-segment elevation in leads II, III, aVF (Acute Inferior MI)',
      'High-sensitivity Troponin-I: 1.84 ng/mL (Ref: <0.04)',
      'Sinus tachycardia with premature ventricular complexes (PVCs)',
      'Hypotension refractory to initial 250ml IV saline bolus',
    ],
    cathLabSuite: 'Suite 1 (Pre-notified & on Standby)',
    attendingStaff: 'Dr. Vivek Menon (ER Registrar), Staff Nurse Preeti',
  },

  attendEmergencyCase: () => {
    set((state) => {
      const updatedCase = {
        ...state.activeEmergencyCase,
        status: 'Attended',
        attendedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      const alreadyAdmitted = state.admittedPatients.some((p) => p.uhid === updatedCase.uhid);
      const newAdmitted = alreadyAdmitted
        ? state.admittedPatients
        : [
          {
            id: 'p-emg-01',
            uhid: updatedCase.uhid,
            patientName: updatedCase.patientName,
            age: updatedCase.age,
            gender: updatedCase.gender,
            roomType: 'Cath Lab ICU / CCU',
            bedNumber: 'CCU-01',
            admissionDate: '2026-10-09',
            primaryConsultant: 'Dr. Samatha Arora',
            diagnosis: 'Acute Inferior Wall STEMI - Post Primary PCI',
            status: 'Critical',
            vitals: updatedCase.vitals,
            nursingNotes:
              'Direct admission from Casualty. Primary coronary intervention initiated under Dr. Samatha Arora.',
          },
          ...state.admittedPatients,
        ];

      return {
        activeEmergencyCase: updatedCase,
        doctorStatus: 'In OT / Emergency',
        admittedPatients: newAdmitted,
      };
    });
    get().addToast('Emergency Code STEMI attended! Cath Lab team activated.', 'success');
  },

  callWaitingPatient: (patientId) => {
    const appts = get().appointments || [];
    const targetApt = appts.find(
      (a) => String(a.patientId) === String(patientId) || String(a.id) === String(patientId)
    );
    get().startConsultationForPatient(patientId, targetApt || null);
    get().addToast('Patient called into OPD Consultation Room.', 'info');
  },

  notifyOpdDelay: (minutes = 15) => {
    get().addToast(
      `OPD Nursing Station broadcasted: Doctor attending critical emergency. Expect ${minutes}-minute delay for waiting queue.`,
      'info'
    );
  },

  // Data Collections
  appointments: [],
  appointmentsByDate: {},
  loadingAppointments: false,
  appointmentsError: null,
  selectedAppointmentDate: formatDDMMYYYYToISO(formatDateToDDMMYYYY(new Date())),
  doctorAvailability: [],
  todaySlots: [],
  loadingSlots: false,
  admittedPatients: INITIAL_ADMITTED_PATIENTS,
  prescriptions: [],
  prescriptionsLoading: false,
  prescriptionsError: null,
  prescriptionsMeta: null,
  prescriptionOptions: DEFAULT_PRESCRIPTION_OPTIONS,
  prescriptionPresets: {},
  emrRecords: [],
  emrLoading: false,
  emrError: null,
  notifications: INITIAL_NOTIFICATIONS,
  availability: INITIAL_AVAILABILITY,
  clinicalStats: CLINICAL_STATS,

  // Fetch Doctor Availability Schedule (GET /doctor-availability/:doctorId)
  fetchDoctorAvailability: async (doctorIdOverride = null) => {
    const docId =
      doctorIdOverride ||
      get().activeDoctor?.DoctorId ||
      get().activeDoctor?.doctorId ||
      get().activeDoctor?.id;
    const numId = Number(docId);
    if (!Number.isFinite(numId) || numId <= 0) return [];
    try {
      const list = await doctorAvailabilityService.getDoctorAvailability(numId);
      set({ doctorAvailability: Array.isArray(list) ? list : [] });
      return list;
    } catch (err) {
      console.warn('Could not fetch doctor availability:', err?.message);
      return [];
    }
  },

  // Fetch Doctor Slots for a specific date (GET /doctor-availability/:doctorId/slots?date=YYYY-MM-DD)
  fetchTodaySlots: async (doctorIdOverride = null, dateIso = null) => {
    const docId =
      doctorIdOverride ||
      get().activeDoctor?.DoctorId ||
      get().activeDoctor?.doctorId ||
      get().activeDoctor?.id;
    const numId = Number(docId);
    if (!Number.isFinite(numId) || numId <= 0) return [];
    const targetIso = dateIso || formatDDMMYYYYToISO(formatDateToDDMMYYYY(new Date()));
    set({ loadingSlots: true });
    try {
      const slots = await doctorAvailabilityService.getDoctorSlots(numId, targetIso);
      set({ todaySlots: Array.isArray(slots) ? slots : [], loadingSlots: false });
      return slots;
    } catch (err) {
      // 404 = Doctor is not available on selected date
      set({ todaySlots: [], loadingSlots: false });
      return [];
    }
  },

  // Fetch Live Doctor Appointments for a specific date (date-wise API call pattern)
  fetchAppointments: async (dateInput = null) => {
    const targetDate = dateInput || get().selectedAppointmentDate || new Date();
    const ddmmyyyy = formatDateToDDMMYYYY(targetDate);
    const isoDate = formatDDMMYYYYToISO(ddmmyyyy);

    set({ loadingAppointments: true, appointmentsError: null, selectedAppointmentDate: isoDate });

    try {
      const res = await doctorService.getDoctorAppointments(ddmmyyyy);

      if (res && res.success && Array.isArray(res.appointments)) {
        // Enforce that only appointments for this specific queried date are retained
        const dayOnlyAppointments = res.appointments.filter((apt) => {
          if (!apt) return false;
          return (
            apt.appointmentDate === isoDate ||
            apt.appointmentDate === ddmmyyyy ||
            apt.rawDate === ddmmyyyy ||
            !apt.appointmentDate
          );
        });

        set((state) => ({
          appointments: dayOnlyAppointments,
          appointmentsByDate: {
            ...state.appointmentsByDate,
            [isoDate]: dayOnlyAppointments,
          },
          loadingAppointments: false,
          appointmentsError: null,
          selectedAppointmentDate: isoDate,
        }));
        return dayOnlyAppointments;
      }
      set((state) => ({
        appointments: [],
        appointmentsByDate: { ...state.appointmentsByDate, [isoDate]: [] },
        loadingAppointments: false,
        selectedAppointmentDate: isoDate,
      }));
      return [];
    } catch (err) {
      console.warn('Doctor appointments live fetch note:', err.message);
      set({
        appointments: [],
        loadingAppointments: false,
        appointmentsError: err.message,
        selectedAppointmentDate: isoDate,
      });
      return [];
    }
  },

  // Fetch Live Doctor Appointments across multiple dates (used by Schedule Week/Month views)
  fetchAppointmentsForDates: async (dateList = []) => {
    if (!Array.isArray(dateList) || dateList.length === 0) return {};
    const resultsMap = {};
    const settled = await Promise.allSettled(
      dateList.map(async (d) => {
        const ddmmyyyy = formatDateToDDMMYYYY(d);
        const isoDate = formatDDMMYYYYToISO(ddmmyyyy);
        const res = await doctorService.getDoctorAppointments(ddmmyyyy);
        const list =
          res && res.success && Array.isArray(res.appointments)
            ? res.appointments.filter(
              (apt) =>
                apt &&
                (apt.appointmentDate === isoDate ||
                  apt.appointmentDate === ddmmyyyy ||
                  apt.rawDate === ddmmyyyy ||
                  !apt.appointmentDate)
            )
            : [];
        return { isoDate, list };
      })
    );
    settled.forEach((item) => {
      if (item.status === 'fulfilled' && item.value) {
        resultsMap[item.value.isoDate] = item.value.list;
      }
    });
    set((state) => ({
      appointmentsByDate: {
        ...state.appointmentsByDate,
        ...resultsMap,
      },
    }));
    return resultsMap;
  },

  // Fetch Live Doctor Appointments for a date range (Month/Week views)
  fetchAppointmentsForRange: async (fromDateInput, toDateInput, selectedDateInput = null) => {
    const fromDDMMYYYY = formatDateToDDMMYYYY(fromDateInput);
    const toDDMMYYYY = formatDateToDDMMYYYY(toDateInput);
    const fromIso = formatDDMMYYYYToISO(fromDDMMYYYY);
    const toIso = formatDDMMYYYYToISO(toDDMMYYYY);
    if (!fromIso || !toIso) return {};

    set({ loadingAppointments: true, appointmentsError: null });

    const collectPaginated = async (baseParams) => {
      const firstRes = await doctorService.getDoctorAppointments({
        ...baseParams,
        page: 1,
        pageSize: 50,
      });
      let items =
        firstRes && firstRes.success && Array.isArray(firstRes.appointments)
          ? [...firstRes.appointments]
          : [];
      const totalPages = Math.min(Number(firstRes?.meta?.totalPages || 1), 10);
      if (totalPages > 1) {
        const extraPages = await Promise.allSettled(
          Array.from({ length: totalPages - 1 }, (_, idx) =>
            doctorService.getDoctorAppointments({
              ...baseParams,
              page: idx + 2,
              pageSize: 50,
            })
          )
        );
        extraPages.forEach((p) => {
          if (p.status === 'fulfilled' && p.value?.success && Array.isArray(p.value.appointments)) {
            items = items.concat(p.value.appointments);
          }
        });
      }
      return items;
    };

    try {
      let allFetched = [];

      // 1. Try range filter (?fromDate=...&toDate=...) with backend-safe pageSize=50
      try {
        const rangeItems = await collectPaginated({
          fromDate: fromDDMMYYYY,
          toDate: toDDMMYYYY,
          sort: 'asc',
        });
        allFetched = rangeItems.filter((apt) => {
          const rawAptDate = apt?.appointmentDate || apt?.rawDate || '';
          const aptIso = rawAptDate ? formatDDMMYYYYToISO(rawAptDate) : '';
          return aptIso && aptIso >= fromIso && aptIso <= toIso;
        });
      } catch {
        // Backend may reject fromDate/toDate on /doctor-appointments; fall through to date:'all'
      }

      // 2. Fallback to proven { date: 'all', pageSize: 50 } query (used by PrescriptionFormModal)
      if (allFetched.length === 0) {
        try {
          const allItems = await collectPaginated({
            date: 'all',
            sort: 'desc',
          });
          allFetched = allItems.filter((apt) => {
            const rawAptDate = apt?.appointmentDate || apt?.rawDate || '';
            const aptIso = rawAptDate ? formatDDMMYYYYToISO(rawAptDate) : '';
            return aptIso && aptIso >= fromIso && aptIso <= toIso;
          });
        } catch {
          // 3. Final fallback: query date-by-date in batches of 6
          const batchDates = [];
          const [fy, fm, fd] = fromIso.split('-').map(Number);
          const [ty, tm, td] = toIso.split('-').map(Number);
          const c = new Date(fy, fm - 1, fd);
          const e = new Date(ty, tm - 1, td);
          while (c <= e) {
            const y = c.getFullYear();
            const m = String(c.getMonth() + 1).padStart(2, '0');
            const d = String(c.getDate()).padStart(2, '0');
            batchDates.push(`${y}-${m}-${d}`);
            c.setDate(c.getDate() + 1);
          }
          for (let i = 0; i < batchDates.length; i += 6) {
            const chunk = batchDates.slice(i, i + 6);
            const chunkMap = await get().fetchAppointmentsForDates(chunk);
            Object.values(chunkMap || {}).forEach((list) => {
              if (Array.isArray(list)) allFetched = allFetched.concat(list);
            });
          }
        }
      }

      // Initialize every date in [fromIso, toIso] so deleted/moved appointments clear cleanly
      const resultsMap = {};
      const [fy, fm, fd] = fromIso.split('-').map(Number);
      const [ty, tm, td] = toIso.split('-').map(Number);
      const cursor = new Date(fy, fm - 1, fd);
      const end = new Date(ty, tm - 1, td);
      while (cursor <= end) {
        const y = cursor.getFullYear();
        const m = String(cursor.getMonth() + 1).padStart(2, '0');
        const d = String(cursor.getDate()).padStart(2, '0');
        resultsMap[`${y}-${m}-${d}`] = [];
        cursor.setDate(cursor.getDate() + 1);
      }

      const seenIds = new Set();
      allFetched.forEach((apt) => {
        if (!apt) return;
        const aptKey = apt.id != null ? String(apt.id) : null;
        if (aptKey && seenIds.has(aptKey)) return;
        if (aptKey) seenIds.add(aptKey);

        const rawAptDate = apt.appointmentDate || apt.rawDate || '';
        const aptIso = rawAptDate ? formatDDMMYYYYToISO(rawAptDate) : '';
        if (aptIso && aptIso >= fromIso && aptIso <= toIso) {
          if (!resultsMap[aptIso]) resultsMap[aptIso] = [];
          resultsMap[aptIso].push(apt);
        }
      });

      const selectedIso = selectedDateInput
        ? formatDDMMYYYYToISO(formatDateToDDMMYYYY(selectedDateInput))
        : get().selectedAppointmentDate;

      set((state) => ({
        appointmentsByDate: {
          ...state.appointmentsByDate,
          ...resultsMap,
        },
        ...(selectedIso && Object.prototype.hasOwnProperty.call(resultsMap, selectedIso)
          ? { appointments: resultsMap[selectedIso], selectedAppointmentDate: selectedIso }
          : {}),
        loadingAppointments: false,
        appointmentsError: null,
      }));
      return resultsMap;
    } catch (err) {
      console.warn('Doctor range appointments fetch note:', err.message);
      set({ loadingAppointments: false, appointmentsError: err.message });
      return {};
    }
  },

  // Toast System
  toasts: [],
  addToast: (message, type = 'info') => {
    const id = 'toast-' + Date.now() + Math.random().toString(36).substr(2, 4);
    set((state) => ({ toasts: [...state.toasts, { id, message, type }] }));
    setTimeout(() => {
      get().removeToast(id);
    }, 4000);
  },
  removeToast: (id) => {
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
  },

  // Appointment Actions
  updateAppointmentStatus: async (aptId, newStatus) => {
    const prevAppointments = get().appointments;
    const prevByDate = get().appointmentsByDate;
    const prevActiveConsultation = get().activeConsultation;

    const mapApt = (apt) =>
      String(apt.id) === String(aptId) || String(apt.appointmentId) === String(aptId)
        ? { ...apt, status: newStatus }
        : apt;

    set((state) => {
      const updatedByDate = {};
      Object.entries(state.appointmentsByDate || {}).forEach(([k, list]) => {
        updatedByDate[k] = Array.isArray(list) ? list.map(mapApt) : list;
      });
      const matchesActive =
        state.activeConsultation?.appointmentId &&
        String(state.activeConsultation.appointmentId) === String(aptId);
      return {
        appointments: state.appointments.map(mapApt),
        appointmentsByDate: updatedByDate,
        activeConsultation: matchesActive
          ? { ...state.activeConsultation, status: newStatus }
          : state.activeConsultation,
      };
    });

    try {
      const res = await doctorService.updateAppointmentStatus(aptId, newStatus);
      const resolvedStatus = res?.data?.Status || res?.data?.status || newStatus;
      const updatedAt = res?.data?.UpdatedAt || res?.data?.updatedAt;

      const mapConfirmed = (apt) =>
        String(apt.id) === String(aptId) || String(apt.appointmentId) === String(aptId)
          ? { ...apt, status: resolvedStatus, ...(updatedAt ? { updatedAt } : {}) }
          : apt;

      set((state) => {
        const updatedByDate = {};
        Object.entries(state.appointmentsByDate || {}).forEach(([k, list]) => {
          updatedByDate[k] = Array.isArray(list) ? list.map(mapConfirmed) : list;
        });
        const matchesActive =
          state.activeConsultation?.appointmentId &&
          String(state.activeConsultation.appointmentId) === String(aptId);
        return {
          appointments: state.appointments.map(mapConfirmed),
          appointmentsByDate: updatedByDate,
          activeConsultation: matchesActive
            ? { ...state.activeConsultation, status: resolvedStatus }
            : state.activeConsultation,
        };
      });

      get().addToast(res?.message || `Appointment updated to ${resolvedStatus}`, 'success');
      return res;
    } catch (err) {
      set({
        appointments: prevAppointments,
        appointmentsByDate: prevByDate,
        activeConsultation: prevActiveConsultation,
      });
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        `Failed to update appointment status to ${newStatus}.`;
      get().addToast(msg, 'error');
      throw err;
    }
  },

  rescheduleAppointment: async (aptId, newDate, newTimeSlot) => {
    const prevAppointments = get().appointments;
    const prevByDate = get().appointmentsByDate;
    const mapApt = (apt) =>
      String(apt.id) === String(aptId) || String(apt.appointmentId) === String(aptId)
        ? {
          ...apt,
          appointmentDate: newDate,
          appointmentTime: newTimeSlot.split(' - ')[0],
          slotTime: newTimeSlot,
          status: 'Rescheduled',
        }
        : apt;

    set((state) => {
      const updatedByDate = {};
      Object.entries(state.appointmentsByDate || {}).forEach(([k, list]) => {
        updatedByDate[k] = Array.isArray(list) ? list.map(mapApt) : list;
      });
      return {
        appointments: state.appointments.map(mapApt),
        appointmentsByDate: updatedByDate,
      };
    });
    try {
      await doctorService.updateAppointmentStatus(aptId, 'Rescheduled');
      get().addToast(`Appointment successfully rescheduled to ${newDate} (${newTimeSlot})`, 'success');
      return true;
    } catch (e) {
      set({ appointments: prevAppointments, appointmentsByDate: prevByDate });
      const msg = e?.response?.data?.message || e?.message || 'Failed to reschedule appointment.';
      get().addToast(msg, 'error');
      throw e;
    }
  },

  cancelAppointment: async (aptId, reason) => {
    const prevAppointments = get().appointments;
    const prevByDate = get().appointmentsByDate;
    const mapApt = (apt) =>
      String(apt.id) === String(aptId) || String(apt.appointmentId) === String(aptId)
        ? { ...apt, status: 'Cancelled', cancellationReason: reason }
        : apt;

    set((state) => {
      const updatedByDate = {};
      Object.entries(state.appointmentsByDate || {}).forEach(([k, list]) => {
        updatedByDate[k] = Array.isArray(list) ? list.map(mapApt) : list;
      });
      return {
        appointments: state.appointments.map(mapApt),
        appointmentsByDate: updatedByDate,
      };
    });
    try {
      await doctorService.updateAppointmentStatus(aptId, 'Cancelled');
      get().addToast('Appointment has been cancelled', 'info');
      return true;
    } catch (e) {
      set({ appointments: prevAppointments, appointmentsByDate: prevByDate });
      const msg = e?.response?.data?.message || e?.message || 'Failed to cancel appointment.';
      get().addToast(msg, 'error');
      throw e;
    }
  },

  // Live Consultation State & Actions
  activeConsultation: { ...EMPTY_CONSULTATION },

  startConsultationForPatient: (patientId, appointmentData = null, options = {}) => {
    const appointmentsList = get().appointments || [];
    const apt =
      appointmentData ||
      appointmentsList.find(
        (a) =>
          String(a.patientId) === String(patientId) ||
          String(a.id) === String(patientId) ||
          String(a.appointmentId) === String(patientId)
      ) ||
      appointmentsList[0] ||
      null;

    const source = apt || appointmentData || {};
    const resolvedPatientId = source.patientId || patientId || '';
    const rawAllergies = source.allergies ?? source.Allergies;
    const safeAllergies = Array.isArray(rawAllergies)
      ? rawAllergies
      : typeof rawAllergies === 'string' && rawAllergies.trim()
        ? [rawAllergies.trim()]
        : ['NKDA (No known drug allergies)'];

    set({
      selectedPatientId: resolvedPatientId,
      activeTab: options.keepTab ? get().activeTab : 'consultation',
      activeConsultation: {
        ...EMPTY_CONSULTATION,
        ...source,
        patientId: resolvedPatientId,
        patientName: source.patientName || 'Patient',
        uhid: source.uhid || '',
        age: source.age ?? null,
        gender: source.gender || '',
        phone: source.phone || '',
        bloodGroup: source.bloodGroup || '',
        tokenNumber: source.tokenNumber || 'TK-01',
        chiefComplaints: source.chiefComplaints || source.Reason || '',
        clinicalObservations: '',
        diagnoses: [],
        orderedLabs: [],
        orderedLabPriority: 'Routine',
        orderedLabInstructions: 'Collect blood sample',
        provisionalMedicines: [],
        nursingInstructions: '',
        followUpInDays: 14,
        vitals: source.vitals || null,
        appointmentId: source.id || source.appointmentId || null,
        status: source.status || 'Scheduled',
        allergies: safeAllergies,
        chronicConditions: Array.isArray(source.chronicConditions) ? source.chronicConditions : [],
        rxNumber: null,
        prescriptionId: null,
        idempotencyKey: generateIdempotencyKey(),
      },
    });

    const numericAptId = Number(apt?.appointmentId || apt?.id);
    const canStartConsult = ['Scheduled', 'Booked', 'Rescheduled', 'Confirmed', 'Waiting'].includes(
      apt?.status
    );
    if (
      !options.autoSelectOnly &&
      apt &&
      Number.isInteger(numericAptId) &&
      numericAptId > 0 &&
      canStartConsult
    ) {
      get().updateAppointmentStatus(numericAptId, 'In Consultation').catch(() => { });
    }
  },

  updateConsultationDraft: (fields) => {
    set((state) => ({
      activeConsultation: { ...state.activeConsultation, ...fields },
    }));
  },

  completeConsultation: async (consultationData) => {
    const { selectedPatientId, appointments, activeConsultation, activeDoctor, prescriptionOptions } = get();
    const apt =
      appointments.find(
        (a) =>
          String(a.patientId) === String(selectedPatientId) ||
          String(a.id) === String(selectedPatientId) ||
          String(a.appointmentId) === String(selectedPatientId) ||
          (activeConsultation?.appointmentId && String(a.id) === String(activeConsultation.appointmentId))
      ) ||
      (activeConsultation?.patientName ? activeConsultation : null);

    const hasMedicines =
      Array.isArray(consultationData.provisionalMedicines) &&
      consultationData.provisionalMedicines.length > 0;
    const hasLabs =
      Array.isArray(consultationData.orderedLabs) &&
      consultationData.orderedLabs.length > 0;

    // 0. Validate every medicine has a real database MedicineId BEFORE mutating appointment status
    if (hasMedicines) {
      const invalidMed = consultationData.provisionalMedicines.find((m) => {
        const medId = Number(m.MedicineId ?? m.medicineId ?? m.id);
        return !Number.isInteger(medId) || medId <= 0;
      });
      if (invalidMed) {
        const err = new Error(
          `Medicine "${invalidMed.drugName || invalidMed.name || 'Item'}" is missing a database MedicineId. Please pick it from the live medicine search.`
        );
        err.status = 422;
        throw err;
      }
    }

    // 1. Ensure appointment is in "In Consultation" before saving prescription & completing
    // Allowed moves: Scheduled/Booked/Rescheduled -> In Consultation -> Completed
    const rawAptId = apt?.appointmentId || apt?.id;
    const numericAptId = Number(rawAptId);
    const hasValidAptId = Number.isInteger(numericAptId) && numericAptId > 0;
    const currentStatus = apt?.status || activeConsultation?.status;
    if (
      hasValidAptId &&
      ['Scheduled', 'Booked', 'Rescheduled', 'Confirmed', 'Waiting'].includes(currentStatus)
    ) {
      await get().updateAppointmentStatus(numericAptId, 'In Consultation');
    }

    // 2. Generate Prescription if medicines or lab orders were added
    // Note: Saving a prescription does not change the appointment status.
    let createdRx = null;
    if (hasMedicines || hasLabs) {
      const resolvedCategory = resolvePrescriptionCategory(
        activeDoctor?.department || activeDoctor?.specialization,
        prescriptionOptions?.categories
      );

      const rawPatientId = apt?.patientId || selectedPatientId;
      const numericPatientId = Number(rawPatientId);
      const validPatientId = Number.isInteger(numericPatientId) && numericPatientId > 0 ? numericPatientId : undefined;

      const mergedVitals = {
        ...(apt?.vitals || {}),
        ...(activeConsultation?.vitals || {}),
      };

      const defaultLabPriority =
        consultationData.orderedLabPriority || activeConsultation?.orderedLabPriority || 'Routine';
      const defaultLabInstructions =
        consultationData.orderedLabInstructions || activeConsultation?.orderedLabInstructions || 'Collect blood sample';

      const rxPayload = {
        patientId: validPatientId,
        // Missing values stay empty: the database fills them from the patient's record.
        patientName: apt?.patientName || activeConsultation?.patientName || undefined,
        appointmentId: hasValidAptId ? numericAptId : undefined,
        uhid: apt?.uhid || activeConsultation?.uhid || undefined,
        age: apt?.age || activeConsultation?.age || undefined,
        gender: apt?.gender || activeConsultation?.gender || undefined,
        phone: apt?.phone || activeConsultation?.phone || '',
        category: resolvedCategory,
        priority: 'Normal',
        diagnosis:
          consultationData.diagnoses?.map((d) => d.name || d.diagnosisName || d.diagnosis).join(', ') ||
          'General OPD Clinical Review',
        chiefComplaints: consultationData.chiefComplaints || '',
        clinicalObservations: consultationData.clinicalObservations || '',
        vitalsBp: mergedVitals.bp,
        vitalsPulse: mergedVitals.pulse,
        vitalsSpo2: mergedVitals.spo2,
        vitalsTemp: mergedVitals.temp,
        vitalsWeight: mergedVitals.weight,
        vitalsHeight: mergedVitals.height,
        vitalsBmi: mergedVitals.bmi,
        vitalsRbs: mergedVitals.rbs,
        doctorName: activeDoctor?.name,
        speciality: activeDoctor?.department || activeDoctor?.specialization,
        medicines: consultationData.provisionalMedicines || [],
        labs: (consultationData.orderedLabs || []).map((l) => ({
          diagnosisLab: typeof l === 'string' ? l : l.diagnosisLab || l.testName || l.labName || l.name,
          priority: (typeof l === 'object' && l.priority) ? l.priority : defaultLabPriority,
          testCode: (typeof l === 'object' && (l.testCode || l.code)) ? (l.testCode || l.code) : '',
          instructions: (typeof l === 'object' && l.instructions) ? l.instructions : defaultLabInstructions,
        })),
        diagnoses: (consultationData.diagnoses || []).map((d) => ({
          icdCode: d.code || d.icdCode || '',
          diagnosis: d.name || d.diagnosisName || d.diagnosis || d.code,
        })),
        generalAdvice:
          consultationData.nursingInstructions || 'Adequate rest and compliance with medication.',
        followUpDays: Number(consultationData.followUpInDays) || 0,
        followUpDate: consultationData.followUpInDays
          ? `${consultationData.followUpInDays} Days`
          : 'SOS Only',
        overrideAllergyWarning: Boolean(consultationData.overrideAllergyWarning),
      };
      const idemKey = consultationData.overrideAllergyWarning
        ? generateIdempotencyKey()
        : (consultationData.idempotencyKey || activeConsultation?.idempotencyKey || generateIdempotencyKey());

      const rxResult = await get().createPrescription(rxPayload, idemKey);
      createdRx = rxResult?.data || null;
      if (createdRx) {
        set((state) => ({
          activeConsultation: {
            ...state.activeConsultation,
            rxNumber: createdRx.rxNumber || null,
            prescriptionId: createdRx.id || null,
            idempotencyKey: generateIdempotencyKey(),
          },
        }));
      }
    }

    // 3. Complete Consult (PATCH /doctor-appointments/:id/status -> "Completed")
    const latestApt =
      get().appointments.find((a) => Number(a.appointmentId || a.id) === numericAptId) || apt;
    const latestStatus = latestApt?.status || get().activeConsultation?.status;
    if (
      hasValidAptId &&
      !['Completed', 'Cancelled', 'NoShow'].includes(latestStatus)
    ) {
      await get().updateAppointmentStatus(numericAptId, 'Completed');
    }

    // 4. Add to EMR Timeline (persisted & merged into live EMR records)
    const newTimelineItem = {
      id: `consult-${Date.now()}`,
      refId: `ENC-${Date.now().toString().slice(-4)}`,
      date: formatDDMMYYYYToISO(formatDateToDDMMYYYY(new Date())),
      title: `OPD Consultation - ${consultationData.diagnoses?.[0]?.name || 'Clinical Evaluation'}`,
      doctor: get().activeDoctor.name,
      type: 'OPD Consultation',
      summary: `Chief Complaints: ${consultationData.chiefComplaints}. Notes: ${consultationData.clinicalObservations}.`,
    };

    const noteKey = getEmrPatientIdentityKey({
      patientId: selectedPatientId,
      uhid: apt?.uhid,
      patientName: apt?.patientName,
    });
    persistEmrNoteForKey(noteKey, newTimelineItem);

    set((state) => {
      const existingEMR = state.emrRecords.find(
        (r) =>
          String(r.patientId) === String(selectedPatientId) ||
          (noteKey && r.identityKey === noteKey)
      );
      if (existingEMR) {
        return {
          emrRecords: state.emrRecords.map((r) =>
            r.id === existingEMR.id
              ? { ...r, timeline: [newTimelineItem, ...r.timeline] }
              : r
          ),
        };
      }
      return {
        emrRecords: [
          {
            id: `emr-${Date.now()}`,
            identityKey: noteKey,
            patientId: selectedPatientId,
            patientName: apt?.patientName || 'Patient',
            uhid: apt?.uhid || '—',
            age: apt?.age ?? '—',
            gender: apt?.gender || '—',
            bloodGroup: apt?.bloodGroup || '—',
            appointmentIds: hasValidAptId ? [String(numericAptId)] : [],
            timeline: [newTimelineItem],
            labReports: [],
            imagingReports: [],
          },
          ...state.emrRecords,
        ],
      };
    });

    get().addToast('Consultation completed and digital record signed successfully.', 'success');
  },

  // Prescriptions Management
  fetchPrescriptionOptions: async (force = false) => {
    try {
      const opts = await prescriptionService.getOptions(force);
      set({ prescriptionOptions: opts });
      return opts;
    } catch (err) {
      console.warn('Could not fetch prescription options:', err);
      return get().prescriptionOptions;
    }
  },

  fetchPrescriptions: async (params = {}) => {
    set({ prescriptionsLoading: true, prescriptionsError: null });
    try {
      const result = await prescriptionService.getPrescriptions(params);
      set({
        prescriptions: result.data,
        prescriptionsMeta: result.meta,
        prescriptionsLoading: false,
      });
      return result;
    } catch (err) {
      console.warn('Backend fetchPrescriptions error, keeping current prescriptions:', err.message);
      set({
        prescriptionsLoading: false,
        prescriptionsError: err.message,
      });
      return { success: false, data: get().prescriptions, meta: get().prescriptionsMeta };
    }
  },

  fetchPrescriptionById: async (id) => {
    try {
      const result = await prescriptionService?.getPrescriptionById(id);
      if (result?.data) {
        set((state) => ({
          prescriptions: state?.prescriptions?.map((rx) =>
            String(rx?.id) === String(id) ? { ...rx, ...result?.data } : rx
          ),
        }));
      }
      return result.data;
    } catch (err) {
      console.warn(`Could not fetch prescription #${id} from backend:`, err.message);
      return get().prescriptions.find((rx) => String(rx.id) === String(id)) || null;
    }
  },

  fetchPatientPrescriptionHistory: async (patientId, params = {}) => {
    return await prescriptionService.getPatientPrescriptionHistory(patientId, params);
  },

  createPrescription: async (rxData, customIdempotencyKey = null) => {
    const docName = get().activeDoctor.name || 'Dr. Doctor';
    const docSpec = get().activeDoctor.department || get().activeDoctor.specialization || 'General Medicine';

    try {
      const result = await prescriptionService.createPrescription(
        {
          ...rxData,
          doctorName: rxData.doctorName || docName,
          speciality: rxData.speciality || docSpec,
        },
        customIdempotencyKey
      );

      const newRx = {
        ...result.data,
        doctorName: result.data.doctorName || docName,
        speciality: result.data.speciality || docSpec,
      };

      set((state) => ({
        prescriptions: [newRx, ...state.prescriptions.filter((r) => String(r.id) !== String(newRx.id))],
      }));
      get().addToast('Official prescription generated & signed successfully.', 'success');
      return { success: true, data: newRx };
    } catch (err) {
      const msg = err.message || 'Failed to save prescription to server.';
      if (!err.allergyWarning) {
        get().addToast(msg, 'error');
      }
      throw err;
    }
  },

  updatePrescription: async (rxId, updatedData) => {
    try {
      const result = await prescriptionService.updatePrescription(rxId, updatedData);
      const updatedRx = result.data;
      set((state) => ({
        prescriptions: state.prescriptions.map((rx) =>
          String(rx.id) === String(rxId) ? { ...rx, ...updatedRx } : rx
        ),
      }));
      get().addToast('Prescription updated successfully.', 'success');
      return { success: true, data: updatedRx };
    } catch (err) {
      get().addToast(err.message || 'Failed to update prescription.', 'error');
      throw err;
    }
  },

  refillPrescription: async (rxId) => {
    try {
      const result = await prescriptionService.refillPrescription(rxId);
      const newRx = result.data;
      set((state) => ({
        prescriptions: [newRx, ...state.prescriptions],
      }));
      get().addToast(`Prescription refill re-ordered successfully (${newRx.rxNumber}).`, 'success');
      return { success: true, data: newRx };
    } catch (err) {
      get().addToast(err.message || 'Failed to refill prescription.', 'error');
      throw err;
    }
  },

  cancelPrescription: async (rxId, reason = 'Cancelled by prescribing physician') => {
    try {
      await prescriptionService.cancelPrescription(rxId, reason);
      set((state) => ({
        prescriptions: state.prescriptions.map((rx) =>
          String(rx.id) === String(rxId) ? { ...rx, status: 'Cancelled' } : rx
        ),
      }));
      get().addToast('Prescription marked as Cancelled.', 'success');
      return { success: true };
    } catch (err) {
      get().addToast(err.message || 'Failed to cancel prescription.', 'error');
      throw err;
    }
  },

  deletePrescription: async (rxId, reason = 'Prescription deleted by physician') => {
    try {
      await prescriptionService.deletePrescription(rxId, reason);
      set((state) => ({
        prescriptions: state.prescriptions.filter((rx) => String(rx.id) !== String(rxId)),
      }));
      get().addToast('Prescription deleted successfully.', 'info');
      return { success: true };
    } catch (err) {
      get().addToast(err.message || 'Failed to delete prescription.', 'error');
      throw err;
    }
  },

  fetchPresets: async (category) => {
    try {
      const res = await prescriptionService.getPresets(category);
      if (res.success && res.data) {
        set((state) => ({
          prescriptionPresets: {
            ...state.prescriptionPresets,
            [category]: res.data,
          },
        }));
        return res.data;
      }
      return [];
    } catch (err) {
      console.warn(`Could not fetch presets for ${category}:`, err);
      return [];
    }
  },

  searchMedicines: async (query, limit = 15, options = {}) => {
    return await prescriptionService.searchMedicines(query, limit, options);
  },

  // Inpatient IPD Actions
  recordWardRoundNote: (patientId, note, vitalsUpdate, orders) => {
    set((state) => ({
      admittedPatients: state.admittedPatients.map((p) =>
        p.id === patientId
          ? {
            ...p,
            vitals: { ...p.vitals, ...(vitalsUpdate || {}) },
            nursingNotes: `Dr. Samatha Arora Round Note: ${note} | Nursing Update: ${p.nursingNotes}`,
          }
          : p
      ),
    }));
    get().addToast('Ward round evaluation and orders saved.', 'success');
  },

  // EMR Actions: Build live longitudinal EMR directory from appointments, prescriptions, documents & saved notes
  fetchEmrRecords: async () => {
    set({ emrLoading: true, emrError: null });
    try {
      const fetchAllAppointmentPages = async () => {
        const first = await doctorService.getDoctorAppointments({ date: 'all', page: 1, pageSize: 50, sort: 'desc' });
        let list = first?.success && Array.isArray(first.appointments) ? [...first.appointments] : [];
        const totalPages = Math.min(Number(first?.meta?.totalPages || 1), 5);
        if (totalPages > 1) {
          const rest = await Promise.allSettled(
            Array.from({ length: totalPages - 1 }, (_, i) =>
              doctorService.getDoctorAppointments({ date: 'all', page: i + 2, pageSize: 50, sort: 'desc' })
            )
          );
          rest.forEach((p) => {
            if (p.status === 'fulfilled' && p.value?.success && Array.isArray(p.value.appointments)) {
              list = list.concat(p.value.appointments);
            }
          });
        }
        return list;
      };

      const fetchAllPrescriptionPages = async () => {
        const first = await prescriptionService.getPrescriptions({ page: 1, pageSize: 50 });
        let list = first?.success && Array.isArray(first.data) ? [...first.data] : [];
        const totalPages = Math.min(Number(first?.meta?.totalPages || 1), 5);
        if (totalPages > 1) {
          const rest = await Promise.allSettled(
            Array.from({ length: totalPages - 1 }, (_, i) =>
              prescriptionService.getPrescriptions({ page: i + 2, pageSize: 50 })
            )
          );
          rest.forEach((p) => {
            if (p.status === 'fulfilled' && p.value?.success && Array.isArray(p.value.data)) {
              list = list.concat(p.value.data);
            }
          });
        }
        return list;
      };

      const [aptsRes, rxRes] = await Promise.allSettled([
        fetchAllAppointmentPages(),
        fetchAllPrescriptionPages(),
      ]);

      const appointmentsFromApi = aptsRes.status === 'fulfilled' ? aptsRes.value : [];
      const prescriptionsFromApi = rxRes.status === 'fulfilled' ? rxRes.value : [];

      const cachedApts = [
        ...(Array.isArray(get().appointments) ? get().appointments : []),
        ...Object.values(get().appointmentsByDate || {}).flat(),
      ];
      const aptById = new Map();
      [...appointmentsFromApi, ...cachedApts].forEach((a) => {
        if (a?.id != null && !aptById.has(String(a.id))) aptById.set(String(a.id), a);
      });

      const mergedPrescriptions =
        prescriptionsFromApi.length > 0 ? prescriptionsFromApi : (get().prescriptions || []);

      const records = buildLiveEmrRecords({
        appointmentsList: Array.from(aptById.values()),
        prescriptionsList: mergedPrescriptions,
        existingEmrRecords: get().emrRecords || [],
        savedNotesMap: readSavedEmrNotes(),
        activeDoctorName: get().activeDoctor?.name,
      });

      set({
        emrRecords: records,
        ...(prescriptionsFromApi.length > 0 ? { prescriptions: prescriptionsFromApi } : {}),
        emrLoading: false,
        emrError: null,
      });
      return records;
    } catch (err) {
      set({
        emrLoading: false,
        emrError: err?.message || 'Failed to load live EMR records.',
      });
      return get().emrRecords || [];
    }
  },

  loadPatientEmrDocuments: async (recordId) => {
    const target = (get().emrRecords || []).find((r) => r.id === recordId);
    if (!target || !Array.isArray(target.appointmentIds) || target.appointmentIds.length === 0) {
      return;
    }

    const aptIdsToCheck = target.appointmentIds.slice(0, 6);
    const settled = await Promise.allSettled(
      aptIdsToCheck.map((aptId) => doctorService.getAppointmentCheckupFiles(aptId))
    );

    const newLabs = [];
    const newImgs = [];
    settled.forEach((res) => {
      if (res.status === 'fulfilled' && Array.isArray(res.value)) {
        res.value.forEach((file) => {
          const mapped = mapCheckupFileToEmrReport(file);
          if (mapped.kind === 'imaging') newImgs.push(mapped.report);
          else newLabs.push(mapped.report);
        });
      }
    });

    if (newLabs.length === 0 && newImgs.length === 0) return;

    set((state) => ({
      emrRecords: state.emrRecords.map((rec) => {
        if (rec.id !== recordId) return rec;
        const mergeUnique = (existing, incoming) => {
          const seen = new Set(
            existing.map((x) => `${x.documentId ?? ''}|${x.title}|${x.date}`.toLowerCase())
          );
          const out = [...existing];
          incoming.forEach((item) => {
            const k = `${item.documentId ?? ''}|${item.title}|${item.date}`.toLowerCase();
            if (!seen.has(k)) {
              seen.add(k);
              out.push(item);
            }
          });
          return out;
        };
        return {
          ...rec,
          labReports: mergeUnique(rec.labReports || [], newLabs),
          imagingReports: mergeUnique(rec.imagingReports || [], newImgs),
        };
      }),
    }));
  },

  addEMRNote: (patientId, noteText, patientMeta = {}) => {
    const newTimelineItem = {
      id: `note-${Date.now()}`,
      refId: `NOTE-${Date.now().toString().slice(-4)}`,
      date: formatDDMMYYYYToISO(formatDateToDDMMYYYY(new Date())),
      title: 'Doctor Clinical Progress Note',
      doctor: get().activeDoctor.name,
      type: 'Clinical Progress',
      summary: noteText,
    };

    const targetRec = (get().emrRecords || []).find(
      (rec) =>
        String(rec.patientId) === String(patientId) ||
        (patientMeta?.uhid && rec.uhid === patientMeta.uhid) ||
        (patientMeta?.recordId && rec.id === patientMeta.recordId)
    );
    const storageKey =
      targetRec?.identityKey ||
      getEmrPatientIdentityKey({
        patientId,
        uhid: patientMeta?.uhid || targetRec?.uhid,
        patientName: patientMeta?.patientName || targetRec?.patientName,
      });
    persistEmrNoteForKey(storageKey, newTimelineItem);

    set((state) => ({
      emrRecords: state.emrRecords.map((rec) =>
        rec.id === targetRec?.id || String(rec.patientId) === String(patientId)
          ? { ...rec, timeline: [newTimelineItem, ...(rec.timeline || [])] }
          : rec
      ),
    }));
    get().addToast('EMR clinical progress note added.', 'success');
  },

  // Availability Settings
  updateWeeklySlot: (day, slotData) => {
    set((state) => ({
      availability: {
        ...state.availability,
        weeklySlots: {
          ...state.availability.weeklySlots,
          [day]: { ...state.availability.weeklySlots[day], ...slotData },
        },
      },
    }));
    get().addToast(`Schedule slots for ${day} updated.`, 'success');
  },

  addPlannedLeave: (leave) => {
    const newLeave = { id: `leave-${Date.now()}`, ...leave };
    set((state) => ({
      availability: {
        ...state.availability,
        plannedLeaves: [...state.availability.plannedLeaves, newLeave],
      },
    }));
    get().addToast('Planned clinical leave registered.', 'success');
  },

  removePlannedLeave: (leaveId) => {
    set((state) => ({
      availability: {
        ...state.availability,
        plannedLeaves: state.availability.plannedLeaves.filter((l) => l.id !== leaveId),
      },
    }));
    get().addToast('Planned leave cancelled.', 'info');
  },

  // Notifications
  markNotificationAsRead: (notifId) => {
    set((state) => ({
      notifications: state.notifications.map((n) =>
        n.id === notifId ? { ...n, read: true } : n
      ),
    }));
  },

  markAllNotificationsAsRead: () => {
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, read: true })),
    }));
    get().addToast('All notifications marked as read.', 'info');
  },

  dismissNotification: (notifId) => {
    set((state) => ({
      notifications: state.notifications.filter((n) => n.id !== notifId),
    }));
  },
}));