import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import axiosInstance from '../../../axios/axios';
import {
  initialDoctors,
  initialPatients,
  initialPharmacists,
  initialAppointments,
  initialRolesConfig,
  initialHospitalUsers,
  initialPharmacyItems,
  initialAuditLogs,
  HOSPITAL_DEPARTMENTS
} from '../data/mockData.js';
import { getUserDisplayName, formatRoleLabel, formatPersonName, formatDoctorDisplayName } from '../../../utils/format.jsx';
import { savePatientEmergencyContact } from '../../../utils/patientEmergencyCache.js';
import {
  pharmacistService,
  extractPharmacistApiError
} from '../../../services/pharmacistService.js';
import {
  doctorProfileService,
  extractDoctorApiError,
  extractDoctorPhotoError,
  parseTimeRangeTo24H,
  convertTo24Hour
} from '../../../services/doctorProfileService.js';
import {
  resolveDoctorKey,
  resolveDoctorProfileImage,
  buildDoctorUpdatePayload,
  mapDutyStatus,
  normalizeDoctorValues
} from '../utils/doctorFormValidation.js';
import {
  syncDoctorAvailabilityOnRegister,
  syncDoctorAvailabilityOnEdit,
  hasDoctorScheduleChanged,
  DEFAULT_SLOT_MINUTES
} from '../../../utils/doctorScheduleSync.js';
import { superAdminUserService } from '../../../services/superAdminUserService.js';
import { superAdminPatientService } from '../../../services/superAdminPatientService.js';
import { superAdminAppointmentService } from '../../../services/superAdminAppointmentService.js';
import {
  parseStructuredApiError,
  PATIENT_FORM_FIELD_ALIASES,
} from '../utils/apiErrorParser.js';

export const HMSContext = createContext(undefined);

// Normalizes doctor record from backend or local data into standard UI format
export const normalizeDoctorRecord = (d) => {
  if (!d) return null;
  const doctorId = d.id ?? d.DoctorId ?? d.doctorId;
  const userId = d.userId ?? d.UserId ?? null;

  // Name formatting supporting snake_case (first_name, last_name), camelCase, and PascalCase
  const rawFirstName = (d.first_name || d.firstName || d.FirstName || '').trim();
  const rawLastName = (d.last_name || d.lastName || d.LastName || '').trim();
  const cleanFirstName = formatPersonName(rawFirstName);
  const cleanLastName = formatPersonName(rawLastName);

  let name = '';
  if (cleanFirstName || cleanLastName) {
    name = `Dr. ${cleanFirstName}${cleanLastName ? ' ' + cleanLastName : ''}`.trim();
  } else if (d.DoctorName || d.doctorName) {
    name = formatDoctorDisplayName(d.DoctorName || d.doctorName);
  } else if (d.name && d.name !== 'Dr. Medical Specialist') {
    name = formatDoctorDisplayName(d.name);
  } else {
    name = 'Dr. Medical Specialist';
  }

  // Parse qualification
  let qualification = (d.qualification_degree || d.qualificationDegree || d.qualification || '').trim();
  if (qualification.toLowerCase() === 'aims') qualification = 'AIMS';
  else if (qualification.toLowerCase() === 'md') qualification = 'MD';
  else if (qualification.toLowerCase() === 'ms') qualification = 'MS';
  else if (qualification.toLowerCase() === 'mbbs') qualification = 'MBBS';
  else if (qualification.toLowerCase() === 'dm') qualification = 'DM';
  if (!qualification) qualification = 'MBBS, MD';

  // Parse experience
  const experience = Number(d.years_of_experience ?? d.yearsOfExperience ?? d.experience ?? 0);

  // Parse consultation fee (e.g. consultation_fee or AvailabilityConsultationFee)
  let fee = Number(d.consultation_fee ?? d.consultationFee ?? d.ConsultationFee ?? 0);
  if ((fee === 0 || !fee) && d.AvailabilityConsultationFee != null && d.AvailabilityConsultationFee !== '') {
    fee = Number(d.AvailabilityConsultationFee);
  } else if ((fee === 0 || !fee) && d.availability_consultation_fee != null && d.availability_consultation_fee !== '') {
    fee = Number(d.availability_consultation_fee);
  }
  if ((!fee && fee !== 0) || fee === 1000) fee = 700;

  // Parse availableDays
  let availableDays = d.AvailableDays ?? d.availableDays;
  if (typeof availableDays === 'string') {
    availableDays = availableDays.split(',').map((s) => s.trim()).filter(Boolean);
  }
  if ((!availableDays || availableDays.length === 0) && d.DayOfWeek) {
    availableDays = [d.DayOfWeek.slice(0, 3)];
  }
  if (!Array.isArray(availableDays) || availableDays.length === 0) {
    availableDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  }

  // Parse shift times (including ISO string times like 1970-01-01T09:00:00.000Z)
  const extractTime = (timeVal) => {
    if (!timeVal) return '';
    if (typeof timeVal === 'string' && timeVal.includes('T')) {
      const date = new Date(timeVal);
      if (!isNaN(date.getTime())) {
        const h = String(date.getUTCHours()).padStart(2, '0');
        const m = String(date.getUTCMinutes()).padStart(2, '0');
        return `${h}:${m}`;
      }
    }
    return convertTo24Hour(timeVal);
  };

  let opdStartTime = d.opdStartTime ? convertTo24Hour(d.opdStartTime) : (extractTime(d.StartTime) || '09:00');
  let opdEndTime = d.opdEndTime ? convertTo24Hour(d.opdEndTime) : (extractTime(d.EndTime) || '14:00');

  const shiftTime = d.ShiftTime ?? d.shiftTime ?? '';
  if (shiftTime && shiftTime.includes('-')) {
    const [s, e] = shiftTime.split('-');
    if (s) opdStartTime = convertTo24Hour(s.trim());
    if (e) opdEndTime = convertTo24Hour(e.trim());
  }

  const opdTimings = d.opdTimings || `${opdStartTime} - ${opdEndTime}`;
  const specialty = d.departmentName || d.DepartmentName || d.specialization || d.specialty || d.Specialization || 'Cardiology';
  const licenseNumber = d.registrationNumber || d.RegistrationNumber || d.licenseNumber || (doctorId ? `NMC/842${doctorId}/2020` : 'NMC/84210/2020');
  const roomNumber = d.opdCabin || d.OpdCabin || d.roomNumber || (doctorId ? `OPD Suite ${200 + (Number(doctorId) || 1)}` : 'OPD Suite 201');

  const dateOfJoining = d.dateOfJoining || d.joiningDate || d.joinedDate || d.doj || d.DOJ || null;
  const currentlyWorking =
    d.currentlyWorking !== undefined && d.currentlyWorking !== null
      ? Boolean(d.currentlyWorking)
      : d.isCurrentlyWorking !== undefined && d.isCurrentlyWorking !== null
        ? Boolean(d.isCurrentlyWorking)
        : !(d.lastWorkingDate || d.relievingDate || d.dateOfRelieving);
  const lastWorkingDate = currentlyWorking
    ? null
    : (d.lastWorkingDate || d.relievingDate || d.dateOfRelieving || null);

  const rawPrimaryProfileImageUrl =
    typeof d.ProfileImageUrl === 'string' && d.ProfileImageUrl.trim() && d.ProfileImageUrl.trim() !== 'null'
      ? d.ProfileImageUrl.trim()
      : typeof d.profileImageUrl === 'string' && d.profileImageUrl.trim() && d.profileImageUrl.trim() !== 'null'
        ? d.profileImageUrl.trim()
        : null;
  const profilePictureUrl = resolveDoctorProfileImage(d);

  return {
    ...d,
    id: String(doctorId),
    DoctorId: String(doctorId),
    doctorId: String(doctorId),
    userId: userId ? String(userId) : null,
    UserId: userId ? String(userId) : null,
    name,
    firstName: cleanFirstName || rawFirstName,
    lastName: cleanLastName || rawLastName,
    gender: d.gender || d.Gender || 'Male',
    specialty,
    specialization: specialty,
    experience,
    yearsOfExperience: experience,
    qualification,
    qualificationDegree: qualification,
    phone: d.phone || d.Phone || '',
    email: d.email || d.Email || '',
    consultationFee: fee,
    availableDays,
    opdStartTime,
    opdEndTime,
    opdTimings,
    roomNumber,
    opdCabin: roomNumber,
    status: d.dutyStatus || d.DutyStatus || d.status || 'On Duty',
    dutyStatus: d.dutyStatus || d.DutyStatus || d.status || 'On Duty',
    licenseNumber,
    registrationNumber: licenseNumber,
    dateOfJoining,
    joiningDate: dateOfJoining,
    currentlyWorking,
    isCurrentlyWorking: currentlyWorking,
    lastWorkingDate,
    relievingDate: lastWorkingDate,
    ProfileImageUrl: rawPrimaryProfileImageUrl,
    profilePictureUrl,
    profileImageUrl: profilePictureUrl,
    avatar: profilePictureUrl,
    slotMinutes: d.slotMinutes ?? d.SlotMinutes ?? d.slotDuration ?? null,
    username: d.username || d.Username || '',
    doctorCode: d.doctorCode || `LH-DOC-${doctorId || Math.floor(8000 + Math.random() * 1000)}`,
    backendIndex: typeof idx === 'number' ? idx : 0,
    rawCreatedAt: d.rawCreatedAt || d.createdAt || d.CreatedAt || d.created_at || d.joinedDate || null,
  };
};

// Sorts doctor records so newly registered doctors appear first at the top
export const sortDoctorsLatestFirst = (list) => {
  if (!Array.isArray(list)) return [];
  return [...list].sort((a, b) => {
    // 1. Compare timestamps if available
    const timeA = a.rawCreatedAt || a.createdAt || a.CreatedAt || a.created_at;
    const timeB = b.rawCreatedAt || b.createdAt || b.CreatedAt || b.created_at;

    const parsedTimeA = timeA ? new Date(timeA).getTime() : NaN;
    const parsedTimeB = timeB ? new Date(timeB).getTime() : NaN;

    if (!isNaN(parsedTimeA) && !isNaN(parsedTimeB) && parsedTimeA !== parsedTimeB && parsedTimeA > 0 && parsedTimeB > 0) {
      return parsedTimeB - parsedTimeA; // Descending (newest date first)
    }

    // 2. Compare numeric IDs (e.g. ID 20 > ID 1)
    const extractNum = (val) => {
      if (typeof val === 'number') return val;
      if (!val) return 0;
      const str = String(val);
      const match = str.match(/(\d+)/g);
      if (match && match.length > 0) {
        return parseInt(match[match.length - 1], 10);
      }
      return 0;
    };

    const idA = extractNum(a.id ?? a.DoctorId ?? a.doctorId ?? a.userId);
    const idB = extractNum(b.id ?? b.DoctorId ?? b.doctorId ?? b.userId);
    if (idA !== idB && idA > 0 && idB > 0) {
      return idB - idA; // Descending (highest ID first)
    }

    // 3. Compare numeric doctorCode (e.g. LH-DOC-20 > LH-DOC-1)
    const codeA = extractNum(a.doctorCode);
    const codeB = extractNum(b.doctorCode);
    if (codeA !== codeB && codeA > 0 && codeB > 0) {
      return codeB - codeA; // Descending (highest code first)
    }

    // 4. Fallback to reverse original array order if backend returns in ascending chronological order
    if (typeof a.backendIndex === 'number' && typeof b.backendIndex === 'number' && a.backendIndex !== b.backendIndex) {
      return b.backendIndex - a.backendIndex;
    }

    return 0;
  });
};

