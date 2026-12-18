import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { patientService, formatAppointmentDateTime, normalizeDoctor, normalizePrescription } from '../services/patientService';
import { resolveDoctorImageUrl, resolveImageUrl } from '../../../utils/imageUrl.js';
import { formatPersonName, formatDoctorDisplayName } from '../../../utils/format.jsx';
import { findPatientEmergencyContact, savePatientEmergencyContact } from '../../../utils/patientEmergencyCache.js';
import {
  resolveAppointmentFee,
  saveAppointmentFeeRecord,
  matchDoctorForAppointment,
  cleanDoctorName
} from '../../../utils/appointmentFeeLedger.js';
import axiosInstance, { clearInFlightRequests } from '../../../axios/axios.js';
import { clearAuthSession } from '../../../utils/authSession.js';

const LEGACY_SHARED_STORAGE_KEYS = [
  'care_local_booked_appointments',
  'care_paid_invoices',
  'care_patient_notifications',
  'care_patient_read_reminders',
];

const clearLegacySharedPatientStorage = () => {
  if (typeof window === 'undefined') return;
  try {
    LEGACY_SHARED_STORAGE_KEYS.forEach((key) => localStorage.removeItem(key));
  } catch { }
};

const getActivePatientScope = () => {
  if (typeof window === 'undefined') return 'anon';
  try {
    const rawUser = sessionStorage.getItem('authUser');
    if (!rawUser) return 'anon';
    const user = JSON.parse(rawUser);
    const id = user?.UserId ?? user?.userId ?? user?.id ?? user?.Username ?? user?.username ?? user?.Email ?? user?.email;
    return id ? String(id).trim().toLowerCase() : 'anon';
  } catch {
    return 'anon';
  }
};

const getScopedKey = (baseKey, scope = getActivePatientScope()) => `${baseKey}_${scope || 'anon'}`;

const DEFAULT_WELCOME_NOTIFICATIONS = [
  {
    id: 'notif-welcome',
    title: 'Welcome to Lunar Health',
    message: 'Your dynamic patient portal is active. You can manage your profile, schedule appointments, and upload clinical records.',
    time: 'Just now',
    read: false,
    type: 'appointment'
  }
];

const readScopedStorage = (baseKey, fallbackValue, scope = getActivePatientScope()) => {
  if (typeof window === 'undefined' || scope === 'anon') return fallbackValue;
  try {
    const raw = localStorage.getItem(getScopedKey(baseKey, scope));
    return raw ? JSON.parse(raw) : fallbackValue;
  } catch {
    return fallbackValue;
  }
};

const PatientContext = createContext();

const initialDoctors = [
  {
    id: 29,
    DoctorId: 29,
    doctorId: 29,
    name: 'Dr. Prince A',
    DoctorName: 'Prince A',
    specialty: 'Oncology',
    DepartmentName: 'Oncology',
    title: 'Senior Interventional Oncologist',
    qualification: 'MBBS, MD (Oncology)',
    experience: '12 years',
    rating: 4.9,
    reviews: 142,
    consultationFee: 1000,
    fee: '₹1000',
    availableDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    timeSlots: ['10:00 AM', '10:15 AM', '11:00 AM', '02:00 PM', '04:30 PM'],
    avatar: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=400&q=80',
    location: 'Building A - Room 304'
  },
  {
    id: 2,
    DoctorId: 2,
    doctorId: 2,
    name: 'Dr. John Smith',
    DoctorName: 'John Smith',
    specialty: 'Cardiology',
    DepartmentName: 'Cardiology',
    title: 'Chief Cardiac Consultant',
    qualification: 'MBBS, DM (Cardiology)',
    experience: '15 years',
    rating: 4.95,
    reviews: 210,
    consultationFee: 500,
    fee: '₹500',
    availableDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    timeSlots: ['09:00 AM', '10:00 AM', '02:00 PM', '04:00 PM'],
    avatar: 'https://images.unsplash.com/photo-1537368910025-700350fe46c7?auto=format&fit=crop&w=400&q=80',
    location: 'Building A - Room 201'
  },
  {
    id: 28,
    DoctorId: 28,
    doctorId: 28,
    name: 'Dr. Sowmya Sree',
    DoctorName: 'Sowmya Sree',
    specialty: 'ENT',
    DepartmentName: 'ENT',
    title: 'Senior ENT Specialist',
    qualification: 'MBBS, MS (ENT)',
    experience: '10 years',
    rating: 4.88,
    reviews: 168,
    consultationFee: 500,
    fee: '₹500',
    availableDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    timeSlots: ['09:00 AM', '10:15 AM', '11:30 AM', '01:00 PM'],
    avatar: 'https://images.unsplash.com/photo-1594824813566-8185b378f7d5?auto=format&fit=crop&w=400&q=80',
    location: 'Building C - Room 108'
  },
  {
    id: 23,
    DoctorId: 23,
    doctorId: 23,
    name: 'Dr. sowmya',
    DoctorName: 'sowmya',
    specialty: 'Orthopedics',
    DepartmentName: 'Orthopedics',
    title: 'Senior Orthopedic Surgeon',
    qualification: 'MBBS, MS (Ortho)',
    experience: '9 years',
    rating: 4.9,
    reviews: 175,
    consultationFee: 700,
    fee: '₹700',
    availableDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    timeSlots: ['10:00 AM', '11:15 AM', '02:30 PM', '04:30 PM'],
    avatar: 'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=400&q=80',
    location: 'Building B - Room 102'
  },
  {
    id: 42,
    DoctorId: 42,
    doctorId: 42,
    name: 'Dr. Tharun Tharun 22',
    DoctorName: 'Tharun Tharun 22',
    specialty: 'Pediatrics',
    DepartmentName: 'Pediatrics',
    title: 'Lead Consultant Pediatrician',
    qualification: 'MBBS, MD (Pediatrics)',
    experience: '18 years',
    rating: 4.92,
    reviews: 310,
    consultationFee: 1000,
    fee: '₹1000',
    availableDays: ['Mon'],
    timeSlots: ['09:00 AM', '10:30 AM', '11:45 AM', '12:30 PM'],
    avatar: 'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=400&q=80',
    location: 'Building A - Room 205'
  }
];

const fallbackPatientProfile = {
  id: '',
  patientId: '',
  patientMRN: '',
  userId: '',
  fullName: '',
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  dob: '',
  dateOfBirth: '',
  gender: '',
  bloodGroup: '',
  height: '',
  weight: '',
  address: '',
  relativeName: '',
  relativeRelationship: '',
  relativePhone: '',
  emergencyContact: {
    name: '',
    relation: '',
    phone: '',
  },
  allergies: [],
  allergiesRaw: '',
  chronicConditions: [],
  pastSurgeries: [],
  insurance: null
};

