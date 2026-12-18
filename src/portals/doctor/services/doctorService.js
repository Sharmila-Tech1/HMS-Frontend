import imageCompression from 'browser-image-compression';
import axiosInstance from '../../../axios/axios';
import prescriptionService, {
  DEFAULT_PRESCRIPTION_OPTIONS,
  normalizePrescription,
  buildPrescriptionPayload,
  extractPrescriptionError,
} from '../../../services/prescriptionService';

export const ALLOWED_DOCTOR_PHOTO_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
export const MAX_DOCTOR_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Validates a doctor profile photo file against backend rules (JPG/JPEG/PNG/WEBP, 1 byte - 5 MB).
 */
export const validateDoctorPhotoFile = (file, { checkSize = true } = {}) => {
  if (!file || typeof file !== 'object') {
    return { valid: false, error: 'Please select an image file.' };
  }
  const name = String(file.name || '').toLowerCase();
  const type = String(file.type || '').toLowerCase();
  const hasValidMime = ALLOWED_DOCTOR_PHOTO_TYPES.includes(type);
  const hasValidExt = !name || /\.(jpe?g|png|webp)$/.test(name);
  if (!hasValidMime || !hasValidExt) {
    return { valid: false, error: 'Only JPG, JPEG, PNG, or WEBP images are allowed.' };
  }
  if (typeof file.size !== 'number' || file.size <= 0) {
    return { valid: false, error: 'Selected image file is empty.' };
  }
  if (checkSize && file.size > MAX_DOCTOR_PHOTO_BYTES) {
    return { valid: false, error: 'Profile image must be 5 MB or smaller.' };
  }
  return { valid: true, error: '' };
};

const normalizeImageFile = (blobOrFile, originalFile, targetMime) => {
  const mime = targetMime || blobOrFile.type || originalFile.type || 'image/jpeg';
  const baseName = String(originalFile.name || 'doctor-photo.jpg').replace(/\.[^.]+$/, '');
  const ext = mime === 'image/png' ? '.png' : mime === 'image/webp' ? '.webp' : '.jpg';
  const originalExt = (String(originalFile.name || '').match(/\.[^.]+$/) || [''])[0].toLowerCase();
  const useOriginalName =
    originalFile.name &&
    ((mime === 'image/jpeg' && (originalExt === '.jpg' || originalExt === '.jpeg')) ||
      (mime === 'image/png' && originalExt === '.png') ||
      (mime === 'image/webp' && originalExt === '.webp'));
  const fileName = useOriginalName ? originalFile.name : `${baseName}${ext}`;

  if (blobOrFile instanceof File && blobOrFile.name === fileName && blobOrFile.type === mime) {
    return blobOrFile;
  }
  return new File([blobOrFile], fileName, {
    type: mime,
    lastModified: originalFile.lastModified || Date.now(),
  });
};

/**
 * Automatically compresses doctor profile photos larger than 5 MB down to <= 5 MB in the background.
 * Uses native JPEG/WebP canvas encoding with bounded dimensions so compression and upload stay fast.
 */
export const compressDoctorPhotoIfNeeded = async (file) => {
  if (!file || typeof file.size !== 'number' || file.size <= MAX_DOCTOR_PHOTO_BYTES) {
    return file;
  }

  const rawType = String(file.type || '').toLowerCase();
  // Prefer native browser JPEG/WebP encoders (avoids slow pure-JS PNG re-encoding on large photos).
  const fastMime = rawType === 'image/webp' ? 'image/webp' : 'image/jpeg';

  const passes = [
    {
      maxSizeMB: 1.5,
      maxWidthOrHeight: 1280,
      maxIteration: 5,
      initialQuality: 0.82,
      useWebWorker: false,
      fileType: fastMime,
    },
    {
      maxSizeMB: 1.0,
      maxWidthOrHeight: 960,
      maxIteration: 5,
      initialQuality: 0.72,
      useWebWorker: false,
      fileType: 'image/jpeg',
    },
  ];

  let currentFile = file;
  for (const options of passes) {
    const compressed = await imageCompression(currentFile, options);
    currentFile = normalizeImageFile(compressed, file, options.fileType);
    if (currentFile.size <= MAX_DOCTOR_PHOTO_BYTES) {
      return currentFile;
    }
  }

  return currentFile;
};

/**
 * Verifies actual file header magic bytes to reject renamed/spoofed non-image files.
 */
export const verifyDoctorPhotoSignature = async (file) => {
  if (!file || typeof file.slice !== 'function') {
    return { valid: false, error: 'Invalid file selected.' };
  }
  try {
    const buffer = await file.slice(0, 12).arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const isJpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    const isPng =
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a;
    const isWebp =
      bytes.length >= 12 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50;

    if (!isJpeg && !isPng && !isWebp) {
      return {
        valid: false,
        error: 'File contents do not match a valid JPG, PNG, or WEBP image.',
      };
    }
    return { valid: true, error: '' };
  } catch {
    return { valid: false, error: 'Unable to inspect the selected image file.' };
  }
};

/**
 * Resolves a backend relative asset path (e.g. /uploads/doctors/7-123.png)
 * against the server origin (axiosInstance baseURL without /api/v1),
 * rejecting unsafe URI schemes or traversal segments.
 */