// Normalizes patient record from backend or local data into standard UI format
export const normalizePatientRecord = (p, idx = 0) => {
  if (!p) return null;
  const patientId = p.PatientId ?? p.patientId ?? p.id ?? (p.UserId ? `pat-${p.UserId}` : `pat-${idx + 1}`);
  const userId = p.UserId ?? p.userId ?? null;
  const mrn =
    p.PatientMRN ??
    p.patientMRN ??
    p.mrn ??
    (patientId ? `MRN-2026-${String(patientId).padStart(4, '0')}` : 'MRN-PENDING');

  // Full Name & First/Last Name resolution
  const f = p.firstName || p.FirstName || '';
  const l = p.lastName !== undefined ? (p.lastName || '') : (p.LastName !== undefined ? (p.LastName || '') : '');
  let name = p.fullName || p.FullName || p.name || '';
  if (!name && (f || l)) {
    name = `${f}${l ? ' ' + l : ''}`.trim();
  }
  if (!name) name = p.username || p.Username || 'Unnamed Patient';

  // Age calculation from DOB if not directly provided
  const dob = p.dateOfBirth || p.DateOfBirth || p.dob || '';
  let age = p.age ?? p.Age;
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

  // Relative / Attendant resolution
  const relativeName =
    p.relative?.name ||
    p.relativeName ||
    p.RelativeName ||
    p.emergencyContact?.name ||
    p.attendantName ||
    '';
  const relativeRelationship =
    p.relative?.relationship ||
    p.relativeRelation ||
    p.relativeRelationship ||
    p.RelativeRelationship ||
    'Attendant';
  const relativePhone =
    p.relative?.phone ||
    p.relativePhone ||
    p.RelativePhone ||
    p.emergencyContact?.phone ||
    p.attendantPhone ||
    '';

  // Doctor resolution
  const assignedDoctorId = p.assignedDoctorId ?? p.doctorId ?? p.DoctorId ?? '';
  const assignedDoctorName =
    p.assignedDoctorName ??
    p.doctorName ??
    p.DoctorName ??
    (p.Doctor ? `Dr. ${p.Doctor.firstName || ''} ${p.Doctor.lastName || ''}`.trim() : '');

  // Blood group
  const bloodGroup = p.bloodGroup || p.BloodGroup || '';

  // Status
  const status =
    p.status ||
    p.Status ||
    (p.admissionType === 'Inpatient' || p.AdmissionType === 'Inpatient' ? 'Admitted' : 'Active OPD');

  // Registration timestamp
  const rawCreatedAt =
    p.rawCreatedAt ||
    p.createdAt ||
    p.CreatedAt ||
    p.created_at ||
    p.registeredAtRaw ||
    p.registered_at ||
    p.registeredAt ||
    p.updatedAt ||
    p.UpdatedAt ||
    null;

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
  } else {
    registeredAt = new Date().toLocaleString('en-IN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  return {
    ...p,
    backendIndex: typeof idx === 'number' ? idx : 0,
    rawCreatedAt,
    id: String(patientId),
    patientId: String(patientId),
    PatientId: String(patientId),
    userId: userId ? String(userId) : null,
    UserId: userId ? String(userId) : null,
    mrn,
    firstName: f,
    lastName: l,
    FirstName: f,
    LastName: l,
    name,
    fullName: name,
    FullName: name,
    gender: p.gender || p.Gender || 'Unspecified',
    dob,
    dateOfBirth: dob,
    age: Number(age) || 0,
    phone: p.phone || p.Phone || '',
    email: p.email || p.Email || '',
    address: p.address || p.Address || '',
    bloodGroup:
      bloodGroup &&
        bloodGroup !== 'Unknown / Not Tested' &&
        bloodGroup !== '-- Leave Optional / Not Tested --' &&
        bloodGroup !== '-- Select Blood Group --'
        ? bloodGroup
        : '',
    relative: {
      name: relativeName,
      relationship: relativeRelationship,
      phone: relativePhone,
    },
    emergencyContact: {
      name: relativeName,
      phone: relativePhone,
    },
    department: p.department || p.Department || 'General Internal Medicine',
    assignedDoctorId: assignedDoctorId ? String(assignedDoctorId) : '',
    assignedDoctorName,
    admissionType: p.admissionType || p.AdmissionType || 'OPD',
    wardBed: p.wardBed || p.WardBed || undefined,
    status,
    chiefComplaint: p.chiefComplaint || p.ChiefComplaint || '',
    allergies: p.allergies || p.Allergies || '',
    medicalNotes: p.medicalNotes || p.MedicalNotes || '',
    registeredAt,
  };
};

// Sorts patient records so the most recent / latest registrations appear first (based on PatientId: 45, 44, 43... 3, 2, 1)
export const sortPatientsLatestFirst = (list) => {
  if (!Array.isArray(list)) return [];
  const extractNum = (val) => {
    if (typeof val === 'number') return val;
    if (!val) return 0;
    const str = String(val);
    const match = str.match(/(\d+)/g);
    if (match && match.length > 0) {
      return parseInt(match[match.length - 1], 10);
    }
    return 0;
  };

  return [...list].sort((a, b) => {
    // 1. Primary sort: descending by numeric PatientId (e.g. 45, 44, 43, ... 3, 2, 1)
    const idA = extractNum(a.PatientId ?? a.patientId ?? a.id);
    const idB = extractNum(b.PatientId ?? b.patientId ?? b.id);
    if (idA !== idB && idA > 0 && idB > 0) {
      return idB - idA; // Descending (highest PatientId first: 45, 44, 43...)
    }

    // 2. Secondary sort: descending by numeric MRN
    const mrnA = extractNum(a.mrn || a.PatientMRN || a.patientMRN);
    const mrnB = extractNum(b.mrn || b.PatientMRN || b.patientMRN);
    if (mrnA !== mrnB && mrnA > 0 && mrnB > 0) {
      return mrnB - mrnA; // Descending (highest MRN first)
    }

    // 3. Compare registration timestamps if available
    const timeA = a.rawCreatedAt || a.createdAt || a.CreatedAt || a.created_at || a.registeredAtRaw;
    const timeB = b.rawCreatedAt || b.createdAt || b.CreatedAt || b.created_at || b.registeredAtRaw;

    const parsedTimeA = timeA ? new Date(timeA).getTime() : NaN;
    const parsedTimeB = timeB ? new Date(timeB).getTime() : NaN;

    if (!isNaN(parsedTimeA) && !isNaN(parsedTimeB) && parsedTimeA !== parsedTimeB && parsedTimeA > 0 && parsedTimeB > 0) {
      return parsedTimeB - parsedTimeA; // Descending (latest date first)
    }

    // 4. Fallback to reverse original array order if backend returns in ascending chronological order
    if (typeof a.backendIndex === 'number' && typeof b.backendIndex === 'number' && a.backendIndex !== b.backendIndex) {
      return b.backendIndex - a.backendIndex;
    }

    return 0;
  });
};

const MISSING_BLOOD_GROUP_VALUES = new Set([
  '',
  '--',
  '-- Leave Optional / Not Tested --',
  '-- Select Blood Group --',
  'Unknown / Not Tested',
  'Unknown / Pending Lab Confirmation',
  'Not Known',
  'Not Provided',
  'Unknown',
  'Not Tested',
  'null',
  'undefined',
]);

export const normalizeBloodGroupForApi = (val) => {
  const trimmed = String(val ?? '').trim();
  if (!trimmed || MISSING_BLOOD_GROUP_VALUES.has(trimmed)) {
    return 'Not Provided';
  }
  return trimmed;
};

export const sanitizeApiErrorMessage = (rawMessage, fallbackMessage) => {
  const msg = String(rawMessage || '').trim();
  if (!msg) return fallbackMessage;
  if (
    /cannot insert the value null|insert fails|hims\.dbo\.|dbo\.|sql|constraint|statement has been terminated|invalid column|procedure or function/i.test(
      msg
    )
  ) {
    if (/blood_?group/i.test(msg)) {
      return 'Unable to save blood group. Please select a valid Blood Group or "Not Known / Not Provided".';
    }
    if (/phone|mobile|unique|duplicate/i.test(msg)) {
      return 'This mobile number is already registered.';
    }
    return fallbackMessage;
  }
  return msg;
};

// Maps the CareSphere API's { success, message, errors: [{field, message}] } envelope into
// a display message plus a field->message map for inline form errors (422 validation).
export const extractApiError = (error, fallbackMessage) => {
  const status = error.response?.status;
  const rawMessage = error.response?.data?.message || error.response?.data?.Message || error.message || fallbackMessage;
  const message = sanitizeApiErrorMessage(rawMessage, fallbackMessage);
  const fieldErrors = {};
  (error.response?.data?.errors || []).forEach((e) => {
    if (e?.field) fieldErrors[e.field] = sanitizeApiErrorMessage(e.message, e.message);
  });
  return { message, fieldErrors, status };
};

// Maps the PatientRegistrationModal form to the POST /patient-auth/register body.
// Shared by the Super Admin and Admin portals so both send the same request.
export const buildPatientRegistrationPayload = (patientData) => {
  const fName = String(patientData.firstName || patientData.FirstName || '').trim();
  const lName = String(patientData.lastName !== undefined ? (patientData.lastName || '') : (patientData.LastName || '')).trim();
  const combinedFullName = String(
    patientData.fullName ||
    patientData.FullName ||
    patientData.name ||
    `${fName}${lName ? ' ' + lName : ''}`
  ).trim();

  const rawPhone = String(patientData.phone || patientData.Phone || '').trim();
  const digitsPhone = rawPhone.replace(/\D/g, '').slice(-10);
  const cleanPhone = digitsPhone ? (rawPhone.startsWith('+91') || digitsPhone.length === 10 ? digitsPhone : rawPhone) : '';

  const relName = String(patientData.relative?.name || patientData.relativeName || patientData.RelativeName || '').trim();
  const relRel = String(patientData.relative?.relationship || patientData.relativeRelation || patientData.relativeRelationship || patientData.RelativeRelationship || '').trim();
  const rawRelPhone = String(patientData.relative?.phone || patientData.relativePhone || patientData.RelativePhone || '').trim();
  const digitsRelPhone = rawRelPhone.replace(/\D/g, '').slice(-10);
  const cleanRelPhone = digitsRelPhone ? (rawRelPhone.startsWith('+91') || digitsRelPhone.length === 10 ? digitsRelPhone : rawRelPhone) : '';

  const payload = {
    username: String(patientData.username || '').trim(),
    password: patientData.password,
    email: String(patientData.email || '').trim(),
    firstName: fName || undefined,
    FirstName: fName || undefined,
    lastName: lName || null,
    LastName: lName || null,
    fullName: combinedFullName,
    FullName: combinedFullName,
    gender: patientData.gender,
    dateOfBirth: patientData.dob || patientData.dateOfBirth,
    phone: cleanPhone || rawPhone,
    Phone: cleanPhone || rawPhone,
    address: String(patientData.address || patientData.Address || '').trim(),
    Address: String(patientData.address || patientData.Address || '').trim(),
    relativeName: relName || undefined,
    RelativeName: relName || undefined,
    relativeRelationship: relRel || undefined,
    RelativeRelationship: relRel || undefined,
    relativePhone: cleanRelPhone || rawRelPhone || undefined,
    RelativePhone: cleanRelPhone || rawRelPhone || undefined,
    relative: relName ? {
      name: relName,
      relationship: relRel,
      phone: cleanRelPhone || rawRelPhone,
    } : undefined,
  };
  payload.bloodGroup = normalizeBloodGroupForApi(patientData.bloodGroup);
  if (patientData.allergies && patientData.allergies.trim()) {
    payload.allergies = patientData.allergies.trim();
  }
  if (patientData.height) {
    const h = Number(String(patientData.height).replace(/[^0-9.]/g, ''));
    if (!isNaN(h) && h > 0) payload.height = h;
  }
  if (patientData.weight) {
    const w = Number(String(patientData.weight).replace(/[^0-9.]/g, ''));
    if (!isNaN(w) && w > 0) payload.weight = w;
  }
  if (patientData.department && patientData.department.trim()) {
    payload.department = patientData.department.trim();
  }
  if (patientData.assignedDoctorId || patientData.doctorId) {
    const dId = Number(patientData.assignedDoctorId || patientData.doctorId);
    if (!isNaN(dId) && dId > 0) payload.doctorId = dId;
  }
  if (patientData.admissionType && patientData.admissionType.trim()) {
    payload.admissionType = patientData.admissionType.trim();
  }
  if (patientData.chiefComplaint && patientData.chiefComplaint.trim()) {
    payload.chiefComplaint = patientData.chiefComplaint.trim();
  }
  return payload;
};

