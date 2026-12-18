import React, { useState, useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { appointmentSchema } from '../schemas/appointmentSchema';
import { bookAppointmentFromLanding, fetchLandingDoctorSlots } from '../services/appointmentService';
import axiosInstance, { DEFAULT_DOCTOR_IMAGE, handleDoctorImageError } from '../../../axios/axios';
import { DEPARTMENTS_DATA } from '../../departments/data/departments';
import { useUIStore } from '../../../stores/uiStore';
import { useLandingStore } from '../../../stores/landingStore';
import { Autocomplete } from '../../../portals/superadmin/components/Autocomplete';
import { DoctorOption } from '../../../components/doctors/DoctorOption.jsx';
import { resolveDoctorProfileImage } from '../../../portals/superadmin/utils/doctorFormValidation.js';
import { formatDoctorDisplayName } from '../../../utils/format.jsx';
import {
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Calendar,
  Clock,
  User,
  Mail,
  Phone,
  Building2,
  Stethoscope,
  Sparkles,
  QrCode,
  Printer,
  Download,
  ShieldCheck,
  MapPin,
  FileText,
  X,
  Star,
  Award,
  Sun,
  Sunset,
  AlertCircle,
  AlertTriangle,
  Copy,
  Check,
  Loader2,
  CalendarDays,
  IndianRupee,
  BadgeAlert,
  Info,
  CalendarCheck,
  CalendarX,
  ArrowRight,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  printConsultationPass,
  downloadConsultationPass,
} from '../../../utils/printConsultationPass';

// Helper to get today's date in YYYY-MM-DD (local time)
const getTodayDate = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const getFutureDate = (daysAhead) => {
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysAhead);
  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, '0');
  const d = String(target.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

// Safe local date parsing from YYYY-MM-DD
export const parseLocalDate = (dateStr) => {
  if (!dateStr) return null;
  const parts = String(dateStr).split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
};

// Format Date object to YYYY-MM-DD
export const formatLocalDate = (dateObj) => {
  if (!dateObj || isNaN(dateObj.getTime())) return '';
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const DAY_ABBRS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_FULL_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export const getDayAbbr = (dateStr) => {
  const d = parseLocalDate(dateStr);
  return d ? DAY_ABBRS[d.getDay()] : '';
};

export const getDayFullName = (dateStr) => {
  const d = parseLocalDate(dateStr);
  return d ? DAY_FULL_NAMES[d.getDay()] : '';
};

export const formatDisplayDate = (dateStr) => {
  const d = parseLocalDate(dateStr);
  if (!d) return dateStr || '';
  return `${DAY_ABBRS[d.getDay()]}, ${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`;
};

export const formatFullDisplayDate = (dateStr) => {
  const d = parseLocalDate(dateStr);
  if (!d) return dateStr || '';
  return `${DAY_FULL_NAMES[d.getDay()]}, ${d.getDate()} ${MONTH_FULL[d.getMonth()]} ${d.getFullYear()}`;
};

// Extract and normalize doctor's available days into standard 3-letter array (e.g. ['Mon', 'Tue'])
export const getDoctorAvailableDays = (doc) => {
  if (!doc) return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  const raw = doc.availableDays || doc.AvailableDays || doc.workingDays || doc.dutyDays;
  if (!raw) return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  const list = Array.isArray(raw)
    ? raw
    : String(raw).split(',').map((s) => s.trim());

  const normalized = list
    .map((item) => String(item).trim().slice(0, 3))
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase())
    .filter((s) => DAY_ABBRS.includes(s));

  return normalized.length > 0 ? normalized : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
};

// Check if doctor is scheduled to consult on a specific YYYY-MM-DD date
export const isDoctorAvailableOnDate = (doc, dateStr) => {
  if (!doc || !dateStr) return false;
  const dayAbbr = getDayAbbr(dateStr);
  const docDays = getDoctorAvailableDays(doc);
  return docDays.includes(dayAbbr);
};

// Convert 12-hour slot (e.g. "10:30 AM") to 24-hour "HH:mm"
const convertTo24Hour = (time12h) => {
  if (!time12h) return '10:00';
  if (/^\d{2}:\d{2}$/.test(time12h)) return time12h;

  const [time, modifier] = time12h.split(' ');
  let [hours, minutes] = time.split(':');
  if (hours === '12') {
    hours = '00';
  }
  if (modifier?.toUpperCase() === 'PM') {
    hours = parseInt(hours, 10) + 12;
  }
  return `${String(hours).padStart(2, '0')}:${minutes}`;
};

// Convert 24-hour "HH:mm" to 12-hour "hh:mm AM/PM"
export const formatSlotTime12h = (time24) => {
  if (!time24) return '';
  if (/AM|PM/i.test(time24)) return time24;
  const [hStr, mStr] = String(time24).split(':');
  let h = parseInt(hStr, 10);
  const m = mStr ? mStr.padStart(2, '0') : '00';
  if (isNaN(h)) return time24;
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12;
  h = h ? h : 12;
  return `${String(h).padStart(2, '0')}:${m} ${ampm}`;
};

// Calculate age from date of birth
const calculateAge = (dobString) => {
  if (!dobString) return null;
  const birth = new Date(dobString);
  if (isNaN(birth.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) {
    age--;
  }
  return age >= 0 ? age : null;
};

// Dynamically check if a time slot has already passed for the given date
export const isSlotPassed = (slot12h, selectedDateStr) => {
  if (!selectedDateStr || !slot12h) return false;
  const now = new Date();
  const parts = String(selectedDateStr).split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return false;
  const [year, month, day] = parts;
  const selectedDateObj = new Date(year, month - 1, day);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (selectedDateObj.getTime() > today.getTime()) return false;
  if (selectedDateObj.getTime() < today.getTime()) return true;

  const slot24 = convertTo24Hour(slot12h);
  const [slotH, slotM] = slot24.split(':').map(Number);
  const slotMinutes = (slotH || 0) * 60 + (slotM || 0);
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  return slotMinutes <= currentMinutes;
};

// Find earliest available date for doctor from today onwards
export const findEarliestAvailableDate = (doc, todayStr, dynamicSlots) => {
  if (!doc) return todayStr;
  const today = parseLocalDate(todayStr);
  if (!today) return todayStr;

  for (let i = 0; i < 14; i++) {
    const candidate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    const candStr = formatLocalDate(candidate);
    if (isDoctorAvailableOnDate(doc, candStr)) {
      if (candStr === todayStr && dynamicSlots) {
        const allSlots = [...(dynamicSlots.morning || []), ...(dynamicSlots.afternoon || [])];
        const hasOpenSlot = allSlots.some((s) => !isSlotPassed(s, todayStr));
        if (!hasOpenSlot) {
          continue; // Today's slots have all closed, find tomorrow onwards
        }
      }
      return candStr;
    }
  }
  return todayStr;
};

const getDoctorFee = (doc) => {
  if (!doc || typeof doc !== 'object') return null;
  const raw = doc.ConsultationFee !== undefined ? doc.ConsultationFee : doc.consultationFee;
  if (raw === null || raw === undefined || String(raw).trim() === '') return null;
  const num = Number(raw);
  return Number.isFinite(num) && num >= 0 ? num : null;
};

const matchesDepartmentId = (doc, target) => {
  if (!doc || target === null || target === undefined) return false;
  const docDeptId = doc.DepartmentId ?? doc.departmentId;
  if (docDeptId === null || docDeptId === undefined) return false;
  const docDeptStr = String(docDeptId).trim();
  const targetStr = String(target).trim();
  if (!docDeptStr || !targetStr) return false;
  if (docDeptStr === targetStr) return true;
  const docNum = Number(docDeptStr);
  const targetNum = Number(targetStr);
  return !Number.isNaN(docNum) && !Number.isNaN(targetNum) && targetNum > 0 && docNum === targetNum;
};

export const AppointmentWizard = ({ isModal = false, onCloseModal }) => {
  const { appointmentPrefill } = useUIStore();
  const [currentScreen, setCurrentScreen] = useState(1);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [lastSubmissionData, setLastSubmissionData] = useState(null);
  const [apiSuccessData, setApiSuccessData] = useState(null);
  const [copiedMRN, setCopiedMRN] = useState(false);

  // Dynamic Consultation Slots & Doctor Availability (API 2 - 18 Nov 2026 Spec)
  const [backendSlots, setBackendSlots] = useState([]);
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);
  const [slotsError, setSlotsError] = useState(null);
  const [isDoctorOffDutyOnSelectedDate, setIsDoctorOffDutyOnSelectedDate] = useState(false);
  const [isManualCalendarDate, setIsManualCalendarDate] = useState(false);
  const [slotsReloadKey, setSlotsReloadKey] = useState(0);

  // State Management: dynamic doctors catalog from centralized landingStore
  const {
    doctors: doctorsList,
    departments: dynamicDepartments,
    isLoadingDoctors,
    doctorsError: doctorsFetchError,
    fetchDoctors,
  } = useLandingStore();

  useEffect(() => {
    fetchDoctors(null, true);
  }, [fetchDoctors]);

  useEffect(() => {
    const handleDoctorUpdate = () => {
      fetchDoctors(null, true);
      setSlotsReloadKey((prev) => prev + 1);
    };
    window.addEventListener('hms_doctors_updated', handleDoctorUpdate);
    return () => {
      window.removeEventListener('hms_doctors_updated', handleDoctorUpdate);
    };
  }, [fetchDoctors]);

  const todayStr = getTodayDate();
  const tomorrowStr = getFutureDate(1);
  const in2DaysStr = getFutureDate(2);

  const quickDates = [
    { label: 'Today', date: todayStr },
    { label: 'Tomorrow', date: tomorrowStr },
    { label: 'In 2 Days', date: in2DaysStr },
  ];

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    trigger,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(appointmentSchema),
    mode: 'onChange',
    defaultValues: {
      specialityId: appointmentPrefill?.specialityId || '',
      doctorId: appointmentPrefill?.doctorId ? Number(appointmentPrefill.doctorId) : '',
      appointmentDate: '',
      timeSlot: '',
      patientName: '',
      patientEmail: '',
      patientPhone: '',
      dateOfBirth: '',
      gender: 'Male',
      reasonForVisit: '',
      isFirstVisit: true,
    },
  });

  const selectedSpecialityId = watch('specialityId');
  const selectedDoctorId = watch('doctorId');
  const selectedDate = watch('appointmentDate');
  const selectedTimeSlot = watch('timeSlot');
  const selectedGender = watch('gender');
  const patientName = watch('patientName');
  const patientEmail = watch('patientEmail');
  const patientPhone = watch('patientPhone');
  const selectedDob = watch('dateOfBirth');
  const calculatedAge = useMemo(() => calculateAge(selectedDob), [selectedDob]);

  // Dynamic departments derived from live doctors + standard clinical departments
  const availableDepartments = useMemo(() => {
    if (dynamicDepartments && dynamicDepartments.length > 0) {
      return dynamicDepartments;
    }
    if (doctorsList && doctorsList.length > 0) {
      const map = new Map();
      doctorsList.forEach((d) => {
        const name = d.DepartmentName || d.department || d.specialization || d.specialty;
        if (name) {
          const rawDeptId = d.DepartmentId ?? d.departmentId;
          const deptIdStr =
            rawDeptId !== null && rawDeptId !== undefined && String(rawDeptId).trim() !== ''
              ? String(rawDeptId).trim()
              : null;
          const id = deptIdStr || name.toLowerCase();
          const key = name.toLowerCase();
          if (!map.has(key)) {
            map.set(key, {
              id,
              departmentId: deptIdStr,
              DepartmentId: deptIdStr,
              name,
              tagline: `${name} Care & Specialist Consultation`,
            });
          }
        }
      });
      if (map.size > 0) {
        return Array.from(map.values());
      }
    }
    return DEPARTMENTS_DATA;
  }, [dynamicDepartments, doctorsList]);

  // Filter doctors strictly by selected stream/department (supports text/numeric DepartmentId and Name)
  const filteredDoctors = useMemo(() => {
    if (!selectedSpecialityId) return doctorsList;
    const sId = String(selectedSpecialityId).toLowerCase().trim();

    const matched = doctorsList.filter((d) => {
      // Direct DepartmentId match (handles text "7" and numeric 7)
      if (matchesDepartmentId(d, selectedSpecialityId)) {
        return true;
      }

      // Department name match
      const spec = String(d.DepartmentName || d.department || d.specialty || d.specialization || '').toLowerCase();
      if (spec === sId || spec.includes(sId) || sId.includes(spec)) return true;

      // Stream aliases
      if (sId.includes('cardio') && spec.includes('cardio')) return true;
      if (sId.includes('neuro') && (spec.includes('neuro') || spec.includes('brain'))) return true;
      if (sId.includes('ortho') && (spec.includes('ortho') || spec.includes('joint') || spec.includes('bone'))) return true;
      if (sId.includes('pediat') && (spec.includes('pediat') || spec.includes('neonat') || spec.includes('child'))) return true;
      if (sId.includes('trauma') && (spec.includes('trauma') || spec.includes('emerg'))) return true;
      if (sId.includes('emerg') && (spec.includes('emerg') || spec.includes('trauma'))) return true;
      if ((sId.includes('general') || sId.includes('medic')) && (spec.includes('general') || spec.includes('internal') || spec.includes('medic'))) return true;
      if (sId.includes('oncol') && (spec.includes('oncol') || spec.includes('cancer'))) return true;
      if (sId.includes('critical') && (spec.includes('icu') || spec.includes('critical'))) return true;
      if (sId.includes('gastro') && (spec.includes('gastro') || spec.includes('digest'))) return true;
      if (sId.includes('women') && (spec.includes('women') || spec.includes('gynec') || spec.includes('obste'))) return true;

      return false;
    });

    return matched;
  }, [doctorsList, selectedSpecialityId]);

  // Selected doctor object from real database doctors list
  const selectedDocObj = useMemo(() => {
    if (!selectedDoctorId) return null;
    return doctorsList.find((d) => String(d.id) === String(selectedDoctorId)) || null;
  }, [selectedDoctorId, doctorsList]);

  const selectedDocFee = useMemo(() => getDoctorFee(selectedDocObj), [selectedDocObj]);

  const selectedSpecObj = useMemo(() => {
    if (!selectedSpecialityId) return null;
    const target = String(selectedSpecialityId).trim().toLowerCase();
    return (
      availableDepartments.find(
        (d) =>
          String(d.id).trim().toLowerCase() === target ||
          String(d.DepartmentId ?? d.departmentId ?? '').trim().toLowerCase() === target ||
          d.name?.toLowerCase() === target
      ) || null
    );
  }, [selectedSpecialityId, availableDepartments]);

  // Dynamic list of Specialities / Departments for Autocomplete dropdown
  const specialitiesList = useMemo(() => {
    if (dynamicDepartments && dynamicDepartments.length > 0) {
      return [...new Set(dynamicDepartments.map((d) => d.name || d).filter(Boolean))].sort();
    }
    if (doctorsList && doctorsList.length > 0) {
      const specs = doctorsList
        .map((d) => d.DepartmentName || d.department || d.specialization || d.specialty)
        .filter(Boolean);
      if (specs.length > 0) {
        return [...new Set(specs)].sort();
      }
    }
    return DEPARTMENTS_DATA.map((d) => d.name).sort();
  }, [dynamicDepartments, doctorsList]);

  // Two-way dropdown logic: Handle Department / Speciality selection
  const handleDepartmentChange = (specValue) => {
    const chosenSpec = specValue || '';
    setValue('specialityId', chosenSpec, { shouldValidate: true });
    setIsManualCalendarDate(false);
    clearErrors('specialityId');

    // If department is cleared, remove the selected doctor, date, and slot together
    if (!chosenSpec) {
      setValue('doctorId', '');
      setValue('appointmentDate', '');
      setValue('timeSlot', '');
      clearErrors(['doctorId', 'appointmentDate', 'timeSlot']);
      return;
    }

    // If currently selected doctor does not belong to chosen department, clear doctor, date, and slot
    if (selectedDoctorId) {
      const currentDoc = doctorsList.find((d) => String(d.id) === String(selectedDoctorId));
      if (currentDoc) {
        const docDept = String(currentDoc.DepartmentName || currentDoc.department || currentDoc.specialty || '').toLowerCase();
        const chosenLower = chosenSpec.toLowerCase();
        const deptIdMatches = matchesDepartmentId(currentDoc, chosenSpec);
        if (!deptIdMatches && !docDept.includes(chosenLower) && !chosenLower.includes(docDept)) {
          setValue('doctorId', '');
          setValue('appointmentDate', '');
          setValue('timeSlot', '');
          clearErrors(['doctorId', 'appointmentDate', 'timeSlot']);
        }
      }
    }
  };

  // Two-way dropdown logic: Handle Doctor selection
  const handleDoctorChange = (selectedDocId, selectedDoc) => {
    const docId = selectedDocId ? Number(selectedDocId) : '';
    setValue('doctorId', docId, { shouldValidate: true });
    setValue('timeSlot', ''); // Reset time slot when doctor changes
    setIsManualCalendarDate(false);
    clearErrors('doctorId');

    // If doctor is cleared, remove the selected department, date, and slot together
    if (!docId) {
      setValue('specialityId', '');
      setValue('appointmentDate', '');
      clearErrors(['specialityId', 'appointmentDate', 'timeSlot']);
      return;
    }

    // Two-way sync: auto-select the department of this doctor
    const doc = selectedDoc || doctorsList.find((d) => String(d.id) === String(docId));
    const deptName = doc?.DepartmentName || doc?.department || doc?.specialty;
    if (deptName) {
      const matchedDept = specialitiesList.find((x) => x.toLowerCase() === deptName.toLowerCase()) || deptName;
      setValue('specialityId', matchedDept, { shouldValidate: true });
      clearErrors('specialityId');
    }
  };

  // Doctor's normalized consulting days
  const doctorAvailableDays = useMemo(() => {
    return getDoctorAvailableDays(selectedDocObj);
  }, [selectedDocObj]);

  const selectedDayAbbr = useMemo(() => {
    if (!selectedDate) return '';
    return getDayAbbr(selectedDate);
  }, [selectedDate]);

  const selectedDayFullName = useMemo(() => {
    if (!selectedDate) return '';
    return getDayFullName(selectedDate);
  }, [selectedDate]);

  const isSelectedDateToday = selectedDate === todayStr;

  // Periodic clock update to keep slot availability in sync with actual time
  const [currentTimeTick, setCurrentTimeTick] = useState(() => Date.now());
  useEffect(() => {
    const interval = setInterval(() => setCurrentTimeTick(Date.now()), 30000);
    return () => clearInterval(interval);
  }, []);

  // Fetch real-time consultation slots from backend API 2 (18 Nov 2026 Specification)
  useEffect(() => {
    let isCancelled = false;

    if (!selectedDoctorId || !selectedDate) {
      setBackendSlots([]);
      setIsLoadingSlots(false);
      setSlotsError(null);
      setIsDoctorOffDutyOnSelectedDate(false);
      return;
    }

    const loadDynamicSlots = async () => {
      setIsLoadingSlots(true);
      setSlotsError(null);
      setIsDoctorOffDutyOnSelectedDate(false);

      try {
        const res = await fetchLandingDoctorSlots(selectedDoctorId, selectedDate);
        if (isCancelled) return;

        if (res.success && Array.isArray(res.slots) && res.slots.length > 0) {
          setBackendSlots(res.slots);
          setIsDoctorOffDutyOnSelectedDate(false);
          setSlotsError(null);
        } else if (res.isDoctorOffDuty || (res.success && Array.isArray(res.slots) && res.slots.length === 0)) {
          setBackendSlots([]);
          setIsDoctorOffDutyOnSelectedDate(true);
          setSlotsError(res.message || 'No slots on this date. Doctor does not work that day.');
        } else {
          setBackendSlots([]);
          setSlotsError(res.message || 'Unable to retrieve slots for this doctor.');
        }
      } catch (err) {
        if (!isCancelled) {
          setBackendSlots([]);
          setSlotsError(err.message || 'Failed to check doctor slots.');
        }
      } finally {
        if (!isCancelled) {
          setIsLoadingSlots(false);
        }
      }
    };

    loadDynamicSlots();

    return () => {
      isCancelled = true;
    };
  }, [selectedDoctorId, selectedDate, slotsReloadKey]);

  // Group real-time slots into morning (< 12:00) and afternoon/evening (>= 12:00)
  const realTimeSlots = useMemo(() => {
    if (!backendSlots || backendSlots.length === 0) {
      return { morning: [], afternoon: [], totalAvailable: 0, totalBooked: 0 };
    }

    const morning = [];
    const afternoon = [];
    let totalAvailable = 0;
    let totalBooked = 0;

    backendSlots.forEach((item) => {
      const slotTimeRaw = item.SlotTime || '';
      const [hStr] = slotTimeRaw.split(':');
      const hour = parseInt(hStr, 10);
      const label12h = formatSlotTime12h(slotTimeRaw);
      const isBooked = item.SlotStatus === 'Booked';
      const isPassed = isSelectedDateToday && isSlotPassed(label12h, selectedDate);
      const isSelectable = !isBooked && !isPassed;

      if (isBooked) totalBooked++;
      if (isSelectable) totalAvailable++;

      const slotObj = {
        rawTime: slotTimeRaw,
        label: label12h,
        status: item.SlotStatus,
        isBooked,
        isPassed,
        isSelectable,
      };

      if (!isNaN(hour) && hour < 12) {
        morning.push(slotObj);
      } else {
        afternoon.push(slotObj);
      }
    });

    return { morning, afternoon, totalAvailable, totalBooked };
  }, [backendSlots, isSelectedDateToday, selectedDate, currentTimeTick]);

  // Check if doctor is available on the selected date (authoritative check from backend API)
  const isSelectedDateDoctorWorkingDay = useMemo(() => {
    if (!selectedDocObj || !selectedDate) return false;
    if (isDoctorOffDutyOnSelectedDate) return false;
    if (backendSlots.length > 0) return true;
    if (isLoadingSlots) return true;
    return isDoctorAvailableOnDate(selectedDocObj, selectedDate);
  }, [selectedDocObj, selectedDate, isDoctorOffDutyOnSelectedDate, backendSlots, isLoadingSlots]);

  // Deselect timeSlot if it is already booked in the backend
  useEffect(() => {
    if (selectedTimeSlot && backendSlots.length > 0) {
      const rawSlot = convertTo24Hour(selectedTimeSlot);
      const match = backendSlots.find((s) => s.SlotTime === rawSlot || formatSlotTime12h(s.SlotTime) === selectedTimeSlot);
      if (match && match.SlotStatus === 'Booked') {
        setValue('timeSlot', '', { shouldValidate: false });
      }
    }
  }, [backendSlots, selectedTimeSlot, setValue]);

  // Standard consultation session slots (used for initial calendar calculations)
  const dynamicSlots = useMemo(() => {
    return {
      morning: ['09:30 AM', '10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM'],
      afternoon: ['12:00 PM', '12:30 PM', '02:00 PM', '02:30 PM', '03:00 PM', '03:30 PM', '04:00 PM', '04:30 PM'],
    };
  }, []);

  // Earliest upcoming available date for this doctor from today onwards
  const earliestAvailableDate = useMemo(() => {
    if (!selectedDocObj) return todayStr;
    return findEarliestAvailableDate(selectedDocObj, todayStr, dynamicSlots);
  }, [selectedDocObj, todayStr, dynamicSlots]);

  // Check if today has concluded all consultation slots
  const isTodayAllSlotsPassed = useMemo(() => {
    if (!isSelectedDateToday) return false;
    if (backendSlots.length > 0) {
      return realTimeSlots.totalAvailable === 0;
    }
    const allSlots = [...(dynamicSlots.morning || []), ...(dynamicSlots.afternoon || [])];
    return allSlots.length > 0 && allSlots.every((s) => isSlotPassed(s, todayStr));
  }, [isSelectedDateToday, backendSlots, realTimeSlots, dynamicSlots, todayStr, currentTimeTick]);

  // Filter out completed times so they are not shown for the selected date
  const availableSlots = useMemo(() => {
    if (!selectedDate || !isSelectedDateDoctorWorkingDay) {
      return { morning: [], afternoon: [] };
    }
    return {
      morning: dynamicSlots.morning.filter((slot) => !isSlotPassed(slot, selectedDate)),
      afternoon: dynamicSlots.afternoon.filter((slot) => !isSlotPassed(slot, selectedDate)),
    };
  }, [dynamicSlots, selectedDate, isSelectedDateDoctorWorkingDay, currentTimeTick]);

  // Upcoming 7 days strip starting strictly from today (completed past dates never shown)
  const next7Days = useMemo(() => {
    const list = [];
    const today = parseLocalDate(todayStr);
    if (!today) return [];

    for (let i = 0; i < 7; i++) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
      const dateStr = formatLocalDate(d);
      const dayAbbr = DAY_ABBRS[d.getDay()];
      const dayFull = DAY_FULL_NAMES[d.getDay()];
      const isDocAvailable = selectedDocObj ? isDoctorAvailableOnDate(selectedDocObj, dateStr) : true;

      const isToday = dateStr === todayStr;
      const isTomorrow = dateStr === tomorrowStr;
      let isExpired = false;
      if (isToday) {
        const allSlots = [...(dynamicSlots.morning || []), ...(dynamicSlots.afternoon || [])];
        if (allSlots.length > 0 && allSlots.every((s) => isSlotPassed(s, todayStr))) {
          isExpired = true;
        }
      }

      list.push({
        dateStr,
        dayAbbr,
        dayFull,
        dayNumber: d.getDate(),
        monthName: MONTH_SHORT[d.getMonth()],
        isToday,
        isTomorrow,
        isDocAvailable,
        isExpired,
        label: isToday ? 'Today' : isTomorrow ? 'Tomorrow' : dayAbbr,
      });
    }
    return list;
  }, [todayStr, tomorrowStr, selectedDocObj, dynamicSlots, currentTimeTick]);

  // Selected date components for single date presentation when chosen from calendar
  const selectedDateParts = useMemo(() => {
    if (!selectedDate) return { day: '', month: '', year: '' };
    const parsed = parseLocalDate(selectedDate);
    if (!parsed) return { day: '', month: '', year: '' };
    return {
      day: parsed.getDate(),
      month: MONTH_SHORT[parsed.getMonth()],
      year: parsed.getFullYear(),
    };
  }, [selectedDate]);

  const isDateOutsideStrip = useMemo(() => {
    if (!selectedDate) return false;
    return !next7Days.some((d) => d.dateStr === selectedDate);
  }, [selectedDate, next7Days]);

  const showOnlySelectedDate = isManualCalendarDate || isDateOutsideStrip;

  const isManualDateDocAvailable = useMemo(() => {
    return selectedDocObj ? isDoctorAvailableOnDate(selectedDocObj, selectedDate) : true;
  }, [selectedDocObj, selectedDate]);

  const isManualDateExpired = selectedDate === todayStr && isTodayAllSlotsPassed;

  // If the currently selected timeSlot has already passed, or doctor is not on duty, clear it
  useEffect(() => {
    if (selectedTimeSlot) {
      if (!isSelectedDateDoctorWorkingDay || isSlotPassed(selectedTimeSlot, selectedDate)) {
        setValue('timeSlot', '', { shouldValidate: false });
      }
    }
  }, [selectedDate, selectedTimeSlot, isSelectedDateDoctorWorkingDay, setValue, currentTimeTick]);

  // Automatically select the doctor's earliest upcoming available date when a doctor is selected/changed
  useEffect(() => {
    if (selectedDocObj) {
      const isDateValid =
        selectedDate &&
        selectedDate >= todayStr &&
        isDoctorAvailableOnDate(selectedDocObj, selectedDate);

      const isTodayPassed =
        selectedDate === todayStr &&
        [...dynamicSlots.morning, ...dynamicSlots.afternoon].every((s) => isSlotPassed(s, todayStr));

      if (!isDateValid || isTodayPassed) {
        const earliest = findEarliestAvailableDate(selectedDocObj, todayStr, dynamicSlots);
        if (earliest) {
          setValue('appointmentDate', earliest, { shouldValidate: true });
          setValue('timeSlot', '', { shouldValidate: false });
          setIsManualCalendarDate(false);
        }
      }
    }
  }, [selectedDoctorId]);

  // Reset doctorId when stream changes if current doctor doesn't belong to the newly selected stream
  useEffect(() => {
    if (selectedDoctorId && selectedSpecialityId && !isLoadingDoctors && doctorsList.length > 0) {
      const isDocInList = filteredDoctors.some(
        (d) => String(d.id) === String(selectedDoctorId)
      );
      if (!isDocInList) {
        setValue('doctorId', '');
        setValue('appointmentDate', '');
        setValue('timeSlot', '');
      }
    }
  }, [selectedSpecialityId, filteredDoctors, selectedDoctorId, isLoadingDoctors, doctorsList.length, setValue]);

  // Prefill handling
  useEffect(() => {
    if (appointmentPrefill?.specialityId) {
      setValue('specialityId', appointmentPrefill.specialityId);
    }
    if (appointmentPrefill?.doctorId) {
      setValue('doctorId', Number(appointmentPrefill.doctorId));
    }
  }, [appointmentPrefill, setValue]);

  // Advance to Screen 2 after validating Patient Details
  const handleGoToScreen2 = async () => {
    setSubmitError(null);
    const isValidScreen1 = await trigger([
      'patientName',
      'patientEmail',
      'patientPhone',
      'dateOfBirth',
      'gender',
      'reasonForVisit',
    ]);
    if (isValidScreen1) {
      setCurrentScreen(2);
    }
  };

  // Submit real booking to backend API
  const onSubmit = async (data) => {
    setSubmitError(null);
    setLastSubmissionData(data);
    clearErrors();

    // 1. Clinical stream validation
    if (!data.specialityId) {
      setError('specialityId', { message: 'Please select a clinical specialty / department' });
      return;
    }

    // 2. Doctor validation
    if (!data.doctorId) {
      setError('doctorId', { message: 'Please select an attending doctor' });
      return;
    }

    // 3. Appointment date validation
    if (!data.appointmentDate) {
      setError('appointmentDate', { message: 'Please select an appointment date' });
      return;
    }

    if (data.appointmentDate < todayStr) {
      setError('appointmentDate', { message: 'Appointment date cannot be in the past. Please select an upcoming date.' });
      return;
    }

    if (selectedDocObj && (selectedDocObj.isActive === false || selectedDocObj.status === 'Inactive' || selectedDocObj.dutyStatus === 'Inactive')) {
      const notAvailMsg = `${selectedDocObj.name} is currently not available for consultations.`;
      setError('doctorId', { message: notAvailMsg });
      setSubmitError(notAvailMsg);
      return;
    }

    if (isDoctorOffDutyOnSelectedDate) {
      const dayName = getDayFullName(data.appointmentDate);
      const notAvailMsg = `${selectedDocObj?.name || 'Doctor'} is not available on ${dayName} (${data.appointmentDate}). No consultation slots on this date.`;
      setError('appointmentDate', {
        message: notAvailMsg,
      });
      setSubmitError(notAvailMsg);
      return;
    }

    // 4. Time slot validation
    if (!data.timeSlot) {
      setError('timeSlot', { message: 'Please select an available consultation time slot' });
      return;
    }

    if (backendSlots.length > 0) {
      const rawSlot = convertTo24Hour(data.timeSlot);
      const chosen = backendSlots.find((s) => s.SlotTime === rawSlot || formatSlotTime12h(s.SlotTime) === data.timeSlot);
      if (chosen && chosen.SlotStatus === 'Booked') {
        const msg = `Selected slot (${data.timeSlot}) is already booked. Please choose an open slot.`;
        setError('timeSlot', { message: msg });
        setSubmitError(msg);
        return;
      }
    }

    if (isSlotPassed(data.timeSlot, data.appointmentDate)) {
      setError('timeSlot', { message: 'This consultation slot has already concluded. Please choose an upcoming slot.' });
      return;
    }

    const time24 = convertTo24Hour(data.timeSlot);
    const appointmentDateTime = `${data.appointmentDate}T${time24}`;

    const chosenDoctor =
      doctorsList.find((d) => String(d.id) === String(data.doctorId)) ||
      selectedDocObj;
    const rawDept = chosenDoctor?.DepartmentId ?? chosenDoctor?.departmentId ?? selectedSpecObj?.DepartmentId ?? selectedSpecObj?.departmentId ?? null;
    const departmentId =
      rawDept !== null && rawDept !== undefined && String(rawDept).trim() !== '' && !Number.isNaN(Number(rawDept))
        ? Number(rawDept)
        : undefined;

    const apiPayload = {
      fullName: data.patientName.trim(),
      phone: data.patientPhone.trim(),
      dateOfBirth: data.dateOfBirth,
      gender: data.gender,
      doctorId: Number(data.doctorId),
      appointmentDateTime,
    };

    if (data.patientEmail && data.patientEmail.trim()) {
      apiPayload.email = data.patientEmail.trim().toLowerCase();
    }
    if (departmentId) {
      apiPayload.departmentId = departmentId;
    }
    if (data.reasonForVisit && data.reasonForVisit.trim()) {
      apiPayload.reason = data.reasonForVisit.trim();
    }

    const synchronizeAndCompleteAppointment = (appointmentId, patientMRN, confirmedDoctor, backendData = {}) => {
      // 1. Calculate endTime (30 min slot)
      const [sh, sm] = time24.split(':').map(Number);
      const endTotal = (sh || 9) * 60 + (sm || 0) + 30;
      const endH = String(Math.floor(endTotal / 60)).padStart(2, '0');
      const endM = String(endTotal % 60).padStart(2, '0');
      const endTime24 = `${endH}:${endM}`;

      const doctorName = confirmedDoctor?.name || 'Dr. Attending Specialist';
      const doctorDept = confirmedDoctor?.specialty || confirmedDoctor?.department || 'Cardiology';
      const docFee = getDoctorFee(confirmedDoctor);
      const docRoom = confirmedDoctor?.roomNumber || confirmedDoctor?.opdCabin || 'OPD Suite 201';

      // 2. Synchronize to Doctor Portal Schedule Events (for Schedule Timeline & Reminders Bell)
      const newScheduleEvent = {
        id: `apt-evt-${appointmentId}`,
        appointmentId,
        title: `Consultation - ${data.patientName}`,
        patientName: data.patientName,
        patientId: patientMRN,
        doctorId: Number(data.doctorId),
        doctorName,
        date: data.appointmentDate,
        startTime: time24,
        endTime: endTime24,
        duration: '30 min',
        type: 'consultation',
        status: 'Scheduled',
        priority: 'routine',
        location: docRoom,
        notes: data.reasonForVisit || 'Landing page patient consultation reservation',
        reminder: '15m',
        phone: data.patientPhone,
        email: data.patientEmail,
        createdAt: new Date().toISOString(),
        isRead: false,
      };

      try {
        const savedEvents = localStorage.getItem('doctor_schedule_events_v2');
        const eventsList = savedEvents ? JSON.parse(savedEvents) : [];
        localStorage.setItem(
          'doctor_schedule_events_v2',
          JSON.stringify([
            newScheduleEvent,
            ...eventsList.filter((e) => e.id !== newScheduleEvent.id),
          ])
        );
      } catch (e) {
        console.warn('Could not save doctor schedule event:', e);
      }

      // 3. Synchronize to Doctor Portal Appointments List
      const newDoctorAppointment = {
        id: `apt-${appointmentId}`,
        patientId: patientMRN,
        patientName: data.patientName,
        age: calculatedAge || 30,
        gender: data.gender || 'Male',
        bloodGroup: data.bloodGroup || 'O+',
        phone: data.patientPhone,
        email: data.patientEmail,
        doctorId: Number(data.doctorId),
        doctorName,
        time: data.timeSlot,
        date: data.appointmentDate,
        type: 'General Consultation',
        status: 'Scheduled',
        chiefComplaints: data.reasonForVisit || 'Consultation review',
        paymentStatus: 'Paid Online',
        priority: 'Routine',
        roomNumber: docRoom,
      };

      try {
        const savedApts = localStorage.getItem('doctor_appointments_v2');
        const aptsList = savedApts ? JSON.parse(savedApts) : [];
        localStorage.setItem(
          'doctor_appointments_v2',
          JSON.stringify([
            newDoctorAppointment,
            ...aptsList.filter((a) => a.id !== newDoctorAppointment.id),
          ])
        );
      } catch (e) { }

      // 4. Save anchor date so Doctor Portal Schedule opens right onto this appointment's date
      try {
        localStorage.setItem('doctor_schedule_target_date', data.appointmentDate);
      } catch (e) { }

      // 5. Synchronize to SuperAdmin Appointments Roster
      try {
        const savedLunar = localStorage.getItem('lunar_appointments_v2');
        const lunarList = savedLunar ? JSON.parse(savedLunar) : [];
        const adminApt = {
          id: `apt-sa-${appointmentId}`,
          patientId: patientMRN,
          patientName: data.patientName,
          age: calculatedAge || 30,
          gender: data.gender || 'Male',
          bloodGroup: data.bloodGroup || 'O+',
          contact: data.patientPhone,
          doctorId: String(data.doctorId),
          doctorName,
          department: doctorDept,
          date: data.appointmentDate,
          time: data.timeSlot,
          type: 'OPD Consultation',
          status: 'Confirmed',
          fee: docFee,
          paymentStatus: 'Paid',
          notes: data.reasonForVisit || '',
        };
        localStorage.setItem(
          'lunar_appointments_v2',
          JSON.stringify([adminApt, ...lunarList])
        );
      } catch (e) { }

      // 6. Broadcast real-time sync events across windows/tabs
      window.dispatchEvent(
        new CustomEvent('hms_appointment_booked', { detail: newScheduleEvent })
      );
      window.dispatchEvent(new CustomEvent('storage'));

      setApiSuccessData({
        ...backendData,
        AppointmentId: appointmentId,
        PatientMRN: patientMRN,
        DoctorName: doctorName,
        ConsultationFee: docFee,
        RoomNumber: docRoom,
        AppointmentStatus: 'Confirmed',
      });
      setIsSubmitted(true);
    };

    setIsSubmitting(true);
    try {
      const response = await bookAppointmentFromLanding(apiPayload);

      // Strict validation: ONLY show confirmation / Consultation Pass if the backend returned success: true (HTTP 200/201)
      if (response && response.success === true) {
        const resData = response.data || response || {};
        const appointmentId =
          resData?.AppointmentId ??
          resData?.appointmentId ??
          resData?.id;
        const patientMRN =
          resData?.PatientMRN ??
          resData?.patientMRN ??
          resData?.mrn;

        const confirmedDoctor =
          doctorsList.find((d) => String(d.id) === String(data.doctorId)) ||
          selectedDocObj;

        synchronizeAndCompleteAppointment(
          appointmentId || `APT-${Date.now().toString().slice(-4)}`,
          patientMRN || `MRN-${data.patientPhone.replace(/\D/g, '').slice(-6) || '992140'}`,
          confirmedDoctor,
          resData
        );
      } else {
        const errorMsg = response?.message || 'Appointment was not confirmed by the hospital database. Please try again.';
        setSubmitError(errorMsg);
      }
    } catch (err) {
      console.warn('Backend booking failed:', err);

      const errorMessage =
        err.serverData?.message ||
        err.serverData?.error ||
        err.message ||
        'Unable to reserve appointment at this time. Please try again.';

      // Surface exact API response message
      setSubmitError(errorMessage);

      // Map specific field errors directly onto the form fields
      if (err.status === 409 || err.isSlotConflict || /slot|already booked|conflict|taken/i.test(errorMessage)) {
        setError('timeSlot', { message: errorMessage });
      } else if (err.status === 404 || err.isDoctorUnavailable || /doctor|not available|off-duty|schedule/i.test(errorMessage)) {
        setError('doctorId', { message: errorMessage });
        setError('appointmentDate', { message: errorMessage });
      }

      // Handle validation errors from backend (422) if specific fields failed
      if (err.errors && Array.isArray(err.errors)) {
        err.errors.forEach((e) => {
          if (e.field === 'fullName') setError('patientName', { message: e.message });
          else if (e.field === 'email') setError('patientEmail', { message: e.message });
          else if (e.field === 'phone') setError('patientPhone', { message: e.message });
          else if (e.field === 'doctorId') setError('doctorId', { message: e.message });
          else if (e.field === 'appointmentDateTime') {
            setError('appointmentDate', { message: e.message });
            setError('timeSlot', { message: e.message });
          }
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyMRN = (mrnText) => {
    if (!mrnText) return;
    navigator.clipboard.writeText(mrnText);
    setCopiedMRN(true);
    setTimeout(() => setCopiedMRN(false), 2000);
  };

  const handlePrintPass = () => {
    printConsultationPass({
      tokenRef: apiSuccessData?.PatientMRN || `APT-${apiSuccessData?.AppointmentId || '2026'}`,
      patientName: patientName || 'Patient',
      patientEmail: patientEmail || 'patient@example.com',
      patientPhone: patientPhone || '+91 98765 43210',
      patientAge: calculatedAge || 30,
      gender: selectedGender || 'Male',
      reasonForVisit:
        watch('reasonForVisit') || 'General clinical evaluation and specialist consultation',
      doctorName: selectedDocObj?.name || 'Dr. Radhakrishnan K',
      doctorTitle: selectedDocObj?.title || 'Attending Specialist',
      doctorSpecialty: selectedSpecObj?.name || 'Cardiology & Cardiac Sciences',
      consultationFee: selectedDocFee ?? apiSuccessData?.ConsultationFee ?? null,
      appointmentDate: selectedDate,
      timeSlot: selectedTimeSlot,
      venue: selectedDocObj?.opdCabin
        ? `Outpatient Pavilion • ${selectedDocObj.opdCabin}`
        : 'Outpatient Pavilion • Floor 2 • Suite 201',
    });
  };

  const handleDownloadPass = () => {
    downloadConsultationPass({
      tokenRef: apiSuccessData?.PatientMRN || `APT-${apiSuccessData?.AppointmentId || '2026'}`,
      patientName: patientName || 'Patient',
      patientEmail: patientEmail || 'patient@example.com',
      patientPhone: patientPhone || '+91 98765 43210',
      patientAge: calculatedAge || 30,
      gender: selectedGender || 'Male',
      reasonForVisit:
        watch('reasonForVisit') || 'General clinical evaluation and specialist consultation',
      doctorName: selectedDocObj?.name || 'Dr. Radhakrishnan K',
      doctorTitle: selectedDocObj?.title || 'Attending Specialist',
      doctorSpecialty: selectedSpecObj?.name || 'Cardiology & Cardiac Sciences',
      consultationFee: selectedDocFee ?? apiSuccessData?.ConsultationFee ?? null,
      appointmentDate: selectedDate,
      timeSlot: selectedTimeSlot,
      venue: selectedDocObj?.opdCabin
        ? `Outpatient Pavilion • ${selectedDocObj.opdCabin}`
        : 'Outpatient Pavilion • Floor 2 • Suite 201',
    });
  };

  return (
    <div className={isModal ? 'w-full h-full flex flex-col' : 'w-full'}>
      {isSubmitted ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className={`bg-white text-slate-900 ${isModal
            ? 'p-5 sm:p-7 max-h-[88vh] overflow-y-auto space-y-5 rounded-2xl sm:rounded-3xl'
            : 'p-6 sm:p-10 rounded-3xl border border-teal-500/30 shadow-2xl space-y-6'
            }`}
        >
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 sm:pb-6 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-md shadow-emerald-700/20 shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[10px] font-mono uppercase tracking-widest text-emerald-800 font-bold px-2 py-0.5 bg-emerald-50 rounded border border-emerald-200">
                  APPOINTMENT CONFIRMED • ID #{apiSuccessData?.AppointmentId}
                </span>
                <h3 className="text-xl sm:text-2xl font-black text-slate-900 uppercase font-sans mt-0.5">
                  Digital Consultation Pass
                </h3>
                {apiSuccessData?.isOfflineSync && (
                  <div className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200/80 px-2 py-0.5 rounded-md">
                    <Info className="w-3 h-3 text-amber-600 shrink-0" />
                    <span>Local Mode: Live server was unreachable. Synced to Doctor &amp; SuperAdmin portals.</span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-3">
              <div className="text-left sm:text-right bg-slate-50 p-2 sm:p-2.5 rounded-xl border border-slate-200/80">
                <span className="text-[10px] font-mono text-slate-400 block uppercase">
                  Patient MRN
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs sm:text-sm font-mono font-black text-teal-800 truncate max-w-[170px] sm:max-w-[210px]">
                    {apiSuccessData?.PatientMRN || 'CONFIRMED'}
                  </span>
                  {apiSuccessData?.PatientMRN && (
                    <button
                      type="button"
                      onClick={() => handleCopyMRN(apiSuccessData.PatientMRN)}
                      className="text-slate-400 hover:text-teal-700 transition-colors p-1"
                      title="Copy MRN"
                    >
                      {copiedMRN ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                </div>
              </div>

              {isModal && onCloseModal && (
                <button
                  type="button"
                  onClick={() => {
                    setIsSubmitted(false);
                    setCurrentScreen(1);
                    onCloseModal();
                  }}
                  className="no-print p-2 rounded-xl text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer border border-transparent hover:border-slate-200"
                  aria-label="Close modal"
                >
                  <X className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>

          {/* Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Doctor Info */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 font-bold block">
                Attending Specialist (Hospital Database)
              </span>
              <div className="flex items-center gap-3">
                <img
                  src={resolveDoctorProfileImage(selectedDocObj) || selectedDocObj?.avatar || selectedDocObj?.image || '/assets/doctor-profile.png'}
                  alt={selectedDocObj?.name}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = '/assets/doctor-profile.png';
                  }}
                  className="w-14 h-14 rounded-xl object-cover object-top border border-slate-200 shrink-0"
                />
                <div>
                  <h4 className="text-sm font-bold text-slate-900 font-sans">
                    {selectedDocObj?.name}
                  </h4>
                  <p className="text-xs text-teal-700 font-medium">{selectedDocObj?.specialty || selectedSpecObj?.name}</p>
                  <p className="text-[11px] text-slate-500 font-mono">
                    {Array.isArray(selectedDocObj?.qualifications)
                      ? selectedDocObj.qualifications.join(', ')
                      : (selectedDocObj?.qualification || 'MBBS, MD')}{' '}
                    • {selectedDocObj?.experience || 5} Yrs Exp
                  </p>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between text-xs font-mono">
                <span className="text-slate-500 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-teal-600" />
                  <span>{selectedDate}</span>
                </span>
                <span className="font-bold text-teal-800 bg-teal-100/70 px-2 py-0.5 rounded border border-teal-200">
                  {selectedTimeSlot}
                </span>
              </div>
            </div>

            {/* Patient & Venue */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 font-bold block">
                Patient & OPD Suite
              </span>
              <div className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400 font-mono">Patient:</span>
                  <span className="font-bold text-slate-900">{patientName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-mono">Contact:</span>
                  <span className="text-slate-700 font-mono">{patientPhone}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-mono">Age & Gender:</span>
                  <span className="font-bold text-slate-800 font-mono">
                    {calculatedAge !== null && calculatedAge > 0
                      ? `${calculatedAge} yrs`
                      : calculatedAge === 0
                        ? '< 1 yr'
                        : 'Adult'}{' '}
                    • {selectedGender || 'Male'}
                  </span>
                </div>
                {selectedDocFee != null && (
                  <div className="flex justify-between">
                    <span className="text-slate-400 font-mono">Consultation Fee:</span>
                    <span className="text-emerald-700 font-mono font-bold">
                      ₹{selectedDocFee.toLocaleString('en-IN')}
                    </span>
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-200/60 flex items-center gap-1.5 text-xs text-teal-800 font-mono">
                <MapPin className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                <span>
                  {selectedDocObj?.opdCabin
                    ? `Outpatient Pavilion • ${selectedDocObj.opdCabin}`
                    : 'Outpatient Pavilion • Floor 2 • Suite 201'}
                </span>
              </div>
            </div>
          </div>

          {/* Action Bar */}
          <div className="p-4 rounded-2xl bg-teal-50/70 border border-teal-200/80 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-xs">
              <div className="p-2 bg-white rounded-xl border border-teal-200 shadow-2xs shrink-0">
                <QrCode className="w-8 h-8 text-teal-700" />
              </div>
              <div>
                <p className="font-bold text-slate-900">Direct Database Reservation Saved</p>
                <p className="text-[11px] text-slate-500 font-mono">
                  Appointment status:{' '}
                  <span className="text-emerald-700 font-bold">
                    {apiSuccessData?.AppointmentStatus || 'Scheduled'}
                  </span>{' '}
                  • Present MRN at reception desk.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 no-print">
              <button
                type="button"
                onClick={handlePrintPass}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-white rounded-xl border border-slate-200 text-xs font-mono font-bold text-slate-700 hover:text-teal-700 hover:border-teal-400 hover:bg-teal-50/50 shadow-2xs cursor-pointer transition-all active:scale-98"
                title="Print or Save as PDF"
              >
                <Printer className="w-3.5 h-3.5 text-teal-600" />
                <span>Print / Save PDF</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadPass}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-white rounded-xl border border-slate-200 text-xs font-mono font-bold text-slate-700 hover:text-teal-700 hover:border-teal-400 hover:bg-teal-50/50 shadow-2xs cursor-pointer transition-all active:scale-98"
                title="Download Pass Slip"
              >
                <Download className="w-3.5 h-3.5 text-teal-600" />
                <span>Download Slip</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsSubmitted(false);
                  setCurrentScreen(1);
                  if (onCloseModal) onCloseModal();
                }}
                className="px-4 py-2 bg-teal-700 text-white rounded-xl text-xs font-mono font-bold uppercase hover:bg-teal-800 transition-all cursor-pointer shadow-xs active:scale-98"
              >
                Done
              </button>
            </div>
          </div>
        </motion.div>
      ) : (
        <div
          className={
            isModal
              ? 'flex flex-col h-full max-h-[92vh] overflow-hidden bg-white text-slate-900'
              : 'bg-white rounded-3xl p-6 sm:p-8 md:p-10 border border-teal-500/20 shadow-xl text-slate-900 relative'
          }
        >
          {/* Header */}
          <div
            className={
              isModal
                ? 'px-5 pt-5 pb-3 sm:px-8 sm:pt-6 sm:pb-4 border-b border-slate-100 shrink-0 bg-white'
                : 'mb-8 pb-6 border-b border-slate-100'
            }
          >
            <div className="flex items-center justify-between mb-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-mono font-bold uppercase text-teal-800 tracking-wider">
                  <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                  <span>STEP 0{currentScreen} OF 02</span>
                </div>
                <h3 className="text-lg sm:text-2xl font-black text-slate-900 uppercase font-sans mt-0.5">
                  {currentScreen === 1 ? 'Patient Details' : 'Doctor & Schedule'}
                </h3>
              </div>

              <div className="flex items-center gap-2 sm:gap-3">
                <div className="hidden sm:flex items-center gap-1.5 text-xs font-mono text-slate-500 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200/60">
                  <ShieldCheck className="w-4 h-4 text-teal-600" />
                  <span>Booking for a patient</span>
                </div>
                {isModal && onCloseModal && (
                  <button
                    type="button"
                    onClick={onCloseModal}
                    className="p-1.5 sm:p-2 rounded-xl text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer border border-transparent hover:border-slate-200"
                    aria-label="Close modal"
                  >
                    <X className="w-5 h-5" />
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <div
                  className={`h-1.5 sm:h-2 rounded-full transition-all duration-400 ${currentScreen >= 1 ? 'bg-teal-600' : 'bg-slate-200'
                    }`}
                />
                <span
                  className={`text-[10px] font-mono font-bold uppercase ${currentScreen === 1 ? 'text-teal-800' : 'text-slate-400'
                    }`}
                >
                  1. Patient Details
                </span>
              </div>
              <div className="space-y-1">
                <div
                  className={`h-1.5 sm:h-2 rounded-full transition-all duration-400 ${currentScreen >= 2 ? 'bg-teal-600' : 'bg-slate-200'
                    }`}
                />
                <span
                  className={`text-[10px] font-mono font-bold uppercase ${currentScreen === 2 ? 'text-teal-800' : 'text-slate-400'
                    }`}
                >
                  2. Doctor & Schedule
                </span>
              </div>
            </div>
          </div>

          {/* Submission Error Banner */}
          {submitError && (
            <div className="mx-5 sm:mx-8 mt-3 p-3 sm:p-3.5 bg-rose-50 border border-rose-300 rounded-xl text-xs text-rose-800 flex items-start gap-2.5 animate-fadeIn shadow-xs">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="font-bold font-sans text-rose-900">Booking Notice</p>
                <p className="font-mono text-[11px] text-rose-800 mt-0.5 break-words">{submitError}</p>
              </div>
              <button
                type="button"
                onClick={() => setSubmitError(null)}
                className="text-rose-400 hover:text-rose-700 text-xs p-1 cursor-pointer transition-colors"
                aria-label="Dismiss error banner"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Scrollable Form Body */}
          <div className={isModal ? 'overflow-y-auto px-5 py-4 sm:px-8 sm:py-5 flex-1' : ''}>
            <form
              onSubmit={handleSubmit(onSubmit)}
              className={isModal ? 'space-y-3.5 sm:space-y-4' : 'space-y-6'}
            >
              <AnimatePresence mode="wait">
                {currentScreen === 1 && (
                  <motion.div
                    key="screen-1"
                    initial={{ opacity: 0, x: -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -16 }}
                    transition={{ duration: 0.25 }}
                    className={isModal ? 'space-y-3.5 sm:space-y-4' : 'space-y-5'}
                  >
                    {/* Full Name & Email */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                      <div className="space-y-1 sm:space-y-1.5">
                        <label className="flex items-center gap-1.5 text-xs font-mono font-bold text-slate-800 uppercase">
                          <User className="w-3.5 h-3.5 text-teal-600" />
                          <span>Full Patient Name *</span>
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Rahul Sharma"
                          {...register('patientName')}
                          className={`w-full p-2.5 sm:p-3 bg-slate-50 border rounded-xl text-slate-900 text-sm font-sans focus:outline-none focus:ring-2 focus:ring-teal-500/30 ${errors.patientName
                            ? 'border-rose-400 bg-rose-50/20'
                            : 'border-slate-200 focus:border-teal-500'
                            }`}
                        />
                        {errors.patientName && (
                          <p className="text-[11px] font-mono text-rose-600">
                            {errors.patientName.message}
                          </p>
                        )}
                      </div>

                      <div className="space-y-1 sm:space-y-1.5">
                        <label className="flex items-center gap-1.5 text-xs font-mono font-bold text-slate-800 uppercase">
                          <Mail className="w-3.5 h-3.5 text-teal-600" />
                          <span>Email Address *</span>
                        </label>
                        <input
                          type="email"
                          placeholder="rahul@example.com"
                          {...register('patientEmail')}
                          className={`w-full p-2.5 sm:p-3 bg-slate-50 border rounded-xl text-slate-900 text-sm font-sans focus:outline-none focus:ring-2 focus:ring-teal-500/30 ${errors.patientEmail
                            ? 'border-rose-400 bg-rose-50/20'
                            : 'border-slate-200 focus:border-teal-500'
                            }`}
                        />
                        {errors.patientEmail && (
                          <p className="text-[11px] font-mono text-rose-600">
                            {errors.patientEmail.message}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Phone, Date of Birth, Gender */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-4">
                      {/* Phone */}
                      <div className="sm:col-span-5 space-y-1 sm:space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="flex items-center gap-1.5 text-xs font-mono font-bold text-slate-800 uppercase">
                            <Phone className="w-3.5 h-3.5 text-teal-600" />
                            <span>Phone Number *</span>
                          </label>
                          <span className="text-[10px] font-mono text-slate-500">
                            {patientPhone ? `${patientPhone.length}/10 digits` : '10 digits'}
                          </span>
                        </div>
                        <input
                          type="tel"
                          inputMode="numeric"
                          maxLength={10}
                          placeholder="9876543210"
                          {...register('patientPhone', {
                            onChange: (e) => {
                              const digits = e.target.value.replace(/\D/g, '').slice(0, 10);
                              e.target.value = digits;
                              setValue('patientPhone', digits, { shouldValidate: true });
                            },
                          })}
                          onKeyDown={(e) => {
                            if (
                              ['Backspace', 'Tab', 'Enter', 'Delete', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key) ||
                              e.ctrlKey ||
                              e.metaKey
                            ) {
                              return;
                            }
                            if (!/^\d$/.test(e.key)) {
                              e.preventDefault();
                            }
                          }}
                          onPaste={(e) => {
                            e.preventDefault();
                            const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 10);
                            setValue('patientPhone', pasted, { shouldValidate: true });
                          }}
                          className={`w-full p-2.5 sm:p-3 bg-slate-50 border rounded-xl text-slate-900 text-sm font-sans focus:outline-none focus:ring-2 focus:ring-teal-500/30 ${errors.patientPhone
                            ? 'border-rose-400 bg-rose-50/20'
                            : 'border-slate-200 focus:border-teal-500'
                            }`}
                        />
                        {errors.patientPhone && (
                          <p className="text-[11px] font-mono text-rose-600">
                            {errors.patientPhone.message}
                          </p>
                        )}
                      </div>

                      {/* Date of Birth */}
                      <div className="sm:col-span-4 space-y-1 sm:space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="block text-xs font-mono font-bold text-slate-800 uppercase">
                            Date of Birth *
                          </label>
                          {calculatedAge !== null && (
                            <span className="text-[10px] font-mono text-teal-800 font-bold bg-teal-50 px-1.5 py-0.2 rounded border border-teal-200">
                              Age: {calculatedAge}y
                            </span>
                          )}
                        </div>
                        <input
                          type="date"
                          max={todayStr}
                          {...register('dateOfBirth')}
                          className={`w-full p-2.5 sm:p-3 bg-slate-50 border rounded-xl text-slate-900 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-500/30 ${errors.dateOfBirth
                            ? 'border-rose-400 bg-rose-50/20'
                            : 'border-slate-200 focus:border-teal-500'
                            }`}
                        />
                        {errors.dateOfBirth && (
                          <p className="text-[11px] font-mono text-rose-600">
                            {errors.dateOfBirth.message}
                          </p>
                        )}
                      </div>

                      {/* Gender (Male | Female | Other) */}
                      <div className="sm:col-span-3 space-y-1 sm:space-y-1.5">
                        <label className="block text-xs font-mono font-bold text-slate-800 uppercase">
                          Gender *
                        </label>
                        <div className="grid grid-cols-3 gap-1.5">
                          {['Male', 'Female', 'Other'].map((g) => (
                            <button
                              type="button"
                              key={g}
                              onClick={() => setValue('gender', g)}
                              className={`py-2 px-1 rounded-xl text-xs font-mono font-bold transition-all cursor-pointer border text-center ${selectedGender === g
                                ? 'bg-teal-700 text-white border-teal-700 shadow-2xs scale-[1.01]'
                                : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
                                }`}
                            >
                              {g}
                            </button>
                          ))}
                        </div>
                        {errors.gender && (
                          <p className="text-[11px] font-mono text-rose-600">
                            {errors.gender.message}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Reason for Consultation */}
                    <div className="space-y-1 sm:space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="flex items-center gap-1.5 text-xs font-mono font-bold text-slate-800 uppercase">
                          <FileText className="w-3.5 h-3.5 text-teal-600" />
                          <span>Symptoms / Reason for Visit</span>
                        </label>
                        <span className="text-[10px] font-mono text-slate-400">Optional</span>
                      </div>
                      <textarea
                        rows={2}
                        placeholder="Briefly describe your symptoms or reason for visit (max 500 characters)..."
                        {...register('reasonForVisit')}
                        className={`w-full p-2.5 sm:p-3 bg-slate-50 border rounded-xl text-slate-900 text-sm font-sans resize-none focus:outline-none focus:ring-2 focus:ring-teal-500/30 ${errors.reasonForVisit
                          ? 'border-rose-400'
                          : 'border-slate-200 focus:border-teal-500'
                          }`}
                      />
                      {errors.reasonForVisit && (
                        <p className="text-[11px] font-mono text-rose-600">
                          {errors.reasonForVisit.message}
                        </p>
                      )}
                    </div>

                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={handleGoToScreen2}
                        className="w-full py-3.5 sm:py-4 bg-teal-700 hover:bg-teal-800 text-white rounded-xl text-xs sm:text-sm font-mono font-bold uppercase tracking-wider transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-teal-900/10 active:scale-98"
                      >
                        <span>Continue To Doctor & Schedule</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </motion.div>
                )}

                {currentScreen === 2 && (
                  <motion.div
                    key="screen-2"
                    initial={{ opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 16 }}
                    transition={{ duration: 0.25 }}
                    className={isModal ? 'space-y-4' : 'space-y-5'}
                  >
                    {/* Clinical Speciality & Attending Doctor Selection */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {/* Department / Speciality */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-semibold text-slate-700">
                            Department / Speciality <span className="text-rose-500">*</span>
                          </label>
                          {isLoadingDoctors && (
                            <span className="text-[10px] text-teal-600 flex items-center gap-1 font-mono">
                              <Loader2 className="w-3 h-3 animate-spin" />
                              Loading...
                            </span>
                          )}
                        </div>

                        <Autocomplete
                          name="specialityId"
                          value={selectedSpecialityId || ''}
                          onChange={handleDepartmentChange}
                          options={
                            selectedSpecialityId && !specialitiesList.includes(selectedSpecialityId)
                              ? [selectedSpecialityId, ...specialitiesList]
                              : specialitiesList
                          }
                          placeholder={
                            isLoadingDoctors
                              ? 'Loading specialities...'
                              : 'Search or select a speciality'
                          }
                          error={Boolean(errors.specialityId)}
                          disabled={isLoadingDoctors}
                          required
                        />
                        {errors.specialityId && (
                          <p className="text-[11px] font-mono text-rose-600 mt-1">
                            {errors.specialityId.message}
                          </p>
                        )}
                      </div>

                      {/* Attending Doctor */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-semibold text-slate-700">
                            Attending Doctor <span className="text-rose-500">*</span>
                          </label>
                          {isLoadingDoctors && (
                            <span className="text-[10px] text-teal-600 flex items-center gap-1 font-mono">
                              <Loader2 className="w-3 h-3 animate-spin" />
                              Fetching...
                            </span>
                          )}
                        </div>

                        <Autocomplete
                          name="doctorId"
                          value={selectedDoctorId ? String(selectedDoctorId) : ''}
                          onChange={handleDoctorChange}
                          options={filteredDoctors}
                          getOptionLabel={(d) => formatDoctorDisplayName(d.name)}
                          getOptionValue={(d) => String(d.id)}
                          getOptionSubtitle={(d) => {
                            const dept = d.DepartmentName || d.specialty || d.department || d.specialization;
                            const qual = Array.isArray(d.qualifications)
                              ? d.qualifications.join(', ')
                              : d.qualificationDegree || d.qualification;
                            const exp = d.yearsOfExperience ?? d.experience;
                            const days = getDoctorAvailableDays(d).join(', ');
                            const docFee = getDoctorFee(d);
                            const fee = docFee != null ? `₹${docFee.toLocaleString('en-IN')}` : '';
                            return [dept, qual, exp != null && `${exp} Yrs Exp`, fee, days && `Works ${days}`]
                              .filter(Boolean)
                              .join(' • ');
                          }}
                          renderOption={(d, { isSelected }) => <DoctorOption doc={d} isSelected={isSelected} />}
                          placeholder={
                            isLoadingDoctors
                              ? 'Loading doctors...'
                              : selectedSpecialityId
                                ? `Search ${selectedSpecialityId} doctors by name`
                                : 'Search a doctor by name'
                          }
                          error={Boolean(errors.doctorId)}
                          disabled={isLoadingDoctors}
                          required
                        />
                        {errors.doctorId && (
                          <p className="text-[11px] font-mono text-rose-600 mt-1">
                            {errors.doctorId.message}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Progressive Disclosure Gate: Don't show Date and Time Slots blocks until a doctor is selected */}
                    {!selectedDocObj ? (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="p-6 sm:p-7 rounded-2xl bg-gradient-to-br from-slate-50 via-teal-50/20 to-slate-50 border-2 border-dashed border-teal-200/80 text-center space-y-3"
                      >
                        <div className="w-12 h-12 rounded-2xl bg-teal-100/80 text-teal-700 flex items-center justify-center mx-auto shadow-2xs">
                          <Stethoscope className="w-6 h-6 text-teal-700" />
                        </div>
                        <div className="max-w-md mx-auto space-y-1">
                          <h4 className="text-sm sm:text-base font-bold text-slate-900 font-sans">
                            Consultation Schedule &amp; Slots Locked
                          </h4>
                          <p className="text-xs text-slate-500 font-mono">
                            Please select an attending doctor above to view their consultation calendar, working days, and available appointment slots.
                          </p>
                        </div>
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-white rounded-full border border-teal-200 text-[11px] font-mono text-teal-800 font-semibold shadow-2xs">
                          <Calendar className="w-3.5 h-3.5 text-teal-600" />
                          <span>Select a doctor to unlock date &amp; time slots</span>
                        </div>
                      </motion.div>
                    ) : (
                      <motion.div
                        key={`schedule-block-${selectedDoctorId}`}
                        initial={{ opacity: 0, y: 15 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3 }}
                        className="space-y-4"
                      >
                        {/* Active Doctor Schedule Badge Strip */}
                        <div className="p-3 sm:p-3.5 rounded-2xl bg-teal-50/80 border border-teal-200 flex flex-wrap items-center justify-between gap-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <img
                              src={resolveDoctorProfileImage(selectedDocObj) || selectedDocObj.avatar || selectedDocObj.image || '/assets/doctor-profile.png'}
                              alt={selectedDocObj.name}
                              onError={(e) => {
                                e.currentTarget.onerror = null;
                                e.currentTarget.src = '/assets/doctor-profile.png';
                              }}
                              className="w-10 h-10 rounded-xl object-cover object-top border border-teal-200 shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs sm:text-sm font-bold text-slate-900 font-sans truncate">
                                  {selectedDocObj.name}
                                </span>
                                <span className="text-[10px] font-mono font-bold bg-teal-100 text-teal-800 px-2 py-0.5 rounded border border-teal-300">
                                  {selectedDocObj.specialty || selectedDocObj.department}
                                </span>
                              </div>
                              <p className="text-[11px] text-teal-900 font-mono mt-0.5">
                                Consulting Days:{' '}
                                <strong className="text-teal-950 font-bold">{doctorAvailableDays.join(', ')}</strong> •{' '}
                                {(() => {
                                  if (backendSlots.length >= 2) {
                                    const firstT = backendSlots[0]?.SlotTime || '';
                                    const secondT = backendSlots[1]?.SlotTime || '';
                                    const lastT = backendSlots[backendSlots.length - 1]?.SlotTime || '';
                                    const toMin = (s) => {
                                      const [h, m] = String(s).split(':').map(Number);
                                      return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
                                    };
                                    const m1 = toMin(firstT);
                                    const m2 = toMin(secondT);
                                    const mLast = toMin(lastT);
                                    const step = m1 !== null && m2 !== null && m2 > m1 ? m2 - m1 : 15;
                                    if (m1 !== null && mLast !== null) {
                                      const endTotal = mLast + step;
                                      const endStr = `${String(Math.floor(endTotal / 60)).padStart(2, '0')}:${String(endTotal % 60).padStart(2, '0')}`;
                                      return `${formatSlotTime12h(firstT)} - ${formatSlotTime12h(endStr)}`;
                                    }
                                  }
                                  return selectedDocObj.opdTimings || '09:00 AM - 02:00 PM';
                                })()}{' '}
                                • {selectedDocObj.opdCabin || 'OPD Suite 201'}
                              </p>
                            </div>
                          </div>
                          {selectedDocFee != null && (
                            <div className="text-right shrink-0">
                              <span className="text-[10px] font-mono text-slate-400 block uppercase">Fee</span>
                              <span className="text-xs sm:text-sm font-mono font-bold text-emerald-700">
                                ₹{selectedDocFee.toLocaleString('en-IN')}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Section 3: Consultation Date Selection (Dynamic - Future Dates Only) */}
                        <div className="bg-slate-50/70 border border-slate-200/80 rounded-2xl p-3.5 sm:p-4 space-y-3.5">
                          {/* Date Row */}
                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <label className="flex items-center gap-1.5 text-xs font-mono font-bold text-slate-800 uppercase">
                                <Calendar className="w-3.5 h-3.5 text-teal-600" />
                                <span>3. Consultation Date *</span>
                              </label>
                              <span
                                className={`text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full border ${selectedDate && isSelectedDateDoctorWorkingDay
                                  ? 'text-teal-800 bg-teal-100/80 border-teal-300'
                                  : selectedDate && !isSelectedDateDoctorWorkingDay
                                    ? 'text-amber-800 bg-amber-100 border-amber-300'
                                    : 'text-slate-500 bg-slate-100 border-slate-200'
                                  }`}
                              >
                                {selectedDate ? `${formatDisplayDate(selectedDate)} (${selectedDayAbbr})` : 'No Date Selected'}
                              </span>
                            </div>

                            {/* Upcoming 7-Day Interactive Date Strip OR Single Manually Selected Date */}
                            <div className="space-y-1.5 mb-3">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-mono text-slate-500 uppercase tracking-wider block">
                                  {showOnlySelectedDate
                                    ? 'Selected Consultation Date'
                                    : 'Quick Schedule (Upcoming 7 Days)'}
                                </span>
                                {showOnlySelectedDate && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setIsManualCalendarDate(false);
                                      if (isDateOutsideStrip) {
                                        const earliest = findEarliestAvailableDate(selectedDocObj, todayStr, dynamicSlots) || todayStr;
                                        setValue('appointmentDate', earliest, { shouldValidate: true });
                                        setValue('timeSlot', '', { shouldValidate: false });
                                      }
                                    }}
                                    className="text-[10px] font-mono font-bold text-teal-700 hover:text-teal-800 hover:underline flex items-center gap-1 cursor-pointer"
                                  >
                                    <Calendar className="w-3 h-3 text-teal-600" />
                                    <span>Show All 7 Days</span>
                                  </button>
                                )}
                              </div>

                              {showOnlySelectedDate ? (
                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    className="p-2 sm:px-3 sm:py-2 rounded-xl border border-teal-700 bg-teal-700 text-white shadow-sm ring-2 ring-teal-500/30 flex items-center gap-3 cursor-default"
                                  >
                                    <div className="flex flex-col items-start gap-0.5">
                                      <span className="text-[10px] font-mono uppercase font-bold text-teal-100">
                                        {selectedDate === todayStr ? 'Today' : selectedDate === tomorrowStr ? 'Tomorrow' : selectedDayFullName || selectedDayAbbr}
                                      </span>
                                      <span className="text-xs sm:text-sm font-mono font-black">
                                        {selectedDateParts.day} {selectedDateParts.month} {selectedDateParts.year}
                                      </span>
                                    </div>
                                    <span
                                      className={`text-[9px] font-mono px-2 py-0.5 rounded-full font-bold ml-1 ${isDoctorOffDutyOnSelectedDate || !isManualDateDocAvailable
                                        ? 'bg-amber-400 text-amber-950'
                                        : isManualDateExpired
                                          ? 'bg-slate-200 text-slate-700'
                                          : 'bg-white/20 text-white'
                                        }`}
                                    >
                                      {isDoctorOffDutyOnSelectedDate || !isManualDateDocAvailable
                                        ? 'Off Duty'
                                        : isManualDateExpired
                                          ? 'Closed'
                                          : 'Available'}
                                    </span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setIsManualCalendarDate(false);
                                      if (isDateOutsideStrip) {
                                        const earliest = findEarliestAvailableDate(selectedDocObj, todayStr, dynamicSlots) || todayStr;
                                        setValue('appointmentDate', earliest, { shouldValidate: true });
                                        setValue('timeSlot', '', { shouldValidate: false });
                                      }
                                    }}
                                    className="px-3 py-2 text-xs font-mono font-bold text-teal-700 hover:text-teal-800 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs"
                                    title="View all upcoming 7 days"
                                  >
                                    <Calendar className="w-3.5 h-3.5 text-teal-600" />
                                    <span>Show All 7 Days</span>
                                  </button>
                                </div>
                              ) : (
                                <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                                  {next7Days.map((item) => {
                                    const isSelected = selectedDate === item.dateStr;
                                    return (
                                      <button
                                        type="button"
                                        key={item.dateStr}
                                        onClick={() => {
                                          setIsManualCalendarDate(false);
                                          setValue('appointmentDate', item.dateStr, { shouldValidate: true });
                                          setValue('timeSlot', '', { shouldValidate: false });
                                        }}
                                        className={`p-2 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 ${isSelected
                                          ? 'bg-teal-700 text-white border-teal-700 shadow-sm ring-2 ring-teal-500/30'
                                          : item.isDocAvailable && !item.isExpired
                                            ? 'bg-white hover:bg-slate-100 text-slate-800 border-slate-200'
                                            : 'bg-slate-100/80 hover:bg-slate-200/80 text-slate-500 border-slate-200 opacity-75'
                                          }`}
                                      >
                                        <span className={`text-[10px] font-mono uppercase font-bold ${isSelected ? 'text-teal-100' : 'text-slate-500'}`}>
                                          {item.label}
                                        </span>
                                        <span className="text-xs font-mono font-black">
                                          {item.dayNumber} {item.monthName}
                                        </span>
                                        <span
                                          className={`text-[9px] font-mono px-1 py-0.2 rounded font-bold ${isSelected
                                            ? 'bg-white/20 text-white'
                                            : item.isExpired
                                              ? 'bg-slate-200 text-slate-600'
                                              : item.isDocAvailable
                                                ? 'bg-emerald-100 text-emerald-800'
                                                : 'bg-amber-100 text-amber-800'
                                            }`}
                                        >
                                          {item.isExpired ? 'Closed' : item.isDocAvailable ? 'Available' : 'Off Duty'}
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>

                            {/* Custom Date Input for Future Dates */}
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 border-t border-slate-200/60">
                              <span className="text-[11px] font-mono text-slate-500">
                                Or select an upcoming date from calendar (past dates disabled):
                              </span>
                              <div className="relative">
                                <input
                                  type="date"
                                  min={todayStr}
                                  {...register('appointmentDate', {
                                    onChange: (e) => {
                                      const val = e.target.value;
                                      if (val) {
                                        setIsManualCalendarDate(true);
                                        if (val < todayStr) {
                                          setValue('appointmentDate', todayStr, { shouldValidate: true });
                                        } else {
                                          setValue('appointmentDate', val, { shouldValidate: true });
                                        }
                                      }
                                      setValue('timeSlot', '', { shouldValidate: false });
                                    },
                                  })}
                                  className={`w-full sm:w-48 py-2 px-3 bg-white border rounded-xl text-slate-800 font-mono text-xs font-bold focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 cursor-pointer ${errors.appointmentDate ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200'
                                    }`}
                                />
                              </div>
                            </div>

                            {errors.appointmentDate && (
                              <p className="text-[11px] font-mono text-rose-600 mt-1">
                                {errors.appointmentDate.message}
                              </p>
                            )}
                          </div>

                          {/* Direct Feedback Banner at Selection Time */}
                          {selectedDate && isDoctorOffDutyOnSelectedDate && (
                            <motion.div
                              initial={{ opacity: 0, y: -4 }}
                              animate={{ opacity: 1, y: 0 }}
                              className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 space-y-2 animate-fadeIn"
                            >
                              <div className="flex items-start gap-2.5">
                                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-bold text-[10px] font-mono uppercase tracking-wide bg-amber-200/80 text-amber-900 px-2 py-0.5 rounded">
                                      Doctor Not Available on This Date
                                    </span>
                                    <span className="text-xs font-bold">
                                      {selectedDocObj?.name} does not work on {selectedDayFullName} ({selectedDate})
                                    </span>
                                  </div>
                                  <p className="text-[11px] font-mono text-amber-800 mt-1">
                                    {slotsError || 'No consultation slots found on this date. Doctor is off-duty.'}
                                  </p>
                                </div>
                              </div>
                              {earliestAvailableDate && earliestAvailableDate !== selectedDate && (
                                <div className="pt-2 border-t border-amber-200/80 flex items-center justify-between flex-wrap gap-2">
                                  <span className="text-[11px] text-amber-900 font-mono">
                                    Next available date: <strong className="font-bold">{formatDisplayDate(earliestAvailableDate)}</strong>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setValue('appointmentDate', earliestAvailableDate, { shouldValidate: true });
                                      setValue('timeSlot', '', { shouldValidate: false });
                                    }}
                                    className="px-3 py-1.5 bg-amber-700 hover:bg-amber-800 text-white rounded-lg text-xs font-mono font-bold cursor-pointer transition-colors shadow-2xs inline-flex items-center gap-1.5"
                                  >
                                    <span>Jump to Next Available Date</span>
                                    <ChevronRight className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </motion.div>
                          )}

                          {selectedDate && !isDoctorOffDutyOnSelectedDate && !isLoadingSlots && backendSlots.length > 0 && (
                            <div className="p-2.5 px-3 rounded-xl bg-emerald-50/90 border border-emerald-200/90 flex items-center justify-between text-xs text-emerald-900 animate-fadeIn">
                              <div className="flex items-center gap-2">
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                <span className="font-bold font-sans">
                                  {selectedDocObj?.name} is Available on {selectedDayFullName} ({selectedDate})
                                </span>
                              </div>
                              <span className="font-mono text-[11px] text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full font-bold">
                                {realTimeSlots.totalAvailable} of {backendSlots.length} Slots Open
                              </span>
                            </div>
                          )}

                          {/* Time Slots Section */}
                          <div className="pt-3 border-t border-slate-200/60 space-y-2.5">
                            <div className="flex items-center justify-between">
                              <label className="flex items-center gap-1.5 text-xs font-mono font-bold text-slate-800 uppercase">
                                <Clock className="w-3.5 h-3.5 text-teal-600" />
                                <span>
                                  4. Consultation Slot (15-min Live OPD Sessions) *
                                </span>
                              </label>
                              <span className={`text-[11px] font-mono font-bold ${selectedTimeSlot ? 'text-teal-800' : 'text-slate-400'}`}>
                                {selectedTimeSlot ? `Selected: ${selectedTimeSlot}` : 'No Slot Selected'}
                              </span>
                            </div>

                            {isLoadingSlots ? (
                              <div className="p-5 rounded-2xl bg-teal-50/70 border border-teal-200/80 text-center space-y-2 animate-pulse">
                                <Loader2 className="w-5 h-5 animate-spin text-teal-600 mx-auto" />
                                <p className="text-xs font-mono font-bold text-teal-900">
                                  Checking Doctor Availability &amp; Open Slots...
                                </p>
                                <p className="text-[11px] text-teal-700 font-sans">
                                  Querying real-time schedule for {selectedDocObj?.name} on {selectedDayFullName || selectedDate}
                                </p>
                              </div>
                            ) : isDoctorOffDutyOnSelectedDate ? (
                              <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 text-center space-y-1.5 animate-fadeIn">
                                <CalendarX className="w-5 h-5 text-amber-600 mx-auto" />
                                <p className="text-xs font-mono font-bold text-amber-900">
                                  No slots on this date. Doctor does not work on {selectedDayFullName || selectedDate}.
                                </p>
                                <p className="text-[11px] text-amber-700 font-sans">
                                  {slotsError || 'Doctor is off-duty or has no consultation schedule on this date. Please choose an upcoming date above.'}
                                </p>
                              </div>
                            ) : backendSlots.length > 0 && realTimeSlots.totalAvailable === 0 ? (
                              <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 text-center space-y-2 animate-fadeIn">
                                <AlertCircle className="w-5 h-5 text-amber-600 mx-auto" />
                                <p className="text-xs font-mono font-bold text-amber-900">
                                  All consultation slots for {selectedDocObj?.name} on this date are fully booked.
                                </p>
                                <p className="text-[11px] text-amber-700 font-sans">
                                  Please select tomorrow or an upcoming date to reserve an open consultation slot.
                                </p>
                                {earliestAvailableDate && earliestAvailableDate !== selectedDate && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setValue('appointmentDate', earliestAvailableDate, { shouldValidate: true });
                                      setValue('timeSlot', '', { shouldValidate: false });
                                    }}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-teal-700 hover:bg-teal-800 text-white rounded-xl text-xs font-mono font-bold cursor-pointer transition-all shadow-xs"
                                  >
                                    <Calendar className="w-3.5 h-3.5" />
                                    <span>Switch to Next Available Date ({formatDisplayDate(earliestAvailableDate)})</span>
                                  </button>
                                )}
                              </div>
                            ) : (
                              <>
                                {/* Morning Sessions */}
                                {realTimeSlots.morning.length > 0 && (
                                  <div className="space-y-1.5">
                                    <span className="flex items-center gap-1 text-[10px] font-mono text-slate-500 font-semibold uppercase tracking-wider">
                                      <Sun className="w-3 h-3 text-amber-500" />
                                      <span>Morning Sessions</span>
                                    </span>
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                                      {realTimeSlots.morning.map((slot) => {
                                        const isSelected = selectedTimeSlot === slot.label || selectedTimeSlot === slot.rawTime;
                                        return (
                                          <button
                                            type="button"
                                            key={slot.rawTime}
                                            disabled={!slot.isSelectable}
                                            onClick={() => {
                                              if (slot.isSelectable) {
                                                setValue('timeSlot', slot.label, { shouldValidate: true });
                                              }
                                            }}
                                            className={`py-2 px-1.5 rounded-xl text-xs font-mono font-bold transition-all border text-center flex flex-col items-center justify-center gap-0.5 ${isSelected
                                              ? 'bg-teal-700 text-white border-teal-700 shadow-2xs scale-[1.01]'
                                              : slot.isBooked
                                                ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-60'
                                                : slot.isPassed
                                                  ? 'bg-slate-50 text-slate-300 border-slate-200 cursor-not-allowed'
                                                  : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200 cursor-pointer hover:border-teal-300'
                                              }`}
                                            title={slot.isBooked ? 'Slot already booked' : slot.isPassed ? 'Slot concluded' : 'Available slot'}
                                          >
                                            <span className={slot.isBooked ? 'line-through text-slate-400' : ''}>{slot.label}</span>
                                            {slot.isBooked ? (
                                              <span className="text-[8px] font-mono uppercase font-bold text-rose-500 bg-rose-50 px-1 py-0.2 rounded border border-rose-200">
                                                Booked
                                              </span>
                                            ) : (
                                              <span className={`text-[8px] font-mono uppercase ${isSelected ? 'text-teal-100' : 'text-emerald-700'}`}>
                                                Available
                                              </span>
                                            )}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                )}

                                {/* Afternoon & Evening Sessions */}
                                {realTimeSlots.afternoon.length > 0 && (
                                  <div className="space-y-1.5">
                                    <span className="flex items-center gap-1 text-[10px] font-mono text-slate-500 font-semibold uppercase tracking-wider">
                                      <Sunset className="w-3 h-3 text-indigo-500" />
                                      <span>Afternoon &amp; Evening Sessions</span>
                                    </span>
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                                      {realTimeSlots.afternoon.map((slot) => {
                                        const isSelected = selectedTimeSlot === slot.label || selectedTimeSlot === slot.rawTime;
                                        return (
                                          <button
                                            type="button"
                                            key={slot.rawTime}
                                            disabled={!slot.isSelectable}
                                            onClick={() => {
                                              if (slot.isSelectable) {
                                                setValue('timeSlot', slot.label, { shouldValidate: true });
                                              }
                                            }}
                                            className={`py-2 px-1.5 rounded-xl text-xs font-mono font-bold transition-all border text-center flex flex-col items-center justify-center gap-0.5 ${isSelected
                                              ? 'bg-teal-700 text-white border-teal-700 shadow-2xs scale-[1.01]'
                                              : slot.isBooked
                                                ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-60'
                                                : slot.isPassed
                                                  ? 'bg-slate-50 text-slate-300 border-slate-200 cursor-not-allowed'
                                                  : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200 cursor-pointer hover:border-teal-300'
                                              }`}
                                            title={slot.isBooked ? 'Slot already booked' : slot.isPassed ? 'Slot concluded' : 'Available slot'}
                                          >
                                            <span className={slot.isBooked ? 'line-through text-slate-400' : ''}>{slot.label}</span>
                                            {slot.isBooked ? (
                                              <span className="text-[8px] font-mono uppercase font-bold text-rose-500 bg-rose-50 px-1 py-0.2 rounded border border-rose-200">
                                                Booked
                                              </span>
                                            ) : (
                                              <span className={`text-[8px] font-mono uppercase ${isSelected ? 'text-teal-100' : 'text-emerald-700'}`}>
                                                Available
                                              </span>
                                            )}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                )}
                              </>
                            )}

                            {errors.timeSlot && (
                              <p className="text-[11px] font-mono text-rose-600 mt-1">
                                {errors.timeSlot.message}
                              </p>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    )}

                    {/* Section 4: Live Booking Summary Strip */}
                    <div className="p-3 sm:p-3.5 rounded-xl sm:rounded-2xl bg-gradient-to-r from-teal-50 via-teal-50/70 to-emerald-50/50 border border-teal-200/80 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
                          <Sparkles className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="text-[10px] font-mono text-slate-500 block uppercase">
                            Patient
                          </span>
                          <span className="font-bold text-slate-900 truncate max-w-[150px] block">
                            {patientName || 'Enter details'}
                          </span>
                        </div>
                      </div>

                      <div>
                        <span className="text-[10px] font-mono text-slate-500 block uppercase">
                          Doctor
                        </span>
                        <span className="font-bold text-teal-800 truncate max-w-[190px] block">
                          {selectedDocObj
                            ? `${formatDoctorDisplayName(selectedDocObj.name)} (ID: ${selectedDocObj.id})`
                            : '—'}
                        </span>
                      </div>

                      <div className="text-right">
                        <span className="text-[10px] font-mono text-slate-500 block uppercase">
                          {selectedDocFee != null ? 'Fee & Time' : 'Time'}
                        </span>
                        <span className="font-bold font-mono text-teal-900">
                          {selectedDocFee != null ? `₹${selectedDocFee.toLocaleString('en-IN')} • ` : ''}
                          {selectedDate ? formatDisplayDate(selectedDate) : 'Select date'} at {selectedTimeSlot || '—'}
                        </span>
                      </div>
                    </div>

                    {/* Doctor Availability Pre-Submission Validation Notice */}
                    {selectedDocObj && isDoctorOffDutyOnSelectedDate && (
                      <div className="p-3 sm:p-3.5 bg-amber-50 border border-amber-300 rounded-xl text-xs text-amber-900 flex items-start gap-2.5 animate-fadeIn">
                        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-bold font-sans">Doctor Not Available</p>
                          <p className="font-mono text-[11px] text-amber-800 mt-0.5">
                            {slotsError || `${selectedDocObj.name} does not work on ${selectedDayFullName || selectedDate}. No slots on this date.`} Please select an available date above before reserving.
                          </p>
                        </div>
                      </div>
                    )}

                    {selectedDocObj && (selectedDocObj.isActive === false || selectedDocObj.status === 'Inactive' || selectedDocObj.dutyStatus === 'Inactive') && (
                      <div className="p-3 sm:p-3.5 bg-rose-50 border border-rose-300 rounded-xl text-xs text-rose-900 flex items-start gap-2.5 animate-fadeIn">
                        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-bold font-sans">Doctor Not Available</p>
                          <p className="font-mono text-[11px] text-rose-800 mt-0.5">
                            {selectedDocObj.name} is currently not available for consultations. Please choose another attending doctor.
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Section 5: Action Buttons */}
                    <div className="flex items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => setCurrentScreen(1)}
                        disabled={isSubmitting}
                        className="py-3 sm:py-3.5 px-4 sm:px-5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-mono font-bold uppercase transition-all flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
                      >
                        <ChevronLeft className="w-4 h-4" />
                        <span>Back</span>
                      </button>

                      <button
                        type="submit"
                        disabled={
                          isSubmitting ||
                          isLoadingSlots ||
                          !selectedDoctorId ||
                          !selectedDate ||
                          isDoctorOffDutyOnSelectedDate ||
                          !selectedTimeSlot ||
                          (backendSlots.length > 0 && realTimeSlots.totalAvailable === 0) ||
                          (selectedDocObj && (selectedDocObj.isActive === false || selectedDocObj.status === 'Inactive' || selectedDocObj.dutyStatus === 'Inactive'))
                        }
                        className="flex-1 py-3 sm:py-3.5 bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed text-white rounded-xl text-xs sm:text-sm font-mono font-bold uppercase tracking-wider transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-teal-900/10 active:scale-98"
                      >
                        {isSubmitting ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin text-white" />
                            <span>Confirming with Hospital...</span>
                          </>
                        ) : isLoadingSlots ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin text-white" />
                            <span>Checking Availability...</span>
                          </>
                        ) : !selectedDoctorId ? (
                          <>
                            <Stethoscope className="w-4 h-4" />
                            <span>Select Doctor Above</span>
                          </>
                        ) : selectedDocObj && (selectedDocObj.isActive === false || selectedDocObj.status === 'Inactive' || selectedDocObj.dutyStatus === 'Inactive') ? (
                          <>
                            <AlertCircle className="w-4 h-4 text-rose-500" />
                            <span>Doctor Not Available</span>
                          </>
                        ) : !selectedDate ? (
                          <>
                            <Calendar className="w-4 h-4" />
                            <span>Select Consultation Date</span>
                          </>
                        ) : isDoctorOffDutyOnSelectedDate ? (
                          <>
                            <AlertCircle className="w-4 h-4 text-amber-500" />
                            <span>Doctor Not Available on This Date</span>
                          </>
                        ) : backendSlots.length > 0 && realTimeSlots.totalAvailable === 0 ? (
                          <>
                            <AlertCircle className="w-4 h-4 text-amber-500" />
                            <span>All Slots Booked</span>
                          </>
                        ) : !selectedTimeSlot ? (
                          <>
                            <Clock className="w-4 h-4" />
                            <span>Select Consultation Slot</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Confirm &amp; Book Appointment</span>
                          </>
                        )}
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AppointmentWizard;