export const resolveBackendAssetUrl = (path, fallback = '') => {
  if (!path || typeof path !== 'string') return fallback;
  const trimmed = path.trim();
  if (!trimmed) return fallback;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^blob:/i.test(trimmed)) return trimmed;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(trimmed)) return trimmed;
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) || trimmed.startsWith('//') || trimmed.includes('..')) {
    return fallback;
  }
  if (trimmed.startsWith('/assets/')) return trimmed;
  const backendOrigin = String(axiosInstance.defaults.baseURL || '').replace(/\/api\/v1\/?$/, '');
  const normalizedPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${backendOrigin}${normalizedPath}`;
};

/**
 * Resolves a doctor record's profile photo URL from ProfileImageUrl / profileImageUrl / avatar.
 */
export const resolveDoctorPhotoUrl = (doc, fallback = '/assets/doctor-profile.png') => {
  if (!doc) return fallback;
  const rawPath =
    doc.ProfileImageUrl ??
    doc.profileImageUrl ??
    doc.avatar ??
    doc.Avatar ??
    doc.image ??
    null;
  return resolveBackendAssetUrl(rawPath, fallback);
};

/**
 * Converts any time string (e.g. "09:00 AM", "2:00 PM", "14:00") into 24-hour HH:mm format.
 * Backend requires 24-hour format: "09:00", "14:00".
 */
export const to24Hour = (timeStr) => {
  if (!timeStr) return '09:00';
  const trimmed = timeStr.trim();

  // If already standard 24-hour "HH:mm"
  if (/^([01]\d|2[0-3]):[0-5]\d$/.test(trimmed)) {
    return trimmed;
  }

  // Handle "h:mm AM/PM" or "hh:mm AM/PM"
  const match = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!match) return trimmed;

  let hours = parseInt(match[1], 10);
  const minutes = match[2];
  const meridian = match[3] ? match[3].toUpperCase() : null;

  if (meridian === 'PM' && hours < 12) hours += 12;
  if (meridian === 'AM' && hours === 12) hours = 0;

  return `${String(hours).padStart(2, '0')}:${minutes}`;
};

/**
 * Converts a 24-hour "HH:mm" time string into 12-hour "hh:mm AM/PM" for friendly display.
 */
export const to12Hour = (timeStr) => {
  if (!timeStr) return '';
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return timeStr;

  let hours = parseInt(match[1], 10);
  const minutes = match[2];
  const meridian = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;

  return `${String(hours).padStart(2, '0')}:${minutes} ${meridian}`;
};

/**
 * Formats any Date or string into DD/MM/YYYY format required by GET /doctor-appointments?date=DD/MM/YYYY
 * e.g. "20/11/2026"
 */
export const formatDateToDDMMYYYY = (dateInput) => {
  if (!dateInput) {
    const now = new Date();
    const d = String(now.getDate()).padStart(2, '0');
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const y = now.getFullYear();
    return `${d}/${m}/${y}`;
  }
  if (typeof dateInput === 'string') {
    const trimmed = dateInput.trim();
    // Already DD/MM/YYYY
    if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(trimmed)) {
      const parts = trimmed.split('/');
      return `${parts[0].padStart(2, '0')}/${parts[1].padStart(2, '0')}/${parts[2]}`;
    }
    // YYYY-MM-DD
    if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(trimmed)) {
      const [y, m, d] = trimmed.split('-');
      return `${d.padStart(2, '0')}/${m.padStart(2, '0')}/${y}`;
    }
    // ISO string with T (e.g. 2026-11-17T00:00:00.000Z)
    if (trimmed.includes('T')) {
      const datePart = trimmed.split('T')[0];
      if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(datePart)) {
        const [y, m, d] = datePart.split('-');
        return `${d.padStart(2, '0')}/${m.padStart(2, '0')}/${y}`;
      }
    }
  }
  const dateObj = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (isNaN(dateObj.getTime())) {
    const now = new Date();
    const d = String(now.getDate()).padStart(2, '0');
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const y = now.getFullYear();
    return `${d}/${m}/${y}`;
  }
  const d = String(dateObj.getDate()).padStart(2, '0');
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const y = dateObj.getFullYear();
  return `${d}/${m}/${y}`;
};

/**
 * Converts a DD/MM/YYYY date string into standard ISO YYYY-MM-DD
 */
export const formatDDMMYYYYToISO = (dateStr) => {
  if (!dateStr) return '';
  const trimmed = String(dateStr).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const match = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (match) {
    const [, d, m, y] = match;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  return trimmed;
};

/**
 * Formats an appointment or slot time as a full 30-minute range (e.g. 09:30 AM - 10:00 AM)
 */
export const format30MinSlot = (apt) => {
  if (!apt) return '09:00 AM - 09:30 AM';
  if (typeof apt === 'string') {
    if (apt.includes(' - ') || apt.includes(' – ')) return apt;
    const match = apt.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
    if (!match) return apt;
    let h = parseInt(match[1], 10);
    let m = parseInt(match[2], 10);
    const ampm = (match[3] || 'AM').toUpperCase();
    if (ampm === 'PM' && h !== 12) h += 12;
    if (ampm === 'AM' && h === 12) h = 0;
    const d = new Date();
    d.setHours(h, m + 30, 0, 0);
    const endH = d.getHours();
    const endM = d.getMinutes();
    const endAmpm = endH >= 12 ? 'PM' : 'AM';
    const displayH = endH % 12 || 12;
    const pad = (n) => String(n).padStart(2, '0');
    const startDisplayH = parseInt(match[1], 10);
    const startStr = `${pad(startDisplayH)}:${pad(m)} ${ampm}`;
    return `${startStr} - ${pad(displayH)}:${pad(endM)} ${endAmpm}`;
  }
  if (apt.slotTime && (apt.slotTime.includes(' - ') || apt.slotTime.includes(' – '))) {
    return apt.slotTime;
  }
  return format30MinSlot(apt.appointmentTime || apt.slotTime || apt.time || '09:00 AM');
};

/**
 * Checks whether an appointment is in Completed or Attended status.
 */
export const isAppointmentCompleted = (apt) => {
  if (!apt) return false;
  const status = String(apt.status || apt.Status || '').toLowerCase();
  return status === 'completed' || status === 'attended' || Boolean(apt.isCompleted);
};

/**
 * Normalizes any backend appointment record into the standard Doctor Portal shape.
 */
export const normalizeDoctorAppointment = (apt) => {
  if (!apt || typeof apt !== 'object') return null;

  const id =
    apt.AppointmentId ??
    apt.appointmentId ??
    apt.id ??
    apt.AppointmentID ??
    `apt-${Math.random().toString(36).substr(2, 9)}`;

  const nestedPatient =
    (apt.Patient && typeof apt.Patient === 'object' ? apt.Patient : null) ||
    (apt.patient && typeof apt.patient === 'object' ? apt.patient : null);

  const doctorId = apt.DoctorId ?? apt.doctorId ?? apt.DoctorID ?? null;
  const rawPatientId =
    apt.PatientId ??
    apt.patientId ??
    apt.patient_id ??
    apt.PatientID ??
    nestedPatient?.PatientId ??
    nestedPatient?.patientId ??
    nestedPatient?.patient_id ??
    nestedPatient?.id ??
    null;
  const patientId = rawPatientId ?? (id ? `p-${id}` : 'p-01');

  // Patient Name
  let patientName =
    apt.PatientName ??
    apt.patientName ??
    apt.PatientFullName ??
    apt.patientFullName ??
    nestedPatient?.FullName ??
    nestedPatient?.fullName ??
    nestedPatient?.PatientName ??
    nestedPatient?.patientName ??
    apt.fullName ??
    apt.name;
  if (!patientName) {
    const f =
      apt.PatientFirstName ||
      apt.patientFirstName ||
      apt.FirstName ||
      apt.firstName ||
      nestedPatient?.FirstName ||
      nestedPatient?.firstName ||
      '';
    const l =
      apt.PatientLastName ||
      apt.patientLastName ||
      apt.LastName ||
      apt.lastName ||
      nestedPatient?.LastName ||
      nestedPatient?.lastName ||
      '';
    const combined = `${f} ${l}`.trim();
    if (combined) {
      patientName = combined;
    }
  }
  if (!patientName) {
    patientName = patientId ? `Patient #${patientId}` : 'Patient';
  }

  // Date and Time resolution
  let appointmentDate = apt.AppointmentDate ?? apt.appointmentDate ?? apt.date ?? '';
  let appointmentTime = apt.AppointmentTime ?? apt.appointmentTime ?? apt.time ?? '';
  let slotTime = apt.SlotTime ?? apt.slotTime ?? '';

  const rawDateTime =
    apt.AppointmentDateTime ??
    apt.appointmentDateTime ??
    apt.dateTime ??
    apt.AppointmentDate;

  if (rawDateTime) {
    const str = String(rawDateTime);
    if (str.includes('T')) {
      const [dPart, tPart] = str.split('T');
      if (!appointmentDate && dPart && /^\d{4}-\d{2}-\d{2}$/.test(dPart)) {
        appointmentDate = dPart;
      }
      if (!appointmentTime && tPart) {
        const cleanTime = tPart.replace('Z', '').split('.')[0];
        const [hStr, mStr] = cleanTime.split(':');
        let hours = parseInt(hStr, 10);
        const mins = mStr || '00';
        const meridian = hours >= 12 ? 'PM' : 'AM';
        hours = hours % 12 || 12;
        appointmentTime = `${String(hours).padStart(2, '0')}:${mins} ${meridian}`;
      }
    } else {
      try {
        const d = new Date(rawDateTime);
        if (!isNaN(d.getTime())) {
          if (!appointmentDate) {
            const y = d.getFullYear();
            const m = String(d.getMonth() + 1).padStart(2, '0');
            const day = String(d.getDate()).padStart(2, '0');
            appointmentDate = `${y}-${m}-${day}`;
          }
          if (!appointmentTime) {
            let hours = d.getHours();
            const mins = String(d.getMinutes()).padStart(2, '0');
            const meridian = hours >= 12 ? 'PM' : 'AM';
            hours = hours % 12 || 12;
            appointmentTime = `${String(hours).padStart(2, '0')}:${mins} ${meridian}`;
          }
        }
      } catch { }
    }
  }

  // Format ISO (YYYY-MM-DD) for standard matching in portal filters
  const isoDate = appointmentDate ? formatDDMMYYYYToISO(appointmentDate) : '';

  if (!slotTime && appointmentTime) {
    slotTime = format30MinSlot(appointmentTime);
  }

  // UHID / MRN
  const uhid =
    apt.PatientMRN ??
    apt.patientMRN ??
    apt.UHID ??
    apt.uhid ??
    apt.PatientUHID ??
    apt.patientUhid ??
    ''; // never invent one — the database fills the UHID from the patient record

  // Status mapping (aligns with backend: Scheduled, Booked, In Consultation, Completed, Cancelled, NoShow, Rescheduled)
  const rawStatus = String(apt.Status ?? apt.status ?? 'Scheduled').trim();
  let status = 'Scheduled';
  const sLower = rawStatus.toLowerCase();
  if (sLower === 'in consultation' || sLower === 'in-consultation' || sLower === 'in-room' || sLower === 'in room' || sLower === 'in progress' || sLower === 'inprogress') {
    status = 'In Consultation';
  } else if (sLower === 'waiting' || sLower === 'checked-in' || sLower === 'checkedin') {
    status = 'Waiting';
  } else if (sLower === 'completed' || sLower === 'done' || sLower === 'attended') {
    status = 'Completed';
  } else if (sLower === 'cancelled' || sLower === 'canceled') {
    status = 'Cancelled';
  } else if (sLower === 'noshow' || sLower === 'no-show' || sLower === 'no show') {
    status = 'NoShow';
  } else if (sLower === 'rescheduled') {
    status = 'Rescheduled';
  } else if (sLower === 'booked') {
    status = 'Booked';
  } else if (sLower === 'scheduled') {
    status = 'Scheduled';
  } else if (sLower === 'confirmed') {
    status = 'Confirmed';
  } else {
    status = rawStatus;
  }

  const chiefComplaints =
    apt.Reason ??
    apt.reason ??
    apt.ChiefComplaints ??
    apt.chiefComplaints ??
    apt.Purpose ??
    apt.purpose ??
    apt.notes ??
    ''; // empty unless the appointment has a reason (it pre-fills the prescription)

  const tokenNumber =
    apt.TokenNumber ??
    apt.tokenNumber ??
    apt.Token ??
    apt.token ??
    (id ? `A-${String(id).padStart(2, '0')}` : 'A-01');

  // Vitals
  const rawVitals = apt.Vitals ?? apt.vitals ?? {};
  const vitals = {
    // Only vitals actually recorded for this appointment — a missing one stays empty, never a made-up value.
    bp: rawVitals.bp || rawVitals.bloodPressure || apt.BloodPressure || apt.bp || '',
    pulse: rawVitals.pulse || (apt.Pulse ? `${apt.Pulse} bpm` : ''),
    spo2: rawVitals.spo2 || (apt.Spo2 ? `${apt.Spo2}%` : ''),
    temp: rawVitals.temp || (apt.Temperature ? `${apt.Temperature} °F` : ''),
    weight: rawVitals.weight || (apt.Weight ? `${apt.Weight} kg` : ''),
    height: rawVitals.height || (apt.Height ? `${apt.Height} cm` : ''),
    bmi: rawVitals.bmi || apt.Bmi || '',
    rbs: rawVitals.rbs || (apt.Rbs ? `${apt.Rbs} mg/dL` : ''),
  };

  // Checkup / Medical Documents attached to appointment
  const checkupFiles = extractAppointmentCheckupFiles(apt, id);

  return {
    ...apt,
    id: String(id),
    appointmentId: String(id),
    doctorId: doctorId ? String(doctorId) : null,
    patientId: String(patientId),
    patientName,
    uhid,
    // Real patient details only; missing ones stay empty instead of a made-up value.
    age: (apt.Age ?? apt.age) != null && (apt.Age ?? apt.age) !== '' ? Number(apt.Age ?? apt.age) : null,
    gender: apt.Gender ?? apt.gender ?? '',
    bloodGroup: apt.BloodGroup ?? apt.bloodGroup ?? '',
    phone: apt.Phone ?? apt.phone ?? '',
    email: apt.Email ?? apt.email ?? '',
    appointmentDate: isoDate || appointmentDate,
    rawDate: appointmentDate,
    appointmentTime: appointmentTime || '10:00 AM',
    slotTime: slotTime || '10:00 AM - 10:30 AM',
    type: apt.Type ?? apt.type ?? 'Consultation',
    status,
    priority: apt.Priority ?? apt.priority ?? 'Routine',
    tokenNumber,
    chiefComplaints,
    vitals,
    allergies: Array.isArray(apt.Allergies ?? apt.allergies)
      ? (apt.Allergies ?? apt.allergies)
      : [apt.Allergies || apt.allergies || 'No known drug allergies (NKDA)'],
    chronicConditions: Array.isArray(apt.ChronicConditions ?? apt.chronicConditions)
      ? (apt.ChronicConditions ?? apt.chronicConditions)
      : [],
    notes: apt.Notes ?? apt.notes ?? '',
    checkupFiles,
  };
};