export const normalizeProfile = (raw) => {
  if (!raw) return null;
  const firstName = raw.FirstName || raw.firstName ? formatPersonName(raw.FirstName || raw.firstName) : '';
  const lastName = raw.LastName || raw.lastName ? formatPersonName(raw.LastName || raw.lastName) : '';
  const rawFullName = raw.FullName || raw.fullName || (firstName ? `${firstName} ${lastName}`.trim() : (raw.Username || raw.username || ''));
  const fullName = rawFullName ? formatPersonName(rawFullName) : 'Patient';
  const allergiesRaw = raw.Allergies ?? raw.allergies;
  const allergiesList = Array.isArray(allergiesRaw)
    ? allergiesRaw
    : (allergiesRaw && allergiesRaw !== 'None' ? allergiesRaw.split(',').map(s => s.trim()).filter(Boolean) : []);

  const rawRelativeName =
    raw.RelativeName ??
    raw.relativeName ??
    raw.relative_name ??
    raw.relative?.name ??
    raw.relative?.fullName ??
    raw.Relative?.Name ??
    raw.Relative?.FullName ??
    raw.EmergencyContactName ??
    raw.emergencyContactName ??
    raw.emergency_contact_name ??
    raw.emergencyContact?.name ??
    raw.EmergencyContact?.Name ??
    raw.emergencyName ??
    '';

  const rawRelativeRelationship =
    raw.RelativeRelationship ??
    raw.relativeRelationship ??
    raw.relative_relationship ??
    raw.RelativeRelation ??
    raw.relativeRelation ??
    raw.relative_relation ??
    raw.Relationship ??
    raw.relationship ??
    raw.relative?.relationship ??
    raw.relative?.relation ??
    raw.Relative?.Relationship ??
    raw.Relative?.Relation ??
    raw.EmergencyContactRelationship ??
    raw.emergencyContactRelationship ??
    raw.emergency_contact_relationship ??
    raw.EmergencyContactRelation ??
    raw.emergencyContactRelation ??
    raw.emergencyContact?.relationship ??
    raw.emergencyContact?.relation ??
    raw.EmergencyContact?.Relationship ??
    raw.EmergencyContact?.Relation ??
    raw.emergencyRelation ??
    '';

  const rawRelativePhone =
    raw.RelativePhone ??
    raw.relativePhone ??
    raw.relative_phone ??
    raw.relative?.phone ??
    raw.Relative?.Phone ??
    raw.EmergencyContactPhone ??
    raw.emergencyContactPhone ??
    raw.emergency_contact_phone ??
    raw.emergencyContact?.phone ??
    raw.EmergencyContact?.Phone ??
    raw.emergencyPhone ??
    '';

  let relativeName = rawRelativeName ? formatPersonName(String(rawRelativeName).trim()) : '';
  let relativeRelationship = rawRelativeRelationship ? String(rawRelativeRelationship).trim() : '';
  let relativePhone = rawRelativePhone ? String(rawRelativePhone).trim() : '';

  // If the profile API omitted any emergency contact field, hydrate from registration cache
  if (!relativeName || !relativeRelationship || !relativePhone) {
    const cachedEmergency = findPatientEmergencyContact({
      userId: raw.UserId || raw.userId || '',
      patientId: raw.PatientId || raw.patientId || '',
      patientMRN: raw.PatientMRN || raw.patientMRN || raw.mrn || '',
      username: raw.Username || raw.username || '',
      email: raw.Email || raw.email || '',
      phone: raw.Phone || raw.phone || '',
      fullName: fullName || rawFullName || '',
      firstName,
      lastName,
    });
    if (cachedEmergency) {
      if (!relativeName && cachedEmergency.relativeName) {
        relativeName = formatPersonName(cachedEmergency.relativeName);
      }
      if (!relativeRelationship && cachedEmergency.relativeRelationship) {
        relativeRelationship = cachedEmergency.relativeRelationship;
      }
      if (!relativePhone && cachedEmergency.relativePhone) {
        relativePhone = cachedEmergency.relativePhone;
      }
    }
  }

  return {
    ...raw,
    id: raw.PatientMRN || raw.patientMRN || (raw.PatientId ? `PAT-${raw.PatientId}` : 'PAT-PENDING'),
    patientId: raw.PatientId || raw.patientId || '',
    patientMRN: raw.PatientMRN || raw.patientMRN || '',
    userId: raw.UserId || raw.userId || '',
    username: raw.Username || raw.username || '',
    firstName: firstName || (fullName ? fullName.split(' ')[0] : 'Patient'),
    lastName: lastName || (fullName ? fullName.split(' ').slice(1).join(' ') : ''),
    fullName: fullName || 'Patient',
    email: raw.Email || raw.email || '',
    phone: raw.Phone || raw.phone || '',
    dob: raw.DateOfBirth ? raw.DateOfBirth.split('T')[0] : (raw.dob || raw.dateOfBirth || ''),
    dateOfBirth: raw.DateOfBirth ? raw.DateOfBirth.split('T')[0] : (raw.dateOfBirth || raw.dob || ''),
    gender: raw.Gender || raw.gender || 'Male',
    bloodGroup: raw.BloodGroup || raw.bloodGroup || '',
    address: raw.Address || raw.address || '',
    height: raw.Height !== undefined && raw.Height !== null ? `${raw.Height}` : (raw.height ? `${raw.height}` : ''),
    weight: raw.Weight !== undefined && raw.Weight !== null ? `${raw.Weight}` : (raw.weight ? `${raw.weight}` : ''),
    allergies: allergiesList,
    allergiesRaw: typeof allergiesRaw === 'string' ? allergiesRaw : (allergiesList.length > 0 ? allergiesList.join(', ') : ''),
    relativeName,
    relativeRelationship,
    relativePhone,
    relative: {
      name: relativeName,
      relationship: relativeRelationship,
      phone: relativePhone
    },
    emergencyContact: {
      name: relativeName,
      relation: relativeRelationship,
      relationship: relativeRelationship,
      phone: relativePhone
    },
    chronicConditions: raw.chronicConditions || [],
    pastSurgeries: raw.pastSurgeries || [],
    insurance: raw.insurance || null
  };
};

export const normalizeAppointment = (raw, doctorsList = []) => {
  const dt = formatAppointmentDateTime(raw.AppointmentDateTime || raw.appointmentDateTime);
  const id = raw.AppointmentId || raw.id || raw.appointmentId;
  const rawStatus = raw.Status || raw.status || 'Scheduled';
  const rawDoctorName = raw.DoctorName || raw.doctorName || 'Doctor';
  const doctorName = formatDoctorDisplayName(rawDoctorName);
  const doctorSpecialty = raw.DepartmentName || raw.departmentName || raw.Specialization || raw.specialty || raw.doctorSpecialty || 'General Medicine';

  // Dynamic fee resolution using Appointment Fee Ledger and Doctor matching
  const resolved = resolveAppointmentFee(raw, doctorsList);
  const cleanFeeNum = resolved.consultationFee;
  const feeDisplay = resolved.fee;
  const resolvedDoctorId = resolved.doctorId || raw.DoctorId || raw.doctorId;

  // Accurate location and avatar mapping with matched doctor fallback
  const location = raw.OpdCabin || raw.opdCabin || raw.Location || raw.location || resolved.matchedDoctor?.opdCabin || resolved.matchedDoctor?.location || raw.doctor?.opdCabin || 'OPD Suite 201';
  const defaultAvatar = 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=400&q=80';
  const resolvedApiDoctorImage = resolveDoctorImageUrl(raw) || resolveDoctorImageUrl(raw.doctor);
  const rawFallbackAvatar = resolveImageUrl(raw.DoctorAvatar || raw.doctorAvatar, { fallback: '' });
  const doctorAvatar =
    resolvedApiDoctorImage || rawFallbackAvatar || resolved.matchedDoctor?.avatar || defaultAvatar;

  // BUG_054: If appointment date has strictly passed (before today) and status is still scheduled, normalize to Completed
  // NOTE: Today's appointments (aptRawDate === todayStr) remain active/today so they show in Upcoming Consultations.
  let status = rawStatus;
  const appointmentIso = raw.AppointmentDateTime || raw.appointmentDateTime;
  if (appointmentIso && (rawStatus.toLowerCase() === 'scheduled' || rawStatus.toLowerCase() === 'rescheduled' || rawStatus.toLowerCase() === 'upcoming' || rawStatus.toLowerCase() === 'booked')) {
    const aptRawDate = dt.date || String(appointmentIso).slice(0, 10);
    const todayStr = getLocalDateStr(0);
    if (aptRawDate && aptRawDate < todayStr) {
      status = 'Completed';
    }
  }

  return {
    ...raw,
    id: typeof id === 'number' ? `APT-${id}` : id,
    rawId: raw.AppointmentId || raw.appointmentId || id,
    appointmentId: raw.AppointmentId || raw.appointmentId || id,
    doctorId: resolvedDoctorId,
    departmentId: raw.DepartmentId || raw.departmentId || resolved.matchedDoctor?.DepartmentId || resolved.matchedDoctor?.departmentId,
    departmentName: doctorSpecialty,
    DepartmentName: doctorSpecialty,
    doctorName,
    doctorSpecialty,
    specialization: doctorSpecialty,
    doctorAvatar,
    date: dt.date || raw.date || '',
    time: dt.time || raw.time || '',
    time24: dt.time24 || raw.time24 || '',
    appointmentDateTime: raw.AppointmentDateTime || raw.appointmentDateTime || (raw.date && raw.time ? `${raw.date}T${raw.time24 || raw.time}` : ''),
    displayDateTime: dt.display || (raw.date && raw.time ? `${raw.date} ${raw.time}` : ''),
    status,
    reason: raw.Reason || raw.reason || 'Consultation',
    patientPhone: raw.PatientPhone || raw.patientPhone || '',
    mode: raw.mode || 'In-Person',
    location,
    consultationFee: cleanFeeNum,
    ConsultationFee: cleanFeeNum,
    fee: feeDisplay,
    paymentStatus: raw.paymentStatus || 'Pending'
  };
};

export const normalizeDocument = (raw) => {
  if (!raw) return null;
  const id = raw.DocumentId ?? raw.documentId ?? raw.id;
  const uploadedAtRaw = raw.UploadedAt ?? raw.uploadedAt ?? raw.createdAt ?? raw.CreatedAt;
  const uploadedAtFormatted = uploadedAtRaw ? formatAppointmentDateTime(uploadedAtRaw).display : '';

  return {
    ...raw,
    id: typeof id === 'number' ? `DOC-${id}` : (id || `DOC-${Date.now()}`),
    documentId: id,
    documentName: raw.DocumentName || raw.documentName || raw.FileName || raw.fileName || 'Medical Document',
    fileName: raw.FileName || raw.fileName || '',
    fileType: raw.FileType || raw.fileType || raw.mimeType || '',
    documentType: raw.DocumentType || raw.documentType || 'Report',
    documentSource: raw.DocumentSource || raw.documentSource || 'Present',
    uploadedAt: uploadedAtFormatted,
    uploadedAtRaw: uploadedAtRaw,
    doctorName: raw.DoctorName || raw.doctorName || raw.doctor?.name || '',
    department: raw.DepartmentName || raw.departmentName || '',
    notes: raw.Notes || raw.notes || raw.ClinicalNotes || raw.clinicalNotes || raw.Description || raw.description || '',
    status: raw.Status || raw.status || '',
    results: Array.isArray(raw.Results || raw.results) ? (raw.Results || raw.results) : null
  };
};