// Saves a PatientEditModal record: PUT /admin-profile/patients/:id. Shared by the Super Admin and Admin
// portals so both save the same way. The PUT clears any optional field left out, so the full profile is sent.
// Throws an Error carrying .fieldErrors (API field names) with the server's validation details spelled out.
export const savePatientUpdate = async (patientId, r) => {
  const digits10 = (v) => String(v || '').replace(/\D/g, '').slice(-10);
  const orNull = (v) => (v == null || String(v).trim() === '' ? null : String(v).trim());
  const firstName = orNull(r.firstName ?? r.FirstName);
  const lastName = orNull(r.lastName ?? r.LastName);

  const payload = {
    firstName,
    lastName,
    fullName: [firstName, lastName].filter(Boolean).join(' ') || orNull(r.fullName),
    gender: orNull(r.gender),
    dateOfBirth: orNull(r.dateOfBirth),
    phone: orNull(digits10(r.phone)),
    email: String(r.email || '').trim(),
    address: orNull(r.address),
    bloodGroup: normalizeBloodGroupForApi(r.bloodGroup),
    relativeName: orNull(r.relativeName),
    relativeRelationship: orNull(r.relativeRelationship),
    relativePhone: orNull(digits10(r.relativePhone)),
  };
  // Optional fields go only when set (the API has rejected allergies: null)
  ['allergies', 'height', 'weight'].forEach((k) => {
    if (orNull(r[k]) != null) payload[k] = typeof r[k] === 'string' ? r[k].trim() : r[k];
  });

  try {
    const res = await axiosInstance.put(`/admin-profile/patients/${encodeURIComponent(patientId)}`, payload);
    savePatientEmergencyContact({
      userId: r.userId || r.UserId,
      patientId,
      patientMRN: r.patientMRN || r.PatientMRN || r.mrn,
      username: r.username || r.Username,
      email: payload.email,
      phone: payload.phone,
      fullName: payload.fullName,
      relativeName: payload.relativeName,
      relativeRelationship: payload.relativeRelationship,
      relativePhone: payload.relativePhone,
    });
    return { payload, data: res.data };
  } catch (error) {
    const parsed = extractApiError(error, 'Could not update patient.');
    // Validation errors may come as [{ field|path|param, message|msg }]
    const details = (error.response?.data?.errors || [])
      .map((e) => [e?.field || e?.path || e?.param, e?.message || e?.msg])
      .filter(([f, m]) => f || m);
    const err = new Error(
      details.length ? `${parsed.message} ${details.map(([f, m]) => (f ? `${f}: ${m}` : m)).join('; ')}` : parsed.message
    );
    err.fieldErrors = { ...parsed.fieldErrors, ...Object.fromEntries(details.filter(([f]) => f)) };
    err.status = parsed.status;
    console.error('PUT /admin-profile/patients failed', { payload, response: error.response?.data });
    throw err;
  }
};