/**
 * Normalizes a single patient checkup / uploaded document record.
 */
export const normalizeCheckupFile = (raw, index = 0, appointmentId = null) => {
  if (!raw) return null;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const guessedName = trimmed.split('/').pop()?.split('?')[0] || `Checkup File #${index + 1}`;
    const ext = guessedName.includes('.') ? guessedName.split('.').pop().toLowerCase() : '';
    return {
      id: `file-${index}-${guessedName}`,
      documentId: null,
      name: guessedName,
      fileName: guessedName,
      documentType: 'Previous Checkup',
      documentSource: 'Past',
      fileType: ext,
      mimeType: '',
      fileSize: '',
      uploadedAt: '',
      url: trimmed,
      downloadUrl: trimmed,
      notes: '',
    };
  }
  if (typeof raw !== 'object') return null;

  const docId =
    raw.DocumentId ?? raw.documentId ?? raw.fileId ?? raw.FileId ?? raw.id ?? null;
  const rawUrl =
    raw.downloadUrl ??
    raw.DownloadUrl ??
    raw.fileUrl ??
    raw.FileUrl ??
    raw.url ??
    raw.Url ??
    raw.filePath ??
    raw.FilePath ??
    raw.path ??
    raw.dataUrl ??
    '';
  const fileName =
    raw.FileName ??
    raw.fileName ??
    raw.OriginalFileName ??
    raw.originalFileName ??
    raw.DocumentName ??
    raw.documentName ??
    raw.name ??
    raw.title ??
    (rawUrl ? String(rawUrl).split('/').pop()?.split('?')[0] : '') ??
    `Checkup File #${index + 1}`;
  const name =
    raw.DocumentName ??
    raw.documentName ??
    raw.title ??
    raw.name ??
    fileName;
  const extSource = String(fileName || rawUrl || '').toLowerCase();
  const ext = extSource.includes('.') ? extSource.split('.').pop().split('?')[0] : '';
  const mimeType = raw.MimeType ?? raw.mimeType ?? raw.contentType ?? raw.ContentType ?? '';
  const fileType = raw.FileType ?? raw.fileType ?? ext ?? '';

  let uploadedAt = raw.UploadedAt ?? raw.uploadedAt ?? raw.CreatedAt ?? raw.createdAt ?? raw.date ?? '';
  if (uploadedAt && typeof uploadedAt === 'string' && uploadedAt.includes('T')) {
    uploadedAt = uploadedAt.split('T')[0];
  }

  const numericAptId = Number(String(appointmentId || '').replace(/^APT-/i, ''));
  const cleanDocId = docId !== null && docId !== undefined && docId !== ''
    ? String(docId).replace(/^DOC-/i, '')
    : '';
  const downloadEndpoint =
    rawUrl ||
    (cleanDocId && Number.isInteger(numericAptId) && numericAptId > 0
      ? `/doctor-appointments/${encodeURIComponent(numericAptId)}/documents/${encodeURIComponent(cleanDocId)}/download`
      : cleanDocId
        ? `/patient-documents/${encodeURIComponent(cleanDocId)}/download`
        : '');

  return {
    ...raw,
    id: docId !== null && docId !== undefined && docId !== '' ? String(docId) : `file-${index}-${fileName}`,
    documentId: docId,
    name: String(name || `Checkup File #${index + 1}`),
    fileName: String(fileName || name || `Checkup File #${index + 1}`),
    documentType: raw.DocumentType ?? raw.documentType ?? raw.category ?? 'Previous Checkup',
    documentSource: raw.DocumentSource ?? raw.documentSource ?? 'Past',
    fileType: String(fileType).toLowerCase(),
    mimeType: String(mimeType).toLowerCase(),
    fileSize: raw.FileSize ?? raw.fileSize ?? raw.size ?? '',
    uploadedAt: String(uploadedAt || ''),
    url: rawUrl || downloadEndpoint,
    downloadUrl: downloadEndpoint,
    notes: raw.Notes ?? raw.notes ?? raw.Description ?? raw.description ?? '',
  };
};