const getLocalDateStr = (offsetDays = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const addDaysToDateStr = (dateStr, offsetDays = 1) => {
  const match = String(dateStr || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return getLocalDateStr(offsetDays);
  const d = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + offsetDays);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const extractAppointmentDateStr = (apt) => {
  const rawDate = apt?.date || apt?.appointmentDateTime || apt?.AppointmentDateTime || '';
  const match = String(rawDate).trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : '';
};

const INACTIVE_APPOINTMENT_STATUSES = new Set([
  'cancelled',
  'canceled',
  'completed',
  'noshow',
  'no-show',
  'no show',
  'missed',
  'rejected',
]);

const isReminderEligibleAppointment = (apt) => {
  if (!apt) return false;
  const status = String(apt.status || apt.Status || 'scheduled').trim().toLowerCase();
  return !INACTIVE_APPOINTMENT_STATUSES.has(status);
};

export const getDefaultPatientAppointments = (doctorsList = initialDoctors) => {
  const todayStr = getLocalDateStr(0);
  const findDoc = (id, fallbackName, fallbackSpecialty, fallbackFee = 500) => {
    const d = (doctorsList || []).find((doc) => Number(doc.id || doc.DoctorId || doc.doctorId) === Number(id));
    const cleanFee = typeof d?.consultationFee === 'number' && d.consultationFee > 0
      ? d.consultationFee
      : (parseFloat(String(d?.fee || '').replace(/[^0-9.]/g, '')) || fallbackFee);
    return {
      doctorId: id,
      doctorName: d?.name || fallbackName,
      doctorSpecialty: d?.DepartmentName || d?.departmentName || d?.specialty || fallbackSpecialty,
      doctorAvatar: d?.avatar || 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=400&q=80',
      location: d?.location || d?.opdCabin || 'OPD Suite 201',
      fee: d?.fee || `₹${cleanFee}`,
      consultationFee: cleanFee
    };
  };

  const doc1 = findDoc(29, 'Dr. Prince A', 'Oncology', 1000);
  const doc2 = findDoc(28, 'Dr. Sowmya Sree', 'ENT', 500);
  const doc3 = findDoc(23, 'Dr. sowmya', 'Orthopedics', 700);
  const doc4 = findDoc(42, 'Dr. Tharun Tharun 22', 'Pediatrics', 1000);
  const docJohn = findDoc(2, 'Dr. John Smith', 'Cardiology', 500);

  return [
    {
      id: 'APT-101',
      rawId: 101,
      appointmentId: 101,
      doctorId: doc1.doctorId,
      doctorName: doc1.doctorName,
      doctorSpecialty: doc1.doctorSpecialty,
      specialization: doc1.doctorSpecialty,
      departmentName: doc1.doctorSpecialty,
      DepartmentName: doc1.doctorSpecialty,
      doctorAvatar: doc1.doctorAvatar,
      location: doc1.location,
      fee: doc1.fee,
      consultationFee: doc1.consultationFee,
      ConsultationFee: doc1.consultationFee,
      date: todayStr,
      time: '11:00 AM',
      time24: '11:00',
      appointmentDateTime: `${todayStr}T11:00`,
      displayDateTime: `${todayStr} 11:00 AM`,
      status: 'Scheduled',
      mode: 'In-Person',
      reason: 'Comprehensive Oncology Consultation & Biopsy Review',
      paymentStatus: 'Pending'
    },
    {
      id: 'APT-102',
      rawId: 102,
      appointmentId: 102,
      doctorId: doc2.doctorId,
      doctorName: doc2.doctorName,
      doctorSpecialty: doc2.doctorSpecialty,
      specialization: doc2.doctorSpecialty,
      departmentName: doc2.doctorSpecialty,
      DepartmentName: doc2.doctorSpecialty,
      doctorAvatar: doc2.doctorAvatar,
      location: doc2.location,
      fee: doc2.fee,
      consultationFee: doc2.consultationFee,
      ConsultationFee: doc2.consultationFee,
      date: addDaysToDateStr(todayStr, 3),
      time: '10:15 AM',
      time24: '10:15',
      appointmentDateTime: `${addDaysToDateStr(todayStr, 3)}T10:15`,
      displayDateTime: `${addDaysToDateStr(todayStr, 3)} 10:15 AM`,
      status: 'Scheduled',
      mode: 'In-Person',
      reason: 'Chronic Sinusitis & Nasal Endoscopy Consultation',
      paymentStatus: 'Pending'
    },
    {
      id: 'APT-103',
      rawId: 103,
      appointmentId: 103,
      doctorId: doc3.doctorId,
      doctorName: doc3.doctorName,
      doctorSpecialty: doc3.doctorSpecialty,
      specialization: doc3.doctorSpecialty,
      departmentName: doc3.doctorSpecialty,
      DepartmentName: doc3.doctorSpecialty,
      doctorAvatar: doc3.doctorAvatar,
      location: doc3.location,
      fee: doc3.fee,
      consultationFee: doc3.consultationFee,
      ConsultationFee: doc3.consultationFee,
      date: addDaysToDateStr(todayStr, 5),
      time: '02:30 PM',
      time24: '14:30',
      appointmentDateTime: `${addDaysToDateStr(todayStr, 5)}T14:30`,
      displayDateTime: `${addDaysToDateStr(todayStr, 5)} 02:30 PM`,
      status: 'Rescheduled',
      mode: 'In-Person',
      reason: 'Knee Joint Pain & Ligament Rehabilitation (Rescheduled)',
      paymentStatus: 'Pending'
    },
    {
      id: 'APT-104',
      rawId: 104,
      appointmentId: 104,
      doctorId: doc4.doctorId,
      doctorName: doc4.doctorName,
      doctorSpecialty: doc4.doctorSpecialty,
      specialization: doc4.doctorSpecialty,
      departmentName: doc4.doctorSpecialty,
      DepartmentName: doc4.doctorSpecialty,
      doctorAvatar: doc4.doctorAvatar,
      location: doc4.location,
      fee: doc4.fee,
      consultationFee: doc4.consultationFee,
      ConsultationFee: doc4.consultationFee,
      date: addDaysToDateStr(todayStr, -2),
      time: '04:00 PM',
      time24: '16:00',
      appointmentDateTime: `${addDaysToDateStr(todayStr, -2)}T16:00`,
      displayDateTime: `${addDaysToDateStr(todayStr, -2)} 04:00 PM`,
      status: 'Cancelled',
      mode: 'In-Person',
      reason: 'Routine Pediatric Health Assessment (Cancelled by patient)',
      paymentStatus: 'Cancelled'
    },
    {
      id: 'APT-5',
      rawId: 5,
      appointmentId: 5,
      doctorId: docJohn.doctorId,
      doctorName: docJohn.doctorName,
      doctorSpecialty: 'Cardiology',
      specialization: 'Cardiology',
      departmentName: 'Cardiology',
      DepartmentName: 'Cardiology',
      doctorAvatar: docJohn.doctorAvatar,
      location: 'OPD Suite 201',
      fee: '₹500',
      consultationFee: 500,
      ConsultationFee: 500,
      date: '2026-10-18',
      time: '11:00 AM',
      time24: '11:00',
      appointmentDateTime: '2026-10-18T11:00',
      displayDateTime: '2026-10-18 11:00 AM',
      status: 'Completed',
      mode: 'In-Person',
      reason: 'nerve weekness',
      paymentStatus: 'Paid',
      summaryNotes: 'Patient advised rest, regular blood pressure monitoring, and low sodium diet.'
    },
    {
      id: 'APT-20',
      rawId: 20,
      appointmentId: 20,
      doctorId: docJohn.doctorId,
      doctorName: docJohn.doctorName,
      doctorSpecialty: 'Cardiology',
      specialization: 'Cardiology',
      departmentName: 'Cardiology',
      DepartmentName: 'Cardiology',
      doctorAvatar: docJohn.doctorAvatar,
      location: 'OPD Suite 201',
      fee: '₹500',
      consultationFee: 500,
      ConsultationFee: 500,
      date: '2026-10-30',
      time: '10:00 AM',
      time24: '10:00',
      appointmentDateTime: '2026-10-30T10:00',
      displayDateTime: '2026-10-30 10:00 AM',
      status: 'Completed',
      mode: 'In-Person',
      reason: 'Follow-up Cardiology Evaluation',
      paymentStatus: 'Paid',
      summaryNotes: 'Cardiovascular vitals stabilized. Maintain current medication dosage.'
    }
  ];
};

export const PatientProvider = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return typeof window !== 'undefined' && Boolean(sessionStorage.getItem('authToken'));
  });

  const [hasProfile, setHasProfile] = useState(null); // null = unknown, true = exists, false = missing
  const [activeTab, setActiveTab] = useState('dashboard');
  const [patient, setPatient] = useState(() => {
    try {
      const rawAuthUser = sessionStorage.getItem('authUser');
      const authUser = rawAuthUser ? JSON.parse(rawAuthUser) : null;
      const stored = sessionStorage.getItem('patient_profile');

      if (stored) {
        const parsedStored = JSON.parse(stored);
        if (authUser) {
          const authUid = String(authUser.UserId || authUser.userId || authUser.id || '').trim();
          const storedUid = String(parsedStored.userId || parsedStored.UserId || '').trim();
          const authEmail = String(authUser.Email || authUser.email || '').trim().toLowerCase();
          const storedEmail = String(parsedStored.email || parsedStored.Email || '').trim().toLowerCase();
          const uidMismatch = authUid && storedUid && authUid !== storedUid;
          const emailMismatch = authEmail && storedEmail && authEmail !== storedEmail;
          if (!uidMismatch && !emailMismatch) {
            return normalizeProfile(parsedStored);
          }
          sessionStorage.removeItem('patient_profile');
        } else {
          return normalizeProfile(parsedStored);
        }
      }

      if (authUser) {
        const name = authUser.FullName || authUser.fullName || authUser.name || authUser.Username || authUser.username || '';
        const cachedEmergency = findPatientEmergencyContact(authUser);
        if (name || cachedEmergency) {
          const relName = cachedEmergency?.relativeName || '';
          const relRelation = cachedEmergency?.relativeRelationship || '';
          const relPhone = cachedEmergency?.relativePhone || '';
          return {
            ...fallbackPatientProfile,
            fullName: name,
            firstName: name ? name.split(' ')[0] : '',
            email: authUser.Email || authUser.email || '',
            userId: authUser.UserId || authUser.userId || authUser.id || '',
            username: authUser.Username || authUser.username || '',
            relativeName: relName,
            relativeRelationship: relRelation,
            relativePhone: relPhone,
            relative: { name: relName, relationship: relRelation, phone: relPhone },
            emergencyContact: { name: relName, relation: relRelation, relationship: relRelation, phone: relPhone },
          };
        }
      }
    } catch { }
    return fallbackPatientProfile;
  });
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [doctors, setDoctors] = useState(initialDoctors);
  const [departments, setDepartments] = useState([]);
  const [isLoadingDepartments, setIsLoadingDepartments] = useState(false);
  const [isLoadingDoctors, setIsLoadingDoctors] = useState(false);
  const [doctorsMeta, setDoctorsMeta] = useState({ total: initialDoctors.length, page: 1, pageSize: 10, totalPages: 1 });
  const [appointments, setAppointments] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [prescriptionsMeta, setPrescriptionsMeta] = useState({
    total: 0,
    page: 1,
    pageSize: 10,
    totalPages: 1,
    summary: { Total: 0, Active: 0, RefillDue: 0, TodayCount: 0, TotalMeds: 0 }
  });
  const [selectedDoctorForBooking, setSelectedDoctorForBooking] = useState(null);

  const [paidInvoiceIds, setPaidInvoiceIds] = useState(() => readScopedStorage('care_paid_invoices', {}));

  const [todayDateKey, setTodayDateKey] = useState(() => getLocalDateStr(0));

  useEffect(() => {
    const interval = setInterval(() => {
      const nextKey = getLocalDateStr(0);
      setTodayDateKey((prev) => (prev === nextKey ? prev : nextKey));
    }, 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  const [readReminderIds, setReadReminderIds] = useState(() => readScopedStorage('care_patient_read_reminders', {}));

  const [notifications, setNotifications] = useState(() =>
    readScopedStorage('care_patient_notifications', DEFAULT_WELCOME_NOTIFICATIONS)
  );

  // Dynamically generate appointment reminders for today's and tomorrow's active appointments
  const appointmentReminders = useMemo(() => {
    const todayStr = todayDateKey;
    const tomorrowStr = addDaysToDateStr(todayStr, 1);

    const matching = (appointments || [])
      .filter((apt) => {
        if (!isReminderEligibleAppointment(apt)) return false;
        const aptDate = extractAppointmentDateStr(apt);
        return aptDate === todayStr || aptDate === tomorrowStr;
      })
      .sort((a, b) => {
        const dateA = extractAppointmentDateStr(a);
        const dateB = extractAppointmentDateStr(b);
        if (dateA !== dateB) return dateA.localeCompare(dateB);
        const timeA = String(a.time24 || a.time || '');
        const timeB = String(b.time24 || b.time || '');
        return timeA.localeCompare(timeB);
      });

    return matching.map((apt) => {
      const aptDate = extractAppointmentDateStr(apt);
      const isToday = aptDate === todayStr;
      const dayTag = isToday ? 'today' : 'tomorrow';
      const aptKey = apt.rawId || apt.appointmentId || apt.id || `${aptDate}-${apt.time24 || apt.time}`;
      const timeKey = apt.time24 || apt.time || 'slot';
      const reminderId = `reminder-${aptKey}-${aptDate}-${timeKey}-${dayTag}`;
      const timeLabel = apt.time || apt.time24 || 'Scheduled time';
      const doctorLabel = apt.doctorName || 'your doctor';
      const deptLabel = apt.doctorSpecialty || apt.departmentName || '';

      return {
        id: reminderId,
        isReminder: true,
        reminderDay: dayTag,
        type: 'reminder',
        appointmentId: apt.id,
        doctorName: doctorLabel,
        department: deptLabel,
        appointmentDate: aptDate,
        appointmentTime: timeLabel,
        status: apt.status || 'Scheduled',
        title: isToday ? "Today's Appointment Reminder" : "Tomorrow's Appointment Reminder",
        message: `Reminder: Appointment with ${doctorLabel}${deptLabel ? ` (${deptLabel})` : ''} ${isToday ? 'today' : 'tomorrow'} at ${timeLabel}.`,
        time: isToday ? `Today · ${timeLabel}` : `Tomorrow · ${timeLabel}`,
        read: Boolean(readReminderIds[reminderId]),
      };
    });
  }, [appointments, todayDateKey, readReminderIds]);

  const allNotifications = useMemo(() => {
    return [...appointmentReminders, ...(notifications || [])];
  }, [appointmentReminders, notifications]);

  const addNotification = useCallback((notif) => {
    setNotifications((prev) => {
      const updated = [{ id: `notif-${Date.now()}`, time: 'Just now', read: false, ...notif }, ...prev];
      const scope = getActivePatientScope();
      if (scope !== 'anon') {
        try {
          localStorage.setItem(getScopedKey('care_patient_notifications', scope), JSON.stringify(updated.slice(0, 30)));
        } catch (e) { }
      }
      return updated;
    });
  }, []);

  // Dynamically compute invoices from appointments (BUG_026 & BUG_048)
  const invoices = useMemo(() => {
    return (appointments || []).map((apt) => {
      const aptId = apt.rawId || apt.appointmentId || apt.id;
      const invId = `INV-APT-${aptId}`;
      const feeNum = typeof apt.consultationFee === 'number' && apt.consultationFee > 0
        ? apt.consultationFee
        : (parseFloat(String(apt.fee || '').replace(/[^0-9.]/g, '')) || 0);
      const isPaid = Boolean(paidInvoiceIds[invId]);
      const paidInfo = paidInvoiceIds[invId] || {};
      const isAptCancelled = String(apt.status || '').toLowerCase() === 'cancelled' || String(apt.status || '').toLowerCase() === 'canceled';

      // BUG_048: If appointment is cancelled, invoice status must be 'Cancelled'
      let invoiceStatus = 'Pending';
      if (isAptCancelled) {
        invoiceStatus = 'Cancelled';
      } else if (isPaid || apt.paymentStatus === 'Paid') {
        invoiceStatus = 'Paid';
      }

      return {
        id: invId,
        service: `${apt.doctorSpecialty || apt.specialization || 'Clinical'} Consultation`,
        doctor: apt.doctorName || 'Specialist Doctor',
        date: apt.date || 'Scheduled',
        dueDate: apt.date || 'Immediate',
        amount: feeNum,
        consultationFee: feeNum,
        hospitalCharges: 0,
        taxAmount: 0,
        status: invoiceStatus,
        paidDate: paidInfo.paidDate || null,
        method: paidInfo.method || 'Credit Card',
        items: [
          { description: `Doctor Consultation Fee (${apt.mode || 'In-Person'})`, cost: feeNum },
          { description: 'Hospital Facility / OPD Charges', cost: 0 },
        ]
      };
    });
  }, [appointments, paidInvoiceIds]);

  const [isLoadingProfile, setIsLoadingProfile] = useState(false);
  const [isLoadingAppointments, setIsLoadingAppointments] = useState(false);
  const [isLoadingDocuments, setIsLoadingDocuments] = useState(false);
  const [documentsError, setDocumentsError] = useState(null);
  const [isLoadingPrescriptions, setIsLoadingPrescriptions] = useState(false);
  const [prescriptionsError, setPrescriptionsError] = useState(null);
  const [apiError, setApiError] = useState(null);

  // Synchronized refs for stable access in callbacks without triggering effect re-runs
  const patientRef = useRef(patient);
  patientRef.current = patient;

  const hasProfileRef = useRef(hasProfile);
  hasProfileRef.current = hasProfile;

  const appointmentsRef = useRef(appointments);
  appointmentsRef.current = appointments;

  const doctorsRef = useRef(doctors);
  doctorsRef.current = doctors;

  const documentsRef = useRef(documents);
  documentsRef.current = documents;

  const prescriptionsRef = useRef(prescriptions);
  prescriptionsRef.current = prescriptions;

  // In-flight active promise tracking (shares promises across concurrent callers)
  const inFlightProfileRef = useRef(null);
  const inFlightAppointmentsRef = useRef(null);
  const inFlightDocumentsRef = useRef(null);
  const inFlightPrescriptionsRef = useRef(null);

  // State initialization flags to avoid repeated fetches on re-renders or tab switches
  const hasFetchedAppointmentsRef = useRef(false);
  const hasFetchedDocumentsRef = useRef(false);
  const hasFetchedPrescriptionsRef = useRef(false);
  const lastSyncedTokenRef = useRef(null);

  // Helper to detect if a call is an explicit user-requested refresh
  const isForceRefresh = (opts) => {
    if (!opts) return false;
    if (typeof opts === 'boolean') return opts;
    if (opts.force) return true;
    // Detect React synthetic events or DOM events (e.g. from onClick={fetchAppointments})
    if (opts.nativeEvent || opts._reactName || opts.target) return true;
    return false;
  };

  // Fetch Patient Profile from API (deduplicated & cached)
  const fetchProfile = useCallback(async (options = {}) => {
    const token = sessionStorage.getItem('authToken');
    if (!token) return null;

    const force = isForceRefresh(options);

    // If data already exists in memory and this is not a force-refresh, reuse existing state
    if (!force && patientRef.current && (patientRef.current.patientId || patientRef.current.patientMRN)) {
      return patientRef.current;
    }

    // In-flight deduplication: return existing active promise
    if (inFlightProfileRef.current) {
      return inFlightProfileRef.current;
    }

    setIsLoadingProfile(true);
    setApiError(null);

    const promise = (async () => {
      try {
        const res = await patientService.getProfile({ force });
        const rawData = res?.data;
        const profileData =
          (rawData?.profile && typeof rawData.profile === 'object' ? rawData.profile : null) ||
          (rawData?.patient && typeof rawData.patient === 'object' ? rawData.patient : null) ||
          (rawData && typeof rawData === 'object' ? rawData : null) ||
          (res?.PatientId || res?.patientId || res?.FullName || res?.fullName ? res : null);
        if (profileData) {
          const normalized = normalizeProfile(profileData);
          if (normalized.relativeName || normalized.relativeRelationship || normalized.relativePhone) {
            savePatientEmergencyContact(normalized);
          }
          setPatient(normalized);
          patientRef.current = normalized;
          setHasProfile(true);
          hasProfileRef.current = true;
          try {
            sessionStorage.setItem('patient_profile', JSON.stringify(normalized));
          } catch { }
          return normalized;
        }
        return null;
      } catch (err) {
        if (err.status === 404) {
          setHasProfile(false);
          hasProfileRef.current = false;
          try {
            const authUser = sessionStorage.getItem('authUser');
            if (authUser) {
              const parsed = JSON.parse(authUser);
              const rawName = parsed.FullName || parsed.fullName || parsed.name || parsed.Username || parsed.username || '';
              if (rawName) {
                setPatient((prev) => {
                  const updated = {
                    ...prev,
                    fullName: rawName,
                    firstName: rawName.split(' ')[0],
                    email: parsed.Email || parsed.email || prev.email,
                    userId: parsed.UserId || parsed.id || prev.userId,
                  };
                  patientRef.current = updated;
                  return updated;
                });
              }
            }
          } catch { }
        } else {
          console.error('Failed to load profile:', err);
        }
        return null;
      } finally {
        setIsLoadingProfile(false);
        inFlightProfileRef.current = null;
      }
    })();

    inFlightProfileRef.current = promise;
    return promise;
  }, []);

  // Fetch Appointments from API (deduplicated & cached)
  const fetchAppointments = useCallback(async (options = {}) => {
    const token = sessionStorage.getItem('authToken');
    if (!token) return [];

    const force = isForceRefresh(options);

    // If appointments already loaded (even if empty []) and not force-refreshing, reuse existing state
    if (!force && hasFetchedAppointmentsRef.current && Array.isArray(appointmentsRef.current)) {
      return appointmentsRef.current;
    }

    // In-flight deduplication: return existing active promise
    if (inFlightAppointmentsRef.current) {
      return inFlightAppointmentsRef.current;
    }

    setIsLoadingAppointments(true);

    const promise = (async () => {
      try {
        const res = await patientService.getAppointments({ force });
        const apiData = Array.isArray(res?.data) ? res.data : [];

        const currentDocs = doctorsRef.current || initialDoctors;
        const normalizedList = apiData.map((raw) => normalizeAppointment(raw, currentDocs));

        setAppointments(normalizedList);
        appointmentsRef.current = normalizedList;
        hasFetchedAppointmentsRef.current = true;
        return normalizedList;
      } catch (err) {
        console.error('Failed to load appointments:', err);
        return appointmentsRef.current || [];
      } finally {
        setIsLoadingAppointments(false);
        inFlightAppointmentsRef.current = null;
      }
    })();

    inFlightAppointmentsRef.current = promise;
    return promise;
  }, []);

  // Fetch Documents from API (deduplicated & cached)
  const fetchDocuments = useCallback(async (options = {}) => {
    const token = sessionStorage.getItem('authToken');
    if (!token) return [];

    const force = isForceRefresh(options);

    // If documents already loaded (even if empty []) and not force-refreshing, reuse existing state
    if (!force && hasFetchedDocumentsRef.current && Array.isArray(documentsRef.current)) {
      return documentsRef.current;
    }

    // In-flight deduplication: return existing active promise
    if (inFlightDocumentsRef.current) {
      return inFlightDocumentsRef.current;
    }

    setIsLoadingDocuments(true);
    setDocumentsError(null);

    const promise = (async () => {
      try {
        const res = await patientService.getDocuments({ force });
        const rawList = Array.isArray(res?.data)
          ? res.data
          : (Array.isArray(res?.data?.documents) ? res.data.documents : (Array.isArray(res) ? res : []));
        const normalizedList = rawList.map(normalizeDocument).filter(Boolean);
        setDocuments(normalizedList);
        documentsRef.current = normalizedList;
        hasFetchedDocumentsRef.current = true;
        return normalizedList;
      } catch (err) {
        console.error('Failed to load documents:', err);
        setDocumentsError(err.message || 'Failed to load medical records.');
        return [];
      } finally {
        setIsLoadingDocuments(false);
        inFlightDocumentsRef.current = null;
      }
    })();

    inFlightDocumentsRef.current = promise;
    return promise;
  }, []);

  // Fetch Present Prescriptions from API: GET /patient-prescriptions?page=...&pageSize=...
  const fetchPrescriptions = useCallback(async (options = {}) => {
    const token = sessionStorage.getItem('authToken');
    if (!token) return { prescriptions: [], meta: { total: 0, page: 1, pageSize: 10, totalPages: 1 } };

    const force = isForceRefresh(options);
    const page = options?.page || 1;
    const pageSize = options?.pageSize || 10;
    const search = options?.search;
    const status = options?.status;
    const category = options?.category;

    const isSimpleDefaultFetch = !search && (!status || status === 'all') && (!category || category === 'all') && page === 1;

    // Reuse existing data if not force-refreshing and already loaded for simple default query
    if (!force && isSimpleDefaultFetch && hasFetchedPrescriptionsRef.current && Array.isArray(prescriptionsRef.current)) {
      return { prescriptions: prescriptionsRef.current, meta: prescriptionsMeta };
    }

    if (inFlightPrescriptionsRef.current && isSimpleDefaultFetch) {
      return inFlightPrescriptionsRef.current;
    }

    setIsLoadingPrescriptions(true);
    setPrescriptionsError(null);

    const promise = (async () => {
      try {
        const res = await patientService.getPrescriptions({
          page,
          pageSize,
          search,
          status,
          category,
          force
        });

        const rawList = Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res?.data?.prescriptions)
            ? res.data.prescriptions
            : Array.isArray(res?.data?.items)
              ? res.data.items
              : Array.isArray(res?.data?.records)
                ? res.data.records
                : Array.isArray(res?.data?.data)
                  ? res.data.data
                  : Array.isArray(res?.prescriptions)
                    ? res.prescriptions
                    : Array.isArray(res?.items)
                      ? res.items
                      : Array.isArray(res)
                        ? res
                        : [];

        const normalizedList = rawList.map(normalizePrescription).filter(Boolean);

        // Security check: Ensure prescriptions belong to the logged-in patient if patientId is present
        const currentPatientId = String(patientRef.current?.patientId || patientRef.current?.id || '').trim();
        const scopedList = currentPatientId
          ? normalizedList.filter((p) => !p.patientId || String(p.patientId).trim() === currentPatientId)
          : normalizedList;

        const meta = res?.meta || {
          total: scopedList.length,
          page,
          pageSize,
          totalPages: Math.max(1, Math.ceil(scopedList.length / pageSize)),
          summary: {
            Total: scopedList.length,
            Active: scopedList.filter((p) => p.status === 'Active').length,
            RefillDue: scopedList.filter((p) => p.status === 'Refill Due').length,
            TodayCount: scopedList.filter((p) => p.date === new Date().toISOString().split('T')[0]).length,
            TotalMeds: scopedList.reduce((acc, p) => acc + (p.medicines?.length || 0), 0)
          }
        };

        setPrescriptions(scopedList);
        prescriptionsRef.current = scopedList;
        setPrescriptionsMeta(meta);
        hasFetchedPrescriptionsRef.current = true;
        return { prescriptions: scopedList, meta };
      } catch (err) {
        console.error('Failed to load prescriptions:', err);
        setPrescriptionsError(err.message || 'Failed to load present prescriptions.');
        return { prescriptions: [], meta: { total: 0, page: 1, pageSize: 10, totalPages: 1 } };
      } finally {
        setIsLoadingPrescriptions(false);
        inFlightPrescriptionsRef.current = null;
      }
    })();

    if (isSimpleDefaultFetch) {
      inFlightPrescriptionsRef.current = promise;
    }
    return promise;
  }, []);

  // Fetch Full Details of One Prescription: GET /patient-prescriptions/{id}
  const getPrescriptionDetails = useCallback(async (prescriptionId, options = {}) => {
    try {
      const res = await patientService.getPrescriptionDetails(prescriptionId, options);
      const rawData = res?.data?.prescription || res?.data || res?.prescription || res;
      if (rawData) {
        return normalizePrescription(rawData);
      }
      return null;
    } catch (err) {
      console.error('Failed to get prescription details:', err);
      throw err;
    }
  }, []);

  // Fetch Doctor Departments from API 1: GET /patient-appointments/doctors/departments
  const fetchDepartments = useCallback(async (options = {}) => {
    const token = sessionStorage.getItem('authToken');
    if (!token) return [];

    setIsLoadingDepartments(true);
    try {
      const res = await patientService.getDoctorDepartments(options);
      const list = Array.isArray(res?.data) ? res.data : [];
      setDepartments(list);
      return list;
    } catch (err) {
      console.error('Failed to load doctor departments:', err);
      return [];
    } finally {
      setIsLoadingDepartments(false);
    }
  }, []);

  // Fetch Doctors from API 2: GET /patient-appointments/doctors?departmentId=...&page=...
  const fetchDoctors = useCallback(async (params = {}) => {
    const token = sessionStorage.getItem('authToken');
    if (!token) return { doctors: [], meta: { total: 0, page: 1, pageSize: 10, totalPages: 1 } };

    setIsLoadingDoctors(true);
    try {
      const res = await patientService.getDoctors({ all: true, ...params });
      const rawList = Array.isArray(res?.data) ? res.data : [];
      const normalizedList = rawList.map(normalizeDoctor);
      const meta = res?.meta || {
        total: normalizedList.length,
        page: params.page || 1,
        pageSize: params.pageSize || 10,
        totalPages: 1
      };

      if (normalizedList.length > 0) {
        setDoctors(normalizedList);
        doctorsRef.current = normalizedList;
        // Re-enrich any existing appointments with confirmed doctor fees
        setAppointments((prev) => {
          if (!Array.isArray(prev) || prev.length === 0) return prev;
          const reNormalized = prev.map((apt) => normalizeAppointment(apt, normalizedList));
          appointmentsRef.current = reNormalized;
          return reNormalized;
        });
      }
      setDoctorsMeta(meta);
      return { doctors: normalizedList, meta };
    } catch (err) {
      console.error('Failed to load doctors:', err);
      return { doctors: [], meta: { total: 0, page: 1, pageSize: 10, totalPages: 1 } };
    } finally {
      setIsLoadingDoctors(false);
    }
  }, []);

  // Sync initial state on mount or auth change
  useEffect(() => {
    const syncAuth = () => {
      const token = sessionStorage.getItem('authToken');
      const isAuth = Boolean(token);
      setIsAuthenticated(isAuth);

      if (isAuth) {
        // Prevent duplicate execution for the same active session token
        if (lastSyncedTokenRef.current !== token) {
          lastSyncedTokenRef.current = token;
          clearInFlightRequests();
          clearLegacySharedPatientStorage();

          hasFetchedAppointmentsRef.current = false;
          hasFetchedDocumentsRef.current = false;
          hasFetchedPrescriptionsRef.current = false;
          inFlightProfileRef.current = null;
          inFlightAppointmentsRef.current = null;
          inFlightDocumentsRef.current = null;
          inFlightPrescriptionsRef.current = null;

          setAppointments([]);
          appointmentsRef.current = [];
          setDocuments([]);
          documentsRef.current = [];
          setPrescriptions([]);
          prescriptionsRef.current = [];

          const scope = getActivePatientScope();
          setPaidInvoiceIds(readScopedStorage('care_paid_invoices', {}, scope));
          setReadReminderIds(readScopedStorage('care_patient_read_reminders', {}, scope));
          setNotifications(readScopedStorage('care_patient_notifications', DEFAULT_WELCOME_NOTIFICATIONS, scope));

          fetchProfile({ force: true });
        }
      } else {
        lastSyncedTokenRef.current = null;
        clearInFlightRequests();
        clearLegacySharedPatientStorage();
        hasFetchedAppointmentsRef.current = false;
        hasFetchedDocumentsRef.current = false;
        hasFetchedPrescriptionsRef.current = false;
        inFlightProfileRef.current = null;
        inFlightAppointmentsRef.current = null;
        inFlightDocumentsRef.current = null;
        inFlightPrescriptionsRef.current = null;
        setHasProfile(false);
        hasProfileRef.current = false;
        setAppointments([]);
        appointmentsRef.current = [];
        setDocuments([]);
        documentsRef.current = [];
        setPrescriptions([]);
        prescriptionsRef.current = [];
        setPaidInvoiceIds({});
        setReadReminderIds({});
        setNotifications(DEFAULT_WELCOME_NOTIFICATIONS);
        setPrescriptionsMeta({
          total: 0,
          page: 1,
          pageSize: 10,
          totalPages: 1,
          summary: { Total: 0, Active: 0, RefillDue: 0, TodayCount: 0, TotalMeds: 0 }
        });
      }
    };

    syncAuth();

    window.addEventListener('storage', syncAuth);
    window.addEventListener('auth-change', syncAuth);
    return () => {
      window.removeEventListener('storage', syncAuth);
      window.removeEventListener('auth-change', syncAuth);
    };
  }, [fetchProfile]);

  // Lazy, section-scoped data fetching based on the active portal tab
  useEffect(() => {
    if (!isAuthenticated) return;

    if (activeTab === 'dashboard') {
      fetchAppointments();
      fetchDocuments();
    } else if (activeTab === 'appointments' || activeTab === 'payments') {
      fetchAppointments();
    } else if (activeTab === 'reports' || activeTab === 'prescriptions') {
      fetchDocuments();
    }
  }, [isAuthenticated, activeTab, fetchAppointments, fetchDocuments]);

  // Login
  const loginUser = async (usernameOrEmail, password) => {
    setApiError(null);
    try {
      const res = await patientService.login({ usernameOrEmail, password });
      const token = res.data?.token || res.token;
      const user = res.data?.user || res.user || { username: usernameOrEmail };

      if (token) {
        clearInFlightRequests();
        clearLegacySharedPatientStorage();
        sessionStorage.removeItem('patient_profile');
        sessionStorage.setItem('authToken', token);
        sessionStorage.setItem('authUser', JSON.stringify({ ...user, role: 'patient' }));

        hasFetchedAppointmentsRef.current = false;
        hasFetchedDocumentsRef.current = false;
        hasFetchedPrescriptionsRef.current = false;
        inFlightProfileRef.current = null;
        inFlightAppointmentsRef.current = null;
        inFlightDocumentsRef.current = null;
        inFlightPrescriptionsRef.current = null;

        setAppointments([]);
        appointmentsRef.current = [];
        setDocuments([]);
        documentsRef.current = [];
        setPrescriptions([]);
        prescriptionsRef.current = [];

        const scope = getActivePatientScope();
        setPaidInvoiceIds(readScopedStorage('care_paid_invoices', {}, scope));
        setReadReminderIds(readScopedStorage('care_patient_read_reminders', {}, scope));
        setNotifications(readScopedStorage('care_patient_notifications', DEFAULT_WELCOME_NOTIFICATIONS, scope));

        setIsAuthenticated(true);
        lastSyncedTokenRef.current = token;

        // Pre-seed patient state from login user info immediately
        const initialName = user.FullName || user.fullName || user.Username || user.username || usernameOrEmail;
        setPatient({
          ...fallbackPatientProfile,
          fullName: initialName,
          firstName: initialName.split(' ')[0],
          email: user.Email || user.email || '',
          userId: user.UserId || user.id || '',
        });

        await fetchProfile({ force: true });

        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('auth-change'));
        }

        setActiveTab('dashboard');
        return true;
      }
      return false;
    } catch (err) {
      setApiError(err.message);
      throw err;
    }
  };

  // Logout: cleanly clear patient authentication without affecting SuperAdmin or other sessions
  const logoutUser = () => {
    clearInFlightRequests();
    clearLegacySharedPatientStorage();
    lastSyncedTokenRef.current = null;
    hasFetchedAppointmentsRef.current = false;
    hasFetchedDocumentsRef.current = false;
    hasFetchedPrescriptionsRef.current = false;
    inFlightProfileRef.current = null;
    inFlightAppointmentsRef.current = null;
    inFlightDocumentsRef.current = null;
    inFlightPrescriptionsRef.current = null;

    clearAuthSession({ broadcast: false });

    setIsAuthenticated(false);
    setHasProfile(false);
    hasProfileRef.current = false;
    setAppointments([]);
    appointmentsRef.current = [];
    setDocuments([]);
    documentsRef.current = [];
    setPrescriptions([]);
    prescriptionsRef.current = [];
    setPaidInvoiceIds({});
    setReadReminderIds({});
    setNotifications(DEFAULT_WELCOME_NOTIFICATIONS);
    setPrescriptionsMeta({
      total: 0,
      page: 1,
      pageSize: 10,
      totalPages: 1,
      summary: { Total: 0, Active: 0, RefillDue: 0, TodayCount: 0, TotalMeds: 0 }
    });
    setPatient(fallbackPatientProfile);
    patientRef.current = fallbackPatientProfile;
    setActiveTab('dashboard'); // Avoid landing on registration or login tab inside dashboard

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('auth-change'));
      window.dispatchEvent(new Event('storage'));
      window.location.replace('/login');
    }
  };

  // Register Patient: single registration endpoint creates user account and patient profile automatically
  const registerUser = async (userData) => {
    setApiError(null);
    try {
      // Clear any prior patient's credentials/cached profile/storage (BUG_044)
      clearInFlightRequests();
      clearLegacySharedPatientStorage();
      sessionStorage.removeItem('authToken');
      sessionStorage.removeItem('refreshToken');
      sessionStorage.removeItem('authUser');
      sessionStorage.removeItem('patient_profile');
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      delete axiosInstance.defaults.headers.common['Authorization'];

      lastSyncedTokenRef.current = null;
      hasFetchedAppointmentsRef.current = false;
      hasFetchedDocumentsRef.current = false;
      hasFetchedPrescriptionsRef.current = false;
      setIsAuthenticated(false);
      setHasProfile(false);
      hasProfileRef.current = false;
      setAppointments([]);
      appointmentsRef.current = [];
      setDocuments([]);
      documentsRef.current = [];
      setPrescriptions([]);
      prescriptionsRef.current = [];
      setPaidInvoiceIds({});
      setReadReminderIds({});
      setNotifications(DEFAULT_WELCOME_NOTIFICATIONS);
      setPatient(fallbackPatientProfile);
      patientRef.current = fallbackPatientProfile;

      const res = await patientService.register(userData);
      return res;
    } catch (err) {
      setApiError(err.message);
      throw err;
    }
  };

  // Create Profile (delegates to updateProfile as registration creates profile)
  const createProfile = async (profileData) => {
    return updateProfile(profileData);
  };

  // Update Profile: calls PUT /patient-profile with complete profile payload
  const updateProfile = async (profileData) => {
    try {
      const res = await patientService.updateProfile(profileData);
      const rawData = res?.data;
      const updatedData =
        (rawData?.profile && typeof rawData.profile === 'object' ? rawData.profile : null) ||
        (rawData?.patient && typeof rawData.patient === 'object' ? rawData.patient : null) ||
        (rawData && typeof rawData === 'object' ? rawData : null) ||
        (res?.PatientId || res?.patientId ? res : null);

      const submittedRelName = (profileData.relativeName || profileData.emergencyName || '').trim();
      const submittedRelRelation = (profileData.relativeRelationship || profileData.emergencyRelation || '').trim();
      const submittedRelPhone = String(profileData.relativePhone || profileData.emergencyPhone || '').replace(/\D/g, '').slice(-10);

      if (updatedData) {
        const mergedData = {
          ...updatedData,
          relativeName:
            updatedData.RelativeName ??
            updatedData.relativeName ??
            (submittedRelName || undefined),
          relativeRelationship:
            updatedData.RelativeRelationship ??
            updatedData.relativeRelationship ??
            (submittedRelRelation || undefined),
          relativePhone:
            updatedData.RelativePhone ??
            updatedData.relativePhone ??
            (submittedRelPhone || undefined),
        };
        const normalized = normalizeProfile(mergedData);
        savePatientEmergencyContact({
          ...normalized,
          relativeName: normalized.relativeName || submittedRelName,
          relativeRelationship: normalized.relativeRelationship || submittedRelRelation,
          relativePhone: normalized.relativePhone || submittedRelPhone,
        });
        setPatient(normalized);
        patientRef.current = normalized;
        setHasProfile(true);
        hasProfileRef.current = true;
        try {
          sessionStorage.setItem('patient_profile', JSON.stringify(normalized));
        } catch { }
      } else {
        savePatientEmergencyContact({
          ...(patientRef.current || {}),
          email: profileData.email || patientRef.current?.email,
          phone: profileData.phone || patientRef.current?.phone,
          fullName: profileData.fullName || patientRef.current?.fullName,
          relativeName: submittedRelName,
          relativeRelationship: submittedRelRelation,
          relativePhone: submittedRelPhone,
        });
        await fetchProfile({ force: true });
      }
      return res;
    } catch (err) {
      throw err;
    }
  };

  // Book Appointment
  const addAppointment = async (bookingData) => {
    try {
      const feeNum = typeof bookingData.consultationFee === 'number' && bookingData.consultationFee > 0
        ? bookingData.consultationFee
        : (parseFloat(String(bookingData.fee || '').replace(/[^0-9.]/g, '')) || 500);
      const feeDisplay = bookingData.fee || `₹${feeNum}`;

      const res = await patientService.bookAppointment({
        doctorId: Number(bookingData.doctorId),
        departmentId: bookingData.departmentId !== undefined && bookingData.departmentId !== null
          ? Number(bookingData.departmentId)
          : undefined,
        appointmentDateTime: bookingData.appointmentDateTime,
        appointmentType: bookingData.appointmentType || 'OPD',
        reason: bookingData.reason,
        specialization: bookingData?.doctorSpecialty,
        consultationFee: feeNum,
        fee: feeDisplay
      });

      const rawCreated = res?.data || bookingData;
      const createdAptId = rawCreated.AppointmentId || rawCreated.appointmentId || bookingData.id;

      // Save to permanent fee ledger
      if (createdAptId) {
        saveAppointmentFeeRecord(createdAptId, {
          appointmentNumber: rawCreated.AppointmentNumber || rawCreated.appointmentNumber,
          consultationFee: feeNum,
          fee: feeDisplay,
          doctorId: bookingData.doctorId,
          doctorName: bookingData.doctorName,
          departmentId: bookingData.departmentId,
          departmentName: bookingData.doctorSpecialty
        });
      }

      const currentDocs = doctorsRef.current || doctors || [];
      const created = normalizeAppointment({
        ...bookingData,
        ...rawCreated,
        appointmentId: createdAptId,
        mode: bookingData.mode || (bookingData.appointmentType === 'Video Consultation' ? 'Video Call' : 'In-Person'),
        location: bookingData.location,
        consultationFee: feeNum,
        fee: feeDisplay,
        doctorAvatar: bookingData.doctorAvatar
      }, currentDocs);

      // Immediately ensure appointments state contains the newly booked appointment
      setAppointments((prev) => {
        const idToMatch = String(created.id || created.rawId || created.appointmentId || '');
        const exists = (prev || []).some((a) => {
          const aId = String(a.id || a.rawId || a.appointmentId || '');
          return aId === idToMatch;
        });
        const updated = exists ? prev.map(a => (String(a.id || a.rawId || a.appointmentId || '') === idToMatch ? created : a)) : [created, ...(prev || [])];
        appointmentsRef.current = updated;
        return updated;
      });

      // Refresh list from API with force: true
      await fetchAppointments({ force: true });

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('hms_appointments_updated', {
          detail: { action: 'booked', doctorId: bookingData.doctorId, date: created.date }
        }));
      }

      // Add confirmation notification
      const newNotif = {
        id: `notif-${Date.now()}`,
        title: 'Appointment Booked Successfully',
        message: `Your appointment with ${created.doctorName} on ${created.date} at ${created.time} has been confirmed.`,
        time: 'Just now',
        read: false,
        type: 'appointment'
      };
      addNotification(newNotif);

      return created;
    } catch (err) {
      throw err;
    }
  };

  // Cancel Appointment
  const cancelAppointment = async (appointmentId) => {
    try {
      // Extract numeric ID if formatted as "APT-7"
      const rawId = typeof appointmentId === 'string' && appointmentId.startsWith('APT-')
        ? appointmentId.replace('APT-', '')
        : appointmentId;

      await patientService.cancelAppointment(rawId);

      const cancelTime = new Date().toISOString();

      // Optimistically update appointment with explicit cancelled status & timestamp
      setAppointments((prev) => {
        const updated = (prev || []).map((apt) => {
          const aptRawId = String(apt.id || apt.appointmentId || apt.rawId || '').replace(/^APT-/i, '');
          if (aptRawId === String(rawId)) {
            return {
              ...apt,
              status: 'Cancelled',
              displayStatus: 'Cancelled',
              cancelledAt: cancelTime,
              updatedAt: cancelTime,
            };
          }
          return apt;
        });
        appointmentsRef.current = updated;
        return updated;
      });

      // Post cancellation notification with timestamp for activity stream
      addNotification({
        id: `notif-${Date.now()}`,
        title: 'Appointment Cancelled',
        message: 'Your appointment has been successfully cancelled.',
        time: 'Just now',
        timestamp: cancelTime,
        read: false,
        type: 'appointment'
      });

      await fetchAppointments({ force: true });

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('hms_appointments_updated', {
          detail: { action: 'cancelled', appointmentId: rawId }
        }));
      }
    } catch (err) {
      throw err;
    }
  };

  // Reschedule Appointment
  const rescheduleAppointment = async (appointmentId, newAppointmentDateTime) => {
    try {
      const rawId = typeof appointmentId === 'string' && appointmentId.startsWith('APT-')
        ? appointmentId.replace('APT-', '')
        : appointmentId;

      const res = await patientService.rescheduleAppointment(rawId, newAppointmentDateTime);

      const rawDt = typeof newAppointmentDateTime === 'object' && newAppointmentDateTime !== null
        ? (newAppointmentDateTime.newAppointmentDateTime || newAppointmentDateTime.appointmentDateTime)
        : newAppointmentDateTime;
      const dtParts = String(rawDt || '').split('T');
      const newDate = dtParts[0] || getLocalDateStr(0);
      const newTime24 = dtParts[1] || '10:00';
      const formattedDt = formatAppointmentDateTime(rawDt);

      const rescheduleTime = new Date().toISOString();

      // Update state
      setAppointments((prev) => {
        const updated = (prev || []).map((apt) => {
          const aId = String(apt.id || apt.rawId || apt.appointmentId || '').replace(/^APT-/i, '');
          if (aId === String(rawId)) {
            return {
              ...apt,
              status: 'Rescheduled',
              displayStatus: 'Rescheduled',
              appointmentDateTime: rawDt,
              date: newDate,
              time: formattedDt.time || newTime24,
              time24: newTime24,
              updatedAt: rescheduleTime
            };
          }
          return apt;
        });
        appointmentsRef.current = updated;
        return updated;
      });

      await fetchAppointments({ force: true });

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('hms_appointments_updated', {
          detail: { action: 'rescheduled', appointmentId: rawId, date: newDate }
        }));
      }

      addNotification({
        id: `notif-${Date.now()}`,
        title: 'Appointment Rescheduled',
        message: res?.message || 'Your appointment has been successfully rescheduled.',
        time: 'Just now',
        read: false,
        type: 'appointment'
      });

      return res || { success: true, message: 'Appointment successfully rescheduled.' };
    } catch (err) {
      throw err;
    }
  };

  // Upload Document
  const uploadDocument = async (formData) => {
    try {
      const res = await patientService.uploadDocument(formData);
      await fetchDocuments({ force: true });
      addNotification({
        title: 'Document Uploaded',
        message: `Your medical file has been uploaded successfully.`,
        type: 'report'
      });
      return res;
    } catch (err) {
      throw err;
    }
  };

  // Delete Document
  const deleteDocument = async (documentId) => {
    try {
      const rawId = typeof documentId === 'string' && documentId.startsWith('DOC-')
        ? documentId.replace(/^DOC-/i, '')
        : documentId;

      const res = await patientService.deleteDocument(rawId);

      setDocuments((prev) => {
        const updated = (prev || []).filter((doc) => {
          const docRawId = String(doc.documentId ?? doc.id ?? '').replace(/^DOC-/i, '');
          return docRawId !== String(rawId);
        });
        documentsRef.current = updated;
        return updated;
      });

      await fetchDocuments({ force: true });

      addNotification({
        title: 'Document Deleted',
        message: res?.message || 'Your medical document has been removed from your records.',
        type: 'report'
      });

      return res;
    } catch (err) {
      throw err;
    }
  };

  // Pay invoice handler
  const payInvoice = (invoiceId, method) => {
    const today = new Date().toISOString().split('T')[0];
    setPaidInvoiceIds((prev) => {
      const update = {
        ...prev,
        [invoiceId]: { paidDate: today, method: method || 'Credit Card' }
      };
      const scope = getActivePatientScope();
      if (scope !== 'anon') {
        try {
          localStorage.setItem(getScopedKey('care_paid_invoices', scope), JSON.stringify(update));
        } catch (e) { }
      }
      return update;
    });

    addNotification({
      title: 'Payment Successful',
      message: `Invoice ${invoiceId} was successfully settled via ${method || 'Credit Card'}.`,
      type: 'invoice'
    });
  };

  const markNotificationRead = useCallback((notificationId) => {
    if (!notificationId) return;
    const idStr = String(notificationId);
    const scope = getActivePatientScope();
    if (idStr.startsWith('reminder-')) {
      setReadReminderIds((prev) => {
        if (prev[idStr]) return prev;
        const updated = { ...prev, [idStr]: true };
        if (scope !== 'anon') {
          try {
            localStorage.setItem(getScopedKey('care_patient_read_reminders', scope), JSON.stringify(updated));
          } catch (e) { }
        }
        return updated;
      });
      return;
    }

    setNotifications((prev) => {
      const updated = prev.map((n) => (String(n.id) === idStr ? { ...n, read: true } : n));
      if (scope !== 'anon') {
        try {
          localStorage.setItem(getScopedKey('care_patient_notifications', scope), JSON.stringify(updated));
        } catch (e) { }
      }
      return updated;
    });
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    const scope = getActivePatientScope();
    if (appointmentReminders.length > 0) {
      setReadReminderIds((prev) => {
        const updated = { ...prev };
        appointmentReminders.forEach((r) => {
          updated[r.id] = true;
        });
        if (scope !== 'anon') {
          try {
            localStorage.setItem(getScopedKey('care_patient_read_reminders', scope), JSON.stringify(updated));
          } catch (e) { }
        }
        return updated;
      });
    }

    setNotifications((prev) => {
      const updated = prev.map((n) => ({ ...n, read: true }));
      if (scope !== 'anon') {
        try {
          localStorage.setItem(getScopedKey('care_patient_notifications', scope), JSON.stringify(updated));
        } catch (e) { }
      }
      return updated;
    });
  }, [appointmentReminders]);

  const startBookingWithDoctor = (doc) => {
    setSelectedDoctorForBooking(doc);
    setActiveTab('book');
  };

  return (
    <PatientContext.Provider value={{
      isAuthenticated,
      setIsAuthenticated,
      hasProfile,
      setHasProfile,
      isMobileSidebarOpen,
      setIsMobileSidebarOpen,
      toggleMobileSidebar: () => setIsMobileSidebarOpen((prev) => !prev),
      activeTab,
      setActiveTab,
      patient: patient || fallbackPatientProfile,
      setPatient,
      doctors: doctors || initialDoctors,
      departments: departments || [],
      setDepartments,
      fetchDepartments,
      fetchDoctors,
      doctorsMeta,
      setDoctorsMeta,
      isLoadingDepartments,
      isLoadingDoctors,
      appointments: appointments || [],
      setAppointments,
      documents: documents || [],
      setDocuments,
      reports: documents || [],
      setReports: setDocuments,
      prescriptions: prescriptions || [],
      patientPrescriptions: prescriptions || [],
      setPrescriptions,
      prescriptionsMeta,
      setPrescriptionsMeta,
      isLoadingPrescriptions,
      prescriptionsError,
      fetchPrescriptions,
      getPrescriptionDetails,
      invoices: invoices || [],
      payInvoice,
      notifications: allNotifications || [],
      appointmentReminders: appointmentReminders || [],
      setNotifications,
      addNotification,
      markNotificationRead,
      selectedDoctorForBooking,
      setSelectedDoctorForBooking,
      isLoadingProfile,
      isLoadingAppointments,
      isLoadingDocuments,
      documentsError,
      setDocumentsError,
      getDocumentDetails: patientService.getDocumentDetails,
      apiError,
      setApiError,
      loginUser,
      logoutUser,
      registerUser,
      fetchProfile,
      fetchAppointments,
      fetchDocuments,
      createProfile,
      updateProfile,
      addAppointment,
      cancelAppointment,
      rescheduleAppointment,
      uploadDocument,
      deleteDocument,
      downloadDocument: patientService.downloadDocument,
      getDoctorSlots: patientService.getDoctorSlots,
      getDoctorAvailability: patientService.getDoctorAvailability,
      markAllNotificationsRead,
      startBookingWithDoctor
    }}>
      {children}
    </PatientContext.Provider>
  );
};

export const usePatient = () => {
  const context = useContext(PatientContext);
  if (!context) {
    throw new Error('usePatient must be used within a PatientProvider');
  }
  return context;
};

export default PatientContext;