// Maps the registration form fields to the POST /doctor-auth/register body. Shared with the admin portal.
export const buildDoctorRegistrationPayload = (doctorData) => {
  const {
    username,
    email,
    password,
    firstName,
    lastName,
    gender,
    specialty,
    specialization,
    qualification,
    qualificationDegree,
    experience,
    yearsOfExperience,
    phone,
    consultationFee,
    roomNumber,
    opdCabin,
    status,
    dutyStatus,
    licenseNumber,
    registrationNumber,
    selectedDays,
    availableDays,
    opdTimings,
    opdStartTime: rawOpdStartTime,
    opdEndTime: rawOpdEndTime,
  } = doctorData;

  // Parse times to HH:mm
  let opdStartTime = rawOpdStartTime ? convertTo24Hour(rawOpdStartTime) : '';
  let opdEndTime = rawOpdEndTime ? convertTo24Hour(rawOpdEndTime) : '';
  if (!opdStartTime || !opdEndTime) {
    const parsed = parseTimeRangeTo24H(opdTimings);
    opdStartTime = opdStartTime || parsed.opdStartTime;
    opdEndTime = opdEndTime || parsed.opdEndTime;
  }

  const cleanPhone = (phone || '').replace(/^\+91\s*/, '').trim();

  const doj = doctorData.dateOfJoining || doctorData.joiningDate || null;
  const isCurrentlyWorking = doctorData.currentlyWorking !== undefined ? Boolean(doctorData.currentlyWorking) : true;
  const lwd = isCurrentlyWorking ? null : (doctorData.lastWorkingDate || doctorData.relievingDate || null);

  const payload = {
    firstName: (firstName || '').trim(),
    lastName: lastName ? lastName.trim() : null,
    gender: gender || 'Male',
    departmentId: doctorData.departmentId ?? null,
    specialization: (specialty || specialization || 'Cardiology').trim(),
    yearsOfExperience: Number(experience ?? yearsOfExperience ?? 10),
    qualificationDegree: (qualification || qualificationDegree || 'MBBS').trim(),
    phone: cleanPhone,
    email: (email || '').trim(),
    consultationFee: Number(consultationFee ?? 1000),
    availableDays: Array.isArray(availableDays) ? availableDays : (Array.isArray(selectedDays) ? selectedDays : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']),
    opdStartTime: opdStartTime || '09:00',
    opdEndTime: opdEndTime || '14:00',
    opdCabin: (roomNumber || opdCabin || 'OPD Suite 201').trim(),
    dutyStatus: dutyStatus || status || 'On Duty',
    registrationNumber: (registrationNumber || licenseNumber || '').trim() || null,
    dateOfJoining: doj,
    joiningDate: doj,
    currentlyWorking: isCurrentlyWorking,
    lastWorkingDate: lwd,
    relievingDate: lwd,
    username: (username || '').trim(),
    password,
  };
  return payload;
};

export const HMSProvider = ({ children }) => {
  const [patients, setPatients] = useState(() => {
    try {
      const saved = localStorage.getItem('lunar_patients_v2');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Exclude legacy static mock records so only real dynamic registrations appear
          const realOnly = parsed.filter(
            (p) => !['pat-1', 'pat-2', 'pat-3', 'pat-4', 'pat-5'].includes(p?.id)
          );
          if (realOnly.length > 0) {
            return sortPatientsLatestFirst(realOnly.map((p, idx) => normalizePatientRecord(p, idx)));
          }
        }
      }
      return [];
    } catch {
      return [];
    }
  });

  const [allPatients, setAllPatients] = useState([]);
  const allPatientsCacheRef = useRef([]);

  const [loadingPatients, setLoadingPatients] = useState(false);
  const [patientsError, setPatientsError] = useState(null);
  const [patientPaginationMeta, setPatientPaginationMeta] = useState(() => {
    try {
      const saved = localStorage.getItem('lunar_patient_meta_v2');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed.total === 'number' && parsed.total > 0) {
          return parsed;
        }
      }
    } catch { }
    return {
      total: 0,
      page: 1,
      pageSize: 10,
      totalPages: 1,
    };
  });

  const [doctors, setDoctors] = useState(() => {
    try {
      const saved = localStorage.getItem('lunar_doctors_v2');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Exclude legacy static mock doctors so only real dynamic doctor profiles appear
          const realOnly = parsed.filter(
            (d) =>
              !d.profilePending &&
              d.id !== 'doc-user-29' &&
              !['doc-1', 'doc-2', 'doc-3', 'doc-4', 'doc-5', 'doc-6'].includes(d.id)
          );
          // Only use cache if it contains actual distinct names and not the old placeholder-only data
          const hasRealNames = realOnly.some((d) => d.first_name || (d.name && d.name !== 'Dr. Medical Specialist'));
          if (realOnly.length > 0 && hasRealNames) {
            return sortDoctorsLatestFirst(realOnly.map((d, idx) => normalizeDoctorRecord(d, idx)));
          }
        }
      }
      return [];
    } catch {
      return [];
    }
  });

  const [loadingDoctors, setLoadingDoctors] = useState(false);
  const [doctorsError, setDoctorsError] = useState(null);
  const [doctorPaginationMeta, setDoctorPaginationMeta] = useState(() => {
    try {
      const saved = localStorage.getItem('lunar_doctor_meta_v2');
      if (saved) return JSON.parse(saved);
    } catch { }
    return { total: 0, page: 1, pageSize: 10, totalPages: 1 };
  });

  const [pharmacists, setPharmacists] = useState(() => {
    try {
      const saved = localStorage.getItem('lunar_pharmacists_v2');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      return [];
    } catch {
      return [];
    }
  });

  const [pharmacistPaginationMeta, setPharmacistPaginationMeta] = useState({
    total: 0,
    page: 1,
    pageSize: 10,
    totalPages: 1,
  });

  const [loadingPharmacists, setLoadingPharmacists] = useState(false);
  const [pharmacistsError, setPharmacistsError] = useState(null);
  const [selectedPharmacistForDetail, setSelectedPharmacistForDetail] = useState(null);

  // Default dataset caches and in-flight request tracking to prevent stale search results & cross-module contamination
  const defaultPatientsRef = useRef(patients);
  const defaultPatientMetaRef = useRef(patientPaginationMeta);

  const defaultDoctorsRef = useRef(doctors);
  const defaultDoctorMetaRef = useRef(doctorPaginationMeta);

  const defaultPharmacistsRef = useRef(pharmacists);
  const defaultPharmacistMetaRef = useRef(pharmacistPaginationMeta);

  const latestPatientRequestIdRef = useRef(0);
  const latestDoctorRequestIdRef = useRef(0);
  const lastDoctorQueryRef = useRef({});
  const latestPharmacistRequestIdRef = useRef(0);
  const lastPharmacistQueryRef = useRef({});

  const resetPatientSearch = useCallback(() => {
    latestPatientRequestIdRef.current++;
    setLoadingPatients(false);
    if (defaultPatientsRef.current && defaultPatientsRef.current.length > 0) {
      setPatients(defaultPatientsRef.current);
      setPatientPaginationMeta(defaultPatientMetaRef.current);
    }
  }, []);

  const resetDoctorSearch = useCallback(() => {
    latestDoctorRequestIdRef.current++;
    setLoadingDoctors(false);
    if (defaultDoctorsRef.current && defaultDoctorsRef.current.length > 0) {
      setDoctors(defaultDoctorsRef.current);
      setDoctorPaginationMeta(defaultDoctorMetaRef.current);
    }
  }, []);

  const resetPharmacistSearch = useCallback(() => {
    latestPharmacistRequestIdRef.current++;
    setLoadingPharmacists(false);
    if (defaultPharmacistsRef.current && defaultPharmacistsRef.current.length > 0) {
      setPharmacists(defaultPharmacistsRef.current);
      setPharmacistPaginationMeta(defaultPharmacistMetaRef.current);
    }
  }, []);

  const [wardBeds, setWardBeds] = useState([]);
  const [loadingBeds] = useState(false);
  const [bedsError] = useState(null);

  const [appointments, setAppointments] = useState(() => {
    try {
      const saved = localStorage.getItem('lunar_appointments_v2');
      return saved ? JSON.parse(saved) : initialAppointments;
    } catch {
      return initialAppointments;
    }
  });

  const [rolesConfig, setRolesConfig] = useState(() => {
    try {
      const saved = localStorage.getItem('lunar_roles_v2');
      return saved ? JSON.parse(saved) : initialRolesConfig;
    } catch {
      return initialRolesConfig;
    }
  });

  const [hospitalUsers, setHospitalUsers] = useState(() => {
    try {
      const saved = localStorage.getItem('lunar_users_v2');
      return saved ? JSON.parse(saved) : initialHospitalUsers;
    } catch {
      return initialHospitalUsers;
    }
  });

  const [pharmacyItems] = useState(() => {
    try {
      const saved = localStorage.getItem('lunar_pharmacy_v2');
      return saved ? JSON.parse(saved) : initialPharmacyItems;
    } catch {
      return initialPharmacyItems;
    }
  });

  const [auditLogs, setAuditLogs] = useState(() => {
    try {
      const saved = localStorage.getItem('lunar_audit_logs_v2');
      return saved ? JSON.parse(saved) : initialAuditLogs;
    } catch {
      return initialAuditLogs;
    }
  });

  const [activePortal, setActivePortal] = useState('superadmin');
  const [activeModule, setActiveModuleRaw] = useState('dashboard');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  const setActiveModule = useCallback((mod) => {
    setActiveModuleRaw((prevMod) => {
      if (prevMod !== mod) {
        setSearchQuery('');
        resetPatientSearch();
        resetDoctorSearch();
        resetPharmacistSearch();
      }
      return mod;
    });
    setIsMobileSidebarOpen(false);
  }, [resetPatientSearch, resetDoctorSearch, resetPharmacistSearch]);

  const toggleMobileSidebar = useCallback(() => {
    setIsMobileSidebarOpen((prev) => !prev);
  }, []);

  const closeMobileSidebar = useCallback(() => {
    setIsMobileSidebarOpen(false);
  }, []);

  const toggleSidebarCollapsed = useCallback(() => {
    setIsSidebarCollapsed((prev) => !prev);
  }, []);
  const [searchQuery, setSearchQuery] = useState('');

  const [isPatientModalOpen, setIsPatientModalOpen] = useState(false);
  const [isDoctorModalOpen, setIsDoctorModalOpen] = useState(false);
  const [isPharmacistModalOpen, setIsPharmacistModalOpen] = useState(false);
  const [selectedPatientForDetail, setSelectedPatientForDetail] = useState(null);
  const [selectedDoctorForDetail, setSelectedDoctorForDetail] = useState(null);
  const [doctorToEdit, setDoctorToEdit] = useState(null);
  const [patientToEdit, setPatientToEdit] = useState(null);
  const [pharmacistToEdit, setPharmacistToEdit] = useState(null);

  const [toast, setToast] = useState(null);

  // Sync default baseline datasets to localStorage (prevent overwriting with transient search queries)
  useEffect(() => {
    try {
      if (defaultPatientsRef.current && defaultPatientsRef.current.length > 0) {
        localStorage.setItem('lunar_patients_v2', JSON.stringify(defaultPatientsRef.current));
      }
    } catch (e) {
      console.error(e);
    }
  }, [patients]);

  useEffect(() => {
    try {
      if (defaultPatientMetaRef.current && defaultPatientMetaRef.current.total > 0) {
        localStorage.setItem('lunar_patient_meta_v2', JSON.stringify(defaultPatientMetaRef.current));
      }
    } catch (e) {
      console.error(e);
    }
  }, [patientPaginationMeta]);

  useEffect(() => {
    try {
      if (defaultDoctorMetaRef.current && defaultDoctorMetaRef.current.total > 0) {
        localStorage.setItem('lunar_doctor_meta_v2', JSON.stringify(defaultDoctorMetaRef.current));
      }
    } catch (e) {
      console.error(e);
    }
  }, [doctorPaginationMeta]);

  useEffect(() => {
    try {
      if (defaultDoctorsRef.current && defaultDoctorsRef.current.length > 0) {
        localStorage.setItem('lunar_doctors_v2', JSON.stringify(defaultDoctorsRef.current));
        window.dispatchEvent(new CustomEvent('hms_doctors_updated', { detail: defaultDoctorsRef.current }));
      }
    } catch (e) {
      console.error(e);
    }
  }, [doctors]);

  useEffect(() => {
    try {
      localStorage.setItem('lunar_pharmacists_v2', JSON.stringify(pharmacists));
    } catch (e) {
      console.error(e);
    }
  }, [pharmacists]);

  useEffect(() => {
    try {
      localStorage.removeItem('lunar_beds_v2');
    } catch (e) {
      console.error(e);
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('lunar_appointments_v2', JSON.stringify(appointments));
    } catch (e) {
      console.error(e);
    }
  }, [appointments]);

  useEffect(() => {
    try {
      localStorage.setItem('lunar_roles_v2', JSON.stringify(rolesConfig));
    } catch (e) {
      console.error(e);
    }
  }, [rolesConfig]);

  useEffect(() => {
    try {
      localStorage.setItem('lunar_users_v2', JSON.stringify(hospitalUsers));
    } catch (e) {
      console.error(e);
    }
  }, [hospitalUsers]);

  useEffect(() => {
    try {
      localStorage.setItem('lunar_audit_logs_v2', JSON.stringify(auditLogs));
    } catch (e) {
      console.error(e);
    }
  }, [auditLogs]);

  // Memoized Indian Rupee (₹) formatter helper
  const formatINR = useCallback((amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount || 0);
  }, []);

  const showToast = useCallback((title, message, type = 'success') => {
    const id = Date.now().toString();
    setToast({ id, title, message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 4500);
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  const logAudit = useCallback((category, action, details) => {
    let currentUser = null;
    try {
      const savedUser = sessionStorage.getItem('authUser');
      currentUser = savedUser ? JSON.parse(savedUser) : null;
    } catch {
      currentUser = null;
    }
    const actorName = getUserDisplayName(currentUser);
    const roleLabel = formatRoleLabel(currentUser?.role);

    const newLog = {
      id: `log-${Date.now()}`,
      timestamp: new Date().toLocaleString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
      actor: `${actorName} (${roleLabel})`,
      role: currentUser?.role || 'super_admin',
      action,
      details,
      category,
    };
    setAuditLogs((prev) => [newLog, ...prev]);
  }, []);

  // Safe appointments updater that bails out if the incoming data is identical
  const updateAppointments = useCallback((newAppointments) => {
    setAppointments((prev) => {
      const next = typeof newAppointments === 'function' ? newAppointments(prev) : newAppointments;
      if (!Array.isArray(prev) || !Array.isArray(next)) return next;
      if (
        prev.length === next.length &&
        prev.every(
          (item, idx) =>
            item?.id === next[idx]?.id &&
            item?.status === next[idx]?.status &&
            item?.appointmentDateTime === next[idx]?.appointmentDateTime
        )
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  // Patient Registration (POST /patient-auth/register with SuperAdmin Bearer token).
  // Creates both login account and patient profile in one single call.
  // Real backend IDs (UserId, PatientId, PatientMRN) are captured and kept distinct.
  const registerPatient = async (patientData) => {
    const fName = String(patientData.firstName || patientData.FirstName || '').trim();
    const lName = String(patientData.lastName !== undefined ? (patientData.lastName || '') : (patientData.LastName || '')).trim();
    const combinedFullName = String(
      patientData.fullName ||
      patientData.FullName ||
      patientData.name ||
      `${fName}${lName ? ' ' + lName : ''}`
    ).trim();

    const payload = buildPatientRegistrationPayload(patientData);

    let responseData;
    try {
      const response = await axiosInstance.post('/patient-auth/register', payload);
      responseData = response.data?.data || response.data;
    } catch (error) {
      const { message, fieldErrors, status } = extractApiError(error, 'Could not register patient.', {
        aliasMap: PATIENT_FORM_FIELD_ALIASES,
      });
      if (status === 401) {
        showToast('Session Expired', 'Token missing or expired. Please log in again.', 'error');
      } else if (status === 403) {
        showToast('Unauthorized', message || 'Role not allowed.', 'error');
      } else if (status === 409) {
        showToast('Registration Conflict', message || 'Username/email exists, or the same name + phone already exists.', 'error');
      } else {
        showToast('Patient Registration Failed', message, 'error');
      }
      const err = new Error(message);
      err.fieldErrors = fieldErrors;
      err.status = status;
      err.response = error?.response;
      throw err;
    }

    const realUserId = String(responseData?.UserId || responseData?.userId || '');
    const realPatientId = String(responseData?.PatientId || responseData?.patientId || '');
    const realMRN = String(responseData?.PatientMRN || responseData?.patientMRN || responseData?.mrn || '');
    const respFirstName = responseData?.FirstName || responseData?.firstName || fName;
    const respLastName = responseData?.LastName !== undefined ? responseData?.LastName : (responseData?.lastName !== undefined ? responseData?.lastName : (lName || null));
    const respFullName = responseData?.FullName || responseData?.fullName || `${respFirstName || ''}${respLastName ? ' ' + respLastName : ''}`.trim() || combinedFullName;

    const nowStr = new Date().toLocaleString('en-IN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });

    const newPatient = {
      ...patientData,
      username: payload.username,
      email: payload.email,
      firstName: respFirstName,
      lastName: respLastName,
      FirstName: respFirstName,
      LastName: respLastName,
      name: respFullName,
      fullName: respFullName,
      FullName: respFullName,
      phone: payload.phone,
      address: payload.address,
      gender: payload.gender,
      dob: payload.dateOfBirth,
      bloodGroup: payload.bloodGroup || patientData.bloodGroup || '',
      relative: {
        name: payload.relativeName,
        relationship: payload.relativeRelationship,
        phone: payload.relativePhone,
      },
      relativeName: payload.relativeName,
      relativeRelationship: payload.relativeRelationship,
      relativePhone: payload.relativePhone,
      userId: realUserId,
      UserId: realUserId,
      id: realPatientId || realUserId,
      PatientId: realPatientId,
      mrn: realMRN,
      PatientMRN: realMRN,
      registeredAt: nowStr,
      rawCreatedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };

    savePatientEmergencyContact({
      userId: realUserId,
      patientId: realPatientId,
      patientMRN: realMRN,
      username: payload.username,
      email: payload.email,
      phone: payload.phone,
      fullName: respFullName,
      relativeName: payload.relativeName,
      relativeRelationship: payload.relativeRelationship,
      relativePhone: payload.relativePhone,
    });

    setPatients((prev) => sortPatientsLatestFirst([newPatient, ...prev]));
    setAllPatients((prev) => sortPatientsLatestFirst([newPatient, ...prev]));
    allPatientsCacheRef.current = sortPatientsLatestFirst([newPatient, ...allPatientsCacheRef.current]);
    defaultPatientsRef.current = sortPatientsLatestFirst([newPatient, ...(defaultPatientsRef.current || [])]);
    setPatientPaginationMeta((prev) => ({
      ...prev,
      total: (prev?.total || 0) + 1,
      totalPages: Math.max(1, Math.ceil(((prev?.total || 0) + 1) / (prev?.pageSize || 10))),
    }));

    // Trigger dynamic synchronization with backend GET /api/v1/superadmin/patients
    fetchPatients({ page: 1, pageSize: 10, forceRefresh: true }).catch(() => { });

    if (patientData.admissionType === 'Inpatient' && patientData.wardBed) {
      setWardBeds((prev) =>
        prev.map((bed) => {
          if (bed.bedNumber === patientData.wardBed || `${bed.ward} - ${bed.bedNumber}` === patientData.wardBed) {
            return {
              ...bed,
              status: 'Occupied',
              patientId: realPatientId || realUserId,
              patientName: payload.fullName,
              admittedAt: nowStr,
            };
          }
          return bed;
        })
      );
    }

    logAudit(
      'Patient',
      'Patient Registered at Lunar Hospitals',
      `Registered ${newPatient.name} (${realMRN || 'ID: ' + realPatientId}) with login username '${newPatient.username}' and attendant ${newPatient.relative?.name}.`
    );

    showToast(
      'Patient Registered Successfully',
      `MRN: ${realMRN || 'Generated'} · Patient ID: ${realPatientId} · User ID: ${realUserId}`,
      'success'
    );

    return newPatient;
  };

  // Saves to the backend first (same call as the Admin portal), then updates the on-screen list.
  const updatePatient = async (id, updates) => {
    try {
      await savePatientUpdate(id, updates);
    } catch (err) {
      showToast('Patient Update Failed', err.message, 'error');
      throw err;
    }
    const targetIdStr = String(id);
    let updatedTarget = null;
    setPatients((prev) =>
      prev.map((p) => {
        const isMatch =
          String(p.id) === targetIdStr ||
          String(p.PatientId) === targetIdStr ||
          String(p.patientId) === targetIdStr ||
          String(p.mrn) === targetIdStr ||
          String(p.PatientMRN) === targetIdStr;
        if (isMatch) {
          const updated = { ...p, ...updates };
          updatedTarget = updated;
          logAudit('Patient', 'Patient Record Updated', `Updated clinical info for ${p.name || p.FullName} (${p.mrn || p.PatientMRN}) at Lunar Hospitals`);
          return updated;
        }
        return p;
      })
    );
    setSelectedPatientForDetail((prev) => {
      if (!prev) return prev;
      const isMatch =
        String(prev.id) === targetIdStr ||
        String(prev.PatientId) === targetIdStr ||
        String(prev.patientId) === targetIdStr ||
        String(prev.mrn) === targetIdStr ||
        String(prev.PatientMRN) === targetIdStr;
      return isMatch ? { ...prev, ...updates } : prev;
    });
    if (defaultPatientsRef.current) {
      defaultPatientsRef.current = defaultPatientsRef.current.map((p) => {
        const isMatch =
          String(p.id) === targetIdStr ||
          String(p.PatientId) === targetIdStr ||
          String(p.patientId) === targetIdStr ||
          String(p.mrn) === targetIdStr ||
          String(p.PatientMRN) === targetIdStr;
        return isMatch ? { ...p, ...updates } : p;
      });
    }
    showToast('Record Updated', 'Patient details updated in Lunar Hospitals database.', 'info');
  };

  const dischargePatient = async (id) => {
    const targetIdStr = String(id);
    const patient = patients.find(
      (p) => String(p.id) === targetIdStr || String(p.PatientId) === targetIdStr || String(p.patientId) === targetIdStr || String(p.mrn) === targetIdStr
    );
    if (!patient) return false;

    // As verified in CareSphere-SuperAdmin-GET-APIs PDF, only GET APIs are documented.
    // We update local state, bed occupancy, audit log, and show toast.
    setPatients((prev) =>
      prev.map((p) =>
        String(p.id) === targetIdStr || String(p.PatientId) === targetIdStr || String(p.patientId) === targetIdStr || String(p.mrn) === targetIdStr
          ? { ...p, status: 'Discharged', wardBed: undefined }
          : p
      )
    );
    if (defaultPatientsRef.current) {
      defaultPatientsRef.current = defaultPatientsRef.current.map((p) =>
        String(p.id) === targetIdStr || String(p.PatientId) === targetIdStr || String(p.patientId) === targetIdStr || String(p.mrn) === targetIdStr
          ? { ...p, status: 'Discharged', wardBed: undefined }
          : p
      );
    }

    setWardBeds((prev) =>
      prev.map((bed) =>
        String(bed.patientId) === targetIdStr || (patient && String(bed.patientId) === String(patient.id)) || (patient && String(bed.patientId) === String(patient.PatientId))
          ? { ...bed, status: 'Cleaning', patientId: undefined, patientName: undefined }
          : bed
      )
    );

    const formattedName = formatPersonName(patient.name || patient.FullName || 'Patient');
    logAudit('Patient', 'Patient Discharged', `Discharged ${formattedName} (${patient.mrn || patient.PatientMRN || id}) from ${patient.department || 'Inpatient'}`);
    showToast('Patient Discharged', `${formattedName} successfully discharged. Assigned bed marked for cleaning.`, 'info');
    return true;
  };

  // Fetch Doctors roster from CareSphere HIMS (GET /doctor-profiles)
  const fetchDoctors = useCallback(async (options = {}) => {
    lastDoctorQueryRef.current = options || {};
    const isDefaultFetch = !options?.search && (!options?.filters || Object.keys(options.filters).length === 0) && (!options?.page || options.page === 1);
    const reqId = ++latestDoctorRequestIdRef.current;
    setLoadingDoctors(true);
    setDoctorsError(null);
    try {
      const res = await doctorProfileService.getDoctorProfiles(options);
      if (reqId !== latestDoctorRequestIdRef.current) {
        return { doctors: [], meta: null };
      }
      const rawList = res.doctors || [];
      const normalized = rawList.map((d, idx) => normalizeDoctorRecord(d, idx));
      const sorted = sortDoctorsLatestFirst(normalized);
      setDoctors(sorted);

      if (res.meta) {
        setDoctorPaginationMeta(res.meta);
      }

      if (isDefaultFetch) {
        defaultDoctorsRef.current = sorted;
        if (res.meta) {
          defaultDoctorMetaRef.current = res.meta;
        }
      }

      return { doctors: sorted, meta: res.meta };
    } catch (err) {
      if (reqId !== latestDoctorRequestIdRef.current) {
        return { doctors: [], meta: null };
      }
      console.error('Failed to fetch doctors from API:', err);
      const status = err.response?.status;
      const is500 = status === 500;
      const parsed = extractDoctorApiError(err, 'Failed to fetch doctor roster from backend.');
      const errPayload = {
        ...parsed,
        status,
        is500,
        url: '/doctor-profiles',
        details: err.response?.data?.message || err.message,
        rawResponse: err.response?.data,
      };
      setDoctorsError(errPayload);
      setDoctors([]);
      return { doctors: [], meta: null };
    } finally {
      if (reqId === latestDoctorRequestIdRef.current) {
        setLoadingDoctors(false);
      }
    }
  }, []);

  // View one doctor profile (Super Admin: GET /doctor-profiles/:key)
  const getDoctorDetailsByKey = useCallback(async (key) => {
    try {
      const data = await doctorProfileService.getDoctorProfileByKey(key);
      return normalizeDoctorRecord(data);
    } catch (err) {
      const parsed = extractDoctorApiError(err, 'Failed to fetch doctor details.');
      throw parsed;
    }
  }, []);

  // Fetch Pharmacists from CareSphere HIMS (GET /superadmin/pharmacists)
  const fetchPharmacists = useCallback(async (options = {}) => {
    lastPharmacistQueryRef.current = options || {};
    const isDefaultFetch = !options?.search && (!options?.page || options.page === 1);
    const reqId = ++latestPharmacistRequestIdRef.current;
    setLoadingPharmacists(true);
    setPharmacistsError(null);
    try {
      const res = await pharmacistService.getPharmacists(options);
      if (reqId !== latestPharmacistRequestIdRef.current) {
        return { pharmacists: [], meta: null };
      }
      const list = Array.isArray(res.pharmacists) ? res.pharmacists : [];
      setPharmacists(list);

      if (res.meta) {
        setPharmacistPaginationMeta(res.meta);
      }

      if (isDefaultFetch) {
        defaultPharmacistsRef.current = list;
        if (res.meta) {
          defaultPharmacistMetaRef.current = res.meta;
        }
      }

      return res;
    } catch (err) {
      if (reqId !== latestPharmacistRequestIdRef.current) {
        return { pharmacists: [], meta: null };
      }
      const parsed = extractPharmacistApiError(err, 'Failed to fetch pharmacists roster.');
      setPharmacistsError(parsed);
      setPharmacists([]);
      return { pharmacists: [], meta: null };
    } finally {
      if (reqId === latestPharmacistRequestIdRef.current) {
        setLoadingPharmacists(false);
      }
    }
  }, []);

  // Fetch Patients roster from backend with search, filters & pagination (GET /superadmin/patients)
  const fetchPatients = useCallback(async (options = {}) => {
    const isDefaultFetch = !options?.search && (!options?.filters || Object.keys(options.filters).length === 0) && (!options?.page || options.page === 1);
    const reqId = ++latestPatientRequestIdRef.current;
    setLoadingPatients(true);
    setPatientsError(null);
    try {
      const res = await superAdminPatientService.getPatients(options);
      if (reqId !== latestPatientRequestIdRef.current) {
        return { patients: [], meta: null };
      }
      const sorted = sortPatientsLatestFirst(res.patients || []);
      setPatients(sorted);

      if (res.meta) {
        setPatientPaginationMeta(res.meta);
      }

      if (isDefaultFetch) {
        defaultPatientsRef.current = sorted;
        if (res.meta) {
          defaultPatientMetaRef.current = res.meta;
        }
        allPatientsCacheRef.current = sorted;
        setAllPatients(sorted);
      }

      return { patients: sorted, meta: res.meta };
    } catch (err) {
      if (reqId !== latestPatientRequestIdRef.current) {
        return { patients: [], meta: null };
      }
      console.error('Failed to fetch patients from API:', err);
      const status = err.response?.status;
      let message = err.response?.data?.message || err.message || 'Failed to fetch patients from server.';
      if (status === 401) {
        message = 'Authentication required. Please log in with Super Admin credentials.';
      } else if (status === 403) {
        message = 'Access forbidden: Super Admin permissions required.';
      }
      setPatientsError(message);
      setPatients([]);
      return { patients: [], meta: null };
    } finally {
      if (reqId === latestPatientRequestIdRef.current) {
        setLoadingPatients(false);
      }
    }
  }, []);

  // View one patient profile (Super Admin: GET /superadmin/patients/:key)
  const getPatientDetailsByKey = useCallback(async (key) => {
    try {
      return await superAdminPatientService.getPatientByIdOrUsername(key);
    } catch (err) {
      const status = err.response?.status;
      const message = err.response?.data?.message || err.message || 'Failed to fetch patient details.';
      throw { status, message };
    }
  }, []);

  // Fetch Appointments from CareSphere HIMS (GET /superadmin/appointments)
  const fetchAppointments = useCallback(async (filters = {}) => {
    try {
      const res = await superAdminAppointmentService.getAppointments({
        pageSize: 100,
        ...filters,
      }, { force: true });
      if (res && Array.isArray(res.appointments)) {
        setAppointments(res.appointments);
        return res.appointments;
      }
    } catch (e) {
      console.warn('HMSContext: fetchAppointments error', e);
    }
    return [];
  }, []);

  // Fetch initial rosters on mount
  useEffect(() => {
    fetchDoctors();
    fetchPharmacists();
    fetchPatients();
    fetchAppointments();
  }, [fetchDoctors, fetchPharmacists, fetchPatients, fetchAppointments]);

  // Doctor Registration (CareSphere HIMS API):
  // Single call: POST /doctor-auth/register creates login account + profile in one request.
  // Backend returns DoctorId and UserId, which are captured and kept distinct.
  const registerDoctor = async (doctorData) => {
    const { profilePictureFile, slotMinutes, ...cleanDoctorData } = doctorData || {};
    const payload = buildDoctorRegistrationPayload(cleanDoctorData);

    let result;
    try {
      result = await doctorProfileService.registerDoctor(payload);
    } catch (error) {
      const parsed = extractDoctorApiError(error, 'Could not register doctor.');
      showToast('Doctor Registration Failed', parsed.message, 'error');
      const err = new Error(parsed.message);
      err.fieldErrors = parsed.fieldErrors;
      err.status = parsed.status;
      throw err;
    }

    const { doctorId, userId } = result;
    let finalRawProfileImageUrl = result.ProfileImageUrl || null;
    let finalProfilePictureUrl = result.profilePictureUrl || '';
    let photoUploaded = false;
    let photoUploadError = null;

    // Upload accepted profile photo separately via PUT /api/v1/doctor-profiles/:key/photo
    if (profilePictureFile instanceof Blob) {
      const uploadKey = doctorId || result.username || payload.username;
      try {
        const photoRes = await doctorProfileService.uploadDoctorPhoto(uploadKey, profilePictureFile);
        photoUploaded = true;
        if (photoRes?.rawProfileImageUrl) {
          finalRawProfileImageUrl = photoRes.rawProfileImageUrl;
        }
        if (photoRes?.profileImageUrl) {
          finalProfilePictureUrl = photoRes.profileImageUrl;
        }
      } catch (photoErr) {
        photoUploadError = extractDoctorPhotoError(photoErr);
      }
    }

    // Automatically generate weekly OPD availability slots via /doctor-availability
    let scheduleSync = null;
    if (doctorId) {
      scheduleSync = await syncDoctorAvailabilityOnRegister({
        doctorId,
        availableDays: payload.availableDays,
        opdStartTime: payload.opdStartTime,
        opdEndTime: payload.opdEndTime,
        slotMinutes: slotMinutes ?? DEFAULT_SLOT_MINUTES,
        consultationFee: payload.consultationFee,
      });
    }

    const resolvedSlotMinutes = scheduleSync?.slotMinutes ?? Number(slotMinutes || DEFAULT_SLOT_MINUTES);

    const nowIso = new Date().toISOString();
    const normalizedNewDoctor = normalizeDoctorRecord({
      ...payload,
      id: doctorId || `doc-${Date.now()}`,
      DoctorId: doctorId,
      doctorId: doctorId,
      UserId: userId,
      userId: userId,
      slotMinutes: resolvedSlotMinutes,
      ProfileImageUrl: finalRawProfileImageUrl || null,
      profilePictureUrl: finalProfilePictureUrl || '',
      profileImageUrl: finalProfilePictureUrl || '',
      avatar: finalProfilePictureUrl || '',
      joinedDate: nowIso.split('T')[0],
      createdAt: nowIso,
      rawCreatedAt: nowIso,
      patientsCountToday: 0,
    });

    setDoctors((prev) => sortDoctorsLatestFirst([normalizedNewDoctor, ...prev]));
    if (Array.isArray(defaultDoctorsRef?.current)) {
      defaultDoctorsRef.current = sortDoctorsLatestFirst([normalizedNewDoctor, ...defaultDoctorsRef.current]);
    }

    try {
      sessionStorage.removeItem('hms_db_doctors_cache_v2');
      window.dispatchEvent(new CustomEvent('hms_doctors_updated', { detail: normalizedNewDoctor }));
    } catch { }

    const hasScheduleIssue =
      (scheduleSync?.errors?.length || 0) > 0 || (scheduleSync?.conflicts?.length || 0) > 0;
    const scheduleDesc =
      scheduleSync && !scheduleSync.skipped
        ? ` Schedule: ${payload.availableDays.join(', ')} (${payload.opdStartTime}–${payload.opdEndTime}, ${resolvedSlotMinutes}-min slots).`
        : '';

    logAudit(
      'Doctor',
      'Doctor Registered at Lunar Hospitals',
      `Registered ${normalizedNewDoctor.name} (${normalizedNewDoctor.doctorCode}) in ${normalizedNewDoctor.specialty} with login '${normalizedNewDoctor.username}' (Doctor ID #${doctorId}, User ID #${userId}).${scheduleDesc} Contact: ${payload.phone}`
    );

    if (photoUploadError) {
      const issueDays = [
        ...(scheduleSync?.conflicts || []).map((c) => c.dayOfWeek),
        ...(scheduleSync?.errors || []).map((e) => e.dayOfWeek),
      ].join(', ');
      showToast(
        'Doctor Registered · Profile Picture Failed',
        `${normalizedNewDoctor.name} was registered (Doctor ID: #${doctorId || 'Generated'}), but the profile picture could not be saved: ${photoUploadError.message}${hasScheduleIssue && issueDays ? ` Also review OPD schedule for: ${issueDays}.` : ''}`,
        'warning'
      );
    } else if (hasScheduleIssue) {
      const issueDays = [
        ...(scheduleSync?.conflicts || []).map((c) => c.dayOfWeek),
        ...(scheduleSync?.errors || []).map((e) => e.dayOfWeek),
      ].join(', ');
      showToast(
        'Doctor Registered · Schedule Attention Needed',
        `${normalizedNewDoctor.name} was registered, but OPD slot generation reported an issue for: ${issueDays}. Review availability in Manage Schedule.`,
        'warning'
      );
    } else {
      showToast(
        'Doctor Registered Successfully',
        `${normalizedNewDoctor.name} registered (Doctor ID: #${doctorId || 'Generated'}, User ID: #${userId || 'Generated'})${photoUploaded ? ' with profile picture' : ''} and ${resolvedSlotMinutes}-min OPD slots.`,
        'success'
      );
    }

    // Refresh live list if backend is reachable
    try {
      await fetchDoctors({ forceRefresh: true });
    } catch { }

    return { ...normalizedNewDoctor, scheduleSync, photoUploaded, photoUploadError };
  };

  // Update Doctor Profile (Super Admin: PUT /doctor-profiles/:key)
  // Sends complete payload without username/password; regenerates OPD slots ONLY if days/timings changed
  const updateDoctor = async (keyOrId, updates) => {
    const {
      profilePictureFile,
      removeProfilePicture,
      slotMinutes,
      scheduleChanged,
      previousSchedule,
      existingAvailability,
      ...cleanUpdates
    } = updates || {};

    const existing = doctors.find(
      (d) =>
        d.id === keyOrId ||
        String(d.id) === String(keyOrId) ||
        d.DoctorId === keyOrId ||
        String(d.DoctorId) === String(keyOrId) ||
        d.doctorId === keyOrId ||
        String(d.doctorId) === String(keyOrId) ||
        d.username === keyOrId
    );
    const key = resolveDoctorKey(existing, keyOrId);
    const payload = buildDoctorUpdatePayload(cleanUpdates, existing);

    const prevSchedule =
      previousSchedule ||
      (existing
        ? {
          availableDays: existing.availableDays,
          opdStartTime: existing.opdStartTime,
          opdEndTime: existing.opdEndTime,
          slotMinutes: existing.slotMinutes ?? null,
        }
        : null);
    const nextSchedule = {
      availableDays: payload.availableDays,
      opdStartTime: payload.opdStartTime,
      opdEndTime: payload.opdEndTime,
      slotMinutes: slotMinutes ?? prevSchedule?.slotMinutes ?? DEFAULT_SLOT_MINUTES,
    };
    const didScheduleChange =
      typeof scheduleChanged === 'boolean'
        ? scheduleChanged
        : prevSchedule
          ? hasDoctorScheduleChanged(prevSchedule, nextSchedule)
          : false;

    try {
      await doctorProfileService.updateDoctorProfileByKey(key, payload);
    } catch (err) {
      const parsed = extractDoctorApiError(err, 'Failed to update doctor profile.');
      showToast('Update Failed', parsed.message, 'error');
      throw parsed;
    }

    // Upload replacement profile picture ONLY when a new image file was selected and accepted
    let photoUploaded = false;
    let photoUploadError = null;
    let uploadedPhotoRes = null;

    if (profilePictureFile instanceof Blob) {
      const photoKey = existing?.DoctorId ?? existing?.doctorId ?? key;
      try {
        uploadedPhotoRes = await doctorProfileService.uploadDoctorPhoto(photoKey, profilePictureFile);
        photoUploaded = true;
      } catch (photoErr) {
        photoUploadError = extractDoctorPhotoError(photoErr);
      }
    }

    // Step 6: Reload fresh doctor profile via GET /doctor-profiles/:key
    let freshNormalizedDoctor = null;
    let getReloadFailed = false;

    try {
      const freshRaw = await doctorProfileService.getDoctorProfileByKey(key);
      if (freshRaw) {
        const freshHasImageField =
          'ProfileImageUrl' in freshRaw ||
          'profileImageUrl' in freshRaw ||
          'ProfilePictureUrl' in freshRaw ||
          'profilePictureUrl' in freshRaw;
        const baseExisting = { ...existing };
        if (freshHasImageField || photoUploaded) {
          delete baseExisting.ProfileImageUrl;
          delete baseExisting.profileImageUrl;
          delete baseExisting.ProfilePictureUrl;
          delete baseExisting.profilePictureUrl;
          delete baseExisting.ProfileImage;
          delete baseExisting.profileImage;
          delete baseExisting.ProfilePicture;
          delete baseExisting.profilePicture;
          delete baseExisting.photoUrl;
          delete baseExisting.avatar;
          delete baseExisting.image;
        }
        freshNormalizedDoctor = normalizeDoctorRecord({
          ...baseExisting,
          ...cleanUpdates,
          ...freshRaw,
          ...(photoUploaded && uploadedPhotoRes?.rawProfileImageUrl
            ? {
              ProfileImageUrl: uploadedPhotoRes.rawProfileImageUrl,
              ...(uploadedPhotoRes?.profileImageUrl ? { profileImageUrl: uploadedPhotoRes.profileImageUrl } : {}),
            }
            : {}),
        });
      }
    } catch (reloadErr) {
      console.warn('[Doctor Update] GET reload after PUT failed:', reloadErr);
      getReloadFailed = true;
    }

    // Regenerate/update future availability slots ONLY if OPD days, timings, or slot duration changed
    const resolvedDoctorId =
      freshNormalizedDoctor?.DoctorId ??
      existing?.DoctorId ??
      existing?.doctorId ??
      key;

    let scheduleSyncResult = { changed: false, skipped: true };
    if (didScheduleChange) {
      scheduleSyncResult = await syncDoctorAvailabilityOnEdit({
        doctorId: resolvedDoctorId,
        previousSchedule: prevSchedule || {},
        nextSchedule,
        scheduleChanged: true,
        existingAvailability,
        consultationFee: payload.consultationFee,
      });
    }

    const finalSlotMinutes =
      scheduleSyncResult?.slotMinutes ??
      nextSchedule.slotMinutes ??
      freshNormalizedDoctor?.slotMinutes ??
      existing?.slotMinutes ??
      null;

    const finalUploadedImageUrl = photoUploaded
      ? uploadedPhotoRes?.profileImageUrl ||
      (uploadedPhotoRes?.rawProfileImageUrl
        ? resolveDoctorProfileImage({ ProfileImageUrl: uploadedPhotoRes.rawProfileImageUrl })
        : '')
      : '';

    const finalDoctor = {
      ...(freshNormalizedDoctor || normalizeDoctorRecord({ ...existing, ...cleanUpdates, ...payload })),
      ...(finalSlotMinutes ? { slotMinutes: finalSlotMinutes } : {}),
      ...(photoUploaded && (uploadedPhotoRes?.rawProfileImageUrl || finalUploadedImageUrl)
        ? { ProfileImageUrl: uploadedPhotoRes?.rawProfileImageUrl || finalUploadedImageUrl }
        : {}),
      ...(photoUploaded && finalUploadedImageUrl
        ? {
          profileImageUrl: finalUploadedImageUrl,
          profilePictureUrl: finalUploadedImageUrl,
          avatar: finalUploadedImageUrl,
        }
        : {}),
    };

    // Step 8: Update frontend state (doctors list, defaultDoctorsRef, doctorToEdit, selectedDoctorForDetail)
    setDoctors((prev) =>
      prev.map((d) => {
        const isMatch =
          d.id === keyOrId ||
          String(d.id) === String(keyOrId) ||
          d.DoctorId === key ||
          String(d.DoctorId) === String(key) ||
          d.doctorId === key ||
          String(d.doctorId) === String(key) ||
          (d.username && d.username === finalDoctor.username);
        return isMatch ? finalDoctor : d;
      })
    );

    if (defaultDoctorsRef?.current && Array.isArray(defaultDoctorsRef.current)) {
      defaultDoctorsRef.current = defaultDoctorsRef.current.map((d) => {
        const isMatch =
          d.id === keyOrId ||
          String(d.id) === String(keyOrId) ||
          d.DoctorId === key ||
          String(d.DoctorId) === String(key) ||
          d.doctorId === key ||
          String(d.doctorId) === String(key) ||
          (d.username && d.username === finalDoctor.username);
        return isMatch ? finalDoctor : d;
      });
      try {
        localStorage.setItem('lunar_doctors_v2', JSON.stringify(defaultDoctorsRef.current));
      } catch { }
    }

    setDoctorToEdit((prev) => {
      if (!prev) return null;
      const isMatch =
        prev.id === keyOrId ||
        String(prev.id) === String(keyOrId) ||
        prev.DoctorId === key ||
        String(prev.DoctorId) === String(key) ||
        prev.doctorId === key ||
        String(prev.doctorId) === String(key) ||
        (prev.username && prev.username === finalDoctor.username);
      return isMatch ? finalDoctor : prev;
    });

    setSelectedDoctorForDetail((prev) => {
      if (!prev) return null;
      const isMatch =
        prev.id === keyOrId ||
        String(prev.id) === String(keyOrId) ||
        prev.DoctorId === key ||
        String(prev.DoctorId) === String(key) ||
        prev.doctorId === key ||
        String(prev.doctorId) === String(key) ||
        (prev.username && prev.username === finalDoctor.username);
      return isMatch ? finalDoctor : prev;
    });

    try {
      sessionStorage.removeItem('hms_db_doctors_cache_v2');
      window.dispatchEvent(new CustomEvent('hms_doctors_updated', { detail: finalDoctor }));
    } catch { }

    const preservedCount = scheduleSyncResult?.preservedBookedDays?.length || 0;
    const conflictCount = scheduleSyncResult?.conflicts?.length || 0;
    const errorCount = scheduleSyncResult?.errors?.length || 0;

    if (photoUploadError) {
      showToast(
        'Doctor Updated · Photo Upload Failed',
        `Doctor profile details were saved, but the new profile picture could not be uploaded: ${photoUploadError.message}`,
        'warning'
      );
    } else if (preservedCount > 0 || conflictCount > 0 || errorCount > 0) {
      const preservedDays = (scheduleSyncResult?.preservedBookedDays || []).map((p) => p.dayOfWeek).join(', ');
      showToast(
        'Doctor Updated · Existing Bookings Preserved',
        preservedDays
          ? `Doctor profile updated${photoUploaded ? ' with new profile picture' : ''}. Existing booked appointments prevented modifying schedule on: ${preservedDays}.`
          : `Doctor profile updated${photoUploaded ? ' with new profile picture' : ''}, with partial OPD schedule sync conflicts. Existing bookings were preserved.`,
        'warning'
      );
    } else if (getReloadFailed) {
      showToast(
        'Doctor Updated',
        `Doctor profile${photoUploaded ? ' and profile picture' : ''} updated, but refreshing details encountered an issue.`,
        'info'
      );
    } else {
      showToast(
        'Doctor Updated',
        didScheduleChange
          ? `Doctor profile${photoUploaded ? ', profile picture,' : ''} and OPD appointment schedule updated cleanly.`
          : photoUploaded
            ? 'Doctor profile and profile picture updated successfully.'
            : 'Doctor profile updated successfully.',
        'success'
      );
    }

    logAudit('Doctor', 'Doctor Roster Updated', `Updated details${photoUploaded ? ', profile photo,' : ''}${didScheduleChange ? ' and OPD schedule' : ''} for ${finalDoctor.name || key}`);

    // Refresh full list in background non-blockingly using active pagination/filter query
    try {
      fetchDoctors({ ...(lastDoctorQueryRef.current || {}), forceRefresh: true });
    } catch { }

    return {
      success: true,
      freshDoctor: finalDoctor,
      getReloadFailed,
      scheduleSync: scheduleSyncResult,
      photoUploaded,
      photoUploadError,
    };
  };

  // Delete Doctor (Super Admin: DELETE /doctor-profiles/:key)
  const deleteDoctor = async (keyOrId) => {
    const existing = doctors.find((d) => d.id === keyOrId || d.DoctorId === keyOrId || d.doctorId === keyOrId);
    const key = existing?.DoctorId || existing?.doctorId || existing?.username || keyOrId;

    try {
      await doctorProfileService.deleteDoctorProfileByKey(key);
      showToast('Doctor Deactivated', `${existing?.name || 'Doctor'} removed from active roster.`, 'warning');
    } catch (err) {
      const parsed = extractDoctorApiError(err, 'Failed to delete doctor.');
      showToast('Deactivation Failed', parsed.message, 'error');
      throw parsed;
    }

    setDoctors((prev) =>
      prev.filter(
        (d) =>
          d.id !== keyOrId &&
          d.DoctorId !== keyOrId &&
          d.doctorId !== keyOrId &&
          d.id !== key &&
          d.DoctorId !== key &&
          d.doctorId !== key &&
          d.username !== key
      )
    );
    logAudit('Doctor', 'Doctor Removed', `Deactivated ${existing?.name || keyOrId} from Lunar Hospitals roster`);
  };

  // Deactivate Doctor without deleting (Super Admin status update: PUT /doctor-profiles/:key)
  // Strictly preserves doctor records and does NOT delete from database
  const deactivateDoctor = async (keyOrId) => {
    const existing = doctors.find(
      (d) =>
        String(d.id) === String(keyOrId) ||
        String(d.DoctorId) === String(keyOrId) ||
        String(d.doctorId) === String(keyOrId) ||
        d.username === keyOrId
    );
    const key = existing?.DoctorId || existing?.doctorId || existing?.username || keyOrId;
    const doctorName = existing?.name || `Dr. #${key}`;

    const merged = { ...existing, dutyStatus: 'Inactive', status: 'Inactive' };

    let opdStartTime = merged.opdStartTime ? convertTo24Hour(merged.opdStartTime) : '';
    let opdEndTime = merged.opdEndTime ? convertTo24Hour(merged.opdEndTime) : '';
    if (!opdStartTime || !opdEndTime) {
      const parsed = parseTimeRangeTo24H(merged.opdTimings);
      opdStartTime = opdStartTime || parsed.opdStartTime;
      opdEndTime = opdEndTime || parsed.opdEndTime;
    }

    const cleanPhone = String(merged.phone || '').replace(/^\+91\s*/, '').trim();

    let fName = merged.firstName;
    let lName = merged.lastName;
    if (!fName && merged.name) {
      const cleanName = merged.name.replace(/^Dr\.?\s*/i, '').trim();
      const parts = cleanName.split(' ');
      fName = parts[0] || 'Doctor';
      lName = parts.slice(1).join(' ') || null;
    }

    const payload = {
      firstName: fName || 'Doctor',
      lastName: lName !== undefined ? lName : null,
      gender: merged.gender || 'Male',
      departmentId: merged.departmentId ?? null,
      specialization: merged.specialization || merged.specialty || 'General Medicine',
      yearsOfExperience: Number(merged.yearsOfExperience ?? merged.experience ?? 0),
      qualificationDegree: merged.qualificationDegree || merged.qualification || 'MBBS',
      phone: cleanPhone,
      email: merged.email || '',
      consultationFee: Number(merged.consultationFee || 0),
      availableDays: Array.isArray(merged.availableDays) ? merged.availableDays : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      opdStartTime: opdStartTime || '09:00',
      opdEndTime: opdEndTime || '14:00',
      opdCabin: merged.opdCabin || merged.roomNumber || 'OPD Suite 201',
      dutyStatus: 'Inactive',
      registrationNumber: merged.registrationNumber || merged.licenseNumber || null,
      // PUT /doctor-profiles/:key requires it; the list sends ISO, the API takes YYYY-MM-DD
      dateOfJoining: String(merged.dateOfJoining || merged.joiningDate || '').slice(0, 10) || null,
    };

    try {
      await doctorProfileService.updateDoctorProfileByKey(key, payload);

      // If doctor has linked user account, also deactivate login
      const linkedUserId = existing?.userId || existing?.UserId;
      if (linkedUserId) {
        try {
          await superAdminUserService.setUserActive(linkedUserId, false);
        } catch {
          // Non-blocking user active sync
        }
      }

      showToast('Doctor Deactivated', `${doctorName} has been deactivated successfully.`, 'success');
      logAudit('Doctor', 'Doctor Deactivated', `Deactivated profile status for ${doctorName}`);

      // Refresh doctor list immediately from backend
      try {
        await fetchDoctors();
      } catch {
        setDoctors((prev) =>
          prev.map((d) => {
            if (
              String(d.id) === String(keyOrId) ||
              String(d.DoctorId) === String(keyOrId) ||
              String(d.doctorId) === String(keyOrId)
            ) {
              return normalizeDoctorRecord({ ...d, ...merged, dutyStatus: 'Inactive', status: 'Inactive' });
            }
            return d;
          })
        );
      }
    } catch (err) {
      const parsed = extractDoctorApiError(err, 'Failed to deactivate doctor.');
      showToast('Deactivation Failed', parsed.message, 'error');
      throw parsed;
    }
  };

  // Pharmacist Registration (CareSphere HIMS API):
  // Single call: POST /pharmacist-auth/register creates login account + profile in one request.
  // Backend returns PharmacistId and UserId, which are captured and kept distinct.
  const registerPharmacist = async (pharmacistData) => {
    const {
      username,
      email,
      password,
      firstName,
      lastName,
      phone,
      shiftStartTime,
      shiftEndTime,
      name,
    } = pharmacistData;

    let fName = firstName;
    let lName = lastName;
    if (!fName && name) {
      const parts = name.trim().split(' ');
      fName = parts[0] || 'Pharmacist';
      lName = parts.slice(1).join(' ') || null;
    }

    const cleanPhone = (phone || '').replace(/^\+91\s*/, '').trim();

    let res;
    try {
      res = await pharmacistService.registerPharmacist({
        firstName: fName,
        lastName: lName,
        phone: cleanPhone,
        email: email.trim(),
        shiftStartTime: shiftStartTime || '09:00',
        shiftEndTime: shiftEndTime || '17:00',
        username: username.trim(),
        password,
      });
    } catch (error) {
      const parsed = extractPharmacistApiError(error, 'Could not register pharmacist.');
      showToast('Pharmacist Registration Failed', parsed.message, 'error');
      const err = new Error(parsed.message);
      err.fieldErrors = parsed.fieldErrors;
      err.status = parsed.status;
      throw err;
    }

    const createdPharmacistId = res.pharmacistId;
    const accountUserId = res.userId;

    const fullName = `${fName} ${lName || ''}`.trim();
    const codeNum = Math.floor(5010 + Math.random() * 500);
    const pharmacistCode = `LH-PHM-${codeNum}`;

    const newPharmacist = {
      PharmacistId: createdPharmacistId,
      pharmacistId: createdPharmacistId,
      id: createdPharmacistId ? String(createdPharmacistId) : `phm-${Date.now()}`,
      UserId: accountUserId,
      userId: accountUserId,
      Username: username.trim(),
      username: username.trim(),
      Email: email.trim(),
      email: email.trim(),
      FirstName: fName,
      firstName: fName,
      LastName: lName,
      lastName: lName,
      name: fullName,
      Phone: cleanPhone,
      phone: cleanPhone,
      ShiftStartTime: shiftStartTime || '09:00',
      shiftStartTime: shiftStartTime || '09:00',
      ShiftEndTime: shiftEndTime || '17:00',
      shiftEndTime: shiftEndTime || '17:00',
      pharmacistCode,
      IsActive: true,
    };

    setPharmacists((prev) => [newPharmacist, ...prev]);

    logAudit(
      'Pharmacist',
      'Pharmacist Registered at Lunar Hospitals',
      `Registered ${fullName} (Pharmacist ID #${createdPharmacistId}, User ID #${accountUserId}) with login '${username.trim()}'. Shift: ${shiftStartTime || '09:00'} - ${shiftEndTime || '17:00'}. Contact: ${cleanPhone}`
    );

    showToast(
      'Pharmacist Registered Successfully',
      `${fullName} registered as Pharmacist #${createdPharmacistId} (User ID #${accountUserId}) with portal login '${username.trim()}'.`,
      'success'
    );

    // Refresh live pharmacists list from backend if reachable
    try {
      await fetchPharmacists({ ...lastPharmacistQueryRef.current, forceRefresh: true });
    } catch { }

    return newPharmacist;
  };

  // Update Pharmacist Profile (SuperAdmin)
  const updatePharmacist = async (pharmacistId, updateData) => {
    try {
      if (updateData.firstName || updateData.phone) {
        await pharmacistService.updatePharmacistByPharmacistId(pharmacistId, {
          firstName: updateData.firstName,
          lastName: updateData.lastName,
          phone: updateData.phone,
          email: updateData.email,
        });
      }

      if (updateData.userId && (updateData.shiftStartTime || updateData.shiftEndTime)) {
        await pharmacistService.updatePharmacistProfileByUserId({
          userId: Number(updateData.userId),
          firstName: updateData.firstName,
          lastName: updateData.lastName,
          phone: updateData.phone,
          shiftStartTime: updateData.shiftStartTime,
          shiftEndTime: updateData.shiftEndTime,
        });
      }

      let freshPharmacist = null;
      try {
        const res = await pharmacistService.getPharmacistById(pharmacistId);
        freshPharmacist = res?.pharmacist || null;
      } catch {
        // Non-blocking detail reload; fall back to merged payload below
      }

      const matchesPharmacist = (p) =>
        p &&
        (String(p.PharmacistId ?? p.pharmacistId ?? p.id) === String(pharmacistId) ||
          (updateData.userId && String(p.UserId ?? p.userId) === String(updateData.userId)));

      const mergePharmacist = (existing = {}) => ({
        ...existing,
        ...(freshPharmacist || {}),
        FirstName: freshPharmacist?.FirstName ?? updateData.firstName ?? existing.FirstName,
        firstName: freshPharmacist?.firstName ?? updateData.firstName ?? existing.firstName,
        LastName: freshPharmacist?.LastName ?? updateData.lastName ?? existing.LastName,
        lastName: freshPharmacist?.lastName ?? updateData.lastName ?? existing.lastName,
        Phone: freshPharmacist?.Phone ?? updateData.phone ?? existing.Phone,
        phone: freshPharmacist?.phone ?? updateData.phone ?? existing.phone,
        Email: freshPharmacist?.Email ?? updateData.email ?? existing.Email,
        email: freshPharmacist?.email ?? updateData.email ?? existing.email,
        ShiftStartTime: freshPharmacist?.ShiftStartTime ?? updateData.shiftStartTime ?? existing.ShiftStartTime,
        shiftStartTime: freshPharmacist?.shiftStartTime ?? updateData.shiftStartTime ?? existing.shiftStartTime,
        ShiftEndTime: freshPharmacist?.ShiftEndTime ?? updateData.shiftEndTime ?? existing.ShiftEndTime,
        shiftEndTime: freshPharmacist?.shiftEndTime ?? updateData.shiftEndTime ?? existing.shiftEndTime,
      });

      setPharmacists((prev) => prev.map((p) => (matchesPharmacist(p) ? mergePharmacist(p) : p)));
      if (Array.isArray(defaultPharmacistsRef.current)) {
        defaultPharmacistsRef.current = defaultPharmacistsRef.current.map((p) =>
          matchesPharmacist(p) ? mergePharmacist(p) : p
        );
      }
      setPharmacistToEdit((prev) => (matchesPharmacist(prev) ? mergePharmacist(prev) : prev));
      setSelectedPharmacistForDetail((prev) => (matchesPharmacist(prev) ? mergePharmacist(prev) : prev));

      const fullName = `${updateData.firstName || ''} ${updateData.lastName || ''}`.trim() || `#${pharmacistId}`;
      logAudit(
        'Pharmacist',
        'Pharmacist Profile Updated',
        `Updated profile and shift details for ${fullName} (Pharmacist ID #${pharmacistId})`
      );
      showToast('Pharmacist Updated', 'Pharmacist details saved successfully.', 'success');

      try {
        await fetchPharmacists(lastPharmacistQueryRef.current);
      } catch { }

      return { success: true, freshPharmacist: freshPharmacist || mergePharmacist() };
    } catch (err) {
      const parsed = extractPharmacistApiError(err, 'Failed to update pharmacist record.');
      showToast('Update Failed', parsed.message, 'error');
      throw parsed;
    }
  };

  // Ward & Bed UI placeholders (ready for future API integration; no API calls or mock data)
  const fetchBedOccupancyData = useCallback(async () => [], []);
  const allocateBed = useCallback(async () => null, []);
  const releaseBed = useCallback(async () => null, []);
  const updateBedStatus = useCallback(async () => null, []);

  // Appointment Actions
  const scheduleAppointment = (aptData) => {
    const aptNum = `LH-APT-${Math.floor(9200 + Math.random() * 800)}`;
    const token = appointments.filter((a) => a.doctorId === aptData.doctorId && a.date === aptData.date).length + 1;
    const newApt = {
      ...aptData,
      id: `apt-${Date.now()}`,
      appointmentNumber: aptNum,
      tokenNumber: token,
    };
    setAppointments((prev) => [newApt, ...prev]);
    logAudit('Clinical', 'OPD Appointment Booked', `Booked Token #${token} (${aptNum}) for ${newApt.patientName} with ${newApt.doctorName}`);
    showToast('Appointment Scheduled', `Token #${token} issued for ${newApt.patientName} with ${newApt.doctorName}.`, 'success');
  };

  const updateAppointmentStatus = (id, status) => {
    setAppointments((prev) =>
      prev.map((apt) => (apt.id === id ? { ...apt, status } : apt))
    );
  };

  // Enhanced Roles & Department Access Actions
  const createRole = (newRole) => {
    setRolesConfig((prev) => [...prev, newRole]);
    logAudit('RBAC', 'Custom Role Created', `Created custom role '${newRole.roleName}' (${newRole.roleKey}) with department access mappings`);
    showToast('Role Created', `Role '${newRole.roleName}' has been configured and is available for user assignment.`, 'success');
  };

  const updateRole = (roleKey, updates) => {
    setRolesConfig((prev) =>
      prev.map((r) => (r.roleKey === roleKey ? { ...r, ...updates } : r))
    );
    logAudit('RBAC', 'Role Definition Updated', `Modified configuration for role '${roleKey}'`);
    showToast('Role Updated', `Configuration updated for ${roleKey}.`, 'info');
  };

  const deleteRole = (roleKey) => {
    const role = rolesConfig.find((r) => r.roleKey === roleKey);
    if (!role) return false;
    if (role.isSystemRole || roleKey === 'superadmin') {
      showToast('Action Denied', 'System core roles cannot be deleted.', 'error');
      return false;
    }
    setRolesConfig((prev) => prev.filter((r) => r.roleKey !== roleKey));
    logAudit('RBAC', 'Role Deleted', `Removed role '${role.roleName}' (${roleKey}) from Lunar Hospitals system`);
    showToast('Role Deleted', `Role ${role.roleName} deleted.`, 'warning');
    return true;
  };

  const updateRolePermission = (roleKey, permissionKey, value) => {
    setRolesConfig((prev) =>
      prev.map((role) => {
        if (role.roleKey === roleKey) {
          return {
            ...role,
            permissions: {
              ...role.permissions,
              [permissionKey]: value,
            },
          };
        }
        return role;
      })
    );
    logAudit('RBAC', 'Permission Policy Modified', `Modified '${permissionKey}' to ${value} for role '${roleKey}'`);
    showToast('Permissions Updated', `Access permission updated for ${roleKey}.`, 'info');
  };

  const updateDepartmentAccess = (roleKey, department, accessLevel) => {
    setRolesConfig((prev) =>
      prev.map((role) => {
        if (role.roleKey === roleKey) {
          return {
            ...role,
            departmentAccess: {
              ...role.departmentAccess,
              [department]: accessLevel,
            },
          };
        }
        return role;
      })
    );
    logAudit('RBAC', 'Department Access Mapped', `Mapped department '${department}' to level '${accessLevel}' for role '${roleKey}'`);
    showToast('Department Access Updated', `${roleKey} mapped to '${accessLevel}' in ${department}.`, 'info');
  };

  const bulkUpdateDepartmentAccess = (roleKey, accessLevel) => {
    setRolesConfig((prev) =>
      prev.map((role) => {
        if (role.roleKey === roleKey) {
          const updatedDepts = {};
          HOSPITAL_DEPARTMENTS.forEach((dept) => {
            updatedDepts[dept] = accessLevel;
          });
          return {
            ...role,
            departmentAccess: updatedDepts,
          };
        }
        return role;
      })
    );
    logAudit('RBAC', 'Bulk Department Access Updated', `Applied '${accessLevel}' across all departments for role '${roleKey}'`);
    showToast('Department Mapping Updated', `All departments set to '${accessLevel}' for ${roleKey}.`, 'info');
  };

  // Hospital Personnel Management
  const assignUserRole = (userId, newRoleKey, assignedDepartments) => {
    setHospitalUsers((prev) =>
      prev.map((u) => {
        if (u.id === userId) {
          return {
            ...u,
            roleKey: newRoleKey,
            assignedDepartments,
          };
        }
        return u;
      })
    );

    const user = hospitalUsers.find((u) => u.id === userId);
    logAudit('RBAC', 'User Role & Department Reassigned', `Reassigned user ${user?.name} (${user?.employeeCode}) to role '${newRoleKey}' with departments: ${assignedDepartments.join(', ')}`);
    showToast('Personnel Mapping Updated', `${user?.name} reassigned to ${newRoleKey} with department scope.`, 'success');
  };

  const addUser = (userData) => {
    const newUser = {
      ...userData,
      id: `user-${Date.now()}`,
    };
    setHospitalUsers((prev) => [...prev, newUser]);
    logAudit('RBAC', 'Hospital Staff Added', `Added ${newUser.name} as ${newUser.roleKey}`);
    showToast('Staff Added', `${newUser.name} added to Lunar Hospitals directory.`, 'success');
  };

  const contextValue = useMemo(
    () => ({
      patients,
      allPatients,
      doctors,
      pharmacists,
      wardBeds,
      loadingBeds,
      bedsError,
      fetchBedOccupancyData,
      appointments,
      setAppointments: updateAppointments,
      rolesConfig,
      hospitalUsers,
      pharmacyItems,
      auditLogs,
      logAudit,
      activePortal,
      setActivePortal,
      activeModule,
      setActiveModule,
      isMobileSidebarOpen,
      setIsMobileSidebarOpen,
      isSidebarCollapsed,
      setIsSidebarCollapsed,
      toggleMobileSidebar,
      closeMobileSidebar,
      toggleSidebarCollapsed,
      searchQuery,
      setSearchQuery,
      isPatientModalOpen,
      setIsPatientModalOpen,
      isDoctorModalOpen,
      setIsDoctorModalOpen,
      isPharmacistModalOpen,
      setIsPharmacistModalOpen,
      loadingPatients,
      patientsError,
      patientPaginationMeta,
      fetchPatients,
      getPatientDetailsByKey,
      loadingDoctors,
      doctorsError,
      doctorPaginationMeta,
      fetchDoctors,
      loadingPharmacists,
      pharmacistsError,
      pharmacistPaginationMeta,
      fetchPharmacists,
      selectedPharmacistForDetail,
      setSelectedPharmacistForDetail,
      updatePharmacist,
      selectedPatientForDetail,
      setSelectedPatientForDetail,
      selectedDoctorForDetail,
      setSelectedDoctorForDetail,
      doctorToEdit,
      setDoctorToEdit,
      patientToEdit,
      setPatientToEdit,
      pharmacistToEdit,
      setPharmacistToEdit,
      toast,
      showToast,
      dismissToast,
      registerPatient,
      updatePatient,
      dischargePatient,
      registerDoctor,
      updateDoctor,
      deleteDoctor,
      deactivateDoctor,
      getDoctorDetailsByKey,
      registerPharmacist,
      allocateBed,
      releaseBed,
      updateBedStatus,
      scheduleAppointment,
      updateAppointmentStatus,
      fetchAppointments,
      createRole,
      updateRole,
      deleteRole,
      updateRolePermission,
      updateDepartmentAccess,
      bulkUpdateDepartmentAccess,
      assignUserRole,
      addUser,
      formatINR,
      resetPatientSearch,
      resetDoctorSearch,
      resetPharmacistSearch,
    }),
    [
      patients,
      allPatients,
      loadingPatients,
      patientsError,
      patientPaginationMeta,
      fetchPatients,
      getPatientDetailsByKey,
      doctors,
      loadingDoctors,
      doctorsError,
      doctorPaginationMeta,
      fetchDoctors,
      pharmacists,
      loadingPharmacists,
      pharmacistsError,
      pharmacistPaginationMeta,
      fetchPharmacists,
      selectedPharmacistForDetail,
      updatePharmacist,
      wardBeds,
      loadingBeds,
      bedsError,
      fetchBedOccupancyData,
      appointments,
      updateAppointments,
      rolesConfig,
      hospitalUsers,
      pharmacyItems,
      auditLogs,
      logAudit,
      activePortal,
      activeModule,
      isMobileSidebarOpen,
      isSidebarCollapsed,
      toggleMobileSidebar,
      closeMobileSidebar,
      toggleSidebarCollapsed,
      searchQuery,
      isPatientModalOpen,
      isDoctorModalOpen,
      isPharmacistModalOpen,
      selectedPatientForDetail,
      selectedDoctorForDetail,
      doctorToEdit,
      setDoctorToEdit,
      patientToEdit,
      setPatientToEdit,
      pharmacistToEdit,
      setPharmacistToEdit,
      toast,
      showToast,
      dismissToast,
      registerPatient,
      updatePatient,
      dischargePatient,
      registerDoctor,
      updateDoctor,
      deleteDoctor,
      deactivateDoctor,
      getDoctorDetailsByKey,
      registerPharmacist,
      allocateBed,
      releaseBed,
      updateBedStatus,
      scheduleAppointment,
      updateAppointmentStatus,
      fetchAppointments,
      createRole,
      updateRole,
      deleteRole,
      updateRolePermission,
      updateDepartmentAccess,
      bulkUpdateDepartmentAccess,
      assignUserRole,
      addUser,
      formatINR,
      resetPatientSearch,
      resetDoctorSearch,
      resetPharmacistSearch,
    ]
  );

  return (
    <HMSContext.Provider value={contextValue}>
      {children}
    </HMSContext.Provider>
  );
};

export const useHMS = () => {
  const context = useContext(HMSContext);
  if (!context) {
    throw new Error('useHMS must be used within an HMSProvider');
  }
  return context;
};