/**
 * Extracts and deduplicates any previous checkup / medical files attached to an appointment object.
 */
export const extractAppointmentCheckupFiles = (apt, appointmentId = null) => {
  if (!apt || typeof apt !== 'object') return [];
  const resolvedAptId =
    appointmentId ?? apt.AppointmentId ?? apt.appointmentId ?? apt.id ?? apt.AppointmentID ?? null;
  const candidateArrays = [
    apt.previousCheckupFiles,
    apt.PreviousCheckupFiles,
    apt.checkupFiles,
    apt.CheckupFiles,
    apt.previousReports,
    apt.PreviousReports,
    apt.uploadedFiles,
    apt.UploadedFiles,
    apt.medicalFiles,
    apt.MedicalFiles,
    apt.documents,
    apt.Documents,
    apt.attachments,
    apt.Attachments,
    apt.files,
    apt.Files,
  ];
  const rawList = [];
  candidateArrays.forEach((arr) => {
    if (Array.isArray(arr)) {
      rawList.push(...arr);
    }
  });

  const singleFile =
    apt.previousCheckupFile ??
    apt.PreviousCheckupFile ??
    apt.checkupFile ??
    apt.CheckupFile ??
    apt.attachment ??
    apt.Attachment;
  if (singleFile) {
    rawList.push(singleFile);
  }

  const singleUrl =
    apt.checkupFileUrl ??
    apt.CheckupFileUrl ??
    apt.previousCheckupFileUrl ??
    apt.PreviousCheckupFileUrl ??
    apt.attachmentUrl ??
    apt.AttachmentUrl ??
    apt.documentUrl ??
    apt.DocumentUrl ??
    apt.fileUrl ??
    apt.FileUrl;
  if (singleUrl) {
    rawList.push({
      url: singleUrl,
      documentName: apt.checkupFileName || apt.documentName || apt.fileName || 'Previous Checkup File',
      documentId: apt.documentId ?? apt.DocumentId ?? null,
    });
  }

  const seen = new Set();
  return rawList
    .map((item, idx) => normalizeCheckupFile(item, idx, resolvedAptId))
    .filter((file) => {
      if (!file) return false;
      const key = `${file.documentId ?? ''}|${file.url}|${file.fileName}`.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
};

/**
 * Maps a doctor appointment into a schedule event for the Schedule Page.
 */
export const appointmentToScheduleEvent = (apt) => {
  if (!apt) return null;
  const startTime = to24Hour(apt.appointmentTime || apt.slotTime?.split('-')[0] || '09:00');
  const [h, m] = startTime.split(':').map(Number);
  const endD = new Date();
  endD.setHours(h, (m || 0) + 30, 0, 0);
  const endH = String(endD.getHours()).padStart(2, '0');
  const endM = String(endD.getMinutes()).padStart(2, '0');
  const endTime = `${endH}:${endM}`;

  let evtType = 'consultation';
  const typeLower = (apt.type || '').toLowerCase();
  if (typeLower.includes('follow')) evtType = 'followup';
  else if (typeLower.includes('surgery') || typeLower.includes('ot')) evtType = 'surgery';
  else if (typeLower.includes('ward')) evtType = 'ward_round';
  else if (typeLower.includes('opd')) evtType = 'opd';

  return {
    id: `evt-apt-${apt.id}`,
    appointmentId: apt.id,
    title: apt.chiefComplaints ? `${apt.patientName} - ${apt.chiefComplaints}` : `Consultation - ${apt.patientName}`,
    type: evtType,
    patientName: apt.patientName,
    patientId: apt.patientId,
    uhid: apt.uhid,
    tokenNumber: apt.tokenNumber,
    date: apt.appointmentDate,
    startTime,
    endTime,
    duration: '30 min',
    allDay: false,
    location: apt.roomNumber || apt.opdCabin || 'OPD Suite',
    status: apt.status || 'Confirmed',
    notes: apt.chiefComplaints || apt.notes || '',
    reminder: '15m',
    isAppointment: true,
    checkupFiles: apt.checkupFiles || [],
  };
};

/**
 * Normalizes AvailableDays from text "Mon,Tue,Wed" or array into an array of day codes.
 */
export const normalizeAvailableDays = (days) => {
  if (!days) return [];
  if (Array.isArray(days)) return days.map((d) => String(d).trim()).filter((d) => Boolean(d) && !['Sun', 'Sunday'].includes(d));
  if (typeof days === 'string') {
    return days
      .split(',')
      .map((d) => d.trim())
      .filter((d) => Boolean(d) && !['Sun', 'Sunday'].includes(d));
  }
  return [];
};

/**
 * Parses ShiftTime (e.g. "09:00-14:00") into start and end 24-hour time strings.
 */
export const parseShiftTime = (shiftTimeStr) => {
  if (!shiftTimeStr || typeof shiftTimeStr !== 'string') {
    return { opdStartTime: '09:00', opdEndTime: '14:00' };
  }
  const parts = shiftTimeStr.split('-');
  return {
    opdStartTime: parts[0] ? to24Hour(parts[0].trim()) : '09:00',
    opdEndTime: parts[1] ? to24Hour(parts[1].trim()) : '14:00',
  };
};

export const doctorService = {
  /**
   * 1. Doctor Login
   * POST /doctor-auth/login
   * Returns: data: { token, user }
   */
  login: async (usernameOrEmail, password) => {
    try {
      const response = await axiosInstance.post('/doctor-auth/login', {
        usernameOrEmail: String(usernameOrEmail).trim(),
        password: String(password),
      });

      const json = response.data;
      const data = json.data || {};
      const token = data.token || data.accessToken;
      const user = data.user || data.doctor || {};

      if (token) {
        // Persist token in sessionStorage specifically for doctor
        sessionStorage.setItem('doctorToken', token);
        sessionStorage.setItem('authToken', token);
        sessionStorage.setItem('doctorUser', JSON.stringify(user));

        return {
          success: true,
          token,
          user,
          message: json.message || 'Doctor login successful',
        };
      } else {
        throw new Error(json.message || 'Invalid username/email or password');
      }
    } catch (error) {
      if (error.response) {
        const { status, data } = error.response;
        if (status === 401) {
          throw new Error('Invalid username/email or password.');
        }
        if (status === 403) {
          throw new Error('Doctor account is inactive. Please contact hospital administration.');
        }
        if (status === 423) {
          throw new Error('Doctor account is locked. Please contact IT support.');
        }
        if (status === 422) {
          const firstErr = data?.errors?.[0]?.message;
          throw new Error(firstErr || data?.message || 'Validation failed.');
        }
        throw new Error(data?.message || data?.Message || `Login failed (HTTP ${status})`);
      }
      throw new Error(error.message || 'Unable to connect to doctor authentication server.');
    }
  },

  /**
   * 2. View My Profile
   * GET /doctor-profile
   * Auth: Doctor token
   * Returns: The doctor's profile: DoctorId, name, gender, phone, email, qualification,
   * specialization, experience, ConsultationFee, AvailableDays, ShiftTime, OpdCabin, DutyStatus, RegistrationNumber.
   */
  getProfile: async () => {
    try {
      const response = await axiosInstance.get('/doctor-profile');
      const json = response.data;
      const raw = json.data || json;

      // Extract and normalize fields based on API contract
      const { opdStartTime, opdEndTime } = parseShiftTime(raw.ShiftTime || raw.shiftTime);
      const availableDays = normalizeAvailableDays(raw.AvailableDays || raw.availableDays);

      const rawFirst = raw.FirstName || raw.firstName || '';
      const rawLast = raw.LastName || raw.lastName || '';
      const fullName = (raw.name || `${rawFirst} ${rawLast}`).trim();
      const nameParts = fullName.split(' ');
      const firstName = rawFirst || nameParts[0] || '';
      const lastName = rawLast || nameParts.slice(1).join(' ') || '';

      const normalizedProfile = {
        doctorId: raw.DoctorId ?? raw.doctorId ?? raw.id ?? null,
        name: fullName || 'Physician',
        firstName,
        lastName,
        gender: raw.Gender || raw.gender || 'Male',
        phone: raw.Phone || raw.phone || '',
        email: raw.Email || raw.email || '',
        qualificationDegree: raw.QualificationDegree || raw.qualification || raw.qualificationDegree || '',
        specialization: raw.Specialization || raw.specialization || 'Cardiology',
        department: raw.Specialization || raw.specialization || 'Cardiology',
        yearsOfExperience: Number(raw.YearsOfExperience ?? raw.experience ?? raw.yearsOfExperience ?? 0),
        consultationFee: Number(raw.ConsultationFee ?? raw.consultationFee ?? 0),
        availableDays,
        opdStartTime: raw.opdStartTime ? to24Hour(raw.opdStartTime) : opdStartTime,
        opdEndTime: raw.opdEndTime ? to24Hour(raw.opdEndTime) : opdEndTime,
        shiftTime: raw.ShiftTime || `${opdStartTime}-${opdEndTime}`,
        opdCabin: raw.OpdCabin || raw.opdCabin || '',
        roomNumber: raw.OpdCabin || raw.opdCabin || '',
        dutyStatus: raw.DutyStatus || raw.dutyStatus || 'On Duty',
        status: raw.DutyStatus || raw.dutyStatus || 'Available (OPD)',
        registrationNumber: raw.RegistrationNumber || raw.registrationNumber || '',
        username: raw.username || raw.Username || '',
        ProfileImageUrl: raw.ProfileImageUrl ?? raw.profileImageUrl ?? null,
        profileImageUrl: raw.ProfileImageUrl ?? raw.profileImageUrl ?? null,
        avatar: resolveDoctorPhotoUrl(raw, '/assets/doctor-profile.png'),
      };

      return {
        success: true,
        data: normalizedProfile,
        raw,
      };
    } catch (error) {
      if (error.response) {
        const { status, data } = error.response;
        if (status === 401) {
          throw new Error('Authentication expired. Please log in again.');
        }
        if (status === 404) {
          throw new Error('Doctor profile record was not found on the server.');
        }
        throw new Error(data?.message || data?.Message || `Failed to fetch profile (HTTP ${status})`);
      }
      throw error;
    }
  },

  /**
   * 3. Update My Profile
   * PUT /doctor-profile
   * Auth: Doctor token
   * Rules: Send the whole form: a field left out is saved as empty.
   */
  updateProfile: async (formData) => {
    try {
      // Build body according to API contract (case-sensitive field names)
      const payload = {
        firstName: String(formData.firstName || '').trim(),
        lastName: String(formData.lastName || '').trim(),
        gender: formData.gender || 'Male',
        specialization: String(formData.specialization || '').trim(),
        yearsOfExperience: Number(formData.yearsOfExperience ?? formData.experienceYears ?? 0),
        qualificationDegree: String(formData.qualificationDegree || formData.qualification || '').trim(),
        phone: String(formData.phone || '').trim(),
        email: String(formData.email || '').trim(),
        consultationFee: Number(formData.consultationFee ?? 0),
        availableDays: normalizeAvailableDays(formData.availableDays),
        opdStartTime: to24Hour(formData.opdStartTime || '09:00'),
        opdEndTime: to24Hour(formData.opdEndTime || '14:00'),
        opdCabin: String(formData.opdCabin || formData.roomNumber || '').trim(),
        dutyStatus: String(formData.dutyStatus || formData.status || 'On Duty').trim(),
        registrationNumber: String(formData.registrationNumber || '').trim(),
      };

      const response = await axiosInstance.put('/doctor-profile', payload);
      return {
        success: true,
        data: response.data?.data || payload,
        message: response.data?.message || 'Doctor profile updated successfully',
      };
    } catch (error) {
      if (error.response) {
        const { status, data } = error.response;
        if (status === 401) {
          throw new Error('Session expired. Please log in again.');
        }
        if (status === 409) {
          throw new Error(data?.message || 'Email or phone number is already registered to another user.');
        }
        if (status === 422) {
          const validationError = new Error(data?.message || 'Validation failed for one or more fields.');
          validationError.errors = data?.errors || [];
          throw validationError;
        }
        throw new Error(data?.message || data?.Message || `Update failed (HTTP ${status})`);
      }
      throw error;
    }
  },

  /**
   * 3b. Upload or replace authenticated doctor's profile photo
   * PUT /api/v1/doctor-profiles/:key/photo
   * Auth: Doctor token (own DoctorId or username)
   * Body: multipart/form-data with field "photo" (JPG, JPEG, PNG, WEBP, <= 5 MB)
   */
  uploadProfilePhoto: async (key, file) => {
    const cleanKey = key !== undefined && key !== null ? String(key).trim() : '';
    if (!cleanKey) {
      throw new Error('DoctorId or username is required to upload profile photo.');
    }
    const token = typeof window !== 'undefined' ? sessionStorage.getItem('authToken') : null;
    if (!token) {
      throw new Error('Authentication required. Please log in again.');
    }
    const formatCheck = validateDoctorPhotoFile(file, { checkSize: false });
    if (!formatCheck.valid) {
      throw new Error(formatCheck.error);
    }
    const sigCheck = await verifyDoctorPhotoSignature(file);
    if (!sigCheck.valid) {
      throw new Error(sigCheck.error);
    }

    const preparedFile = await compressDoctorPhotoIfNeeded(file);
    const finalCheck = validateDoctorPhotoFile(preparedFile);
    if (!finalCheck.valid) {
      throw new Error(finalCheck.error);
    }

    const formData = new FormData();
    formData.append('photo', preparedFile);

    try {
      // Do not set Content-Type manually; axios interceptor clears it so browser sets boundary.
      const response = await axiosInstance.put(`/doctor-profiles/${encodeURIComponent(cleanKey)}/photo`, formData);
      const resData = response.data;
      const inner = resData?.data || resData;
      const profileImageUrl = inner?.ProfileImageUrl ?? inner?.profileImageUrl ?? null;
      const doctorId = inner?.DoctorId ?? inner?.doctorId ?? cleanKey;

      return {
        success: resData?.success !== false,
        doctorId: String(doctorId),
        DoctorId: String(doctorId),
        profileImageUrl,
        ProfileImageUrl: profileImageUrl,
        resolvedUrl: resolveBackendAssetUrl(profileImageUrl, '/assets/doctor-profile.png'),
        message: resData?.message || 'Profile picture saved.',
        raw: resData,
      };
    } catch (error) {
      if (error.response) {
        const { status, data } = error.response;
        const serverMsg = data?.message || data?.Message;
        if (status === 400) {
          throw new Error(serverMsg || 'Invalid image format or missing "photo" field (JPG, JPEG, PNG, WEBP only).');
        }
        if (status === 401) {
          throw new Error(serverMsg || 'Authentication expired. Please log in again.');
        }
        if (status === 403) {
          throw new Error(serverMsg || 'Access denied: you can only upload a photo for your own doctor profile.');
        }
        if (status === 404) {
          throw new Error(serverMsg || 'Doctor profile not found on the server.');
        }
        if (status === 413) {
          throw new Error(serverMsg || 'Profile image exceeds the 5 MB maximum size limit.');
        }
        throw new Error(serverMsg || `Photo upload failed (HTTP ${status})`);
      }
      throw error;
    }
  },

  /**
   * 4. Super Admin Doctor Registration (For completeness)
   * POST /doctor-auth/register
   * Auth: SuperAdmin token
   */
  registerDoctor: async (formData) => {
    const payload = {
      firstName: String(formData.firstName || '').trim(),
      lastName: String(formData.lastName || '').trim(),
      gender: formData.gender || 'Male',
      specialization: String(formData.specialization || '').trim(),
      yearsOfExperience: Number(formData.yearsOfExperience || 0),
      qualificationDegree: String(formData.qualificationDegree || '').trim(),
      phone: String(formData.phone || '').trim(),
      email: String(formData.email || '').trim(),
      consultationFee: Number(formData.consultationFee || 0),
      availableDays: normalizeAvailableDays(formData.availableDays),
      opdStartTime: to24Hour(formData.opdStartTime || '09:00'),
      opdEndTime: to24Hour(formData.opdEndTime || '14:00'),
      opdCabin: String(formData.opdCabin || '').trim(),
      dutyStatus: String(formData.dutyStatus || 'On Duty').trim(),
      registrationNumber: String(formData.registrationNumber || '').trim(),
      username: String(formData.username || '').trim(),
      password: String(formData.password || ''),
    };

    const response = await axiosInstance.post('/doctor-auth/register', payload);
    return response.data;
  },

  /**
   * 5. Super Admin Doctor Management Endpoints
   */
  getAllDoctorProfiles: async () => {
    const response = await axiosInstance.get('/doctor-profiles');
    return response.data;
  },

  getDoctorProfileByKey: async (key) => {
    const response = await axiosInstance.get(`/doctor-profiles/${key}`);
    return response.data;
  },

  updateDoctorProfileByKey: async (key, formData) => {
    const response = await axiosInstance.put(`/doctor-profiles/${key}`, formData);
    return response.data;
  },

  deleteDoctorProfileByKey: async (key) => {
    const response = await axiosInstance.delete(`/doctor-profiles/${key}`);
    return response.data;
  },

  /**
   * 6. Doctor Appointments API
   * GET /doctor-appointments
   * Query (all optional): date=DD/MM/YYYY, fromDate, toDate, status, search, sort=asc|desc, page, pageSize.
   * status: Scheduled | Booked | In Consultation | Completed | Cancelled | NoShow | Rescheduled
   * Auth: Doctor Bearer token
   *
   * @param {string|Date|object} [dateOrParams] - date string/Date, or query options object
   * @param {string|number} [doctorId] - optional doctor ID override
   * @returns {Promise<{ success: boolean, appointments: Array, total: number, meta: object|null, date: string, raw: any }>}
   */
  getDoctorAppointments: async (dateOrParams = null, doctorId = null) => {
    try {
      const params = {};
      const isOptionsObj =
        dateOrParams &&
        typeof dateOrParams === 'object' &&
        !(dateOrParams instanceof Date);

      if (isOptionsObj) {
        const {
          date,
          fromDate,
          toDate,
          status,
          search,
          sort,
          page,
          pageSize,
        } = dateOrParams;

        if (date && date !== 'all') {
          params.date = formatDateToDDMMYYYY(date);
        }
        if (fromDate) {
          params.fromDate = formatDateToDDMMYYYY(fromDate);
        }
        if (toDate) {
          params.toDate = formatDateToDDMMYYYY(toDate);
        }
        if (status && status !== 'All') {
          params.status = String(status).trim();
        }
        if (search && String(search).trim()) {
          params.search = String(search).trim();
        }
        if (sort === 'asc' || sort === 'desc') {
          params.sort = sort;
        }
        if (page !== undefined && page !== null && page !== '') {
          params.page = Number(page);
        }
        if (pageSize !== undefined && pageSize !== null && pageSize !== '') {
          params.pageSize = Number(pageSize);
        }
      } else {
        // Legacy call: query date-wise with ?date=DD/MM/YYYY
        const targetDate = dateOrParams && dateOrParams !== 'all' ? dateOrParams : new Date();
        params.date = formatDateToDDMMYYYY(targetDate);
      }

      if (doctorId) {
        // Backend identifies doctor by Bearer token
      }

      const response = await axiosInstance.get('/doctor-appointments', { params });
      const res = response.data;

      let rawList = [];
      if (Array.isArray(res)) {
        rawList = res;
      } else if (Array.isArray(res?.data)) {
        rawList = res.data;
      } else if (Array.isArray(res?.appointments)) {
        rawList = res.appointments;
      } else if (Array.isArray(res?.result)) {
        rawList = res.result;
      } else if (Array.isArray(res?.data?.appointments)) {
        rawList = res.data.appointments;
      }

      const appointments = rawList.map(normalizeDoctorAppointment).filter(Boolean);
      const meta = res?.meta || null;
      return {
        success: true,
        appointments,
        total: meta?.total ?? appointments.length,
        meta,
        date: params.date || 'all',
        raw: res,
      };
    } catch (error) {
      if (error.response) {
        const { status, data } = error.response;
        if (status === 401) {
          throw new Error(data?.message || 'Doctor session expired. Please log in again.');
        }
        throw new Error(data?.message || data?.Message || `Failed to fetch appointments (HTTP ${status})`);
      }
      throw error;
    }
  },

  /**
   * Get single appointment of this doctor.
   * GET /doctor-appointments/:id
   * Returns 404 if the appointment isn't theirs or doesn't exist.
   */
  getDoctorAppointmentById: async (appointmentId) => {
    if (!appointmentId) throw new Error('Appointment ID is required.');
    try {
      const response = await axiosInstance.get(
        `/doctor-appointments/${encodeURIComponent(appointmentId)}`
      );
      const res = response.data;
      const raw = res?.data || res;
      return {
        success: true,
        data: normalizeDoctorAppointment(raw),
        raw: res,
      };
    } catch (error) {
      if (error.response) {
        const { status, data } = error.response;
        const err = new Error(
          data?.message ||
          data?.Message ||
          (status === 404
            ? 'Appointment not found.'
            : `Failed to fetch appointment #${appointmentId} (HTTP ${status})`)
        );
        err.status = status;
        throw err;
      }
      throw error;
    }
  },

  /**
   * Update status of an appointment (Start Consult, Complete Consult, Cancel)
   * PATCH /doctor-appointments/:id/status
   * Body: { status: "In Consultation" | "Completed" | "Cancelled" }
   * Allowed moves:
   * - Scheduled, Booked or Rescheduled -> In Consultation | Cancelled
   * - In Consultation -> Completed | Cancelled
   */
  updateAppointmentStatus: async (appointmentId, status) => {
    try {
      const response = await axiosInstance.patch(
        `/doctor-appointments/${encodeURIComponent(appointmentId)}/status`,
        { status }
      );
      return response.data;
    } catch (error) {
      if (error.response) {
        const { status: httpStatus, data } = error.response;
        const fieldMsgs = Array.isArray(data?.errors)
          ? data.errors.map((e) => e?.message).filter(Boolean)
          : [];
        const serverMessage =
          data?.message ||
          data?.Message ||
          (fieldMsgs.length > 0 ? fieldMsgs.join(', ') : null);

        let fallback = `Failed to update appointment status (HTTP ${httpStatus}).`;
        if (httpStatus === 401) fallback = 'Session expired. Please log in again.';
        else if (httpStatus === 403) fallback = 'This appointment belongs to another doctor.';
        else if (httpStatus === 404) fallback = 'Appointment not found.';
        else if (httpStatus === 409) fallback = 'This status move is not allowed for the appointment.';
        else if (httpStatus === 422) fallback = 'Invalid or missing appointment status.';

        const err = new Error(serverMessage || fallback);
        err.status = httpStatus;
        err.errors = data?.errors || [];
        err.response = error.response;
        throw err;
      }
      throw error;
    }
  },

  /**
   * Fetch patient documents attached to an appointment.
   * GET /doctor-appointments/:id/documents
   */
  getAppointmentCheckupFiles: async (appointmentOrId) => {
    const isObj = appointmentOrId && typeof appointmentOrId === 'object';
    const aptObj = isObj ? appointmentOrId : null;
    const inlineFiles = aptObj ? extractAppointmentCheckupFiles(aptObj) : [];

    const rawAptId = isObj ? (aptObj.appointmentId ?? aptObj.id) : appointmentOrId;
    const numericAptId = Number(String(rawAptId || '').replace(/^APT-/i, ''));

    const fetchedFiles = [];
    if (Number.isInteger(numericAptId) && numericAptId > 0) {
      try {
        const response = await axiosInstance.get(
          `/doctor-appointments/${encodeURIComponent(numericAptId)}/documents`,
          { timeout: 10000 }
        );
        const payload = response.data?.data ?? response.data?.documents ?? response.data;
        if (Array.isArray(payload)) {
          payload.forEach((item, idx) => {
            const norm = normalizeCheckupFile(item, idx, numericAptId);
            if (norm) fetchedFiles.push(norm);
          });
        } else if (payload && typeof payload === 'object') {
          const extracted = extractAppointmentCheckupFiles(payload, numericAptId);
          if (extracted.length > 0) {
            fetchedFiles.push(...extracted);
          }
        }
      } catch (err) {
        if (err?.response?.status === 401) throw err;
        // Fallback to single appointment detail endpoint if /documents returns 404
        if (err?.response?.status === 404) {
          try {
            const aptRes = await axiosInstance.get(
              `/doctor-appointments/${encodeURIComponent(numericAptId)}`,
              { timeout: 10000 }
            );
            const aptPayload = aptRes.data?.data ?? aptRes.data;
            if (aptPayload && typeof aptPayload === 'object') {
              fetchedFiles.push(...extractAppointmentCheckupFiles(aptPayload, numericAptId));
            }
          } catch (innerErr) {
            if (innerErr?.response?.status === 401) throw innerErr;
          }
        }
      }
    }

    const merged = [...inlineFiles, ...fetchedFiles];
    const seen = new Set();
    return merged.filter((file) => {
      const key = `${file.documentId ?? ''}|${file.url}|${file.fileName}`.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  },

  /**
   * Fetch a single document metadata on an appointment.
   * GET /doctor-appointments/:id/documents/:documentId
   */
  getAppointmentDocumentById: async (appointmentId, documentId) => {
    if (!appointmentId || !documentId) {
      throw new Error('Appointment ID and Document ID are required.');
    }
    const cleanDocId = String(documentId).replace(/^DOC-/i, '');
    const response = await axiosInstance.get(
      `/doctor-appointments/${encodeURIComponent(appointmentId)}/documents/${encodeURIComponent(cleanDocId)}`
    );
    const raw = response.data?.data ?? response.data;
    return normalizeCheckupFile(raw, 0, appointmentId);
  },

  /**
   * Resolves a checkup file into a previewable/downloadable object URL (fetching via Axios with auth when needed).
   * Uses GET /doctor-appointments/:id/documents/:documentId/download
   */
  getCheckupFileBlobUrl: async (file, appointmentId = null) => {
    if (!file) throw new Error('No file selected.');
    const rawUrl = file.downloadUrl || file.url || '';

    // Data URIs / Blob URLs can be used directly
    if (rawUrl.startsWith('data:') || rawUrl.startsWith('blob:')) {
      return { objectUrl: rawUrl, isObjectUrl: false, mimeType: file.mimeType || '' };
    }

    const apiCandidates = [];
    const docId = file.documentId ?? file.DocumentId ?? null;
    const cleanDocId = docId !== null && docId !== undefined && docId !== ''
      ? String(docId).replace(/^DOC-/i, '')
      : '';
    const numericAptId = Number(String(appointmentId || '').replace(/^APT-/i, ''));
    if (Number.isInteger(numericAptId) && numericAptId > 0 && cleanDocId) {
      apiCandidates.push(
        `/doctor-appointments/${encodeURIComponent(numericAptId)}/documents/${encodeURIComponent(cleanDocId)}/download`
      );
    }
    if (rawUrl && !apiCandidates.includes(rawUrl)) {
      apiCandidates.push(rawUrl);
    }
    if (cleanDocId) {
      const legacyUrl = `/patient-documents/${encodeURIComponent(cleanDocId)}/download`;
      if (!apiCandidates.includes(legacyUrl)) {
        apiCandidates.push(legacyUrl);
      }
    }

    for (const target of apiCandidates) {
      try {
        const isExternal = /^https?:\/\//i.test(target) && !target.includes(axiosInstance.defaults.baseURL || '');
        if (isExternal) {
          return { objectUrl: target, isObjectUrl: false, mimeType: file.mimeType || '' };
        }
        const response = await axiosInstance.get(target, {
          responseType: 'blob',
          timeout: 15000,
        });
        const contentType = response.headers?.['content-type'] || file.mimeType || 'application/octet-stream';
        const blob = new Blob([response.data], { type: contentType });
        const objectUrl = window.URL.createObjectURL(blob);
        return { objectUrl, isObjectUrl: true, mimeType: contentType };
      } catch (err) {
        if (err?.response?.status === 401) throw err;
      }
    }

    throw new Error('File preview/download is unavailable from the server.');
  },

  /**
   * 7. Doctor Prescriptions Endpoints
   */
  getPrescriptionOptions: () => prescriptionService.getOptions(),
  getPrescriptions: (params) => prescriptionService.getPrescriptions(params),
  getPrescriptionById: (id) => prescriptionService.getPrescriptionById(id),
  getPatientPrescriptionHistory: (patientId, params) =>
    prescriptionService.getPatientPrescriptionHistory(patientId, params),
  createPrescription: (data, customIdempotencyKey) => prescriptionService.createPrescription(data, customIdempotencyKey),
  updatePrescription: (id, data) => prescriptionService.updatePrescription(id, data),
  refillPrescription: (id) => prescriptionService.refillPrescription(id),
  cancelPrescription: (id, reason) => prescriptionService.cancelPrescription(id, reason),
  deletePrescription: (id, reason) => prescriptionService.deletePrescription(id, reason),
  getPresets: (category) => prescriptionService.getPresets(category),
  searchMedicines: (query, limit, options) => prescriptionService.searchMedicines(query, limit, options),

  /**
   * Sign Out Doctor
   */
  logout: () => {
    sessionStorage.removeItem('doctorToken');
    sessionStorage.removeItem('doctorUser');
    // If authToken belongs to doctor, clear it as well
    sessionStorage.removeItem('authToken');
  },

  /**
   * Check if doctor is logged in
   */
  hasDoctorToken: () => {
    return Boolean(sessionStorage.getItem('doctorToken') || sessionStorage.getItem('authToken'));
  },
};

export default doctorService;
